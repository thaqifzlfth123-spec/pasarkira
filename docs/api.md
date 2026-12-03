# PasarKira API Reference

Base URL (production): `https://pasarkira.vercel.app`

All endpoints accept and return JSON. No authentication is required for endpoints 1-7; the admin endpoint requires the team PIN header. Prices are in Malaysian Ringgit (RM).

## Public endpoints

### 1. GET /api/meta

Bootstrap: market list with geo fields + full staple catalog with database ids.

Response `200`:
```json
{
  "markets": [
    {
      "id": "uuid",
      "premise_code": "PB01",
      "name": "Pasar Chow Kit",
      "market_type": "pasar_basah",
      "market_subtype": null,
      "status": "active",
      "lat": 3.1528,
      "lng": 101.6893,
      "address": "Jalan Raja Laut, Kuala Lumpur",
      "district": "WP KL"
    }
  ],
  "items": [
    {
      "id": "uuid",
      "item_code": "od-ikankembung",
      "name_bm": "Ikan Kembung",
      "name_en": "Ikan Kembung",
      "category": "ikan",
      "unit": "1kg"
    }
  ]
}
```

### 2. GET /api/markets

All non-hidden markets (for the map). Pending user-created markets are included and carry `status: "pending"`.

Response `200`:
```json
{
  "markets": [
    {
      "id": "uuid",
      "premise_code": "PB01",
      "name": "Pasar Chow Kit",
      "market_type": "pasar_basah",
      "market_subtype": null,
      "status": "active",
      "lat": 3.1528,
      "lng": 101.6893,
      "address": "Jalan Raja Laut, Kuala Lumpur",
      "district": "WP KL",
      "hours_json": {},
      "confirm_count": 0
    }
  ]
}
```

### 3. POST /api/markets

Add a market (v2). New markets are created with `status: "pending"` and display a "New" label. A pin within 50 m of an existing market is rejected (409). Coordinates outside Malaysia are rejected (400).

Request:
```json
{
  "name": "Pasar Malam Taman Kota",
  "market_type": "pasar_basah",
  "market_subtype": "pasar_malam",
  "lat": 3.10,
  "lng": 101.75,
  "district": "WP KL",
  "address": "Jalan 1",
  "hours_json": { "sat": "18:00-23:00" }
}
```

- `name`: required, max 120 chars
- `market_type`: `pasar_basah` or `mart` (required)
- `market_subtype`: optional, one of `pasar_malam`, `hypermarket`, `mini_mart`, `supermarket`
- `lat`, `lng`: required, must be inside Malaysia bounds
- `hours_json`: optional object

Response `201`:
```json
{
  "market": { "id": "uuid", "name": "Pasar Malam Taman Kota", "status": "pending", "...": "..." },
  "duplicate_warning": false
}
```

Response `409` (duplicate pin):
```json
{
  "error": "a market already exists within 50 m of this pin (\"Pasar Chow Kit\"). Add a price to it instead, or move your pin.",
  "existing": { "id": "uuid", "name": "Pasar Chow Kit", "distance_m": 12 }
}
```

### 4. GET /api/compare

The core comparator. Basket as comma-separated `item_id:qty` pairs.

```
GET /api/compare?items=<item_id>:<qty>,<item_id>:<qty>
```

Response `200` (markets ranked ascending by basket total):
```json
{
  "markets": [
    {
      "id": "uuid",
      "premise_code": "PB01",
      "name": "Pasar Chow Kit",
      "market_type": "pasar_basah",
      "market_subtype": null,
      "lat": 3.1528,
      "lng": 101.6893,
      "address": "Jalan Raja Laut, Kuala Lumpur",
      "district": "WP KL",
      "basket_total_rm": 21.02,
      "estimated_count": 1,
      "items": [
        {
          "item_id": "uuid",
          "qty": 1,
          "price_rm": 11.04,
          "badge": "live",
          "reported_at": "2026-12-01T04:00:00Z",
          "tier": "fair",
          "pct": -4
        }
      ]
    }
  ],
  "spotlight": { "winnerMarketId": "uuid", "savingsRm": 4.69 },
  "items_meta": [ { "id": "uuid", "name_bm": "Ikan Kembung", "name_en": "Ikan Kembung", "unit": "1kg", "category": "ikan" } ]
}
```

