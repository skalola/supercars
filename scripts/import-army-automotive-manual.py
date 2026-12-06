"""Build the civilian theory corpus from the pinned TM 9-8000 reprint, in one offline pass."""
import argparse
import hashlib
import json
import re
import unicodedata
from pathlib import Path

import pypdfium2 as pdfium

DIGEST = "8c9fd487d59c3cbaba6ccf5f2a741799ebc73e0d68200d1179478a010280cf4b"
DEST = Path(__file__).resolve().parents[1] / "data/mechanic-manuals/tm-9-8000.json"
# PDF-page ranges from the printed table of contents. Omit armored/tracked equipment,
# legacy fuels, lighting modes, accessories and service procedures from the reference.
RANGES = [(32, 205), (207, 247), (267, 367), (420, 501), (536, 603),
          (626, 691), (715, 729)]
EXCLUDE = re.compile(r"\b(?:military|combat|missile|gun|tank vehicle|ordnance|armored|weapon|artillery|ammunition|battle|munition|tracked vehicle|personnel carrier|asbestos|refrigerant[- ]?12|freon|carbon tetrachloride|gasoline fumes|lead(?:ed)? gasoline|courtesy|copyright|reprinted|permission)\b", re.I)
HEADING = re.compile(r"^(\d{1,2}-\d{1,3})\.\s*([A-Z][^.!?]{2,100}?)(?:\s*\((?:[Ff]ig|[Ss]ee).*?\))?\.(?:\s+|$)")
SENTENCE = re.compile(r"(?<=[.!?])\s+(?=[A-Z(])")
SKIP = re.compile(r"\b(?:figure|illustrat\w*|table|chapter|shown|should|must|shall|never|warning|caution|remove|install|replace|repair|adjust the|disconnect|connect the|clean the|loosen|tighten|operate the|check the|test the|psi|volts?|degrees? [FC]|rpm|inches|specified|manufacturer recommends)\b|\d", re.I)


def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Unexpected source edition")
    pages = []
    rows = []
    seen = set()
    section = title = ""
    with pdfium.PdfDocument(path) as book:
        if len(book) != 780:
            raise ValueError("Incomplete edition")
        for page_number in range(1, len(book) + 1):
            page = book[page_number - 1]
            layer = page.get_textpage()
            try:
                lines = layer.get_text_bounded().splitlines()
            finally:
                layer.close()
                page.close()
            pages.append("\n".join(lines))
            if not any(lo <= page_number <= hi for lo, hi in RANGES):
                section = title = ""
                continue
            # Do not inherit a preceding chapter's heading across a chapter boundary.
            if any(re.fullmatch(r"CHAPTER\s+\d+", line.strip()) for line in lines[:7]):
                section = title = ""
            blocks = []
            block = []
            for line in lines:
                line = line.strip()
                if not line or line.startswith(("TM ", "TA", "Figure ", "Section ", "CHAPTER ", "PART ")) or line.isupper() or re.fullmatch(r"[\d()/ .-]+(?:blank\))?", line, re.I):
                    blocks.append(" ".join(block))
                    block = []
                    continue
                if re.match(r"^(?:\d+-\d+\.|[a-z]\.|\(\d+\))\s*", line):
                    blocks.append(" ".join(block))
                    block = []
                block.append(line)
            blocks.append(" ".join(block))
            for block in blocks:
                match = HEADING.match(block)
                if match:
                    section, title = match.groups()
                    block = block[match.end():]
                elif re.match(r"^\d+-\d+\.", block):
                    section = title = ""
                if not section or EXCLUDE.search(title + " " + block):
                    continue
                block = re.sub(r"^([a-z]\.|\(\d+\))\s*", "", block)
                block = re.sub(r"\s*\((?:[Ff]ig\.|[Ss]ee [Ff]ig).*?\)", "", block)
                # Keep adjacent complete sentences together. Isolated pronouns or a
                # quantity taken from an illustration are poor standalone evidence.
                block = "".join(" " if unicodedata.category(ch) == "Cc" else ch for ch in block)
                sentences = [s.strip() for s in SENTENCE.split(block)]
                for i, sentence in enumerate(sentences):
                    if not 35 <= len(sentence) <= 340 or not re.match(r"^[A-Z]", sentence):
                        continue
                    if re.match(r"^(?:It|This|These|They|Those|Its|Their|There|Such|For example|In this)\b", sentence):
                        continue
                    if not sentence.endswith(".") or SKIP.search(sentence):
                        continue
                    excerpt = sentence
                    for extra in sentences[i+1:i+3]:
                        if not extra.endswith(".") or SKIP.search(extra) or len(excerpt) + len(extra) > 520:
                            break
                        excerpt += " " + extra
                    if len(excerpt) < 55 or excerpt in seen:
                        continue
                    seen.add(excerpt)
                    rows.append([page_number, section, title.strip(), excerpt])
    return pages, rows


