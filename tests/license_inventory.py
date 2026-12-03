"""Audit locked first-party project dependencies and preserve distribution notices.
Usage: python tests/license_inventory.py [--write] [--nuget PATH]
Run after npm ci and locked .NET restore. No network or Docker required.
"""
import argparse
import base64
import hashlib
import collections
import json
import os
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
FRONT = ROOT / "frontend"
ALLOWED = {"MIT", "Apache-2.0", "ISC", "BSD-3-Clause", "PostgreSQL"}
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--write", action="store_true")
parser.add_argument("--nuget", type=Path, default=Path(os.environ.get("NUGET_PACKAGES", str(Path.home() / ".nuget" / "packages"))))
args = parser.parse_args()

def require(condition, message):
    if not condition:
        raise SystemExit(message)

def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))

def output(path, data):
    if args.write:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(data, encoding="utf-8", newline="\n")
    else:
        require(path.is_file() and path.read_text(encoding="utf-8") == data, f"Stale or missing: {path}; rerun with --write and review")

lock = read_json(FRONT / "package-lock.json")
manifest = read_json(FRONT / "package.json")
for key in ("dependencies", "devDependencies", "optionalDependencies"):
    require(lock["packages"][""].get(key, {}) == manifest.get(key, {}), f"Manifest mismatch: {key}")
npm = []
notices = ["PERENE - THIRD PARTY NOTICES", "Frontend runtime dependency closure (including packages tree-shaken from some builds).", "Copyright and license notices below are copied from the installed locked packages.", ""]
installed = 0
for path, p in sorted(lock["packages"].items()):
    if not path:
        continue
    name = path.rsplit("node_modules/", 1)[-1]
    lic = p.get("license")
    require(lic in ALLOWED, f"Unapproved npm license: {path}: {lic}")
    require(p.get("integrity"), f"Missing integrity: {path}")
    npm.append((path, p["version"], lic, "dev" if p.get("dev") else "runtime"))
    pkgdir = FRONT / path
    if (pkgdir / "package.json").is_file():
        m = read_json(pkgdir / "package.json")
        require(m.get("version") == p["version"] and m.get("license") == lic, f"Installed npm metadata mismatch: {path}")
        installed += 1
    else:
        require(p.get("optional") or p.get("devOptional"), f"Missing npm package: {path}")
    if not p.get("dev"):
        require(pkgdir.is_dir(), f"Missing runtime package: {path}")
        files = sorted(x for x in pkgdir.iterdir() if x.is_file() and x.name.lower().startswith(("license", "licence", "notice", "copying")))
        require(files, f"Missing runtime notices: {path}")
        notices += [f"===== {name} {p['version']} ({lic}) ====="]
        for f in files:
            notices += [f"--- {f.name} ---", f.read_text(encoding="utf-8-sig").rstrip(), ""]
nuget = {}
locks = sorted([p for d in ("src","tests") for p in (ROOT / d).rglob("packages.lock.json") if not {"obj","bin"} & set(p.relative_to(ROOT).parts)])
require(locks, "No NuGet lockfiles found")
for path in locks:
    for tfm, packages in read_json(path)["dependencies"].items():
        for name, p in packages.items():
            if p["type"] == "Project":
                continue
            version = p["resolved"]
            require(p.get("contentHash"), f"Missing NuGet hash: {name} {version}")
            pkg = args.nuget / name.lower() / version
            meta = ET.parse(pkg / (name.lower() + ".nuspec")).getroot().find("{*}metadata")
            lic = meta.find("{*}license")
            require(lic is not None and lic.get("type") == "expression" and lic.text in ALLOWED, f"Unapproved NuGet license: {name}")
            require(meta.findtext("{*}version") == version, f"NuGet version mismatch: {name}")
            require(read_json(pkg / ".nupkg.metadata")["contentHash"] == p["contentHash"], f"NuGet lock contentHash mismatch: {name}")
            archive = pkg / f"{name.lower()}.{version}.nupkg"
            raw_hash = base64.b64encode(hashlib.sha512(archive.read_bytes()).digest()).decode()
            require((pkg / (archive.name + ".sha512")).read_text().strip() == raw_hash, f"NuGet archive hash mismatch: {name}")
            key = (name, version, lic.text)
            nuget.setdefault(key, set()).add(path.parent.name + "/" + tfm)
            # Preserve the package-provided notices, including transitive third-party notices.
            for f in sorted(pkg.iterdir()):
                if f.is_file() and f.name.lower().startswith(("license","licence","notice","third-party-notices","copying")):
                    output(ROOT / "docs" / "licenses" / f"{name}-{version}-{f.name}", f.read_text(encoding="utf-8-sig"))
counts = collections.Counter(row[2] for row in npm)
runtime = sum(row[3] == "runtime" for row in npm)
lines = ["# Dependencias bloqueadas - inventario gerado", "", "Gerado por tests/license_inventory.py. Nao editar manualmente.", "",
         f"npm: {len(npm)} entradas ({runtime} runtime, {len(npm)-runtime} dev); " + ", ".join(f"{k}: {v}" for k,v in sorted(counts.items())) + ".",
         "", "Inclui variantes opcionais de plataforma. A lista e baseada no lockfile, nao no conteudo final do bundle.", "",
         "| Caminho npm | Versao | Licenca | Escopo |", "| --- | --- | --- | --- |"]
lines.extend(f"| {p} | {v} | {l} | {s} |" for p,v,l,s in npm)
lines += ["", f"NuGet: {len(nuget)} pacotes unicos em {len(locks)} lockfiles, metadados nuspec e hashes locais conferidos.", "",
          "| Pacote | Versao | Licenca | Projetos/TFM |", "| --- | --- | --- | --- |"]
lines.extend(f"| {n} | {v} | {l} | {', '.join(sorted(projects))} |" for (n,v,l),projects in sorted(nuget.items()))
output(ROOT / "docs" / "LOCKED_DEPENDENCIES.md", "\n".join(lines)+"\n")
npgsql = ROOT / "docs" / "licenses" / "Npgsql-10.0.0.txt"
require(npgsql.is_file(), "Missing Npgsql upstream license")
notices += ["===== Npgsql 10.0.0 (PostgreSQL) =====", npgsql.read_text(encoding="utf-8").rstrip(), "",
            "Source: https://github.com/npgsql/npgsql/blob/a18021849f244716d3b68eefd705677f131f9ace/LICENSE",
            "Runtime framework and container platform notices remain with their original distributions.", ""]
output(FRONT / "public" / "third-party-notices.txt", "\n".join(notices).rstrip()+"\n")
print(f"PASS: npm {len(npm)} ({installed} installed, {runtime} runtime), NuGet {len(nuget)} unique / {len(locks)} locks; notices {'written' if args.write else 'verified'}")