Field notes:
- `badge`: `live` (crowd report <= 7 days old), `baseline` (KPDN OpenDOSM), `estimated` (district median gap fill), `none` (no data)
- `tier`: `fair` (<= +9%), `high` (+10-24%), `spike` (>= +25%), or null
- `spotlight`: only present when the cheapest wet market beats the cheapest mart

Errors: `400` malformed items string, qty <= 0 or > 99, unknown item ids; `500 { "error": "compare_failed" }`.

### 5. POST /api/report

Submit a live price at the stall. Guardrail: accepts only `0 < price_rm <= 3 x district_median`; anything else is stored as `needs_check` for admin review and never shown live.

Request:
```json
{
  "market_id": "uuid",
  "item_id": "uuid",
  "price_rm": 11.5,
  "source_type": "tap"
}
```

- `source_type`: `still_same`, `tap`, or `ai_snap`
- `price_rm`: number or numeric string, coerced

Response `201`:
```json
{
  "status": "live",
  "price_rm": 11.5,
  "verdict": { "cheaper_by_rm": 0.76, "vs_market_name": "Pasar Sentul" }
}
```

`verdict` is `higher_by_rm` when the report is more expensive; null when the report is held as `needs_check`.

Errors: `400` missing/invalid fields; `500 { "error": "report_failed" }`.

### 6. POST /api/flag

Report a wrong price. Duplicate flags from the same browser (same `client_hash`) are rejected; when a report reaches 2 flags it auto-reverts to baseline.

Request:
```json
{
  "report_id": "uuid",
  "reason": "wrong_price",
  "client_hash": "any-stable-browser-id"
}
```

- `report_id`: the report uuid, or the pseudo-id `latest:<market_id>:<item_id>` which the server resolves to the newest live report
- `reason`: `wrong_price` or `wrong_unit`
- `client_hash`: any stable per-browser string (the app uses a localStorage UUID)

Response `200`:
```json
{ "status": "counted" }
```
Other statuses: `"reverted"` (2nd flag tipped it), `"duplicate"` (same browser already flagged).

Errors: `400` missing fields or bad reason; `404` unknown report or no live report for the pseudo-id.

### 7. POST /api/scan-price

Optional AI price-tag reading (api.ilmu.ai, server-side key). Always degrades gracefully: any failure returns `fallback: true` and the client shows the manual price entry.

Multipart (browser):
```
POST /api/scan-price
Content-Type: multipart/form-data
field "photo": image file
```

JSON (non-browser clients and tests):
```
POST /api/scan-price
Content-Type: application/json

{ "photo_base64": "<base64 jpeg>" }
```

Response `200`:
```json
{ "parsed": { "item": "Ikan Kembung", "price_rm": 12.5, "unit": "1kg", "confidence": 0.9 }, "fallback": false }
```
or
```json
{ "parsed": null, "fallback": true }
```

Errors: `400` missing photo / invalid body.

## Protected endpoint

### 8. /api/admin (GET and POST)

Both methods require the team PIN as a header: `x-admin-pin: <ADMIN_PIN>`.

```
GET /api/admin
x-admin-pin: <pin>
```
Response `200`:
```json
{
  "reports": [
    {
      "id": "uuid",
      "item_name": "Ayam Standard",
      "market_name": "Pasar Chow Kit",
      "price_rm": 999,
      "district_median_rm": 10.5,
      "source_type": "tap",
      "status": "needs_check",
      "flag_count": 0,
      "reported_at": "2026-12-01T04:10:00Z"
    }
  ]
}
```

```
POST /api/admin
x-admin-pin: <pin>

{ "report_id": "uuid", "decision": "approve" | "reject" }
```
Response `200`: `{ "status": "live" }` (approve) or `{ "status": "reverted" }` (reject).

Errors: `401` missing or wrong PIN; `400` bad decision value.

## Data-source notes

- Baselines and district medians come from KPDN OpenDOSM (data.gov.my); live prices come from crowd reports.
- Effective price priority per item/market: newest live report <= 7 days, then market baseline, then district median (Estimated).
- No API keys are exposed client-side; the Supabase service key and the AI key live only in server env vars.
