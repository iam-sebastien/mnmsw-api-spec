#!/bin/sh
# Refuses to scan when the Trivy server's vulnerability database is missing, half-downloaded or more than three days
# old.
#
# The pipeline's scans run in client/server mode (--server "$TRIVY_SERVER"): the vulnerability database lives on the
# in-cluster Trivy server (mnmsw-k8s, platform/trivy-server), in memory, and the scans never download it. A download
# in the middle of a build writes about 2 GB to the disk that etcd shares with every VM, and stalls the control plane
# (CHANGELOG). The server downloads a new database once a day and keeps serving the old one if that fails, so without
# this check the scans would pass against an ever older database.
#
# Reads the server's /version endpoint, which needs no token. Runs in the Trivy image (Alpine, BusyBox), whose `date`
# cannot read Trivy's timestamps, so the date arithmetic is done here in POSIX shell. TRIVY_DB_CHECK_NOW
# (YYYY-MM-DDTHH:MM:SS, UTC) stands in for the current time in tests.
set -eu

MAX_AGE_HOURS=72
SERVER=${TRIVY_SERVER:?TRIVY_SERVER is not set: the scans run against the in-cluster Trivy server}
HINT='See: kubectl -n trivy-system logs deploy/trivy-server. A restart downloads a new database into memory:
kubectl -n trivy-system rollout restart deploy/trivy-server'

# YYYY-MM-DDTHH:MM:SS (UTC) -> seconds since 1970-01-01, using Howard Hinnant's days_from_civil.
to_seconds() {
  # shellcheck disable=SC2046 # word splitting into the six fields is the point
  set -- $(printf '%s\n' "$1" | sed 's/[-T:]/ /g')
  y=$1 m=${2#0} d=${3#0} hh=${4#0} mm=${5#0} ss=${6#0}
  if [ "$m" -le 2 ]; then y=$((y - 1)); fi
  era=$((y / 400))
  yoe=$((y - era * 400))
  doy=$(( (153 * ((m + 9) % 12) + 2) / 5 + d - 1 ))
  doe=$((yoe * 365 + yoe / 4 - yoe / 100 + doy))
  echo $(( (era * 146097 + doe - 719468) * 86400 + hh * 3600 + mm * 60 + ss ))
}

# The value of one timestamp field of the VulnerabilityDB object, to the second.
db_time() {
  printf '%s\n' "$version" | sed -n \
    "s/.*\"VulnerabilityDB\":{[^}]*\"$1\":\"\([0-9]\{4\}-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]\)[^\"]*\".*/\1/p"
}

# One line of JSON, as `trivy version --format json` prints it; VulnerabilityDB is left out when there is no database.
if ! version=$(wget -q -T 10 -O - "$SERVER/version"); then
  echo "REFUSED: cannot reach the Trivy server at $SERVER/version. $HINT" >&2
  exit 1
fi

updated=$(db_time UpdatedAt)
if [ -z "$updated" ]; then
  echo "REFUSED: the Trivy server at $SERVER has no vulnerability database. $HINT" >&2
  exit 1
fi
# Trivy records DownloadedAt only once a download is complete; Go writes an unset time as year 1.
downloaded=$(db_time DownloadedAt)
case "$downloaded" in
  '' | 0001-*)
    echo "REFUSED: the Trivy server's vulnerability database was never completely downloaded. $HINT" >&2
    exit 1
    ;;
esac

now=${TRIVY_DB_CHECK_NOW:-$(date -u +%Y-%m-%dT%H:%M:%S)}
age_hours=$(( ($(to_seconds "$now") - $(to_seconds "$updated")) / 3600 ))
if [ "$age_hours" -gt "$MAX_AGE_HOURS" ]; then
  echo "REFUSED: the Trivy server's vulnerability database was built at $updated UTC, ${age_hours} hours ago" \
    "(limit ${MAX_AGE_HOURS}). Is its daily download failing? $HINT" >&2
  exit 1
fi
echo "Trivy server $SERVER: database built $updated UTC, ${age_hours} hours ago (limit ${MAX_AGE_HOURS}), downloaded $downloaded UTC."
