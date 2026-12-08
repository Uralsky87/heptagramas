from collections import Counter
import json
from pathlib import Path
import random

ROOT = Path(__file__).resolve().parents[1]
FOLD = str.maketrans("àèéíïòóúü", "aeeiioouu", "·")


def build():
    words = {w.translate(FOLD) for w in (ROOT / "public/ca/mots-v1.txt").read_text(encoding="utf-8").splitlines()}
    counts = Counter(frozenset(word) for word in words)
    candidates = sorted("".join(sorted(mask)) for mask in counts if len(mask) == 7)
    rng = random.Random(20261208)
    rng.shuffle(candidates)
    pilot = json.loads((ROOT / "src/data/diaris-ca-v1.json").read_text(encoding="utf-8"))
    used = {frozenset([b["center"], *b["outer"]]) for b in pilot}
    catalog = []
    for mode, target in [("daily", 258), ("classic", 202)]:
        added = 0
        for letters in candidates:
            if frozenset(letters) in used:
                continue
            center = rng.choice(letters)
            outer = [c for c in letters if c != center]
            groups = [(frozenset([center] + [c for i, c in enumerate(outer) if mask & (1 << i)]), mask) for mask in range(64)]
            total = sum(counts[key] for key, _ in groups)
            if not (120 <= total <= 350 if mode == "daily" else 45 <= total <= 700):
                continue
            if any(sum(counts[key] for key, mask in groups if mask & (1 << i)) < 5 for i in range(6)):
                continue
            used.add(frozenset(letters))
            rng.shuffle(outer)
            added += 1
            catalog.append(dict(id=f"ca1-{mode}-{added:03}", center=center, outer=outer, solutionCount=total, mode=mode))
            if added == target:
                break
        if added != target:
            raise ValueError(f"Only {added} eligible boards for {mode}")
    rows = [json.dumps(board, ensure_ascii=False) for board in catalog]
    (ROOT / "src/data/puzzles-ca1.json").write_text("[\n  " + ",\n  ".join(rows) + "\n]\n", encoding="utf-8")


if __name__ == "__main__":
    build()