def archive(postgres_socket, port, pages):
    # Pass content through COPY rather than interpolating PDF text into SQL.
    import base64
    import csv
    import io
    import subprocess
    buff = io.StringIO()
    writer = csv.writer(buff, lineterminator="\n")
    for number, body in enumerate(pages, 1):
        writer.writerow([number, base64.b64encode(body.encode()).decode()])
    sql = """BEGIN;
SELECT pg_advisory_xact_lock(hashtext('tm-9-8000-c1-archive'));
CREATE TEMP TABLE manual_stage (page integer PRIMARY KEY, body text) ON COMMIT DROP;
COPY manual_stage FROM STDIN WITH (FORMAT csv);
""" + buff.getvalue() + "\\.\n" + """
INSERT INTO "MechanicKnowledgeSource"
(id,code,revision,name,"sourceType",url,license,"rightsReference","approvedUses",digest)
VALUES ('army-tm-9-8000-c1','army-tm-9-8000','1985-c1-1988','Principles of Automotive Vehicles',
'REFERENCE_ARCHIVE','https://www.radionerds.com/images/e/ea/TM_9-8000_PRINCIPLES_OF_AUTOMOTIVE_VEHICLES.pdf',
'US government work; inspect separately attributed material','U.S. Army 1985, Change 1 1988; USMC Power Trains TSP identifies this edition as public domain.',
ARRAY['INTERNAL_KNOWLEDGE_REVIEW'],'DIGEST')
ON CONFLICT (code,revision) DO NOTHING;
INSERT INTO "MechanicEducationalPrinciple" ("sourceId",key,principle,locator,statement,condition,limitation,"taskIds")
SELECT 'army-tm-9-8000-c1','page-' || page,'archival-page','PDF page ' || page,convert_from(decode(body,'base64'),'UTF8'),
'Historical edition','Internal source archive only',ARRAY[]::text[] FROM manual_stage
ON CONFLICT ("sourceId",key) DO NOTHING;
DO $$ BEGIN
IF (SELECT count(*) FROM "MechanicEducationalPrinciple" WHERE "sourceId"='army-tm-9-8000-c1') <> 780
OR EXISTS (SELECT 1 FROM manual_stage s LEFT JOIN "MechanicEducationalPrinciple" p
ON p."sourceId"='army-tm-9-8000-c1' AND p.key='page-' || s.page WHERE p.statement IS DISTINCT FROM convert_from(decode(s.body,'base64'),'UTF8'))
OR (SELECT digest FROM "MechanicKnowledgeSource" WHERE id='army-tm-9-8000-c1') IS DISTINCT FROM 'DIGEST'
THEN RAISE EXCEPTION 'Archive verification failed'; END IF;
END $$;
COMMIT;
""".replace("DIGEST", DIGEST)
    subprocess.run(["psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-h",
                    str(postgres_socket.resolve(strict=True)), "-p", str(port), "-d", "postgres"],
                   input=sql, text=True, check=True)
    print("Verified all 780 archived pages against the source.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--output", type=Path, default=DEST)
    parser.add_argument("--postgres-socket", type=Path, help="Archive complete page text on this local Unix socket")
    parser.add_argument("--port", type=int, default=5432)
    args = parser.parse_args()
    pages, rows = extract(args.pdf)
    if args.postgres_socket:
        archive(args.postgres_socket, args.port, pages)
    if not rows:
        raise ValueError("Empty extraction")
    # Atomic publication. A failed parse leaves the prior corpus intact.
    import tempfile
    with tempfile.NamedTemporaryFile("w", dir=args.output.parent, delete=False, encoding="utf8") as out:
        json.dump(rows, out, ensure_ascii=False, separators=(",", ":"))
        out.write("\n")
    Path(out.name).replace(args.output)
    print(f"Read 780 pages; indexed {len(rows)} passages in {len({r[1] for r in rows})} sections on {len({r[0] for r in rows})} pages.")
