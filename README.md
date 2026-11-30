# REIMPACT

A static website (open `index.html` in any browser) plus a data pipeline that keeps its numbers current.

## Folder layout

```
index.html            Overview dashboard (Social / Economic / Combined)
immigration.html      Border, removals, lives lost, green-card timeline
crime.html            Big-city crime, D.C. homicide history, cases
dei.html              DEI & Transgenderism, with state map
academia.html         Money & fraud, foreign influence, culture, indoctrination (tabs)
economy.html          Affordability: cost of housing, food, transportation, health care by state; city price levels; fraud
claims.html           Claims vs Truth, constitution check, scandals (both parties)
memorial.html         In Memoriam, scrolling names, documented cases
assets/site.css       Shared look (red, white and blue)
assets/common.js      Header, state selector, map, memorial ticker, intro animation
data/                 GENERATED: do not edit by hand
  reimpact-data.js    what the pages load
  json/  csv/         the same data in JSON and CSV
  reimpact.xlsx       the same data as one Excel workbook
pipeline/
  sources/metrics.csv          curated figures, one row each, every row with a source link
  sources/state_policies.csv   state-by-state policy status
  sources/memorial.json        documented cases and the rules for adding one
  sources/auto_*.csv           written by fetch.py (official APIs)
  fetch.py                     pulls BLS (and BEA, with a key) series
  build.py                     validates everything and writes data/
.github/workflows/update-data.yml   runs fetch + build every day and commits changes
```

## Updating the data

By hand, on your computer:

```
pip install -r pipeline/requirements.txt
python pipeline/fetch.py      # needs internet; optional BLS_API_KEY / BEA_API_KEY env vars
python pipeline/build.py      # refuses to build if a row is missing a source link
```

Automatically: put this folder in a GitHub repository, add `BLS_API_KEY` and `BEA_API_KEY`
under Settings > Secrets and variables > Actions, and the workflow runs daily. You can also
run it from the Actions tab. If you host the site with GitHub Pages, each update goes live on its own.

## Adding a figure

Add a row to `pipeline/sources/metrics.csv`:
`metric_id, geo (US or a state code), period, value, unit, label, admin (pre/post), source_name, source_url, retrieved, notes`.
Use `geo` = a two-letter state code for state figures; the state selector picks them up.

## Adding a memorial case

Add an entry to `pipeline/sources/memorial.json` that meets the inclusion rules listed in that file
(confirmed death, sourced claims, accused people described as charged until convicted, photos only
with family permission), then run `build.py`. It rejects entries with no sources or a photo without permission.

## What auto-updates now

- National CPI and core CPI, unemployment, payrolls; all 50 states + DC unemployment (BLS)
- GDP (BEA, once a key is added)

Everything else is curated and needs a person to update it from the linked source.

## Other curated files

- `pipeline/sources/claims.json`: Claims vs Truth (media record, independent reporters, constitution check, precedent). Every item needs links; video is linked, never embedded.
- `pipeline/sources/scandals.json`: scandals on the record, both parties, same standard.

## Next data to add (state level)

- State crime: FBI Crime Data Explorer API (free key at api.data.gov). Add a fetch step writing `auto_fbi.csv` with
  `metric_id` such as `murder_rate`, `geo` = state code.
- Youth suicide before/after state laws: CDC WONDER (wonder.cdc.gov) has no open API for this query. Export
  "Underlying Cause of Death", ages 10–24, by state and year, as CSV, then add rows `youth_suicide_rate,<state>,<year>,...`.
  The DEI page will show before/after once those rows exist.

## Added in this round

- `data/reimpact.sqlite`: every table in one SQLite database (metrics, state_policies, county_2024, and JSON documents).
- `pipeline/sources/county_2024_president.csv`: 2024 presidential results by county (tonmcg/US_County_Level_Election_Results_08-24), used for the county maps.
- `pipeline/sources/immigration.json`: green cards by country of birth, FY2014–FY2023 (DHS Yearbook Table 3).
- `pipeline/sources/academia.json`: international students, foreign gifts (Section 117), faculty ideology, degrees, pay and ROI by major.
- `state_policies.csv` now carries each state's governor party; maps color Democratic states blue and Republican states with red/white/blue stripes.
- Map shapes: us-atlas 3.0.1 (`data/geo-us.js`); d3 and topojson-client are vendored in `assets/vendor/` with their licenses.

- `pipeline/sources/places.json`: BEA 2023 metro price parities (with coordinates) and the party of the mayor in the 50 largest cities.
- Cost of living now uses BEA Regional Price Parities (official); the earlier MERIC index was removed.
- `pipeline/sources/mit_living_wage_2026.csv`: yearly basic costs for two working adults and one child (MIT Living Wage Calculator), copied into metrics.csv as cost_housing, cost_food, cost_transport, cost_medical. Gas prices (AAA) are rows `gas_price`.
- `academia.json` key `top`: international share, class of 2029 race, faculty politics, FIRE rankings and settlements for top universities.
