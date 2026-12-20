"""The pipeline's Trivy scans never download the vulnerability database, and refuse one that is too old.

scripts/trivy-db-check.sh runs before each scan in the Jenkinsfile. These tests run it with a stand-in `trivy` that
prints what `trivy version --format json` prints, so they need no Trivy and no network.
"""
import os
import re
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "trivy-db-check.sh"

# Real output of Trivy 0.77.0 in build #27 (2026-12-20), reformatted as `trivy version --format json` prints it.
WITH_DB = (
    '{"Version":"0.77.0","VulnerabilityDB":{"Version":2,"NextUpdate":"2026-12-20T19:08:14.660479283Z",'
    '"UpdatedAt":"2026-12-19T19:08:14.660479824Z","DownloadedAt":"2026-12-19T21:21:56.314761476Z"},'
    '"CheckBundle":{"Digest":"sha256:b591e9190cff4aa4e385b1a25bccfd9ecf178d3c77fd194e1410b7ce7e1df058",'
    '"DownloadedAt":"2026-12-19T21:21:57.191395564Z"}}'
)
WITHOUT_DB = '{"Version":"0.77.0"}'


def db_built_at(timestamp):
    return WITH_DB.replace('"UpdatedAt":"2026-12-19T19:08:14.660479824Z"', f'"UpdatedAt":"{timestamp}"')


class TrivyDbCheckTest(unittest.TestCase):
    def run_check(self, version_json, now):
        with tempfile.TemporaryDirectory() as bin_dir:
            fake = Path(bin_dir) / "trivy"
            fake.write_text("#!/bin/sh\nprintf '%s\\n' \"$TRIVY_FAKE_VERSION\"\n")
            fake.chmod(fake.stat().st_mode | stat.S_IXUSR)
            env = dict(os.environ, PATH=f"{bin_dir}:{os.environ['PATH']}",
                       TRIVY_FAKE_VERSION=version_json, TRIVY_DB_CHECK_NOW=now)
            return subprocess.run(["sh", str(SCRIPT)], env=env, capture_output=True, text=True, check=False)

    def test_a_database_from_yesterday_passes(self):
        result = self.run_check(WITH_DB, "2026-12-20T13:27:54")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("built 2026-12-19T19:08:14 UTC, 18 hours ago", result.stdout)

    def test_exactly_three_days_passes_and_one_hour_more_is_refused(self):
        self.assertEqual(self.run_check(WITH_DB, "2026-12-22T19:08:14").returncode, 0)
        result = self.run_check(WITH_DB, "2026-12-22T20:08:14")
        self.assertEqual(result.returncode, 1)
        self.assertIn("73 hours ago", result.stderr)
        self.assertIn("create job --from=cronjob/trivy-db-refresh", result.stderr)

    def test_a_missing_database_is_refused(self):
        result = self.run_check(WITHOUT_DB, "2026-12-20T13:27:54")
        self.assertEqual(result.returncode, 1)
        self.assertIn("no vulnerability database", result.stderr)

    def test_dates_across_a_leap_day_and_a_new_year(self):
        # 2028 is a leap year: 28 February 23:00 to 1 March 01:00 is 26 hours, not 2.
        result = self.run_check(db_built_at("2028-02-28T23:00:00.5Z"), "2028-03-01T01:00:00")
        self.assertIn("26 hours ago", result.stdout)
        result = self.run_check(db_built_at("2026-12-31T22:00:00Z"), "2027-01-01T03:00:00")
        self.assertIn("5 hours ago", result.stdout)

    def test_fields_with_a_leading_zero_are_not_read_as_octal(self):
        # In shell arithmetic, 08 and 09 are invalid octal numbers.
        result = self.run_check(db_built_at("2026-08-09T08:09:09Z"), "2026-09-09T09:08:09")
        self.assertEqual(result.returncode, 1)
        self.assertIn("744 hours ago", result.stderr)


class JenkinsfileTrivyTest(unittest.TestCase):
    def test_every_scan_skips_the_database_download_after_checking_its_age(self):
        jenkinsfile = (ROOT / "Jenkinsfile").read_text()
        scans = re.findall(r"trivy (?:fs|image) [^\n]*", jenkinsfile)
        self.assertGreaterEqual(len(scans), 3, scans)
        for scan in scans:
            self.assertIn("--skip-db-update", scan)
        for block in re.findall(r"sh '''(.*?)'''", jenkinsfile, re.S):
            if re.search(r"trivy (?:fs|image) ", block):
                self.assertLess(block.index("scripts/trivy-db-check.sh"), block.index("trivy fs" if "trivy fs" in block else "trivy image"))


if __name__ == "__main__":
    unittest.main()
