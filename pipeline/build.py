"""Merge curated + auto-fetched sources, validate them, and export the site's data.

Inputs  (pipeline/sources/)
  metrics.csv           curated figures, one row per metric/geo/period, each with a source URL
  auto_*.csv            rows written by fetch.py; they replace curated rows with the same metric/geo/period
  state_policies.csv    state-by-state policy status
  memorial.json         documented cases for the In Memoriam section

Outputs (data/)
  reimpact-data.js      what the pages load (works when pages are opened straight from disk)
  json/*.json           same data as JSON
  csv/*.csv             same data as CSV
  reimpact.xlsx         one workbook, a sheet per table (needs openpyxl; skipped if missing)
"""
import csv
import datetime as dt
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "sources")
OUT = os.path.normpath(os.path.join(HERE, "..", "data"))
REQUIRED = ["metric_id", "geo", "period", "value", "unit", "label", "source_name", "source_url", "retrieved"]


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def load_metrics():
    rows, errors = {}, []
    files = [os.path.join(SRC, "metrics.csv")] + sorted(glob.glob(os.path.join(SRC, "auto_*.csv")))
    for path in files:
        for i, r in enumerate(read_csv(path), start=2):
            missing = [k for k in REQUIRED if not (r.get(k) or "").strip()]
            if missing:
                errors.append(f"{os.path.basename(path)} line {i}: missing {', '.join(missing)}")
                continue
            if not r["source_url"].startswith("http"):
                errors.append(f"{os.path.basename(path)} line {i}: source_url must be a link")
                continue
            try:
                r["value"] = float(r["value"])
                if r["value"].is_integer() and r["unit"] == "count":
                    r["value"] = int(r["value"])
            except ValueError:
                errors.append(f"{os.path.basename(path)} line {i}: value is not a number")
                continue
            rows[(r["metric_id"], r["geo"], r["period"])] = r  # later files (auto) win
    return sorted(rows.values(), key=lambda r: (r["metric_id"], r["geo"], r["period"])), errors


def latest_index(metrics):
    """{metric_id: {geo: row}} using the greatest period string per metric/geo."""
    idx = {}
    for r in metrics:
        cur = idx.setdefault(r["metric_id"], {}).get(r["geo"])
        if cur is None or r["period"] > cur["period"]:
            idx[r["metric_id"]][r["geo"]] = r
    return idx


def write_csv(path, rows, cols):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def flatten_case(c):
    out = {k: v for k, v in c.items() if not isinstance(v, (list, dict))}
    out["sources"] = " | ".join(c.get("sources", []))
    return out


def write_xlsx(path, tables):
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill
    except ImportError:
        print("openpyxl not installed; skipping reimpact.xlsx (pip install openpyxl)")
        return
    wb = Workbook()
    wb.remove(wb.active)
    for name, (rows, cols) in tables.items():
        ws = wb.create_sheet(name[:31])
        ws.append(cols)
        for c in ws[1]:
            c.font = Font(bold=True, color="FFFFFF")
            c.fill = PatternFill("solid", fgColor="112E51")
        for r in rows:
            ws.append([r.get(c, "") for c in cols])
        ws.freeze_panes = "A2"
        for col in ws.columns:
            width = max(len(str(c.value or "")) for c in col[:200])
            ws.column_dimensions[col[0].column_letter].width = min(60, max(10, width + 2))
    wb.save(path)


