#!/usr/bin/env python3
"""Download, unpack and inspect a Tableau Public workbook. Prints JSON on stdout.
Only .hyper files (tableauhyperapi) and Excel files (openpyxl) need a package.

Replaces the tableau-public MCP tools download_workbook_twbx, unpack_twbx, get_twbx_data_profile and
get_twbx_workbook_structure (https://github.com/wjsutton/tableau-public-mcp), so the data phase of a remake
needs no MCP server. No login is needed.

  python3 tools/twbx.py download  <workbook> --out <dir>             -> <dir>/<workbook>.twbx
  python3 tools/twbx.py unpack    <file.twbx> --out <dir>            -> files, main_twb_path
  python3 tools/twbx.py profile   <unpacked dir>                     -> columns of every data file
  python3 tools/twbx.py structure <file.twb> [--fields]              -> data sources, sheets, dashboards, calcs
  python3 tools/twbx.py all       <workbook> --out <dir>             -> the four above in one go

<workbook> is a Tableau Public URL (.../viz/<workbook>/<view>) or the workbook name in it.
Exit 1 with {"success": false, "error": ...} on failure. Diagnostics go to stderr.
"""
import argparse
import csv
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

HOST = "https://public.tableau.com"
INTERNAL = (".twb", ".tds", ".tms", ".trex")  # a workbook's own files, which hold no data
UA = {"User-Agent": "tableau-data-apps-harness", "Accept": "*/*"}


class Fail(Exception):
    pass


def get(url, timeout=120):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        raise Fail(f"{e.code} from {url}")
    except OSError as e:
        raise Fail(f"{e} ({url})")


def workbook_name(target):
    m = re.search(r"/(?:viz|views)/([^/?#]+)", target)
    name = urllib.parse.unquote(m.group(1)) if m else target
    if not re.fullmatch(r"[^\\/:?#\s]+", name) or name.startswith("."):
        raise Fail(f"not a Tableau Public workbook: {target}")
    return name


def download(target, out):
    workbook = workbook_name(target)
    quoted = urllib.parse.quote(workbook)
    details = json.loads(get(f"{HOST}/profile/api/single_workbook/{quoted}", 60))
    if not details.get("allowDataAccess"):
        raise Fail(f"{workbook}: the author has disabled data downloads (allowDataAccess is false)")
    data = get(f"{HOST}/workbooks/{quoted}.twb")
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    path = out / f"{workbook}.twbx"
    path.write_bytes(data)
    profile_name, view = details.get("authorProfileName"), (details.get("defaultViewRepoUrl") or "").replace("/sheets/", "/")
    url = f"{HOST}/app/profile/{profile_name}/viz/{view}" if profile_name and view else None
    return {
        "success": True, "file_path": str(path), "size_bytes": len(data),
        "title": details.get("title") or workbook, "author": details.get("authorDisplayName"),
        "author_profile": details.get("authorProfileName"), "url": url,
        "description": details.get("description"),
        "views": details.get("viewCount"), "default_view": details.get("defaultViewRepoUrl"),
    }


def kind(name):
    ext = Path(name).suffix.lower()
    if ext in (".twb",): return "twb"
    if ext in (".hyper", ".tde", ".csv", ".tsv", ".txt", ".xlsx", ".xls", ".json"): return "data"
    if ext in (".png", ".jpg", ".jpeg", ".gif", ".svg", ".bmp"): return "image"
    return "other"


def unpack(file, out):
    file = Path(file)
    if not file.is_file():
        raise Fail(f"not found: {file}")
    out = Path(out)
    try:
        with zipfile.ZipFile(file) as z:
            z.extractall(out)  # zipfile strips absolute paths and ".." from member names
            names = [i for i in z.infolist() if not i.is_dir()]
    except zipfile.BadZipFile:
        # Older downloads can be a plain .twb.
        out.mkdir(parents=True, exist_ok=True)
        (out / (file.stem + ".twb")).write_bytes(file.read_bytes())
        names = []
    files = [{"path": i.filename, "size": i.file_size, "category": kind(i.filename)} for i in names]
    twbs = sorted((f["path"] for f in files if f["category"] == "twb"), key=lambda p: p.count("/"))
    if not twbs and (out / (file.stem + ".twb")).exists():
        twbs = [file.stem + ".twb"]
    return {
        "success": True, "extraction_path": str(out),
        "main_twb_path": str(out / twbs[0]) if twbs else None,
        "files": files,
    }


def profile_hyper(path):
    try:
        from tableauhyperapi import HyperProcess, Telemetry, Connection
    except ImportError:
        return {"note": "tableauhyperapi is not installed (pip install tableauhyperapi); .hyper not read"}
    out = {"tables": []}
    with HyperProcess(Telemetry.DO_NOT_SEND_USAGE_DATA_TO_TABLEAU, parameters={"log_config": ""}) as hp:
        with Connection(hp.endpoint, str(path)) as c:
            for schema in c.catalog.get_schema_names():
                for t in c.catalog.get_table_names(schema):
                    d = c.catalog.get_table_definition(t)
                    rows = c.execute_scalar_query(f"SELECT COUNT(*) FROM {t}")
                    out["tables"].append({
                        "name": str(t), "rows": rows,
                        "columns": [{"name": str(col.name.unescaped), "type": str(col.type)} for col in d.columns],
                    })
    return out


