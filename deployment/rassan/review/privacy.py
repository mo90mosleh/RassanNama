"""Reject unexpected public files, endpoints, credentials, or fixture provenance."""
import json
import re
import sys
from pathlib import Path

root = Path(sys.argv[1])
allowed = {"index.html",".nojekyll","favicon.svg","favicon.ico","apple-touch-icon.png","FONT-LICENSE.txt",
           "APQC-ATTRIBUTION.txt","THIRD_PARTY_LICENSES.txt","review-data.json","review-okr.json",
           "rassan-en.png","review-transport.js"}
pattern = re.compile(rb"[\w-]+\.supabase\.co|sb_(?:secret|publishable)_[A-Za-z0-9_-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ|gsk_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{30,}|BEGIN .*PRIVATE KEY", re.I)
for entry in root.rglob("*"):
    if entry.is_dir():
        continue
    asset = entry.relative_to(root).parts[0] == "assets" and entry.suffix in {".js",".css",".woff2",".png",".jpg"}
    if not (asset or entry.relative_to(root).as_posix() in allowed) or pattern.search(entry.read_bytes()):
        raise SystemExit(f"Rejected public artifact: {entry.relative_to(root)}")
fixture = json.loads((root / "review-data.json").read_text())
source = json.loads((Path(__file__).resolve().parents[3] / "presentation/data/nama-demo.json").read_text())
for key in source.keys() | fixture.keys():
    if key not in {"organization","user","documents","references"} and source[key] != fixture[key]:
        raise SystemExit(f"Unexpected fixture collection: {key}")
assert fixture["documents"] == fixture["references"] == []
assert "connect-src 'self'" in (root / "index.html").read_text()
print("Public artifact and synthetic collection provenance checked")
