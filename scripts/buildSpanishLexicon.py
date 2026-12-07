"""Build the frozen Spanish dictionary from local Wiktextract and RLA-ES inputs."""
import argparse
from collections import Counter, defaultdict
from contextlib import ExitStack
import gzip
import hashlib
import json
from pathlib import Path
import random
import re
import tempfile
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT / "public/es/lexico-1"
POS = {"noun": "Sustantivo", "adj": "Adjetivo", "verb": "Verbo", "adv": "Adverbio",
       "pron": "Pronombre", "num": "Numeral", "intj": "Interjección", "conj": "Conjunción",
       "prep": "Preposición", "article": "Artículo", "participle": "Participio",
       "contraction": "Contracción", "particle": "Partícula"}
LETTERS = re.compile(r"[a-záéíóúüñ]{3,}")
FOLD = str.maketrans("áéíóúü", "aeiouu")
BUCKETS = 64
AFFIXES = {"prefix": "Prefijo", "suffix": "Sufijo", "infix": "Infijo"}


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def bucket(key):
    h = 0
    for c in key:
        h = (h * 31 + ord(c)) % BUCKETS
    return h


def mask(word):
    return sum(1 << (26 if c == "ñ" else ord(c) - 97) for c in set(word))


def packed(name, data):
    (PACKAGE / name).write_bytes(gzip.compress(data.encode(), compresslevel=7, mtime=0))


def check_file(path, digest):
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"La fuente {path} no coincide con la versión publicada")


def build(dump, reference):
    check_file(dump, "0a7a02456ecf34dd3419e0d5adf4f18da5531487dde31829d126afe86eade861")
    check_file(reference, "6975dddec3d5d2c676069537bc67b4b5f786c65c5d4cf6703a82acf779ac9ec1")
    PACKAGE.mkdir(parents=True, exist_ok=True)
    keys = set()
    bound_forms = defaultdict(list)
    with tempfile.TemporaryDirectory() as tmp:
        files = [Path(tmp) / str(i) for i in range(BUCKETS)]
        with ExitStack() as stack, gzip.open(dump, "rt", encoding="utf8") as entries:
            shards = [stack.enter_context(f.open("w", encoding="utf8")) for f in files]
            for line in entries:
                row = json.loads(line)
                pos = row.get("pos")
                if row.get("lang_code") != "es" or (pos not in POS and pos not in AFFIXES):
                    continue
                spelling = unicodedata.normalize("NFC", row["word"])
                bare = spelling.strip("-") if pos in AFFIXES else spelling
                if not LETTERS.fullmatch(bare) or (pos in AFFIXES and bare == spelling):
                    continue
                senses = []
                lemmas = set()
                for sense in row.get("senses", []):
                    tags = set(sense.get("tags", []))
                    if tags.intersection({"misspelling", "error", "no-gloss"}):
                        continue
                    for gloss in sense.get("glosses", []):
                        if gloss.strip() and gloss not in senses:
                            senses.append(gloss)
                    for form in sense.get("form_of", []):
                        lemma = form.get("word", "")
                        if LETTERS.fullmatch(lemma) and lemma != spelling:
                            lemmas.add(lemma)
                if senses:
                    key = bare.translate(FOLD)
                    if pos in AFFIXES:
                        bound_forms[bucket(key)].append((key, spelling, AFFIXES[pos], senses))
                        continue
                    shards[bucket(key)].write(compact([key, spelling, POS[pos], senses, sorted(lemmas), spelling]) + "\n")
                    if pos in {"noun", "adj", "participle"}:
                        for item in row.get("forms", []):
                            form = item.get("form", "")
                            tags = set(item.get("tags", []))
                            if form == spelling or not LETTERS.fullmatch(form) or not tags:
                                continue
                            if not tags <= {"plural", "singular", "feminine", "masculine"}:
                                continue
                            key = form.translate(FOLD)
                            shards[bucket(key)].write(compact([key, form, POS[pos], [], [spelling], spelling]) + "\n")
        for i, f in enumerate(files):
            records = {}
            for line in f.read_text(encoding="utf8").split("\n"):
                if not line:
                    continue
                key, word, pos, senses, lemmas, source = json.loads(line)
                group = records.setdefault(key, {}).setdefault(word, {}).setdefault(pos, {"s": [], "l": [], "p": []})
                group["s"].extend(s for s in senses if s not in group["s"])
                group["l"].extend(l for l in lemmas if l not in group["l"])
                if source not in group["p"]:
                    group["p"].append(source)
            keys.update(records)
            # Bound forms are reference material only; never introduce a playable key.
            for key, spelling, category, senses in bound_forms[i]:
                if key in records:
                    group = records[key].setdefault(spelling, {}).setdefault(category, {"s": [], "l": [], "p": [spelling]})
                    group["s"].extend(s for s in senses if s not in group["s"])
            packed(f"fichas-{i}.json.gz", compact(records))
    packed("palabras.txt.gz", "\n".join(sorted(keys)) + "\n")
    rla = {w.translate(FOLD) for line in reference.read_text(encoding="utf8").splitlines()
           if LETTERS.fullmatch(w := line.split("/")[0].strip())}
    old, played = build_catalog(keys)
    print({"jugables_con_ficha": len(keys), "altas": len(keys-old), "coincidencias_legacy": len(keys & old),
           "historicas_con_ficha": len(played & keys), "historicas": len(played),
           "coincidencias_con_entradas_base_RLA_ES": len(rla & keys), "entradas_base_RLA_ES": len(rla)})


