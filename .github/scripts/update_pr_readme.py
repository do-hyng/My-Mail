"""Update only README.md on the exact same-repository PR revision that ran CI."""

import base64
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path


def github(*args, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    cmd = ["gh", "api", *args]
    if data is not None:
        cmd.extend(["--method", "POST", "--input", "-"])
    return json.loads(subprocess.check_output(cmd, input=data))


def git(folder, *args):
    return subprocess.check_output(["git", "-C", str(folder), *args])


def run():
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    repo = event["repository"]
    run = event["workflow_run"]
    source = run["head_sha"]
    branch = run["head_branch"]
    if (run["event"] != "pull_request" or run["head_repository"]["id"] != repo["id"]
            or branch in ("main", repo["default_branch"]) or not re.fullmatch("[0-9a-f]{40}", source)):
        return

    repo_url = f"repos/{repo['full_name']}"
    prs = github("--method", "GET", f"{repo_url}/pulls", "-f", "state=open", "-f", "base=main",
                 "-f", f"head={repo['owner']['login']}:{branch}")
    prs = [pr for pr in prs if pr["head"]["repo"]["id"] == repo["id"] and pr["head"]["ref"] == branch]
    if len(prs) != 1:
        return
    pr = prs[0]
    candidate = Path("candidate")
    if git(candidate, "rev-parse", "HEAD").decode().strip() != source:
        sys.exit("The input checkout does not match the PR run.")

    # Execute the approved generator only. A PR proposing a new generator or CI
    # definition must generate its example locally and validate it with normal PR CI.
    for path in (".github/scripts/sync_readme.py", ".github/workflows/ci.yml"):
        if git(candidate, "rev-parse", f"HEAD:{path}") != git(".", "rev-parse", f"HEAD:{path}"):
            print("The PR changes the generator or CI. Use python3 .github/scripts/sync_readme.py in the PR.")
            return
    generator = [sys.executable, "-I", ".github/scripts/sync_readme.py", "--root", str(candidate)]
    result = subprocess.run([*generator, "--check"])
    if result.returncode == 0:
        print("README is current.")
        return
    if result.returncode != 1:
        result.check_returncode()
    subprocess.run(generator, check=True)
    readme = (candidate / "README.md").read_bytes()

    # createCommitOnBranch rejects stale heads atomically and changes only the
    # named README blob, even if a developer pushes between the API calls.
    if pr["head"]["sha"] == source:
        payload = {"query": """
            mutation ($input: CreateCommitOnBranchInput!) {
              createCommitOnBranch(input: $input) { commit { oid } }
            }""", "variables": {"input": {
                "branch": {"repositoryNameWithOwner": repo["full_name"], "branchName": branch},
                "expectedHeadOid": source,
                "message": {"headline": "docs: README 화면과 명령 동기화"},
                "fileChanges": {"additions": [{
                    "path": "README.md", "contents": base64.b64encode(readme).decode("ascii"),
                }]},
            }}}
        created = github("graphql", payload=payload)["data"]["createCommitOnBranch"]["commit"]["oid"]
    else:
        # A retried workflow can resume after its README commit was already written.
        created = pr["head"]["sha"]
        latest = github(f"{repo_url}/commits/{created}")
        files = latest.get("files", [])
        if ([p["sha"] for p in latest["parents"]] != [source]
                or [f["filename"] for f in files] != ["README.md"]
                or files[0]["sha"] != subprocess.check_output(["git", "hash-object", "--stdin"], input=readme).decode().strip()):
            print("A different revision is now at the head of this PR.")
            return

    publish_merge_candidate(repo_url, pr["number"], source, created)


def publish_merge_candidate(repo_url, number, source, created):
    print(f"Waiting for PR #{number} to expose its merge candidate for {created}.")
    for _ in range(20):
        pr = github(f"{repo_url}/pulls/{number}")
        if pr["state"] != "open" or pr["base"]["ref"] != "main":
            print("The PR was closed or retargeted.")
            return
        head = pr["head"]["sha"]
        # The pull-request endpoint can briefly lag behind createCommitOnBranch.
        if head == source:
            time.sleep(2)
            continue
        if head != created:
            print(f"A different commit is at the head of PR #{number}.")
            return
        if pr["mergeable"] is False:
            sys.exit("Resolve the PR's merge conflicts to run the checks.")
        merge = pr.get("merge_commit_sha")
        if merge and pr["mergeable"] is True:
            parents = github(f"{repo_url}/git/commits/{merge}")["parents"]
            base = pr["base"]["sha"]
            if [p["sha"] for p in parents] == [base, created]:
                with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as outputs:
                    print(f"head_sha={created}\nmerge_sha={merge}\nbase_sha={base}\npr_number={number}", file=outputs)
                print(f"Queued validation of merge candidate {merge}.")
                return
        time.sleep(2)
    sys.exit("GitHub did not supply a matching merge candidate yet. Re-run this workflow.")


if __name__ == "__main__":
    run()