def main():
    metrics, errors = load_metrics()
    policies = read_csv(os.path.join(SRC, "state_policies.csv"))
    with open(os.path.join(SRC, "memorial.json"), encoding="utf-8") as f:
        memorial = json.load(f)
    with open(os.path.join(SRC, "claims.json"), encoding="utf-8") as f:
        claims = json.load(f)
    with open(os.path.join(SRC, "scandals.json"), encoding="utf-8") as f:
        scandals = json.load(f)
    with open(os.path.join(SRC, "academia.json"), encoding="utf-8") as f:
        academia = json.load(f)
    with open(os.path.join(SRC, "immigration.json"), encoding="utf-8") as f:
        immigration = json.load(f)
    with open(os.path.join(SRC, "places.json"), encoding="utf-8") as f:
        places = json.load(f)
    for group in ("media", "reporters", "constitution", "precedent"):
        for c in claims.get(group, []):
            if not c.get("links"):
                errors.append(f"claims {group}/{c.get('id')}: no links")
    for p in scandals["people"]:
        if not p.get("links"):
            errors.append(f"scandals {p.get('id')}: no links")
    for c in memorial["cases"]:
        if not c.get("sources"):
            errors.append(f"memorial {c.get('id')}: no sources")
        if c.get("photo") and not c.get("photo_permission"):
            errors.append(f"memorial {c.get('id')}: photo without family permission")
    if errors:
        print("Validation errors:\n  " + "\n  ".join(errors), file=sys.stderr)
        sys.exit(1)

    built = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    manifest = {
        "built": built,
        "metric_rows": len(metrics),
        "metrics": sorted({r["metric_id"] for r in metrics}),
        "state_policies": len(policies),
        "memorial_cases": len(memorial["cases"]),
        "sources": sorted({r["source_url"] for r in metrics}),
    }
    bundle = {"manifest": manifest, "metrics": metrics, "latest": latest_index(metrics),
              "state_policies": {p["state_code"]: p for p in policies}, "memorial": memorial,
              "claims": claims, "scandals": scandals, "academia": academia, "immigration": immigration, "places": places}

    os.makedirs(os.path.join(OUT, "json"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "csv"), exist_ok=True)
    for name, obj in [("metrics", metrics), ("state_policies", policies), ("memorial", memorial), ("claims", claims), ("scandals", scandals), ("academia", academia), ("immigration", immigration), ("places", places), ("manifest", manifest)]:
        with open(os.path.join(OUT, "json", f"{name}.json"), "w", encoding="utf-8") as f:
            json.dump(obj, f, indent=1, ensure_ascii=False)
    mcols = ["metric_id", "geo", "period", "value", "unit", "label", "admin", "source_name", "source_url", "retrieved", "notes"]
    pcols = list(policies[0].keys())
    cases = [flatten_case(c) for c in memorial["cases"]]
    ccols = sorted({k for c in cases for k in c}, key=lambda k: (k != "id", k != "name", k))
    write_csv(os.path.join(OUT, "csv", "metrics.csv"), metrics, mcols)
    write_csv(os.path.join(OUT, "csv", "state_policies.csv"), policies, pcols)
    write_csv(os.path.join(OUT, "csv", "memorial.csv"), cases, ccols)
    def flat(rows):
        return [{k: (" | ".join(l["url"] if isinstance(l, dict) else str(l) for l in v) if isinstance(v, list) else v)
                 for k, v in r.items()} for r in rows]
    claim_rows = [dict(group=g, **c) for g in ("media", "reporters", "constitution", "precedent") for c in claims.get(g, [])]
    claim_rows, people = flat(claim_rows), flat(scandals["people"])
    qcols = sorted({k for r in claim_rows for k in r}, key=lambda k: (k != "group", k != "id", k))
    scols = sorted({k for r in people for k in r}, key=lambda k: (k != "id", k != "name", k))
    write_csv(os.path.join(OUT, "csv", "claims.csv"), claim_rows, qcols)
    write_csv(os.path.join(OUT, "csv", "scandals.csv"), people, scols)
    write_xlsx(os.path.join(OUT, "reimpact.xlsx"), {
        "metrics": (metrics, mcols), "state_policies": (policies, pcols), "memorial": (cases, ccols),
        "claims": (claim_rows, qcols), "scandals": (people, scols)})
    # county results for the county map (separate file so other pages stay light)
    counties = {}
    cpath = os.path.join(SRC, "county_2024_president.csv")
    if os.path.exists(cpath):
        crow = read_csv(cpath)
        for r in crow:
            t = int(r["total_votes"]) or 1
            counties[r["fips"]] = [r["county"], round(int(r["votes_gop"]) / t * 100, 1), round(int(r["votes_dem"]) / t * 100, 1), int(r["total_votes"])]
        write_csv(os.path.join(OUT, "csv", "county_2024_president.csv"), crow, list(crow[0].keys()))
        with open(os.path.join(OUT, "county-2024.js"), "w", encoding="utf-8") as f:
            f.write("/* 2024 presidential results by county (tonmcg/US_County_Level_Election_Results_08-24). [name, %GOP, %DEM, total] */\n")
            f.write("window.COUNTY_2024 = " + json.dumps(counties, separators=(",", ":")) + ";\n")
    # SQLite copy of everything, for querying
    import sqlite3
    dbp = os.path.join(OUT, "reimpact.sqlite")
    if os.path.exists(dbp):
        os.remove(dbp)
    con = sqlite3.connect(dbp)
    con.execute("create table metrics (" + ",".join(c + " text" for c in mcols) + ")")
    con.executemany("insert into metrics values (" + ",".join("?" * len(mcols)) + ")", [[str(r.get(c, "")) for c in mcols] for r in metrics])
    con.execute("create table state_policies (" + ",".join(c + " text" for c in pcols) + ")")
    con.executemany("insert into state_policies values (" + ",".join("?" * len(pcols)) + ")", [[r.get(c, "") for c in pcols] for r in policies])
    con.execute("create table documents (name text, json text)")
    con.executemany("insert into documents values (?,?)", [(n, json.dumps(o, ensure_ascii=False)) for n, o in
                    [("memorial", memorial), ("claims", claims), ("scandals", scandals), ("academia", academia), ("immigration", immigration), ("places", places)]])
    if counties:
        con.execute("create table county_2024 (fips text primary key, county text, pct_gop real, pct_dem real, total_votes integer)")
        con.executemany("insert into county_2024 values (?,?,?,?,?)", [(k, *v) for k, v in counties.items()])
    con.commit(); con.close()
    with open(os.path.join(OUT, "reimpact-data.js"), "w", encoding="utf-8") as f:
        f.write("/* Generated by pipeline/build.py on " + built + ". Do not edit by hand. */\n")
        f.write("window.REIMPACT_DATA = " + json.dumps(bundle, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"Built {len(metrics)} metric rows, {len(policies)} states, {len(memorial['cases'])} memorial cases, "
          f"{len(claim_rows)} claims, {len(people)} scandal records -> {OUT}")


if __name__ == "__main__":
    main()
