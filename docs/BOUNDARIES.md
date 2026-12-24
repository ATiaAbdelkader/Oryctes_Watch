# Administrative boundaries — source, licence, processing

Borders in OryctesWatch are **orientation only**. They are never evidence of
pest presence or absence, no wilaya is shaded by occurrence or risk, and a
commune with no dated literature record is "no information" — never
pest-free.

## Source

- **Dataset:** Algeria – Subnational Administrative Boundaries (COD-AB),
  OCHA Field Information Services Section (FISS), via the Humanitarian Data
  Exchange (HDX).
- **Dataset page:** https://data.humdata.org/dataset/cod-ab-dza
- **Resource downloaded:** `dza_admin_boundaries.geojson.zip`
  (https://data.humdata.org/dataset/3d17274d-0812-4b21-b87a-4854af4eb244/resource/31930d24-fc70-4a7c-be93-825f23a4a6f8/download/dza_admin_boundaries.geojson.zip)
- **Licence:** Creative Commons Attribution for Intergovernmental
  Organisations (CC BY-IGO) — http://creativecommons.org/licenses/by/3.0/igo/legalcode
- **Dataset validity / version:** valid for use 2023-04-15, COD-AB version 01
  (Admin 1: 58 wilayas, current post-2019 division with El Oued and
  El M'Ghair separate; Admin 2: 1,541 communes).
- **Retrieved:** 2026-12-24.
- **Upstream note (from HDX metadata):** boundaries from OpenStreetMap,
  published by UNHCR, edge-matched to the FAO GAUL admin 0 layer; P-codes
  built from the ISO3 code (e.g. `DZA.027` = El Oued).

Attribution shown in-app on the map:
"Boundaries: OCHA COD-AB via HDX (CC BY-IGO)" alongside OpenStreetMap tile
attribution.

## Assets in this repository

| File | Contents | Features | Vertices (source → shipped) | Size |
|---|---|---:|---:|---:|
| `public/geo/algeria-wilayas.geojson` | Admin-1 wilaya polygons, properties `name`, `pcode` | 58 | 74,215 → 14,159 | 276,472 B |
| `public/geo/el-oued-communes.geojson` | Admin-2 communes of El Oued wilaya only (`adm1_pcode = DZA.027`), properties `name` (source spelling), `csv_name` (name in `data/commune-chronology.csv`), `pcode`, `adm1_pcode`, `adm1_name` | 22 | 1,028 → 717 | 17,872 B |

Total shipped boundary payload: **294,344 B (~287 KB)**, loaded lazily by the
map page only.

Sanity checks on the source geometry: 58 adm1 features; 22 adm2 features
under `DZA.027`; El Oued bounding box lng 5.964–9.071 / lat 32.003–34.429
(unchanged within rounding after simplification).

## Processing (reproducible)

1. Downloaded the GeoJSON zip above; used `dza_admin1.geojson` (all 58) and
   `dza_admin2.geojson` filtered to `adm1_pcode = DZA.027` (22 communes).
2. Slimmed properties to the fields listed above.
3. Converted each layer to TopoJSON (quantization 1e6) so adjacent polygons
   share identical arcs, applied Visvalingam–Whyatt presimplification +
   simplification (`topojson-simplify`): wilayas threshold `3e-5`,
   communes threshold `1e-7`. Shared edges therefore stay consistent —
   neighbouring wilayas/communes cannot develop gaps or overlaps.
4. Converted back to GeoJSON and rounded coordinates to 5 decimal places
   (~1 m). No boundary was hand-drawn, moved or approximated by hand;
   simplification only removes vertices.

Simplified borders are for web orientation/display. For spatial analysis,
use the original HDX geometry or PostGIS with the full-resolution source.

## Commune name mapping

Four source spellings differ from `data/commune-chronology.csv`; the shipped
GeoJSON keeps both (`name` = source, `csv_name` = chronology CSV), and the
app joins on `csv_name`:

| Source (OCHA/HDX) | Chronology CSV (`csv_name`) |
|---|---|
| Beni Guecha | Ben Guecha |
| Hassi Khelifa | Hassi Khalifa |
| Djebila | Debila |
| Trifaou | Trifaoui |

The other 18 commune names match exactly. Wilaya names are shown as in the
source (e.g. "Bashar", "Timimoune", "Tilimsen").

## Commune colours

Commune fill comes only from `data/commune-chronology.csv` via
`src/lib/communes.ts` (year slider 2012–2024): recorded-by-year before 2024;
May-2024 classes Severe / Low / historical / not-infested-as-published in
2024; no dated record = no information. The chronology carries the
`re_verify_against_original` flag, shown in the commune detail panel.
