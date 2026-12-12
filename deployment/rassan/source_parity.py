"""List every source path and deployment addition by exact Git entry comparison."""
import argparse
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--unchanged", action="store_true")
args = parser.parse_args()
baseline = "de3de0eafa2a68ff770123458b2bfa9dc3375594"
checkpoint = "46333296315e228ba0958c2f44e106d3f7152ae8"

def tree(ref):
    raw = subprocess.check_output(["git","ls-tree","-rz",ref])
    return {path.decode():entry for line in raw.split(b"\0") if line for entry,path in [line.split(b"\t",1)]}

# The destination checkpoint is the same tree and is available in destination-only clones.
expected_tree = "d910412932ed5b67983cee5ccef76f1f256634b8"
if subprocess.check_output(["git","rev-parse",checkpoint+"^{tree}"],text=True).strip() != expected_tree:
    raise SystemExit("Checkpoint tree mismatch")
a, b = tree(checkpoint), tree("HEAD")
result = subprocess.run(["git","cat-file","-e",baseline+"^{tree}"],capture_output=True)
if result.returncode == 0 and a != tree(baseline):
    raise SystemExit("Baseline tree mismatch")
counts = {}
for path in sorted(a.keys() | b.keys()):
    status = "added" if path not in a else "removed" if path not in b else "unchanged" if a[path]==b[path] else "modified"
    counts[status] = counts.get(status,0) + 1
    if status != "unchanged" or args.unchanged:
        print(status,path,sep="\t")
print(counts)
