"""Build offline Catalan articles from a local cawiktionary pages-articles dump."""
import bz2
import gzip
import hashlib
import html
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

from buildCatalanBoards import ROOT, FOLD
from buildSpanishLexicon import bucket

DEST = ROOT / "public/ca/fitxes-1"
SECTION = re.compile(r"^==[ \t]*{{-ca-}}[ \t]*==[ \t]*$(.*?)(?=^==[^=]|\Z)", re.M | re.S)
HEADING = re.compile(r"^={3,5}\s*([^={}]+?)\s*={3,5}$")
FORM = re.compile(r"{{forma-[^|{}]+\|ca\|([^|{}]+)")
CATEGORIES = {"nom", "substantiu", "adjectiu", "verb", "adverbi", "preposició", "conjunció", "pronom", "determinant", "article", "interjecció", "numeral", "participi"}


def gloss(text):
    text = re.sub(r"<ref\b[^>]*(?:/>|>.*?</ref>)", "", text)
    text = re.sub(r"{{marca(?:-nocat)?\|ca\|([^{}]+)}}", lambda m: "(" + ", ".join(m[1].split("|")) + ")", text)
    text = re.sub(r"\[\[([^][|]+)(?:\|([^][|]+))?]]", lambda m: m[2] or m[1].split("#")[0], text)
    text = html.unescape(text.replace("'''", "").replace("''", "")).strip()
    if any(c in text for c in "{}<>[]") or not text:
        return None
    return text


def build(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != "84624e595c1afdfca86ad8ba4aa44ee5f8768e3cd99c1c265e9dbb13b9473f10":
        raise ValueError("This dictionary version requires the published dump (see FONTS.txt).")
    allowed = set((ROOT / "public/ca/mots-v1.txt").read_text(encoding="utf-8").splitlines())
    shards = [{} for _ in range(64)]
    with bz2.open(path) as source:
        for _, page in ET.iterparse(source):
            if not page.tag.endswith("}page"):
                continue
            word = page.findtext("{*}title")
            wiki = page.findtext(".//{*}text") or ""
            page.clear()
            if word not in allowed:
                continue
            section = SECTION.search(wiki)
            if not section:
                continue
            category = None
            groups = {}
            for line in section[1].splitlines():
                if line.startswith("==="):
                    heading = HEADING.match(line)
                    category = heading[1].strip() if heading else None
                if not category or category.lower() not in CATEGORIES or not line.startswith("# "):
                    continue
                form = FORM.search(line)
                sense = None if form else gloss(line[2:])
                if not form and not sense:
                    continue
                group = groups.setdefault(category, {"s": [], "l": [], "p": [word]})
                field, value = ("l", form[1]) if form else ("s", sense)
                if value not in group[field]:
                    group[field].append(value)
            if groups:
                key = word.translate(FOLD)
                shards[bucket(key)].setdefault(key, {})[word] = groups
    DEST.mkdir(exist_ok=True)
    for i, shard in enumerate(shards):
        raw = json.dumps(shard, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode()
        (DEST / f"fichas-{i}.json.gz").write_bytes(gzip.compress(raw, mtime=0))
    print(sum(map(len, shards)), "entrades catalanes")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
