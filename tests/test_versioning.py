import unittest

from scripts.validate_version import is_semver


class VersionTest(unittest.TestCase):
    def test_accepts_semver_with_prerelease_and_build_metadata(self):
        self.assertTrue(is_semver("1.2.3-rc.1+build.7"))

    def test_rejects_non_semver_versions(self):
        for version in ("01.2.3", "1.2", "1.2.3-01", "1.2.3+", "v1.2.3"):
            with self.subTest(version=version):
                self.assertFalse(is_semver(version))


if __name__ == "__main__":
    unittest.main()
