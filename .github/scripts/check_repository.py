"""Check local documentation links and the change and verification notes on PRs."""

import json
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[2]
LINK = re.compile(r"\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+\"[^\"]*\")?\s*\)")


def documentation_errors():
    tracked = subprocess.check_output(["git", "ls-files", "-z", "--", "*.md"], cwd=ROOT)
    for name in tracked.decode("utf-8").split("\0"):
        if not name:
            continue
        file = ROOT / name
        fence = ""
        for number, line in enumerate(file.read_text(encoding="utf-8").splitlines(), 1):
            marker = re.match(r"^\s*(`{3,}|~{3,})", line)
            if marker:
                delimiter = marker.group(1)
                if not fence:
                    fence = delimiter
                elif delimiter.startswith(fence):
                    fence = ""
                continue
            if fence:
                continue
            for match in LINK.finditer(line):
                url = urlsplit(match.group(1) or match.group(2))
                if url.scheme or url.netloc or not url.path:
                    continue
                path = unquote(url.path)
                target = (ROOT / path[1:] if path.startswith("/") else file.parent / path).resolve()
                if not target.is_relative_to(ROOT) or not target.exists():
                    yield f"{name}:{number}: 링크 대상을 찾을 수 없습니다: {path}"


def pr_errors():
    if os.getenv("GITHUB_EVENT_NAME") != "pull_request":
        return
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    body = re.sub(r"<!--.*?-->", "", event["pull_request"].get("body") or "", flags=re.S)
    sections = re.split(r"(?m)^##[ \t]+([^\r\n]+)[\r\n]*", body)
    notes = {key.strip(): value.strip() for key, value in zip(sections[1::2], sections[2::2])}
    for title in ("변경 내용", "확인 방법과 결과"):
        if not notes.get(title):
            yield f"PR의 '{title}' 항목에 내용을 적어 주세요."


if __name__ == "__main__":
    errors = [*documentation_errors(), *pr_errors()]
    if errors:
        sys.exit("\n".join(errors))
    print("저장소 문서와 적용 대상 PR 확인을 마쳤습니다.")
