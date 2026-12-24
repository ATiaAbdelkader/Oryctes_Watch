# Literature datasets — provenance and precision

CSV extracts from the 2026-12-24 literature reviews (see
[`docs/LITERATURE-EVIDENCE.md`](../docs/LITERATURE-EVIDENCE.md)).
These are **literature-derived records, not field observations**, and must
never be merged into field statistics.

## Files

| File | Contents |
|---|---|
| `timeline.csv` | Dated dispersal events, Tunisia → El Oued → other wilayas, with confidence |
| `detection-sites.csv` | Named detection sites in Tunisia and Algeria, graded, with precision |
| `commune-chronology.csv` | El Oued communes: first record, 2022 counts, May 2024 status |
| `markets.csv` | 12 major date/palm markets (movement context, not occurrence) |

## Rules applied to every row

- **Coordinates only where published/sourced.** Blank latitude/longitude means
  the source published no usable coordinates. Nothing was geocoded and no
  town centroid was substituted for an occurrence.
- **Precision is explicit** (`coordinate_precision`): `exact_published_gps`,
  `locality_only`, `town_locator_unverified`, or `malformed_do_not_plot`
  (published coordinates invalid/ambiguous — kept as verbatim text only).
- **Verification flags travel with the data.** Rows marked
  `re_verify_against_original` (Rais GPS/counts, Mouane commune chronology)
  rest on a full-text check in one review pass that a second pass could not
  repeat; verify against the thesis/DSA/INPV originals before thesis use.
- **Unconfirmed stays unconfirmed.** The Tolga/Biskra record is
  `status=unconfirmed`; Debila and Mih Ouensa are `historical`, not current.
  Communes with no record are `no_information` — never pest-free.
- **Duplicates counted once.** Chouia thesis = 2018 paper = newsletter;
  Rais thesis/IOP/JES are one overlapping programme; overlapping Tunisian
  trap series must never be summed.
- **Markets are context, not evidence.** The prototype labelled 4 of 12
  market pins exact and 8 town locators, but the per-market split and
  coordinates are not in the literature reports used here, so all coordinates
  are left blank and precision is `town_locator_unverified` until each market
  is re-sourced individually.
