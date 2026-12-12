#!/usr/bin/env python3
"""Validate the repository's VERSION file against Semantic Versioning 2.0.0."""

import re
import sys
from pathlib import Path

_NUMERIC = r"(?:0|[1-9][0-9]*)"
_PRE_RELEASE_IDENTIFIER = rf"(?:{_NUMERIC}|[0-9]*[A-Za-z-][0-9A-Za-z-]*)"
_BUILD_IDENTIFIER = r"[0-9A-Za-z-]+"
_SEMVER = re.compile(
    rf"{_NUMERIC}\.{_NUMERIC}\.{_NUMERIC}"
    rf"(?:-{_PRE_RELEASE_IDENTIFIER}(?:\.{_PRE_RELEASE_IDENTIFIER})*)?"
    rf"(?:\+{_BUILD_IDENTIFIER}(?:\.{_BUILD_IDENTIFIER})*)?\Z"
)


def is_semver(version: str) -> bool:
    return _SEMVER.fullmatch(version) is not None


def main() -> int:
    version = Path("VERSION").read_text(encoding="ascii").strip()
    if not is_semver(version):
        print(f"Invalid VERSION {version!r}: expected a SemVer 2.0.0 version.", file=sys.stderr)
        return 1
    print(f"Valid SemVer: {version}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