def profile_text(path):
    """The delimiter is the one that splits the header into the most columns."""
    def header(mark):
        with open(path, newline="", encoding="utf-8-sig") as h:
            return next(csv.reader(h, delimiter=mark), [])
    columns, mark = max(((header(m), m) for m in ",\t;|"), key=lambda found: len(found[0]))
    return {"columns": columns, "delimiter": mark}


def profile(folder):
    folder = Path(folder)
    if not folder.is_dir():
        raise Fail(f"not a directory: {folder}")
    res = {"success": True, "extraction_path": str(folder), "csv": [], "excel": [], "json": [],
           "hyper": [], "unsupported": [], "images": []}
    for f in sorted(p for p in folder.rglob("*") if p.is_file()):
        ext = f.suffix.lower()
        rel = str(f.relative_to(folder))
        try:
            if ext in (".csv", ".tsv", ".txt"):
                found = profile_text(f)
                if ext == ".txt" and len(found["columns"]) < 2:
                    res["unsupported"].append({"file": rel, "reason": "text with one column: a note, or data with an unusual delimiter"})
                else:
                    res["csv"].append({"file": rel, **found})
            elif ext == ".json":
                d = json.loads(f.read_text(encoding="utf-8-sig"))
                keys = list(d[0].keys()) if isinstance(d, list) and d and isinstance(d[0], dict) else (
                    list(d.keys()) if isinstance(d, dict) else [])
                res["json"].append({"file": rel, "structure": "array" if isinstance(d, list) else "object", "keys": keys})
            elif ext in (".xlsx", ".xls"):
                try:
                    import openpyxl
                    wb = openpyxl.load_workbook(f, read_only=True)
                    res["excel"].append({"file": rel, "sheets": [
                        {"name": s.title, "columns": [str(c) for c in next(s.iter_rows(values_only=True), [])]}
                        for s in wb.worksheets]})
                except ImportError:
                    res["unsupported"].append({"file": rel, "reason": "openpyxl is not installed"})
            elif ext == ".hyper":
                res["hyper"].append({"file": rel, **profile_hyper(f)})
            elif ext == ".tde":
                res["unsupported"].append({"file": rel, "reason": "legacy .tde needs the Tableau SDK"})
            elif kind(f.name) == "image":
                res["images"].append({"file": rel, "bytes": f.stat().st_size})
            elif ext not in INTERNAL:
                res["unsupported"].append({"file": rel, "reason": f"no reader for {ext or 'a file with no extension'}; it may hold data"})
        except Exception as e:  # one bad file must not hide the rest
            res["unsupported"].append({"file": rel, "reason": f"{type(e).__name__}: {e}"})
    return res


def strip_ns(root):
    for e in root.iter():
        e.tag = e.tag.split("}")[-1]
    return root


CAPTIONS = {}


def field(ref):
    """A readable field name from a shelf field such as 'none:Calculation_123:nk' or 'yr:Date:ok'."""
    ref = re.sub(r":(nk|ok|qk|fk)$", "", ref)
    ref = re.sub(r"^(?:none|sum|avg|usr|attr|tmn|tyr|yr|qr|mn|md|cnt|cntd|min|max|mdy|pcto|win):", "", ref)
    return CAPTIONS.get(ref, ref)


def readable(formula):
    """The formula with captions in place of internal names such as [Calculation_123]."""
    return re.sub(r"\[([^\]]+)\]", lambda m: f"[{CAPTIONS.get(m.group(1), m.group(1))}]", formula)


def shelf(text):
    """Field names on a rows/cols shelf: the last [bracket] of each [datasource].[field] reference."""
    return [field(f) for f in re.findall(r"\[[^\]]+\]\.\[([^\]]+)\]", text or "")]


