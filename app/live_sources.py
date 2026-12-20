"""Read-only collectors for the private dashboard's cluster data API."""

import copy
from concurrent.futures import ThreadPoolExecutor
import ipaddress
import json
import math
import os
import re
import ssl
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, HTTPSHandler, Request, build_opener

_MAX_RESPONSE_BYTES = 4 * 1024 * 1024
_TIMEOUT_SECONDS = 2
_DEFAULT_CACHE_SECONDS = 10
_MAX_CACHE_SECONDS = 60
_KUBE_TOKEN = "/var/run/secrets/kubernetes.io/serviceaccount/token"
_KUBE_CA = "/var/run/secrets/kubernetes.io/serviceaccount/ca.crt"
_NAMESPACE_RE = re.compile(r"[a-z0-9](?:[-a-z0-9]*[a-z0-9])?")
_CACHE_LOCK = threading.Lock()
_CACHE_SNAPSHOT = None
_CACHE_EXPIRES = 0.0


class DataUnavailable(Exception):
    """A configured read-only data source could not produce a valid response."""


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _checked_at():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _monotonic():
    return time.monotonic()


def parse_nodes(payload):
    if not isinstance(payload, dict) or not isinstance(payload.get("items"), list):
        raise DataUnavailable("invalid Kubernetes node list")
    nodes = []
    for item in payload["items"]:
        if not isinstance(item, dict):
            continue
        metadata = item.get("metadata", {})
        status = item.get("status", {})
        if not isinstance(metadata, dict) or not isinstance(status, dict):
            continue
        name = metadata.get("name")
        if not isinstance(name, str) or not name:
            continue
        conditions = status.get("conditions", [])
        ready = any(
            isinstance(condition, dict)
            and condition.get("type") == "Ready"
            and condition.get("status") == "True"
            for condition in conditions
        )
        node_info = status.get("nodeInfo", {})
        version = node_info.get("kubeletVersion") if isinstance(node_info, dict) else None
        nodes.append({"name": name, "ready": ready, "version": version if isinstance(version, str) else None})
    return nodes


def parse_argocd_applications(payload):
    results = _prometheus_results(payload)
    applications = []
    for item in results:
        metric = item.get("metric", {})
        if not isinstance(metric, dict):
            continue
        name = metric.get("name")
        if not isinstance(name, str) or not name:
            continue
        applications.append({
            "name": name,
            "namespace": metric.get("dest_namespace") if isinstance(metric.get("dest_namespace"), str) else None,
            "health": metric.get("health_status") if isinstance(metric.get("health_status"), str) else None,
            "sync": metric.get("sync_status") if isinstance(metric.get("sync_status"), str) else None,
            "project": metric.get("project") if isinstance(metric.get("project"), str) else None,
            "auto": metric.get("autosync_enabled") == "true",
            "revision": None,
        })
    return applications


