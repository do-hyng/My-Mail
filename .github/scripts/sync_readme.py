"""Refresh the generated usage section without executing any project code."""

import argparse
import json
import os
import re
import stat
import sys
import tempfile
from pathlib import Path


START = "<!-- mm:usage:start -->"
END = "<!-- mm:usage:end -->"
MAX_BYTES = 1024 * 1024
PAGE_FILES = {"page.js", "page.jsx", "page.ts", "page.tsx"}
PAGE_LABELS = {"/": "홈", "/login": "로그인", "/signup": "회원가입"}
SCRIPT_LABELS = {
    "db:init": "MongoDB 컬렉션과 인덱스 준비",
    "dev": "로컬 개발 서버 시작",
    "build": "프로덕션 빌드",
    "start": "빌드한 앱 실행",
    "test": "서버 및 DB 초기화 테스트",
    "test:e2e": "브라우저 테스트",
}


def checked_stat(path):
    info = path.lstat()
    if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        raise ValueError("Repository input contains a symbolic link or reparse point.")
    return info


def read_text(path):
    if not stat.S_ISREG(checked_stat(path).st_mode):
        raise ValueError("Expected a regular repository file.")
    with path.open("rb") as stream:
        data = stream.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("Repository text file exceeds 1 MiB.")
    return data.decode("utf-8")


def page_routes(app):
    if not stat.S_ISDIR(checked_stat(app).st_mode):
        raise ValueError("Expected an app directory.")
    routes = set()
    pending = [(app, ())]
    count = 0
    while pending:
        folder, segments = pending.pop()
        with os.scandir(folder) as entries:
            for entry in entries:
                count += 1
                if count > 20_000:
                    raise ValueError("Too many app directory entries.")
                path = Path(entry.path)
                mode = checked_stat(path).st_mode
                name = entry.name
                if stat.S_ISREG(mode) and name in PAGE_FILES:
                    routes.add("/" + "/".join(segments))
                elif stat.S_ISDIR(mode):
                    # Groups do not alter the URL. Private folders, dynamic
                    # segments, parallel slots and intercepted routes are omitted.
                    if re.fullmatch(r"\([^()]+\)", name) and name not in {"(.)", "(..)", "(...)"}:
                        pending.append((path, segments))
                    elif not name.startswith("_") and re.fullmatch(r"[\w-][\w.-]*", name):
                        pending.append((path, (*segments, name)))
    return sorted(routes)


def usage(root):
    package = json.loads(read_text(root / "package.json"))
    if not isinstance(package, dict) or not isinstance(package.get("scripts", {}), dict):
        raise ValueError("Expected a package.json scripts object.")
    scripts = package.get("scripts", {})
    for name, command in scripts.items():
        if not re.fullmatch(r"[a-zA-Z0-9_@][a-zA-Z0-9:._@/-]{0,127}", name) or not isinstance(command, str):
            raise ValueError("Invalid npm script name or value.")

    pages = []
    for route in page_routes(root / "app"):
        label = PAGE_LABELS.get(route)
        pages.append(f"`{route}` ({label})" if label else f"`{route}`")
    lines = ["**화면 경로**", "", " · ".join(pages) or "등록된 화면이 없습니다.", "", "**실행 명령**", ""]
    if scripts:
        lines.extend(["| 명령 | 용도 |", "| --- | --- |"])
        for name in sorted(scripts):
            command = f"npm {name}" if name in {"start", "test"} else f"npm run {name}"
            lines.append(f"| `{command}` | {SCRIPT_LABELS.get(name, '프로젝트 스크립트')} |")
    else:
        lines.append("등록된 npm 스크립트가 없습니다.")
    return lines


def sync(root, check):
    if not stat.S_ISDIR(checked_stat(root).st_mode):
        raise ValueError("Expected a repository directory.")
    readme = root / "README.md"
    source = read_text(readme)
    lines = source.splitlines(keepends=True)
    starts = [i for i, line in enumerate(lines) if line.rstrip("\r\n") == START]
    ends = [i for i, line in enumerate(lines) if line.rstrip("\r\n") == END]
    if len(starts) != 1 or len(ends) != 1 or starts[0] >= ends[0]:
        raise ValueError(f"README.md needs one ordered pair of marker lines: {START} and {END}.")
    start, end = starts[0], ends[0]
    newline = "\r\n" if lines[start].endswith("\r\n") else "\n"
    content = newline.join(["", *usage(root), "", ""])
    updated = "".join(lines[:start + 1]) + content + "".join(lines[end:])
    if updated == source:
        return 0
    encoded = updated.encode("utf-8")
    if len(encoded) > MAX_BYTES:
        raise ValueError("Generated README.md exceeds 1 MiB.")
    if check:
        print("README.md usage is stale. Run .github/scripts/sync_readme.py to update it.", file=sys.stderr)
        return 1

    # Replace the directory entry atomically. A hard-linked README in a checkout
    # must never cause this writer to modify a file elsewhere.
    tmp = tempfile.NamedTemporaryFile(dir=root, delete=False)
    tmp_path = Path(tmp.name)
    try:
        with tmp:
            tmp.write(encoded)
        tmp_path.chmod(stat.S_IMODE(readme.stat().st_mode))
        tmp_path.replace(readme)
    finally:
        tmp_path.unlink(missing_ok=True)
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path.cwd())
    parser.add_argument("--check", action="store_true", help="report stale output without writing")
    args = parser.parse_args()
    try:
        sys.exit(sync(args.root, args.check))
    except (OSError, ValueError, RecursionError) as exc:
        parser.exit(2, f"sync_readme: {exc}\n")
