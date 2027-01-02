"""The parameters of each Jenkins job are declared twice and must stay identical.

jenkins/jobs.groovy declares them so that a seed run (Job DSL rewrites the job) keeps them; the job's
Jenkinsfile declares them so that Declarative does not drop them on the next build. See the header of
jenkins/jobs.groovy.
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QUOTED = r"'((?:[^'\\]|\\.)*)'"

JENKINSFILE_PARAM = re.compile(
    r"(choice|string)\(name: " + QUOTED + r", (?:choices: \[([^\]]*)\]|defaultValue: " + QUOTED + r"),\s*"
    r"description: " + QUOTED + r"\)"
)
JOB_DSL_PARAM = re.compile(
    r"(choiceParam|stringParam)\(" + QUOTED + r", (?:\[([^\]]*)\]|" + QUOTED + r"),\s*" + QUOTED + r"\)"
)
KIND = {"choice": "choice", "string": "string", "choiceParam": "choice", "stringParam": "string"}


def _normalise(found):
    return [
        (KIND[kind], name, re.findall(QUOTED, choices) if KIND[kind] == "choice" else default, description)
        for kind, name, choices, default, description in found
    ]


def jenkinsfile_parameters(path):
    block = re.search(r"\n  parameters \{\n(.*?)\n  \}\n", path.read_text(), re.S)
    return _normalise(JENKINSFILE_PARAM.findall(block.group(1))) if block else []


def job_dsl_jobs():
    text = (ROOT / "jenkins" / "jobs.groovy").read_text()
    for name, body in re.findall(r"^pipelineJob\('([^']+)'\) \{\n(.*?)^\}$", text, re.S | re.M):
        script = re.search(r"scriptPath\('([^']+)'\)", body)
        block = re.search(r"\n  parameters \{\n(.*?)\n  \}\n", body, re.S)
        params = _normalise(JOB_DSL_PARAM.findall(block.group(1))) if block else []
        yield name, script.group(1) if script else None, params


class JenkinsParametersTest(unittest.TestCase):
    def test_every_job_declares_the_parameters_of_its_jenkinsfile(self):
        jobs = [job for job in job_dsl_jobs() if job[1]]
        self.assertGreaterEqual(len(jobs), 4)
        for name, script, params in jobs:
            with self.subTest(job=name, jenkinsfile=script):
                expected = jenkinsfile_parameters(ROOT / script)
                self.assertTrue(expected, f"{script} declares no parameters")
                self.assertEqual(params, expected)

    def test_parsers_see_every_declared_parameter(self):
        # Guards the regular expressions: a parameter they cannot read would make the comparison above vacuous.
        text = (ROOT / "jenkins" / "jobs.groovy").read_text()
        declared = len(re.findall(r"\b(?:choiceParam|stringParam)\(", text))
        parsed = sum(len(params) for _, _, params in job_dsl_jobs())
        self.assertEqual(parsed, declared)
        for script in ("Jenkinsfile", "Jenkinsfile.deliver", "Jenkinsfile.signoff", "Jenkinsfile.release"):
            with self.subTest(jenkinsfile=script):
                block = re.search(r"\n  parameters \{\n(.*?)\n  \}\n", (ROOT / script).read_text(), re.S).group(1)
                self.assertEqual(len(jenkinsfile_parameters(ROOT / script)), len(re.findall(r"\b(?:choice|string)\(", block)))

    def test_single_quoted_strings_in_job_dsl_are_closed(self):
        # An apostrophe in a single-quoted Groovy string (a description saying "a person's ...") ends the string early;
        # the seed job then fails to compile jobs.groovy and updates no job (seed run #26, 2026-12-20). So every code line
        # must have an even number of unescaped single quotes. Not code: comments, and the inside of a triple-quoted
        # script (smoke-test), which is blanked out with its line breaks kept so the line numbers stay right.
        text = (ROOT / "jenkins" / "jobs.groovy").read_text()
        text = re.sub(r"\'\'\'.*?\'\'\'", lambda m: "\n" * m.group(0).count("\n"), text, flags=re.S)
        for number, line in enumerate(text.splitlines(), 1):
            code = re.sub(r"\\.", "", line)
            if code.lstrip().startswith("//"):
                continue
            with self.subTest(line=number):
                self.assertEqual(code.count("\'") % 2, 0, f"jobs.groovy:{number}: unbalanced single quote: {line.strip()[:120]}")

if __name__ == "__main__":
    unittest.main()