def _open_json(request, context=None):
    handlers = [_NoRedirect()]
    if context is not None:
        handlers.append(HTTPSHandler(context=context))
    opener = build_opener(*handlers)
    try:
        with opener.open(request, timeout=_TIMEOUT_SECONDS) as response:
            if response.status != 200:
                raise DataUnavailable("source returned a non-success status")
            raw = response.read(_MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        error.close()
        raise DataUnavailable("source request failed") from error
    except (URLError, OSError, TimeoutError) as error:
        raise DataUnavailable("source request failed") from error
    if len(raw) > _MAX_RESPONSE_BYTES:
        raise DataUnavailable("source response exceeded the size limit")
    try:
        payload = json.loads(raw)
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise DataUnavailable("source returned invalid JSON") from error
    if not isinstance(payload, dict):
        raise DataUnavailable("source returned an invalid object")
    return payload


def _kubernetes_config():
    raw_host = os.environ.get("KUBERNETES_SERVICE_HOST", "")
    if not raw_host:
        raise DataUnavailable("Kubernetes API is not configured")
    try:
        address = ipaddress.ip_address(raw_host)
    except ValueError as error:
        raise DataUnavailable("Kubernetes API host is invalid") from error
    host = "[%s]" % raw_host if address.version == 6 else raw_host
    try:
        port = int(os.environ.get("KUBERNETES_SERVICE_PORT_HTTPS", "443"))
    except ValueError as error:
        raise DataUnavailable("Kubernetes API port is invalid") from error
    if not 1 <= port <= 65535:
        raise DataUnavailable("Kubernetes API port is invalid")

    token_file = os.environ.get("KUBERNETES_TOKEN_FILE", _KUBE_TOKEN)
    ca_file = os.environ.get("KUBERNETES_CA_FILE", _KUBE_CA)
    try:
        token = Path(token_file).read_text(encoding="utf-8").strip()
        context = ssl.create_default_context(cafile=ca_file)
    except (OSError, ssl.SSLError) as error:
        raise DataUnavailable("Kubernetes service account is unavailable") from error
    if not token:
        raise DataUnavailable("Kubernetes service account token is empty")
    return "https://%s:%d" % (host, port), token, context


def _kube_get(path):
    if not path.startswith("/") or ".." in path.split("/"):
        raise DataUnavailable("invalid Kubernetes resource path")
    base_url, token, context = _kubernetes_config()
    request = Request(
        base_url + path,
        headers={"Authorization": "Bearer " + token, "Accept": "application/json"},
    )
    return _open_json(request, context)


def _namespace_list():
    configured = os.environ.get("DASHBOARD_NAMESPACES", "")
    namespaces = sorted({value.strip() for value in configured.split(",") if value.strip()})
    if not namespaces or any(not _NAMESPACE_RE.fullmatch(value) for value in namespaces):
        raise DataUnavailable("dashboard namespaces are not configured")
    return namespaces


def _namespace_selector(namespaces):
    # Kubernetes namespace names are DNS labels, so the joined regex cannot add PromQL syntax.
    return 'namespace=~"%s"' % "|".join(namespaces)


def _prometheus_url():
    base_url = os.environ.get("PROMETHEUS_URL", "")
    parsed = urlsplit(base_url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.username or parsed.password:
        raise DataUnavailable("Prometheus is not configured")
    return base_url


def _prometheus_results(payload):
    if not isinstance(payload, dict) or payload.get("status") != "success":
        raise DataUnavailable("Prometheus query failed")
    data = payload.get("data", {})
    results = data.get("result") if isinstance(data, dict) else None
    if not isinstance(results, list):
        raise DataUnavailable("Prometheus returned an invalid result list")
    if any(not isinstance(item, dict) or not isinstance(item.get("metric"), dict)
           or not isinstance(item.get("value"), list) or len(item["value"]) < 2 for item in results):
        raise DataUnavailable("Prometheus returned an invalid vector")
    return results


def _prometheus_query_response(base_url, query):
    parsed = urlsplit(base_url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.username or parsed.password:
        raise DataUnavailable("Prometheus URL is invalid")
    url = base_url.rstrip("/") + "/api/v1/query?" + urlencode({"query": query})
    return _open_json(Request(url, headers={"Accept": "application/json"}))


def _prometheus_query_vector(base_url, query):
    return _prometheus_results(_prometheus_query_response(base_url, query))


def _metric_number(item):
    try:
        value = float(item["value"][1])
    except (KeyError, IndexError, TypeError, ValueError) as error:
        raise DataUnavailable("Prometheus returned an invalid value") from error
    if not math.isfinite(value) or value < 0:
        raise DataUnavailable("Prometheus returned a non-finite value")
    return value


def _collect_kubernetes():
    nodes = parse_nodes(_kube_get("/api/v1/nodes"))
    if not nodes:
        raise DataUnavailable("Kubernetes returned no nodes")
    state = "healthy" if all(node["ready"] for node in nodes) else "degraded"
    return nodes, state


def _collect_workloads(base_url=None):
    base_url = base_url or _prometheus_url()
    namespaces = _namespace_list()
    namespace_match = _namespace_selector(namespaces)
    deployment_query = " or ".join((
        'label_replace(kube_deployment_spec_replicas{%s}, "dashboard_metric", "desired", "__name__", ".*")' % namespace_match,
        'label_replace(kube_deployment_status_replicas_ready{%s}, "dashboard_metric", "ready", "__name__", ".*")' % namespace_match,
        'label_replace(kube_deployment_status_replicas_available{%s}, "dashboard_metric", "available", "__name__", ".*")' % namespace_match,
        'label_replace(kube_deployment_status_replicas_updated{%s}, "dashboard_metric", "updated", "__name__", ".*")' % namespace_match,
    ))
    deployment_series = _prometheus_query_vector(base_url, deployment_query)
    allowed = set(namespaces)
    replica_values = {}
    for item in deployment_series:
        labels = item["metric"]
        namespace = labels.get("namespace")
        name = labels.get("deployment")
        kind = labels.get("dashboard_metric")
        if namespace not in allowed or not isinstance(name, str) or not name:
            continue
        if kind not in ("desired", "ready", "available", "updated"):
            continue
        value = _metric_number(item)
        if not value.is_integer():
            raise DataUnavailable("Prometheus returned a non-integral replica count")
        replica_values.setdefault((namespace, name), {})[kind] = int(value)
    if not replica_values:
        raise DataUnavailable("Prometheus returned no deployment data")

    workloads = []
    required_counts = {"desired", "ready", "available", "updated"}
    for (namespace, name), values in sorted(replica_values.items()):
        if set(values) != required_counts:
            raise DataUnavailable("Prometheus returned incomplete deployment data")
        workloads.append({
            "name": name,
            "namespace": namespace,
            "desired": values["desired"],
            "ready": values["ready"],
            "available": values["available"],
            "updated": values["updated"],
        })

    pod_query = (
        'label_replace(sum by (namespace,pod) (kube_pod_container_status_restarts_total{%s}), '
        '"dashboard_metric", "restarts", "namespace", ".*") or '
        'label_replace(kube_pod_status_phase{%s} == 1, "dashboard_metric", "phase", "phase", ".*")'
    ) % (namespace_match, namespace_match)
    pod_series = _prometheus_query_vector(base_url, pod_query)
    pod_values = {}
    for item in pod_series:
        labels = item["metric"]
        namespace = labels.get("namespace")
        name = labels.get("pod")
        kind = labels.get("dashboard_metric")
        if namespace not in allowed or not isinstance(name, str) or not name:
            continue
        value = _metric_number(item)
        state = pod_values.setdefault((namespace, name), {"phase": None, "restarts": 0})
        if kind == "restarts":
            if not value.is_integer():
                raise DataUnavailable("Prometheus returned a non-integral restart count")
            state["restarts"] = int(value)
        elif kind == "phase" and value == 1 and isinstance(labels.get("phase"), str):
            state["phase"] = labels["phase"]
    pods = [
        {"name": name, "namespace": namespace, "phase": state["phase"], "restarts": state["restarts"]}
        for (namespace, name), state in sorted(pod_values.items())
    ]
    status = "healthy" if all(
        workload["ready"] >= workload["desired"] and workload["updated"] >= workload["desired"]
        for workload in workloads
    ) else "degraded"
    return workloads, pods, status


def _collect_argocd():
    base_url = _prometheus_url()
    payload = _prometheus_query_response(base_url, "argocd_app_info")
    applications = parse_argocd_applications(payload)
    if not applications:
        raise DataUnavailable("Argo CD metrics returned no applications")
    state = "healthy" if all(
        app["health"] == "Healthy" and app["sync"] == "Synced"
        for app in applications
    ) else "degraded"
    return applications, state


def _prometheus_query(base_url, query):
    results = _prometheus_query_vector(base_url, query)
    if not results:
        raise DataUnavailable("Prometheus returned no query result")
    return _metric_number(results[0])


def _collect_prometheus():
    base_url = _prometheus_url()
    metrics = {
        "cpu_cores": _prometheus_query(
            base_url,
            'sum(rate(container_cpu_usage_seconds_total{container!="",pod!=""}[5m]))',
        ),
        "memory_bytes": _prometheus_query(
            base_url,
            'sum(container_memory_working_set_bytes{container!="",pod!=""})',
        ),
    }
    return metrics


def _collect_snapshot_uncached():
    """Collect actual source responses; an absent or failed integration stays unavailable."""
    snapshot = {
        "checked_at": _checked_at(),
        "sources": {
            "kubernetes": "unavailable",
            "argocd": "unavailable",
            "workloads": "unavailable",
            "prometheus": "unavailable",
        },
        "nodes": [],
        "applications": [],
        "workloads": [],
        "pods": [],
        "metrics": {},
        "integrations": {"jenkins": "unavailable"},
    }
    with ThreadPoolExecutor(max_workers=4, thread_name_prefix="dashboard-read") as pool:
        kubernetes = pool.submit(_collect_kubernetes)
        argocd = pool.submit(_collect_argocd)
        workloads = pool.submit(_collect_workloads)
        prometheus = pool.submit(_collect_prometheus)

        try:
            snapshot["nodes"], snapshot["sources"]["kubernetes"] = kubernetes.result()
        except Exception:
            pass
        try:
            snapshot["applications"], snapshot["sources"]["argocd"] = argocd.result()
        except Exception:
            pass
        try:
            snapshot["workloads"], snapshot["pods"], snapshot["sources"]["workloads"] = workloads.result()
        except Exception:
            pass
        try:
            snapshot["metrics"] = prometheus.result()
            snapshot["sources"]["prometheus"] = "healthy"
        except Exception:
            pass
    return snapshot


def _cache_ttl():
    try:
        value = float(os.environ.get("DASHBOARD_CACHE_SECONDS", _DEFAULT_CACHE_SECONDS))
    except (TypeError, ValueError):
        return _DEFAULT_CACHE_SECONDS
    if not math.isfinite(value) or value < 1:
        return _DEFAULT_CACHE_SECONDS
    return min(value, _MAX_CACHE_SECONDS)


def reset_cache():
    """Clear the in-process snapshot cache (used by isolated tests)."""
    global _CACHE_SNAPSHOT, _CACHE_EXPIRES
    with _CACHE_LOCK:
        _CACHE_SNAPSHOT = None
        _CACHE_EXPIRES = 0.0


def collect_snapshot():
    """Share one bounded snapshot across public and private requests in this worker."""
    global _CACHE_SNAPSHOT, _CACHE_EXPIRES
    with _CACHE_LOCK:
        now = _monotonic()
        if _CACHE_SNAPSHOT is not None and now < _CACHE_EXPIRES:
            return copy.deepcopy(_CACHE_SNAPSHOT)
        snapshot = _collect_snapshot_uncached()
        _CACHE_SNAPSHOT = copy.deepcopy(snapshot)
        _CACHE_EXPIRES = now + _cache_ttl()
        return copy.deepcopy(snapshot)
