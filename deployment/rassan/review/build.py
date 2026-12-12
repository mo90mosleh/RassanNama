"""Build the isolated Pages artifact from a clean product build."""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

here = Path(__file__).resolve().parent
product = here.parents[2] / "presentation"
destination = Path(sys.argv[1]).resolve()
if destination.exists():
    raise SystemExit("Use a new output directory to avoid stale artifacts")
temp = tempfile.TemporaryDirectory()
root = Path(temp.name)
shutil.copytree(product, root / "presentation", ignore=shutil.ignore_patterns("node_modules", "dist", "pages", "test-results", "playwright-report"))
(root / "presentation/node_modules").symlink_to(product / "node_modules", target_is_directory=True)
shutil.copytree(here.parent, root / "deployment/rassan", ignore=shutil.ignore_patterns("node_modules"))
product = root / "presentation"
config_file = product / "pages-config.json"
config_file.write_text(json.dumps({**json.loads(config_file.read_text()), "syntheticFixtures": True, "sessionStorageKey": "rassan-isolated-review-v102"}))
subprocess.run(["npm", "run", "build"], cwd=product, check=True)
out = product / "pages"
snapshot = json.loads((product / "data/nama-demo.json").read_text())
snapshot["organization"].update(name="راسان", display_name="راسان · محیط آزمایشی", logo_data_url="./rassan-en.png")
for key in ("references", "documents"):
    snapshot[key] = []
snapshot["user"] = {"name": "بازبین آزمایشی", "role": "VIEWER", "email": ""}
(out / "review-data.json").write_text(json.dumps(snapshot, ensure_ascii=False))
shutil.copyfile(product / "data/nama-okr.json", out / "review-okr.json")
shutil.copyfile(here / "transport.js", out / "review-transport.js")
index = out / "index.html"
policy = ("default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
          "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'none'; "
          "form-action 'none'; base-uri 'none'; object-src 'none'")
index.write_text(index.read_text().replace("<head>", f'<head><meta http-equiv="Content-Security-Policy" content="{policy}">')
                 .replace("</title>", " · بازبینی آزمایشی راسان</title>")
                 .replace('<div id="app">', '<script src="./review-transport.js"></script><div id="app">'))

shutil.copytree(out, destination)
