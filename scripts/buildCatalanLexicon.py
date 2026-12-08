"""Rebuild the bundled Catalan vocabulary from the Softcatalà v3.0.9 source tarball."""
from pathlib import Path
import gzip
import json
import re
import sys
import tarfile
import unicodedata


def build(archive):
    dest = Path(__file__).resolve().parents[1] / "public" / "ca"
    dest.mkdir(exist_ok=True)
    words = set()
    lemmas = {}
    with tarfile.open(archive, "r:gz") as source:
        root = source.getnames()[0].rstrip("/")
        if not root.endswith("e39645f"):
            raise ValueError("Expected the GitHub API source archive for v3.0.9 (e39645f)")
        data = source.extractfile(root + "/resultats/lt/diccionari.txt")
        for line in data:
            parts = line.decode("utf-8").split()
            if len(parts) != 3:
                continue
            surface, lemma, tag = parts
            if not tag.startswith(("NC", "AQ", "VMN", "VAN", "VSN", "RG", "SP", "CC", "CS", "P", "D", "I")):
                continue
            surface = unicodedata.normalize("NFC", surface)
            if len(surface.replace("·", "")) < 3 or not re.fullmatch(r"[a-zàèéíïòóúüç·]+", surface):
                continue
            if "·" in surface.replace("l·l", ""):
                continue
            words.add(surface)
            if surface != lemma and re.fullmatch(r"[a-zàèéíïòóúüç·]+", lemma):
                lemmas.setdefault(surface, set()).add(lemma)
        (dest / "LGPL-2.1.txt").write_bytes(source.extractfile(root + "/lgpl-2.1.txt").read())
    (dest / "mots-v1.txt").write_bytes(("\n".join(sorted(words)) + "\n").encode())
    forms = {w: sorted(roots & words) for w, roots in sorted(lemmas.items()) if roots & words}
    payload = json.dumps(forms, ensure_ascii=False, separators=(",", ":")).encode()
    (dest / "lemes-v1.json.gz").write_bytes(gzip.compress(payload, mtime=0))
    print(f"{len(words)} grafies, {len(forms)} formes amb lema")


if __name__ == "__main__":
    build(sys.argv[1])
