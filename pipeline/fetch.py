"""Fetch auto-updating series from official APIs into pipeline/sources/auto_*.csv.

Runs on your computer or on GitHub Actions (see .github/workflows/update-data.yml).
Every row uses the same columns as sources/metrics.csv, so build.py can merge them.

Sources
  BLS Public Data API v2   https://www.bls.gov/developers/
    - CPI-U all items (CUUR0000SA0) and core (CUUR0000SA0L1E): 12-month % change computed here
    - National unemployment rate (LNS14000000)
    - Nonfarm payrolls (CES0000000001): monthly change computed here
    - State unemployment rates, seasonally adjusted (LASST{fips}0000000000003)
  BEA API                  https://apps.bea.gov/API/signup/   (optional; needs BEA_API_KEY)
    - Real GDP percent change, annual rate (NIPA table T10101, line 1)

Environment
  BLS_API_KEY   free; without it BLS limits you to 25 series per request and 25 requests per day
  BEA_API_KEY   free; without it the GDP step is skipped
"""
import csv
import datetime as dt
import json
import os
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "sources")
COLS = ["metric_id", "geo", "period", "value", "unit", "label", "admin",
        "source_name", "source_url", "retrieved", "notes"]
TODAY = dt.date.today().isoformat()
INAUGURATION = "2025-01-20"

STATES = {  # postal code -> FIPS
    "AL": "01", "AK": "02", "AZ": "04", "AR": "05", "CA": "06", "CO": "08", "CT": "09", "DE": "10",
    "DC": "11", "FL": "12", "GA": "13", "HI": "15", "ID": "16", "IL": "17", "IN": "18", "IA": "19",
    "KS": "20", "KY": "21", "LA": "22", "ME": "23", "MD": "24", "MA": "25", "MI": "26", "MN": "27",
    "MS": "28", "MO": "29", "MT": "30", "NE": "31", "NV": "32", "NH": "33", "NJ": "34", "NM": "35",
    "NY": "36", "NC": "37", "ND": "38", "OH": "39", "OK": "40", "OR": "41", "PA": "42", "RI": "44",
    "SC": "45", "SD": "46", "TN": "47", "TX": "48", "UT": "49", "VT": "50", "VA": "51", "WA": "53",
    "WV": "54", "WI": "55", "WY": "56",
}


def admin_for(period: str) -> str:
    """'pre' for months before the 2025 inauguration, 'post' after. January 2025 counts as pre."""
    return "pre" if period[:7] <= "2025-01" else "post"