def structure(twb_path, with_fields=False):
    p = Path(twb_path)
    if not p.is_file() or p.suffix.lower() != ".twb":
        raise Fail(f"need a .twb file: {twb_path}")
    root = strip_ns(ET.fromstring(p.read_bytes().lstrip(b"\xef\xbb\xbf")))
    sources, params, calcs = [], [], []
    CAPTIONS.clear()
    for c in root.iter("column"):
        n = (c.get("name") or "").strip("[]")
        if n and c.get("caption"):
            CAPTIONS[n] = c.get("caption")
    for ds in root.findall("./datasources/datasource"):
        name = ds.get("name", "")
        if name == "Parameters":
            for c in ds.findall("column"):
                params.append({"name": c.get("caption") or c.get("name"), "datatype": c.get("datatype"),
                               "domain": c.get("param-domain-type", "all"), "value": c.get("value")})
            continue
        conn = ds.find("connection")
        rels = list(conn.iter("relation")) if conn is not None else []
        cols = ds.findall("column")
        for c in cols:
            calc = c.find("calculation")
            if calc is not None and calc.get("formula"):
                calcs.append({"datasource": ds.get("caption") or name, "name": c.get("caption") or c.get("name"),
                              "datatype": c.get("datatype"), "formula": readable(calc.get("formula")),
                              "lod": bool(re.search(r"\{\s*(FIXED|INCLUDE|EXCLUDE)\b", calc.get("formula"), re.I))})
        sources.append({
            "name": name, "caption": ds.get("caption") or name,
            "connections": sorted({c.get("class") for c in ds.iter("connection")} - {"federated", None}),
            "extract": any(e.get("enabled") != "false" for e in ds.findall("extract")),
            "tables": [r.get("name") for r in rels if r.get("type") == "table" and r.get("name")],
            "custom_sql": any(r.get("type") == "text" for r in rels),
            "joins": sum(1 for r in rels if r.get("type") == "join"),
            "fields": len(cols),
        })
    sheets = []
    for ws in root.findall("./worksheets/worksheet"):
        view = ws.find("./table/view")
        mark = ws.find("./table/panes/pane/mark")
        marks = [m.get("class") for m in ws.findall(".//panes/pane/mark") if m.get("class")]
        enc = {}
        for e in ws.findall(".//panes/pane/encodings/*"):
            if e.get("column"):
                enc.setdefault(e.tag, []).append(shelf(e.get("column")) or [e.get("column")])
        filters = [shelf(f.get("column"))[:1] or [f.get("column")] for f in (view.findall("filter") if view is not None else [])]
        table = ws.find("table")
        rows = shelf(table.findtext("rows") if table is not None else "")
        cols_ = shelf(table.findtext("cols") if table is not None else "")
        sheets.append({
            "name": ws.get("name"), "marks": marks[:3] or [(mark.get("class") if mark is not None else "Automatic")],
            "rows": rows if with_fields else rows[:3], "cols": cols_ if with_fields else cols_[:3],
            "encodings": {k: [x[0] for x in v] for k, v in enc.items()},
            "filters": [f[0] for f in filters],
        })
    dashboards = []
    for db in root.findall("./dashboards/dashboard"):
        size = db.find("size")
        zones = list(db.iter("zone"))
        dashboards.append({
            "name": db.get("name"),
            "size": {"width": size.get("maxwidth") or size.get("width"), "height": size.get("maxheight") or size.get("height")} if size is not None else None,
            "worksheets": [z.get("name") for z in zones if z.get("type") == "worksheet" or (z.get("name") and z.get("type") is None and z.get("name") in {s["name"] for s in sheets})],
            "text_zones": sum(1 for z in zones if z.get("type") == "text"),
            "images": sum(1 for z in zones if z.get("type") in ("bitmap", "image")),
            "filters": sum(1 for z in zones if z.get("type") == "filter" or z.get("is-filter") == "true"),
        })
    actions = [{
        "name": a.get("caption") or a.get("name"), "on": a.find("activation").get("type") if a.find("activation") is not None else None,
        "from": a.find("source").get("worksheet") or a.find("source").get("dashboard") if a.find("source") is not None else None,
        "does": a.find("command").get("command") if a.find("command") is not None else "link" if a.find("link") is not None else a.tag,
    } for a in root.findall("./actions/*") if a.tag.endswith("action")]
    return {
        "success": True, "source_file": str(p), "version": root.get("version"), "platform": root.get("source-platform"),
        "summary": {"data_sources": len(sources), "worksheets": len(sheets), "dashboards": len(dashboards),
                    "parameters": len(params), "calculated_fields": len(calcs), "lod_calculations": sum(c["lod"] for c in calcs)},
        "data_sources": sources, "worksheets": sheets, "dashboards": dashboards, "actions": actions, "parameters": params,
        "calculated_fields": calcs,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["download", "unpack", "profile", "structure", "all"])
    ap.add_argument("target")
    ap.add_argument("--out")
    ap.add_argument("--fields", action="store_true", help="structure: list every field on each shelf")
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")  # Windows' default can't print every title
    try:
        if a.cmd in ("download", "unpack", "all") and not a.out:
            raise Fail("--out is required")
        if a.cmd == "download":
            res = download(a.target, a.out)
        elif a.cmd == "unpack":
            res = unpack(a.target, a.out)
        elif a.cmd == "profile":
            res = profile(a.target)
        elif a.cmd == "structure":
            res = structure(a.target, a.fields)
        else:
            d = download(a.target, a.out)
            u = unpack(d["file_path"], Path(a.out) / "unpacked")
            res = {"success": True, "download": d, "unpack": u, "profile": profile(u["extraction_path"]),
                   "structure": structure(u["main_twb_path"], a.fields) if u["main_twb_path"] else None}
        print(json.dumps(res, indent=2, ensure_ascii=False))
    except Fail as e:
        print(json.dumps({"success": False, "error": str(e)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
