import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import call, patch

import update_pr_readme as updater


REPO = "repos/owner/repo"
PR_URL = f"{REPO}/pulls/6"


def pull(head, *, state="open", target="main", merge="candidate"):
    return {"head": {"sha": head}, "base": {"ref": target, "sha": "base"},
            "state": state, "mergeable": True, "merge_commit_sha": merge}


class MergeCandidateTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.output = Path(temp.name) / "outputs"
        self.output.touch()
        self.enterContext(patch.dict(os.environ, GITHUB_OUTPUT=str(self.output)))
        self.api = self.enterContext(patch.object(updater, "github"))
        self.sleep = self.enterContext(patch.object(updater.time, "sleep"))

    def test_waits_for_new_head_and_its_verified_merge_parents(self):
        self.api.side_effect = [
            pull("old"), pull("bot", merge="old-merge"),
            {"parents": [{"sha": "base"}, {"sha": "old"}]},
            pull("bot"), {"parents": [{"sha": "base"}, {"sha": "bot"}]},
        ]
        updater.publish_merge_candidate(REPO, 6, "old", "bot")
        self.assertEqual(self.api.call_args_list, [
            call(PR_URL), call(PR_URL), call(f"{REPO}/git/commits/old-merge"),
            call(PR_URL), call(f"{REPO}/git/commits/candidate"),
        ])
        self.assertEqual(self.sleep.call_count, 2)
        self.assertEqual(self.output.read_text().splitlines(),
                         ["head_sha=bot", "merge_sha=candidate", "base_sha=base", "pr_number=6"])

    def test_stops_on_a_newer_human_commit(self):
        self.api.side_effect = [pull("old"), pull("newer")]
        updater.publish_merge_candidate(REPO, 6, "old", "bot")
        self.assertEqual(self.api.call_args_list, [call(PR_URL), call(PR_URL)])
        self.assertEqual(self.output.read_text(), "")

    def test_closed_or_retargeted_pr_never_publishes(self):
        for pr in (pull("old", state="closed"), pull("old", target="other")):
            with self.subTest(pr=pr):
                self.api.reset_mock()
                self.api.return_value = pr
                updater.publish_merge_candidate(REPO, 6, "old", "bot")
                self.api.assert_called_once_with(PR_URL)
                self.sleep.assert_not_called()
                self.assertEqual(self.output.read_text(), "")
