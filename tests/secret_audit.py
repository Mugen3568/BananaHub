"""Best-effort secret scan of tracked files and each reachable Git blob, including nested ZIPs."""
from pathlib import Path
import io, re, subprocess, zipfile, sys
ROOT=Path(__file__).resolve().parents[1]
def git(*args): return subprocess.check_output(["git","-C",str(ROOT),*args])
patterns= [
 re.compile(rb"gh[pousr]_[A-Za-z0-9]{25,}"),
 re.compile(rb"github_pat_[A-Za-z0-9_]{25,}"),
 re.compile(rb"sk-[A-Za-z0-9_-]{25,}"),
 re.compile(rb"AKIA[0-9A-Z]{16}"),
 re.compile(rb"AIza[0-9A-Za-z_-]{35}"),
 re.compile(rb"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
 re.compile(rb"(?i)(?:api[_-]?key|access[_-]?token|client[_-]?secret|password)\s*[:=]\s*['\x22][A-Za-z0-9_+/=-]{20,}['\x22]"),
]
path_re=re.compile(r"(^|/)(\.env(?:\.[^/]+)?|\.npmrc|\.pypirc|credentials[^/]*\.json|secrets\.json|secrets/|[^/]+\.(?:pem|key|p12|pfx|jks|keystore))$",re.I)
allow={".env.example",".env.template"}
issues=set()
def scan(path, data, depth=0):
 if (path_re.search(path) or re.search(r"(^|[/!])secrets/",path,re.I)) and Path(path).name not in allow: issues.add((path,"sensitive path"))
 if any(p.search(data) for p in patterns): issues.add((path,"possible secret signature"))
 if depth<3 and data.startswith(b"PK\x03\x04"):
  try:
   with zipfile.ZipFile(io.BytesIO(data)) as z:
    for item in z.infolist():
     if not item.is_dir() and item.file_size<20_000_000: scan(path+"!/"+item.filename,z.read(item),depth+1)
  except (OSError,zipfile.BadZipFile): pass
objects=git("rev-list","--objects","--all").decode().splitlines()
count=0
for line in objects:
 sha,_,path=line.partition(" ")
 if path and git("cat-file","-t",sha).strip()==b"blob":
  scan(path,git("cat-file","blob",sha));count+=1
for file in git("ls-files","-z").decode().split("\0"):
 if file and (ROOT/file).is_file() and file!="tests/secret_audit.py":
  scan(file,(ROOT/file).read_bytes())
# Scanner itself contains signatures as patterns only; report paths, never values.
for path,kind in sorted(issues): print(f"{kind}: {path}")
print(f"Checked {count} historical blobs and tracked working-tree files.")
sys.exit(bool(issues))
