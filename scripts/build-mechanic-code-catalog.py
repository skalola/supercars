"""Build the checked-in diagnostic indexes. Use Python 3 and PyYAML 6.0.3."""
import json
import re
from collections import defaultdict
from pathlib import Path
from urllib.request import urlopen

import yaml

OBDEX_REV = "9ba1ffa095f3140d9e21b985b322ddea3134bb60"
MAKE_REV = "04c43d72e7db7197658b6f72fe582c5076d9eee8"
CODE = re.compile(r"[PBCU][0-3][0-9A-F]{3}\Z")
GENERIC_FILES = ("B0", "C0", "P0", "P2", "P3", "U0")
MAKE_FILES = """
acura audi bmw buick cadillac chevy chrysler dodge ford geo gmc honda infiniti
jaguar jeep kia lexus lincoln mazda mercedes mercury mitsubishi nissan oldsmobile
plymouth pontiac saturn subaru suzuki toyota volkswagen
""".split()
MAKE_ALIASES = {"chevy": "chevrolet", "mercedes": "mercedes-benz"}
PLACEHOLDER = re.compile(r"\b(?:reserved|unassigned|not (?:used|defined|assigned)|manufacturer controlled)\b", re.I)
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "mechanic-codes"


def source(repo, revision, path, limit):
    url = f"https://raw.githubusercontent.com/{repo}/{revision}/{path}"
    with urlopen(url, timeout=45) as response:
        content = response.read(limit + 1)
    if len(content) > limit:
        raise ValueError(f"Unexpected size for {path}")
    return content.decode("utf-8-sig")


def add(rows, code, title):
    if not isinstance(code, str) or not CODE.fullmatch(code) or not isinstance(title, str):
        return
    title = " ".join(title.split())
    if 4 <= len(title) <= 180 and not PLACEHOLDER.search(title):
        rows[code][title.casefold()] = title


def unambiguous(rows):
    return {code: next(iter(titles.values())) for code, titles in sorted(rows.items()) if len(titles) == 1}


def write(name, data):
    (OUTPUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def main():
    generic = defaultdict(dict)
    for prefix in GENERIC_FILES:
        entries = yaml.load(source(
            "foerbsnavi/OBDex", OBDEX_REV, f"data/generic/{prefix}xxx_enriched.yaml", 15_000_000,
        ), Loader=getattr(yaml, "CSafeLoader", yaml.SafeLoader))
        for entry in entries:
            add(generic, entry.get("code"), (entry.get("title") or {}).get("en"))
    generic = unambiguous(generic)
    # The same base code names different wheel positions in OEM service data.
    # GM bulletin 19-NA-225 is one counterexample to the OBDex heading.
    if "C0035" in generic:
        generic["C0035"] = "Wheel speed sensor circuit (verify wheel position in the module reference)"
    makers = {}
    for make in MAKE_FILES:
        text = source("Wal33D/dtc-database", MAKE_REV, f"data/source-data/{make}_codes.txt", 60_000)
        rows = defaultdict(dict)
        for line in text.splitlines():
            code, _, title = line.partition(" - ")
            add(rows, code.strip(), title)
        makers[MAKE_ALIASES.get(make, make)] = unambiguous(rows)
    makers = {make: rows for make, rows in sorted(makers.items()) if rows}
    if len(generic) < 5000 or len(makers) < 25:
        raise ValueError("The source catalogs did not contain the expected minimum coverage")
    write("generic.json", generic)
    write("manufacturer.json", makers)
    license_text = source("Wal33D/dtc-database", MAKE_REV, "LICENSE", 5000)
    (OUTPUT / "LICENSE-manufacturer.txt").write_text(license_text, encoding="utf-8")
    print(f"{len(generic)} generic definitions; {sum(map(len, makers.values()))} make-specific entries across {len(makers)} makes")


if __name__ == "__main__":
    main()
