"""Offline development comparison on two visually checked civilian manual pages.

Usage: python qualify-pdf-extraction.py /path/to/pinned-manual.pdf
Coordinates are PDF points from top left. Region methods receive the same
visually located bounds. This experiment does not identify tables automatically.
"""
from contextlib import closing
import hashlib
import json
import sys
from importlib.metadata import version
from pathlib import Path

import pdfplumber
import pypdfium2
from docling_parse.pdf_parser import DoclingPdfParser


# Key transcribed from rendered pages before scoring. Do not normalize case,
# punctuation, signs, decimal positions, unit symbols, or OCR confusables.
CHECKS = [
    (276, (314, 301, 588, 331), "heading", "11-11. Ohm’s Law."),
    (276, (314, 37, 588, 165), "negation", "do not lose their electrons quite as easily"),
    (276, (314, 407, 589, 494), "equation", "E = I x R"),
    (276, (314, 441, 588, 525), "symbols", "where E is volts, I is current in amperes, and R is resistance in ohms."),
    (276, (314, 516, 588, 553), "inverse equation", "To find amperage: I = E/R"),
    (291, (95, 432, 514, 453), "table title", "Table 12-1. Lead-Acid Vs Nickel-Cadmium Batteries."),
    (291, (95, 455, 514, 478), "column labels as printed", "Lead-Acid Nickel Cadium"),
    (291, (95, 501, 514, 524), "cells by battery type", "Number of cells 6 10"),
    (291, (95, 545, 514, 570), "capacity with rate", "A-hr capacity (5-A rate) 100 70"),
    (291, (95, 572, 514, 605), "signed temperature and current condition", "Cranking ability at -40°F minimum time, at 300-A rate 1.25 5.5"),
]


def ordered_lines(page, height, box):
    left, top, right, bottom = box
    lines = {}
    for cell in page.textline_cells:
        x = cell.rect.r_x0
        y = height - cell.rect.r_y0
        if left <= x < right and top <= y < bottom:
            lines.setdefault(round(y), []).append((x, cell.text))
    return " ".join(text for y in sorted(lines) for _, text in sorted(lines[y]))


def main(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != "8c9fd487d59c3cbaba6ccf5f2a741799ebc73e0d68200d1179478a010280cf4b":
        raise ValueError("Unexpected source edition")
    results = []
    extracted = []
    docling = DoclingPdfParser().load(path)
    with pdfplumber.open(path, pages=[276, 291]) as structured, pypdfium2.PdfDocument(path) as raw:
        for number, box, kind, expected in CHECKS:
            page = next(page for page in structured.pages if page.page_number == number)
            with closing(raw[number - 1]) as raw_page, closing(raw_page.get_textpage()) as layer:
                baseline = layer.get_text_bounded()
            texts = {
                "pdfium page text": baseline,
                "pdfplumber region": page.crop(box).extract_text(),
                "docling-parse ordered region": ordered_lines(docling.get_page(number), page.height, box),
            }
            normalized = {name: " ".join(text.split()) for name, text in texts.items()}
            extracted.append(normalized)
            matches = {name: expected in text for name, text in normalized.items()}
            results.append(dict(page=number, box=box, feature=kind, expected=expected, matches=matches,
                                disposition="EXTRACTION_MATCH_ONLY" if matches["pdfplumber region"] and matches["docling-parse ordered region"] else "QUARANTINE"))
    # Counterfactual checks must not match any extraction, even when every
    # individual token occurs elsewhere on that page.
    negative_controls = [
        (1, "do lose their electrons quite as easily"),
        (7, "Number of cells 10 6"),
        (8, "A-hr capacity (5-A rate) 70 100"),
        (9, "Cranking ability at 40°F minimum time, at 300-A rate 1.25 5.5"),
    ]
    for index, wrong in negative_controls:
        if any(wrong in text for text in extracted[index].values()):
            raise AssertionError(f"Accepted corrupted {CHECKS[index][2]}")
    print(json.dumps(dict(sourceSha256=digest, rejectedNegativeControls=len(negative_controls), versions={name: version(name) for name in
          ("pdfplumber", "pypdfium2", "docling-parse")}, checks=results), indent=2))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
