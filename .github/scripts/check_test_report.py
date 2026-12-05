"""Check the JUnit report emitted by Node or Playwright."""

import sys
import xml.etree.ElementTree as ET


if __name__ == "__main__":
    report = ET.parse(sys.argv[1])
    cases = report.findall(".//testcase")
    # Node reports an empty test file itself as a successful test case.
    actual_cases = [case for case in cases if case.get("name") != case.get("file")]
    if not actual_cases:
        sys.exit("The test run reported zero test cases.")

    for case in cases:
        for status in ("skipped", "error", "failure"):
            if case.find(status) is not None:
                sys.exit(f"Test {status}: {case.get('name')}")
    print(f"Passed {len(actual_cases)} tests, with no skipped tests.")
