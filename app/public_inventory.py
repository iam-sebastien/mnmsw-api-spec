"""The Argo CD application list the public site may show: name, project, namespace, sync, health, automatic sync.

Both the internal read-only API and the public web process pass the list through `public_applications`, so an
entry that does not match these rules never reaches a browser, whichever side produced it. Names must be
Kubernetes names (no dots, so no host names), states must be ones Argo CD defines, and nothing else is copied:
not the destination server, the repository URL or any revision.
"""
import re

_NAME = re.compile(r"[a-z0-9](?:[-a-z0-9]{0,61}[a-z0-9])?")
SYNC_STATES = frozenset({"Synced", "OutOfSync", "Unknown"})
HEALTH_STATES = frozenset({"Healthy", "Progressing", "Degraded", "Suspended", "Missing", "Unknown"})
MAX_APPLICATIONS = 200


def _name(value):
    return value if isinstance(value, str) and _NAME.fullmatch(value) else None


def _state(value, allowed):
    return value if isinstance(value, str) and value in allowed else "Unknown"


def public_applications(items):
    """Return valid entries with only the allowed fields, one per name, sorted by name; drop everything else."""
    if not isinstance(items, list):
        return []
    entries = {}
    for item in items[:MAX_APPLICATIONS]:
        if not isinstance(item, dict):
            continue
        name = _name(item.get("name"))
        if name is None or name in entries:
            continue
        entries[name] = {
            "name": name,
            "project": _name(item.get("project")),
            "namespace": _name(item.get("namespace")),
            "sync": _state(item.get("sync"), SYNC_STATES),
            "health": _state(item.get("health"), HEALTH_STATES),
            "auto": item.get("auto") is True,
        }
    return [entries[name] for name in sorted(entries)]
