#!/bin/sh
# Refuses to scan with a Trivy vulnerability database that is missing or more than three days old.
#
# The pipeline's scans run with --skip-db-update: they read the database that CronJob ci/trivy-db-refresh downloads
# every night at 01:15 UTC (mnmsw-k8s, platform/namespaces/trivy-cache.yaml), and never download it themselves. A
# download in the middle of a build writes several hundred MB to the disk that etcd shares with every VM, and stalls
# the control plane (CHANGELOG). Without this check, a refresh that stopped working would let the scans pass against
# an ever older database. The platform alert TrivyDatabaseNotRefreshed fires well before this refuses.
#
# Runs in the Trivy image (Alpine, BusyBox), whose `date` cannot read Trivy's timestamps, so the date arithmetic is
# done here in POSIX shell. TRIVY_DB_CHECK_NOW (YYYY-MM-DDTHH:MM:SS, UTC) stands in for the current time in tests.
set -eu

MAX_AGE_HOURS=72
REFRESH_HINT='Refresh it by hand: kubectl -n ci create job --from=cronjob/trivy-db-refresh trivy-db-refresh-manual'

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

# `trivy version --format json` prints one line; VulnerabilityDB is left out when there is no database.
updated=$(trivy version --format json | sed -n \
  's/.*"VulnerabilityDB":{[^}]*"UpdatedAt":"\([0-9]\{4\}-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]\)[^"]*".*/\1/p')
if [ -z "$updated" ]; then
  echo "REFUSED: Trivy has no vulnerability database in ${TRIVY_CACHE_DIR:-its cache}. $REFRESH_HINT" >&2
  exit 1
fi

now=${TRIVY_DB_CHECK_NOW:-$(date -u +%Y-%m-%dT%H:%M:%S)}
age_hours=$(( ($(to_seconds "$now") - $(to_seconds "$updated")) / 3600 ))
if [ "$age_hours" -gt "$MAX_AGE_HOURS" ]; then
  echo "REFUSED: Trivy's vulnerability database was built at $updated UTC, ${age_hours} hours ago" \
    "(limit ${MAX_AGE_HOURS}). Is CronJob ci/trivy-db-refresh failing? $REFRESH_HINT" >&2
  exit 1
fi
echo "Trivy vulnerability database: built $updated UTC, ${age_hours} hours ago (limit ${MAX_AGE_HOURS})."
