#!/usr/bin/env python3
"""Check the words on screen against the essay they come from.

    node render.mjs trace 07                      # writes out/trace/07-*.json
    python3 check_copy.py <folder of essay texts>

Flags words that are not in the essay, lines that leave before they can be read,
lines that sit on top of each other, and lines that run past the margin.
"""

import glob
import json
import os
import re
import sys

RIGHT_EDGE = 1000  # design units, on a page 1080 wide
READ_PER_WORD, READ_START = 0.24, 0.5  # seconds


def norm(s):
    s = s.lower().replace("’", "'").replace("‘", "'").replace("ß", "ss")
    return re.sub(r"[^a-z0-9'&.]+", " ", s).replace(". ", " ").strip(" .")


def words_of(s):
    return [w.strip(".'") for w in re.findall(r"[a-z0-9'&.]+", norm(s))]


def check_words(line, source, known):
    """Notes on one line: words he did not write, and lines that go too soon."""
    words, notes = words_of(line["text"]), []
    new = [w for w in words if w and w not in known]
    if new:
        notes.append("not in essay: " + ", ".join(new))
    if line["kind"] == "say" and line.get("out"):
        if line["out"] - line["at"] < READ_PER_WORD * len(words) + READ_START:
            notes.append("short hold")
    return ("=" if norm(line["text"]) in source else "~"), notes


def check_layout(copy):
    """Lines that collide or run too wide."""
    lines, notes = [c for c in copy if c.get("box")], []
    for i, p in enumerate(lines):
        x, y, w, h = p["box"]
        if x + w > RIGHT_EDGE:
            notes.append(f"too wide ({x + w}): {p['text']}")
        for q in lines[i + 1 :]:
            start = max(p["at"], q["at"])
            end = min(p.get("out") or 30, q.get("out") or 30)
            x2, y2, w2, h2 = q["box"]
            touching = x < x2 + w2 and x2 < x + w and y < y2 + h2 - 6 and y2 < y + h - 6
            if end - start > 0.05 and touching:
                notes.append(f"overlap at {start:.1f}s: {p['text']} / {q['text']}")
    return notes


def main(essays):
    here, flagged = os.path.dirname(os.path.abspath(__file__)), 0
    for path in sorted(glob.glob(f"{here}/out/trace/*.json")):
        video = json.load(open(path))
        source = norm(open(f"{essays}/{video['essay']}.txt").read())
        known = set(words_of(source)) | set(re.findall(r"[a-z0-9'&.]+", source))
        print(f"\n{video['id']}  |  {video['title']}")
        for line in video["copy"]:
            if re.fullmatch(r"[\d.,:%x+\s]+", line["text"]):
                continue  # counters
            mark, notes = check_words(line, source, known)
            flagged += len(notes)
            print(
                f"  {line['at']:5.1f}s {mark} {line['kind']:5} {line['text']}" + "".join(f"   <<< {n}" for n in notes)
            )
        for note in check_layout(video["copy"]):
            flagged += 1
            print("  !!", note)
    print("\nflagged:", flagged)


if __name__ == "__main__":
    main(sys.argv[1])
