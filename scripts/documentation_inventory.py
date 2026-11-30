"""Check literal API routes, schema coverage, and Markdown relative paths.
--write refreshes generated source indexes; no runtime certification.
"""
import argparse
from pathlib import Path
import re
from urllib.parse import unquote
ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
MARK = "\n## Catalogo gerado automaticamente\n"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--write", action="store_true")
args = parser.parse_args()
def read(p):
    return p.read_text(encoding="utf-8-sig")
def require(ok, msg):
    if not ok:
        raise SystemExit(msg)
def sync(p, manual, lines):
    result = manual.rstrip() + "\n" + MARK + "\n" + "\n".join(lines).rstrip() + "\n"
    if args.write:
        p.write_text(result, encoding="utf-8", newline="\n")
    else:
        require(read(p)==result, "Stale generated appendix: "+p.name)
routes={}
api=ROOT/"src/Perene.Api"
for f in sorted(api.rglob("*.cs")):
    if {"obj","bin"} & set(f.relative_to(api).parts):
        continue
    for i,line in enumerate(read(f).splitlines(),1):
        for method,path in re.findall(r'\.Map(Get|Post|Put|Patch|Delete)\(\s*"([^"]+)"',line):
            k=f"{method.upper()} {path}"
            require(k not in routes, "Duplicate route "+k)
            routes[k]=(f.relative_to(ROOT).as_posix(),i)
p=DOCS/"API_CONTRACT.md"
manual=read(p).split(MARK)[0]
documented=re.findall(r"^\|\s*((?:GET|POST|PUT|PATCH|DELETE) /[^|]+?)\s*\|",manual,re.M)
require(len(documented)==len(set(documented)) and set(documented)==set(routes),f"API coverage mismatch: missing={set(routes)-set(documented)} extra={set(documented)-set(routes)}")
lines=["MapGet/Post/Put/Patch/Delete literais; fallback excluido. Linhas referem-se ao checkout atual.","","| Rota | Fonte |","| --- | --- |"]
for k,(src,i) in sorted(routes.items()):
    lines.append(f"| {k} | [{src}:{i}](../{src}#L{i}) |")
sync(p,manual,lines)
migrations=sorted((ROOT/"db").glob("[0-9][0-9][0-9]_*.sql"))
require([int(f.name[:3]) for f in migrations]==list(range(1,26)),"Review schema version and migration sequence")
tables={}
views={}
for f in migrations:
    for i,line in enumerate(read(f).splitlines(),1):
        for n in re.findall(r"^\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([\w.]+)",line,re.I):
            require(n not in tables,"Review duplicate table "+n)
            tables[n]=(f.name,i)
        for n in re.findall(r"^\s*CREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+([\w.]+)",line,re.I):
            views[n]=(f.name,i)
        require(not re.search(r"^\s*(?:DROP\s+TABLE|ALTER\s+TABLE.*RENAME\s+TO)",line,re.I),f"Review destructive/rename DDL: {f.name}:{i}")
p=DOCS/"DATA_MODEL.md"
manual=read(p).split(MARK)[0]
section=manual.split("## Grupos e entidades",1)[1].split("## Relacoes principais",1)[0]
documented=re.findall(r"^\|\s*([a-z][a-z0-9_]*)\s*\|",section,re.M)
require(len(documented)==len(tables) and set(documented)==set(tables),f"Schema coverage mismatch: missing={set(tables)-set(documented)} extra={set(documented)-set(tables)}")
lines=["Definicoes CREATE TABLE/VIEW nas migrations; nao e introspeccao de banco ativo.","","| Objeto | Tipo | Migration |","| --- | --- | --- |"]
for kind,objects in (("table",tables),("view",views)):
    for name,(src,i) in sorted(objects.items()):
        lines.append(f"| {name} | {kind} | [{src}:{i}](../db/{src}#L{i}) |")
lines+=["","### Sequencia de migrations",""]
lines += [f"- [{f.name}](../db/{f.name})" for f in migrations]
sync(p,manual,lines)
docs=[ROOT/"README.md",*sorted(DOCS.glob("*.md")),ROOT/"contracts/README.md"]
index=read(DOCS/"README.md")
unindexed=[f.name for f in DOCS.glob("*.md") if f.name!="README.md" and f"({f.name})" not in index]
require(not unindexed,"Unindexed documents: "+", ".join(unindexed))
for f in docs:
    require(not re.search(r"\ufffd|\w\?+\w", "\n".join(
        line for line in read(f).splitlines() if not re.search(r"https?://|\?view=",line)
    )), "Possible damaged text encoding: "+f.name)
broken=[]
for f in docs:
    fence=None
    for i,line in enumerate(read(f).splitlines(),1):
        m=re.match(r"^\s*(\x60{3,}|~{3,})",line)
        if m:
            token=m.group(1)
            if fence is None:
                fence=token
            elif token[0]==fence[0] and len(token)>=len(fence):
                fence=None
            continue
        if fence is not None:
            continue
        for url in re.findall(r"\]\(([^)\s]+)\)",line):
            if re.match(r"^(?:https?://|mailto:|#)",url):
                continue
            target=unquote(url.split("#",1)[0])
            if target and not (f.parent/target).exists():
                broken.append(f"{f.name}:{i}: {target}")
    require(fence is None,"Unclosed fence: "+f.name)
require(not broken,"Broken relative paths:\n"+"\n".join(broken))
print(f"PASS: {len(routes)} literal routes; {len(tables)} CREATE TABLE; {len(views)} CREATE VIEW; {len(migrations)} migrations; {len(docs)} Markdown files (index, encoding, relative paths and fences)")
