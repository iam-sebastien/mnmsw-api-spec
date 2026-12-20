"""Read-only collectors for the private dashboard's cluster data API."""

import copy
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
_TIMEOUT_SECONDS = 3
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


def _parse_items(payload):
    if not isinstance(payload, dict) or not isinstance(payload.get("items"), list):
        raise DataUnavailable("invalid list response")
    return payload["items"]


def parse_nodes(payload):
    nodes = []
    for item in _parse_items(payload):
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


def parse_applications(payload):
    applications = []
    for item in _parse_items(payload):
        if not isinstance(item, dict):
            continue
        metadata = item.get("metadata", {})
        spec = item.get("spec", {})
        status = item.get("status", {})
        if not all(isinstance(value, dict) for value in (metadata, spec, status)):
            continue
        name = metadata.get("name")
        if not isinstance(name, str) or not name:
            continue
        destination = spec.get("destination", {})
        health = status.get("health", {})
        sync = status.get("sync", {})
        applications.append({
            "name": name,
            "namespace": destination.get("namespace") if isinstance(destination, dict) else None,
            "health": health.get("status") if isinstance(health, dict) else None,
            "sync": sync.get("status") if isinstance(sync, dict) else None,
            "revision": sync.get("revision") if isinstance(sync, dict) else None,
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


def _collect_workloads():
    workloads = []
    pods = []
    for namespace in _namespace_list():
        deployment_payload = _kube_get("/apis/apps/v1/namespaces/%s/deployments" % namespace)
        for item in _parse_items(deployment_payload):
            metadata = item.get("metadata", {})
            spec = item.get("spec", {})
            status = item.get("status", {})
            if not all(isinstance(value, dict) for value in (metadata, spec, status)):
                continue
            workloads.append({
                "name": metadata.get("name"),
                "namespace": namespace,
                "desired": spec.get("replicas", 1),
                "ready": status.get("readyReplicas", 0),
                "available": status.get("availableReplicas", 0),
                "updated": status.get("updatedReplicas", 0),
            })
        pod_payload = _kube_get("/api/v1/namespaces/%s/pods" % namespace)
        for item in _parse_items(pod_payload):
            metadata = item.get("metadata", {})
            status = item.get("status", {})
            if not isinstance(metadata, dict) or not isinstance(status, dict):
                continue
            restarts = sum(
                container.get("restartCount", 0)
                for container in status.get("containerStatuses", [])
                if isinstance(container, dict) and isinstance(container.get("restartCount", 0), int)
            )
            pods.append({
                "name": metadata.get("name"),
                "namespace": namespace,
                "phase": status.get("phase"),
                "restarts": restarts,
            })
    return workloads, pods


def _collect_kubernetes():
    nodes = parse_nodes(_kube_get("/api/v1/nodes"))
    if not nodes:
        raise DataUnavailable("Kubernetes returned no nodes")
    workloads, pods = _collect_workloads()
    state = "healthy" if all(node["ready"] for node in nodes) else "degraded"
    if any(workload["ready"] < workload["desired"] for workload in workloads):
        state = "degraded"
    return nodes, workloads, pods, state


def _collect_argocd():
    payload = _kube_get("/apis/argoproj.io/v1alpha1/namespaces/gitops-system/applications")
    applications = parse_applications(payload)
    if not applications:
        raise DataUnavailable("Argo CD returned no applications")
    state = "healthy" if all(
        app["health"] == "Healthy" and app["sync"] == "Synced"
        for app in applications
    ) else "degraded"
    return applications, state


def _prometheus_query(base_url, query):
    parsed = urlsplit(base_url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.username or parsed.password:
        raise DataUnavailable("Prometheus URL is invalid")
    url = base_url.rstrip("/") + "/api/v1/query?" + urlencode({"query": query})
    payload = _open_json(Request(url, headers={"Accept": "application/json"}))
    data = payload.get("data", {})
    results = data.get("result", []) if isinstance(data, dict) else []
    if payload.get("status") != "success" or not results:
        raise DataUnavailable("Prometheus returned no query result")
    try:
        return float(results[0]["value"][1])
    except (KeyError, IndexError, TypeError, ValueError) as error:
        raise DataUnavailable("Prometheus returned an invalid value") from error


def _collect_prometheus():
    base_url = os.environ.get("PROMETHEUS_URL", "")
    if not base_url:
        raise DataUnavailable("Prometheus is not configured")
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
        "sources": {"kubernetes": "unavailable", "argocd": "unavailable", "prometheus": "unavailable"},
        "nodes": [],
        "applications": [],
        "workloads": [],
        "pods": [],
        "metrics": {},
        "integrations": {"jenkins": "unavailable"},
    }
    try:
        nodes, workloads, pods, state = _collect_kubernetes()
        snapshot["nodes"] = nodes
        snapshot["workloads"] = workloads
        snapshot["pods"] = pods
        snapshot["sources"]["kubernetes"] = state
    except (DataUnavailable, OSError, ValueError, TypeError):
        pass
    try:
        applications, state = _collect_argocd()
        snapshot["applications"] = applications
        snapshot["sources"]["argocd"] = state
    except (DataUnavailable, OSError, ValueError, TypeError):
        pass
    try:
        snapshot["metrics"] = _collect_prometheus()
        snapshot["sources"]["prometheus"] = "healthy"
    except (DataUnavailable, OSError, ValueError, TypeError):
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
        now = time.monotonic()
        if _CACHE_SNAPSHOT is not None and now < _CACHE_EXPIRES:
            return copy.deepcopy(_CACHE_SNAPSHOT)
        snapshot = _collect_snapshot_uncached()
        _CACHE_SNAPSHOT = copy.deepcopy(snapshot)
        _CACHE_EXPIRES = now + _cache_ttl()
        return copy.deepcopy(snapshot)