def build_catalog(keys):
    old = set((ROOT / "public/wordlist_normalizado.txt").read_text(encoding="utf8").splitlines())
    old = {w for w in old if len(w) >= 3}
    histogram = Counter(mask(w) for w in keys)
    legacy_masks = defaultdict(set)
    for word in old:
        legacy_masks[mask(word)].add(word)
    catalog = json.loads((ROOT / "src/data/puzzles.json").read_text(encoding="utf8"))
    revisions = json.loads((ROOT / "src/data/dailyReplacements2027.json").read_text(encoding="utf8"))
    def subsets(bits, central):
        extra = bits ^ central
        sub = extra
        while True:
            yield sub | central
            if not sub: break
            sub = (sub - 1) & extra
    def counts(center, outer):
        bits = mask(center + "".join(outer))
        groups = [(m, histogram[m]) for m in subsets(bits, mask(center))]
        return sum(n for _, n in groups), min(sum(n for m,n in groups if m & mask(c)) for c in outer)
    played = set()
    for p in catalog + revisions:
        for m in subsets(mask(p["center"] + "".join(p["outer"])), mask(p["center"])):
            played.update(legacy_masks[m])
    modern = []
    seen = set()
    rng = random.Random(202612)
    for p in catalog:
        center, outer = p["center"], p["outer"]
        while True:
            n, low = counts(center, outer)
            sig = center, "".join(sorted(outer))
            letters = center + "".join(outer)
            valid_q = "q" not in letters or ("u" in letters and ("e" in letters or "i" in letters))
            if p["mode"] == "daily":
                in_range = 120 <= n <= 350 and low >= 5
            else:
                target = p["solutionCount"]
                in_range = 140 <= n <= 300 and (n < 150) == (target < 150) and abs(n - target) <= 15
            if in_range and valid_q and histogram[mask(letters)] and sig not in seen:
                break
            center = rng.choice("aeioubcdfghjlmnprstvz")
            outer = rng.sample(sorted(set("abcdefghijklmnñopqrstuvxyz") - {center, "k", "w"}), 6)
        seen.add(sig)
        modern.append({**p, "id": "es1-" + p["id"], "center": center, "outer": outer,
                       "title": re.sub(r": \d+ palabras$", f": {n} palabras", p["title"]), "solutionCount": n})
    (ROOT / "src/data/puzzles-es1.json").write_text(compact(modern)+"\n", encoding="utf8")
    return old, played


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("wiktextract_gz", type=Path)
    args.add_argument("rla_dic", type=Path)
    sources = args.parse_args()
    build(sources.wiktextract_gz, sources.rla_dic)
