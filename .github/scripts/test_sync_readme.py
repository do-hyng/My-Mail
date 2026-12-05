import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


CLI = Path(__file__).with_name("sync_readme.py").resolve()
START, END = b"<!-- mm:usage:start -->", b"<!-- mm:usage:end -->"


class ReadmeSyncTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / "repo"
        self.root.mkdir()
        self.readme = self.root / "README.md"
        self.prefix = "\ufeff# 설명  \r\n직접 작성한 사용법\r\n\r\n".encode() + START + b"\r\n"
        self.suffix = END + "\r\n\n마지막 줄.  ".encode()
        self.readme.write_bytes(self.prefix + b"old\r\n" + self.suffix)
        (self.root / "app").mkdir()
        self.package({"dev": "next dev"})

    def package(self, scripts):
        (self.root / "package.json").write_text(json.dumps({"scripts": scripts}), encoding="utf-8")

    def page(self, name):
        path = self.root / "app" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("arbitrary page contents", encoding="utf-8")
        return path

    def cli(self, *args):
        return subprocess.run(
            [sys.executable, "-B", str(CLI), "--root", str(self.root), *args],
            capture_output=True, text=True, encoding="utf-8", timeout=10,
        )

    def test_check_and_write_preserve_manual_bytes_and_skip_noop_writes(self):
        original = self.readme.read_bytes()
        self.assertEqual(self.cli("--check").returncode, 1)
        self.assertEqual(self.readme.read_bytes(), original)
        self.assertEqual(self.cli().returncode, 0)
        refreshed = self.readme.read_bytes()
        self.assertTrue(refreshed.startswith(self.prefix))
        self.assertTrue(refreshed.endswith(self.suffix))
        generated = refreshed[len(self.prefix):-len(self.suffix)]
        self.assertNotIn(b"\n", generated.replace(b"\r\n", b""))
        os.utime(self.readme, (1_700_000_000, 1_700_000_000))
        stamp = self.readme.stat().st_mtime_ns
        for args in [("--check",), ()]:
            result = self.cli(*args)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(self.readme.stat().st_mtime_ns, stamp)

    def test_routes_and_scripts_follow_the_checkout(self):
        self.page("page.js")
        signup = self.page("(auth.v2)/signup/page.tsx")
        self.page("(.)draft/page.jsx")
        self.page("messages/[id]/page.tsx")
        self.page("account/@dialog/page.tsx")
        self.page("_private/page.js")
        self.page("api/search/route.js")
        self.page("private`route/page.jsx")
        secret_command = "internal command body that must not appear"
        self.package({"dev": secret_command, "test": "node --test"})
        self.assertEqual(self.cli().returncode, 0)
        text = self.readme.read_text(encoding="utf-8")
        self.assertIn("`/` (홈)", text)
        self.assertIn("`/signup` (회원가입)", text)
        self.assertIn("`npm test`", text)
        for excluded in ["auth", "draft", "messages", "dialog", "private", "api/search", secret_command]:
            self.assertNotIn(excluded, text)
        signup.unlink()
        self.page("account/settings/page.jsx")
        self.package({"mail:verify": "node verify.mjs"})
        self.assertEqual(self.cli("--check").returncode, 1)
        self.assertEqual(self.cli().returncode, 0)
        text = self.readme.read_text(encoding="utf-8")
        self.assertIn("`/account/settings`", text)
        self.assertIn("`npm run mail:verify`", text)
        for old in ["/signup", "npm test", "npm run dev"]:
            self.assertNotIn(old, text)

    def test_marker_errors_preserve_source(self):
        for bad in [b"missing\n", START + b"\n", END + b"\n" + START,
                    START + b"\n" + START + b"\n" + END]:
            with self.subTest(bad=bad):
                self.readme.write_bytes(bad)
                result = self.cli()
                self.assertEqual(result.returncode, 2)
                self.assertIn("marker", result.stderr)
                self.assertEqual(self.readme.read_bytes(), bad)

    def test_rejects_script_names_with_shell_or_markdown_syntax(self):
        original = self.readme.read_bytes()
        self.package({"ok` | extra column": "node test"})
        result = self.cli()
        self.assertEqual(result.returncode, 2)
        self.assertIn("npm script", result.stderr)
        self.assertEqual(self.readme.read_bytes(), original)

    def test_rejects_route_directory_link_to_outside_checkout(self):
        outside = self.root.parent / "outside"
        outside.mkdir()
        (outside / "page.tsx").touch()
        link = self.root / "app" / "mail"
        if os.name == "nt":
            # Windows directory junctions require no developer privileges.
            import _winapi
            _winapi.CreateJunction(str(outside), str(link))
        else:
            link.symlink_to(outside, target_is_directory=True)
        before = self.readme.read_bytes()
        result = self.cli()
        self.assertEqual(result.returncode, 2)
        self.assertIn("link", result.stderr)
        self.assertEqual(self.readme.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