def post_json(url, payload):
    req = urllib.request.Request(url, data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def bls(series, start_year, end_year):
    """Return {series_id: {'YYYY-MM': float}} for monthly series."""
    key = os.environ.get("BLS_API_KEY")
    batch = 50 if key else 25
    out = {}
    for i in range(0, len(series), batch):
        payload = {"seriesid": series[i:i + batch], "startyear": str(start_year), "endyear": str(end_year)}
        if key:
            payload["registrationkey"] = key
        data = post_json("https://api.bls.gov/publicAPI/v2/timeseries/data/", payload)
        if data.get("status") != "REQUEST_SUCCEEDED":
            raise RuntimeError("BLS: " + "; ".join(data.get("message", [])))
        for s in data["Results"]["series"]:
            vals = {}
            for row in s["data"]:
                if not row["period"].startswith("M") or row["period"] == "M13":
                    continue
                if row["value"] in ("-", ""):
                    continue
                vals[f'{row["year"]}-{row["period"][1:]}'] = float(row["value"])
            out[s["seriesID"]] = vals
    return out


def row(metric, geo, period, value, unit, label, src_name, src_url, notes=""):
    return {"metric_id": metric, "geo": geo, "period": period, "value": value, "unit": unit,
            "label": label, "admin": admin_for(period), "source_name": src_name,
            "source_url": src_url, "retrieved": TODAY, "notes": notes}


def fetch_bls():
    year = dt.date.today().year
    rows = []
    nat = bls(["CUUR0000SA0", "CUUR0000SA0L1E", "LNS14000000", "CES0000000001"], 2023, year)
    cpi_url = "https://www.bls.gov/cpi/"
    for sid, metric, label in [("CUUR0000SA0", "cpi_yoy", "CPI 12-month change"),
                               ("CUUR0000SA0L1E", "cpi_core_yoy", "Core CPI 12-month change")]:
        s = nat[sid]
        for ym, v in sorted(s.items()):
            prev = f"{int(ym[:4]) - 1}{ym[4:]}"
            if prev in s and ym >= "2024-01":
                rows.append(row(metric, "US", ym, round((v / s[prev] - 1) * 100, 1), "pct", label,
                                "BLS Consumer Price Index (API)", cpi_url, "computed from index levels, not seasonally adjusted"))
    for ym, v in sorted(nat["LNS14000000"].items()):
        if ym >= "2024-01":
            rows.append(row("unemployment_rate", "US", ym, v, "pct", "Unemployment rate",
                            "BLS Current Population Survey (API)", "https://www.bls.gov/cps/"))
    ces = nat["CES0000000001"]
    for ym in sorted(ces):
        y, m = int(ym[:4]), int(ym[5:])
        prev = f"{y if m > 1 else y - 1}-{(m - 1 or 12):02d}"
        if prev in ces and ym >= "2024-01":
            rows.append(row("payroll_change", "US", ym, round((ces[ym] - ces[prev]) * 1000), "count",
                            "Nonfarm payroll change", "BLS Current Employment Statistics (API)",
                            "https://www.bls.gov/ces/", "thousands converted to persons"))
    state_ids = {f"LASST{f}0000000000003": code for code, f in STATES.items()}
    st = bls(list(state_ids), 2024, year)
    for sid, code in state_ids.items():
        for ym, v in sorted(st.get(sid, {}).items()):
            rows.append(row("unemployment_rate", code, ym, v, "pct", "Unemployment rate",
                            "BLS Local Area Unemployment Statistics (API)", "https://www.bls.gov/lau/"))
    return rows


def fetch_bea():
    key = os.environ.get("BEA_API_KEY")
    if not key:
        print("BEA_API_KEY not set; skipping GDP.")
        return []
    year = dt.date.today().year
    url = ("https://apps.bea.gov/api/data/?UserID=" + key +
           "&method=GetData&DataSetName=NIPA&TableName=T10101&Frequency=Q"
           f"&Year={year - 1},{year}&ResultFormat=JSON")
    with urllib.request.urlopen(url, timeout=60) as r:
        data = json.load(r)
    rows = []
    for d in data["BEAAPI"]["Results"]["Data"]:
        if d.get("LineNumber") == "1":
            p = d["TimePeriod"]  # e.g. 2026Q2
            period = f"{p[:4]}-{p[4:]}"
            month = {"Q1": "03", "Q2": "06", "Q3": "09", "Q4": "12"}[p[4:]]
            r_ = row("gdp_growth", "US", period, float(d["DataValue"]), "pct",
                     "Real GDP growth (annual rate)", "BEA NIPA Table 1.1.1 (API)",
                     "https://www.bea.gov/data/gdp/gross-domestic-product")
            r_["admin"] = admin_for(f"{p[:4]}-{month}")
            rows.append(r_)
    return rows


def write(name, rows):
    path = os.path.join(SRC, name)
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} rows -> {path}")


def main():
    failures = 0
    for name, fn in [("auto_bls.csv", fetch_bls), ("auto_bea.csv", fetch_bea)]:
        try:
            rows = fn()
            if rows:
                write(name, rows)
        except Exception as e:  # keep the last good file if a source is down
            failures += 1
            print(f"{name}: {e}", file=sys.stderr)
    sys.exit(1 if failures == 2 else 0)


if __name__ == "__main__":
    main()
