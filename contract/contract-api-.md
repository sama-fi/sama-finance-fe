# SAMA di Solana: Kontrak API Backend (Rust), End to End

Status: draf untuk review tim · Disusun: 6 Des 2026 · Pemilik: Fikri (BE), Bayu (FE)
Dasar: `PRD-SAMA-Solana.md` (v2, bagian 6.2, 9, 10) dan semua layar/seam di `sama-frontend` (setiap fixture bertanda "Live mode reads `GET /v1/...`" di kode FE dipetakan ke sini).

Label: **[K]** keputusan, **[U]** usulan perlu review, **[CEK]** fakta teknis yang harus diverifikasi. Semua nilai di contoh JSON adalah **ilustrasi bentuk**, bukan data nyata: alamat mint, harga, dan angka performa tidak boleh diambil dari dokumen ini (aturan hackathon melarang angka rekaan). Placeholder ditulis `<...>`.

---

## Daftar isi

0. Prinsip dan batas tanggung jawab
1. Konvensi umum (versi, envelope, error, angka, waktu, paginasi, idempotensi, cache, rate limit)
2. Autentikasi (sign-in wallet, sesi)
3. Katalog endpoint (peta layar FE → endpoint)
4. Sistem: health, meta
5. Aset dan harga
6. Market (saham)
7. Pair dan Circle
8. Quote
9. Order (place, bulk, status, approval)
10. Batch, Proof, Verifier
11. Rebalance dan Target
12. Portfolio, riwayat nilai, hemat
13. Activity
14. Notifikasi
15. Settings
16. Transfer (Receive/Send)
17. Explorer dan Search
18. Gap Monitor
19. Agent API + x402 (P2)
20. WebSocket `/v1/stream`
21. Model status, mesin keadaan order dan batch
22. Katalog kode error
23. Implementasi Rust: struktur repo, tipe inti, router, error, middleware
24. Skema database (Postgres)
25. Alur data end to end (indexer, engine, verifier)
26. Konfigurasi, observabilitas, keamanan, deploy
27. Pengujian dan CI (kontrak, vektor, sinkronisasi tipe)
28. Pemetaan tipe FE → tipe API dan langkah migrasi FE dari mock
29. Prioritas pengerjaan dan pertanyaan terbuka

---

## 0. Prinsip dan batas tanggung jawab

1. **Non-custodial.** API **tidak pernah** membangun, menandatangani, atau mengirim transaksi atas nama user [K, PRD 10]. User menandatangani `place_order`, `cancel_order`, `approve`/`revoke`, dan transfer langsung dari wallet ke RPC. Backend hanya menutup batch, memposting harga, mengusulkan `settle_ring`, dan mengindeks hasilnya.
2. **Program yang memutuskan, bukan backend.** Semua angka yang menyangkut uang (harga acuan, fill, minimal, hasil) berasal dari state on-chain, event yang diindeks, atau CoinGecko/Jupiter lewat server. FE tidak pernah memanggil CoinGecko atau Jupiter langsung (FR-F5).
3. **Tidak ada angka karangan.** Bila sumber data belum ada, endpoint mengembalikan `null`/daftar kosong beserta `meta.source` yang jujur, bukan angka simulasi. Mode mock hanya ada di FE (`NEXT_PUBLIC_MOCK=1`).
4. **Detail tersegel tidak keluar sebelum batch Settled** (FR-B7). Selama batch terbuka, endpoint publik hanya mengembalikan `sell_mint`, `sell_amount`, `wallet` (disamarkan) dan umur order. `buy_mint` dan `min_receive` hanya tampil ke pemilik order (dengan sesi) dan setelah batch Settled untuk publik.
5. **Atribusi CoinGecko wajib** pada setiap respons yang memuat datanya (FR-F2): field `attribution` ada di `meta`.
6. **Satu sumber tipe.** Tipe di bagian 23 adalah sumber kebenaran; ts-rs mengekspor ke `sama-packages/api-types` (FR-S5). FE tidak menulis tipe respons sendiri.
7. **Idempoten dan dapat diulang.** Semua `POST` yang punya efek memakai `Idempotency-Key`. Engine bisa restart tanpa menggandakan `settle_ring`.

Di luar lingkup API ini (dilakukan FE/SDK langsung ke RPC): saldo token (boleh juga lewat `/v1/me/portfolio` sebagai kemudahan), pengiriman transaksi, simulasi transaksi.

---

## 1. Konvensi umum

### 1.1 Basis dan versi

| Hal | Nilai |
| --- | --- |
| Base URL | `{NEXT_PUBLIC_API_URL}/v1` (FE membaca `env.apiUrl`) |
| Versi | Prefiks path `/v1`. Perubahan yang memecah kompatibilitas = `/v2`. Menambah field opsional **bukan** perubahan pemecah. |
| Format | `application/json; charset=utf-8`, kecuali WebSocket |
| Kompresi | `gzip`/`br` (tower-http) |
| CORS | Allowlist origin FE (`CORS_ORIGINS`), metode `GET, POST, PUT, DELETE, OPTIONS`, header `Authorization, Content-Type, Idempotency-Key, X-Request-Id` |
| Header respons | `X-Request-Id` (selalu), `Cache-Control`, `ETag` untuk GET yang bisa di-cache, `RateLimit-Limit/Remaining/Reset` |

### 1.2 Envelope sukses

Semua respons sukses (kecuali `204`) memakai envelope tunggal:

```json
{
  "data": { },
  "meta": {
    "request_id": "01JF8Z3W6C8Q4T1R9K2M5N7P0A",
    "as_of": 1765022400000,
    "source": "indexer",
    "attribution": null,
    "cursor": null
  }
}
```

- `data`: payload endpoint (objek atau array).
- `meta.as_of`: epoch ms kapan data dihitung/diambil. FE memakainya untuk "stale" dan jam di panel harga.
- `meta.source`: salah satu `"indexer" | "chain" | "coingecko" | "jupiter" | "engine" | "verifier" | "computed"`. Gabungan ditulis `"coingecko+indexer"`.
- `meta.attribution`: bila datanya dari CoinGecko: `{"name":"CoinGecko","url":"https://www.coingecko.com"}`; selain itu `null`.
- `meta.cursor`: lihat paginasi.

Rust: `Envelope<T>` (bagian 23.3).

### 1.3 Envelope error

HTTP status memakai semantik standar; badan selalu:

```json
{
  "error": {
    "code": "PRICE_STALE",
    "message": "Reference price is older than the allowed age.",
    "details": { "age_ms": 41200, "max_age_ms": 30000 },
    "request_id": "01JF8Z3W6C8Q4T1R9K2M5N7P0A",
    "retry_after_ms": 5000
  }
}
```

- `code`: konstanta stabil `SCREAMING_SNAKE` (katalog di bagian 22). FE bercabang berdasarkan `code`, **bukan** `message`.
- `message`: bahasa Inggris, aman ditampilkan ke user (FE boleh menerjemahkan lewat i18n berdasarkan `code`).
- `details`: objek bebas per kode, terdokumentasi di katalog.
- `retry_after_ms`: hanya untuk `429`, `503`, dan kode sementara.
- Jangan pernah membocorkan stack trace, SQL, atau URL internal.

### 1.4 Angka dan satuan

Aturan ketat agar tidak ada kehilangan presisi:

| Jenis | Representasi JSON | Contoh |
| --- | --- | --- |
| Jumlah token (tampilan) | **string desimal** | `"12.345678"` |
| Jumlah token (atom, satuan terkecil) | **string integer** (u64 bisa melebihi 2^53) | `"12345678"` |
| Nilai USD | **string desimal**, maksimal 8 desimal | `"1278.91"` |
| Harga USD per token | **string desimal** | `"186.42"` |
| Persentase untuk tampilan | `number` (f64), satuan persen | `0.33` berarti 0,33% |
| Bobot target | integer persen 0 sampai 100 | `30` |
| basis points | integer | `100` = 1,00% |
| Hitungan (orang, tx, ronde) | integer | `412` |
| Rate (A dalam B) | string desimal | `"0.8123"` |

Alasan: `rust_decimal::Decimal` diserialisasi sebagai string (`serde-with-str`), sehingga FE memakai `Number()` hanya saat menggambar. Tipe TS hasil ts-rs memberi `string` untuk `Decimal` dan `AtomString`. Untuk saham, `symbol` tanpa sufiks ("NVDA"); label "NVDAx" dibentuk FE (`tokenLabel`), tetapi API juga mengirim `label` agar konsisten.

`Decimal` selalu non-negatif kecuali dinyatakan (perubahan harga, selisih). Jumlah atom diberikan bersama `decimals` bila perlu.

### 1.5 Waktu

- Semua timestamp: **epoch milidetik UTC** sebagai integer (`ts`, `as_of`, `opens_at`, `closes_at`), sesuai `ts: number` di FE.
- Durasi: milidetik dengan akhiran `_ms`, atau detik dengan `_seconds` bila FE memang memakai detik (`wait_seconds`, `duration_seconds`). Tidak ada string ISO di API publik.
- `slot`: integer (u64, aman sebagai number sampai 2^53; slot Solana jauh di bawah itu).

### 1.6 Identifier

| Entitas | Format |
| --- | --- |
| Alamat/mint/PDA | Base58, 32 sampai 44 karakter (divalidasi `^[1-9A-HJ-NP-Za-km-z]{32,44}$` seperti `isSolanaAddress` di FE) |
| Signature tx | Base58, 87 sampai 88 karakter |
| `order_id` | PDA order (base58) |
| `batch_id` | integer u64 sebagai number (`batch_no`), plus `batch_pda` base58 |
| `round` (di FE: "Round #482113") | = `batch_no` [K]. Satu "Round" di UI adalah satu batch |
| `circle_id` | `"nflx-nvda"` (dua simbol huruf kecil, urut alfabet) seperti `Circle.id` di FE |
| `activity_id`, `notification_id` | ULID |
| `request_id` | ULID |

### 1.7 Paginasi (cursor)

Daftar yang bisa panjang memakai cursor buram, tidak offset:

```
GET /v1/explorer/txs?limit=50&cursor=eyJ0cyI6...
```

- `limit`: default 50, maksimal 200 (`PAGE_SIZE = 50` di FE).
- Respons: `meta.cursor = { "next": "<opaque>|null", "has_more": true }`.
- Urutan stabil: terbaru dulu, tie-break pada `id`. Cursor menyandikan `(ts, id)` dengan base64url.
- Daftar kecil (aset, circle) tidak dipaginasi.

### 1.8 Idempotensi

`POST /v1/orders`, `/v1/orders/bulk`, `/v1/me/*` (yang bermutasi), `/v1/agent/orders` mewajibkan header `Idempotency-Key` (ULID/UUID dari klien, 16 sampai 64 karakter). Server menyimpan `(key, hash_body, respons, status)` 24 jam. Ulangan dengan body sama mengembalikan respons semula (`Idempotent-Replay: true`); body beda dengan key sama = `409 IDEMPOTENCY_KEY_REUSED`.

### 1.9 Cache

| Kelas | Contoh | `Cache-Control` |
| --- | --- | --- |
| Statis | `/v1/meta`, `/v1/assets` | `public, max-age=60, stale-while-revalidate=300` + `ETag` |
| Harga | `/v1/prices` | `public, max-age=5` |
| Publik semi-live | `/v1/batches/current`, explorer | `public, max-age=2` |
| Terotentikasi | `/v1/me/*` | `private, no-store` |
| Final | batch Settled, tx lama | `public, max-age=31536000, immutable` |

`If-None-Match` didukung di semua GET ber-ETag (`304`).

### 1.10 Rate limit

Token-bucket per IP (anonim) dan per wallet (sesi), header `RateLimit-*`. Nilai awal [U]:

| Kelas | Batas |
| --- | --- |
| Baca publik | 120 req/menit/IP |
| `POST /v1/quote` | 60 req/menit/IP |
| `POST /v1/orders*` | 20 req/menit/wallet |
| Auth | 10 req/menit/IP |
| WebSocket | 5 koneksi/IP, 50 subscribe/koneksi |

Terlampaui: `429 RATE_LIMITED` + `retry_after_ms`.

### 1.11 Atribusi dan kejujuran sumber

Endpoint yang memuat data harga memberi `meta.attribution` (CoinGecko). Endpoint yang bergantung pada Jupiter memberi `meta.source` memuat `jupiter` dan field `quote_age_ms`. Bila sumber gagal: kembalikan `503 UPSTREAM_UNAVAILABLE` (jangan isi dengan angka cadangan yang tidak berlabel).

---

## 2. Autentikasi

Sebagian besar endpoint **publik** (baca). Endpoint yang berkaitan dengan wallet (`/v1/me/*`, `POST /v1/orders*`) butuh sesi. Sign-in memakai tanda tangan pesan (SIWS, standar Sign-In With Solana) lewat wallet yang sama dengan penanda tangan transaksi (FE sekarang memakai Privy; alamat yang dipakai = wallet Solana milik user).

### 2.1 `POST /v1/auth/challenge`

Meminta pesan untuk ditandatangani.

Request:
```json
{ "address": "<WALLET_BASE58>", "domain": "app.sama.fi" }
```
Response `200`:
```json
{
  "data": {
    "nonce": "8f3c1d2a9b7e4c06",
    "message": "app.sama.fi wants you to sign in with your Solana account:\n<WALLET_BASE58>\n\nSign in to SAMA. This does not move funds.\n\nURI: https://app.sama.fi\nVersion: 1\nChain ID: mainnet\nNonce: 8f3c1d2a9b7e4c06\nIssued At: 2026-12-06T10:00:00.000Z\nExpiration Time: 2026-12-06T10:05:00.000Z",
    "issued_at": 1765015200000,
    "expires_at": 1765015500000
  },
  "meta": { "request_id": "...", "as_of": 1765015200000, "source": "computed", "attribution": null, "cursor": null }
}
```
Nonce sekali pakai, berlaku 5 menit, disimpan di Redis/Postgres. `domain` harus ada di allowlist.

### 2.2 `POST /v1/auth/session`

Request:
```json
{
  "address": "<WALLET_BASE58>",
  "message": "<pesan persis dari challenge>",
  "signature": "<BASE64_ED25519_SIGNATURE>"
}
```
Server memverifikasi: nonce belum dipakai, belum kedaluwarsa, `domain` cocok, tanda tangan ed25519 valid terhadap `address`.

Response `200`:
```json
{
  "data": {
    "access_token": "<JWT>",
    "access_expires_at": 1765016400000,
    "refresh_token": "<OPAQUE>",
    "refresh_expires_at": 1767607200000,
    "address": "<WALLET_BASE58>"
  },
  "meta": { "...": "..." }
}
```
- `access_token`: JWT EdDSA/HS256, 15 menit, klaim `sub` = address, `sid`, `iat`, `exp`. Dikirim sebagai `Authorization: Bearer <token>`.
- `refresh_token`: acak 256-bit, disimpan hash-nya, 30 hari, **rotasi** setiap dipakai (pakai ulang token lama = revoke seluruh keluarga).
- Pilihan penyimpanan di FE [U]: refresh di cookie `HttpOnly; Secure; SameSite=Lax`, access di memori. Bila API beda origin, pakai `SameSite=None; Secure`.

### 2.3 `POST /v1/auth/refresh` dan `POST /v1/auth/logout`

`refresh`: body `{ "refresh_token": "..." }` (atau cookie) → sesi baru seperti 2.2. `logout`: mencabut keluarga token, `204`.

### 2.4 `GET /v1/me`

```json
{
  "data": {
    "address": "<WALLET_BASE58>",
    "short": "7xKp…3fQe",
    "created_at": 1763000000000,
    "first_seen_batch": 481900,
    "flags": { "invited_tester": true, "region_warning": null }
  }
}
```
`region_warning`: `"US" | "UK" | null` untuk peringatan wilayah (PRD 11, Kepatuhan); hanya peringatan, bukan pemblokiran.

Auth gagal: `401 UNAUTHENTICATED` / `401 TOKEN_EXPIRED`. Wallet tidak cocok dengan resource: `403 FORBIDDEN`.

---

## 3. Katalog endpoint (peta layar FE → endpoint)

Auth: P = publik, S = sesi wajib, O = publik tapi isi tambahan bila ada sesi. Prioritas mengikuti PRD (P0, P1, P2).

| # | Method + path | Auth | Layar FE / seam | Prioritas |
| --- | --- | --- | --- | --- |
| 1 | `GET /health`, `GET /ready` | P | infra | P0 |
| 2 | `GET /v1/meta` | P | semua (konfigurasi batch, band, fee) | P0 |
| 3 | `POST /v1/auth/challenge` | P | sign-in | P0 |
| 4 | `POST /v1/auth/session` | P | sign-in | P0 |
| 5 | `POST /v1/auth/refresh`, `/logout` | P | sesi | P0 |
| 6 | `GET /v1/me` | S | wallet menu | P0 |
| 7 | `GET /v1/assets` | P | `ASSETS`, token picker, `useMarketData.assets` | P0 |
| 8 | `GET /v1/assets/{symbol}` | P | detail aset | P1 |
| 9 | `GET /v1/prices` | P | panel harga acuan, valuasi portfolio | P0 |
| 10 | `GET /v1/markets` | P | `/markets` (tab, sort, sparkline), Trending | P1 |
| 11 | `GET /v1/markets/{symbol}` | P | `/markets/[symbol]` (grafik 1D/1W/1M/1Y) | P1 |
| 12 | `GET /v1/markets/{symbol}/trades` | P | transaksi terakhir | P2 |
| 13 | `GET /v1/pairs/{a}/{b}/stats` | P | swap form (`PairStats`) | P0 |
| 14 | `GET /v1/pairs/{a}/{b}/recent-matches` | P | `recent-matches` di swap | P1 |
| 15 | `GET /v1/circles` | O | `/circles` (`Circle`, tab "Yours") | P2 |
| 16 | `GET /v1/circles/{id}` | O | `/circles/[id]` (sealed orders, closed matches) | P2 |
| 17 | `GET /v1/circles/opening-soon` | P | `opening-soon` | P2 |
| 18 | `POST /v1/quote` | O | swap form (`Quote`) | P0 |
| 19 | `GET /v1/batches/current` | P | countdown batch di swap/match | P0 |
| 20 | `POST /v1/orders` | S | submit swap (setelah `place_order` on-chain) | P0 |
| 21 | `POST /v1/orders/bulk` | S | submit rebalance (banyak leg) | P1 |
| 22 | `GET /v1/orders/{id}` | O | `/match` stepper, receipt (`MatchRun`/`Result`) | P0 |
| 23 | `GET /v1/me/orders` | S | order terbuka (Circle "open") | P0 |
| 24 | `GET /v1/me/approvals` | S | "Revoke approval" | P1 |
| 25 | `GET /v1/batches` | P | daftar batch (Explorer/Rounds) | P0 |
| 26 | `GET /v1/batches/{n}` | P | detail ronde | P0 |
| 27 | `GET /v1/batches/{n}/proof` | P | halaman Proof | P0 |
| 28 | `GET /v1/batches/{n}/verification` | P | hasil verifier | P0 |
| 29 | `POST /v1/rebalance/plan` | S | `/rebalance` (`RebalancePlan`, `RebalanceInfo`) | P1 |
| 30 | `GET/PUT /v1/me/target` | S | `/target` (`Target`) | P1 |
| 31 | `GET /v1/target/presets` | P | preset target | P1 |
| 32 | `GET /v1/me/portfolio` | S | Home (`Balances`, nilai, bobot) | P0 |
| 33 | `GET /v1/me/portfolio/history` | S | grafik Home (1H..All) | P1 |
| 34 | `GET /v1/me/saved` | S | kartu "Saved by SAMA" (30 hari) | P1 |
| 35 | `GET /v1/me/activity`, `/{id}` | S | `/activity`, detail, Recent activity | P0 |
| 36 | `GET /v1/me/notifications`, `POST .../clear`, `.../read` | S | bell menu, `/notifications` | P1 |
| 37 | `GET/PUT /v1/me/settings` | S | Settings drawer (sinkron lintas perangkat) | P1 |
| 38 | `GET /v1/me/recipients` | S | Send → "Recent" | P1 |
| 39 | `POST /v1/transfers/estimate` | S | Send (biaya jaringan, ATA tujuan) | P1 |
| 40 | `GET /v1/explorer/stats` | P | network stats | P0 |
| 41 | `GET /v1/explorer/daily` | P | grafik 7 hari | P1 |
| 42 | `GET /v1/explorer/txs`, `/txs/{sig}` | P | tx table, detail | P0/P1 |
| 43 | `GET /v1/explorer/rounds`, `/rounds/{n}` | P | round table, detail | P0 |
| 44 | `GET /v1/explorer/addresses/{addr}` | P | halaman wallet | P1 |
| 45 | `GET /v1/search` | O | topbar search + explorer search | P1 |
| 46 | `GET /v1/gapmon/summary`, `/pairs` | P | klaim hemat jujur | P0 |
| 47 | `POST /v1/agent/orders` + x402 | agent | `/agents` | P2 |
| 48 | `WS /v1/stream` | O | status order, batch, ticker explorer | P0 |

Catatan: `/matching` dan `/docs` statis (tanpa API). Withdraw dihapus [PRD 7.2]; Deposit diganti **Receive** (hanya tampilan alamat + QR, tanpa API) dan **Send** (transfer SPL langsung dari wallet, lihat bagian 16).

---

## 4. Sistem

### 4.1 `GET /health` dan `GET /ready`

Di luar `/v1`, tanpa envelope.

`/health` (liveness): `200 {"status":"ok"}`.
`/ready` (readiness): `200` bila Postgres, RPC utama, RPC verifier, dan indexer lag < batas; selain itu `503`:
```json
{
  "status": "degraded",
  "checks": {
    "postgres": "ok",
    "rpc_primary": "ok",
    "rpc_verifier": "ok",
    "indexer_lag_slots": 3,
    "coingecko": "ok",
    "jupiter": "ok",
    "keeper": "ok"
  },
  "version": "0.1.0",
  "commit": "a1b2c3d"
}
```

### 4.2 `GET /v1/meta`

Konfigurasi publik yang dibaca FE saat boot (menggantikan konstanta hard-coded `BATCH_MINUTES`, `PRICE_GUARD_PCT`, `FEE_RATE`, `WAIT_OPTIONS`).

```json
{
  "data": {
    "cluster": "mainnet-beta",
    "program_id": "<SAMA_PROGRAM_ID>",
    "auth_pda": "<AUTH_PDA>",
    "api_version": "1.0.0",
    "server_time": 1765015200000,
    "batch": { "duration_ms": 300000, "wait_options_minutes": [1, 3, 5], "default_wait_minutes": 5 },
    "price": { "max_age_ms": 30000, "guard_bps": 100, "guard_bps_closed_market": 150, "source": "coingecko" },
    "fee": { "protocol_bps": 0, "network_fee_usd_estimate": "0.002" },
    "limits": { "max_order_usd": "250.00", "min_order_usd": "1.00", "max_ring_len": 4 },
    "slippage_options": ["0.1", "0.5", "1.0", "auto"],
    "paused": { "global": false, "assets": [] },
    "maintenance": null,
    "legal": { "region_notice": "xStocks is not available to US and UK persons. Ondo is not available to US persons." },
    "attribution": { "name": "CoinGecko", "url": "https://www.coingecko.com" }
  }
}
```
- `limits.max_order_usd` = `max_order_usd_e8` di `Config` on-chain (dikonversi). Nilainya baru diputuskan 8 Des [PRD 16].
- `paused.assets`: simbol yang dijeda per aset (FR-C6). FE menonaktifkan tombol dan menampilkan alasan.
- `maintenance`: `null` atau `{ "message": "...", "until": <ms|null> }`.
- `fee.protocol_bps` 0 atau 10, belum diputuskan [PRD 16].

---

## 5. Aset dan harga

### 5.1 `GET /v1/assets`

Menggantikan `ASSETS` (`Asset` di FE). Mencakup USDC sebagai leg kas.

Query: `include=excluded` (opsional, memunculkan aset yang dikecualikan beserta alasannya).

```json
{
  "data": [
    {
      "symbol": "NVDA",
      "label": "NVDAx",
      "name": "NVIDIA",
      "kind": "stock",
      "issuer": "xstocks",
      "mint": "<MINT_NVDAX>",
      "decimals": 8,
      "token_program": "token-2022",
      "logo_url": null,
      "price": "186.42",
      "change_24h_pct": 1.84,
      "volume_24h_usd": "9120400.00",
      "matched_24h_usd": "42100.00",
      "tradable": true,
      "exclusion": null
    },
    {
      "symbol": "USDC",
      "label": "USDC",
      "name": "USD Coin",
      "kind": "cash",
      "issuer": "circle",
      "mint": "<MINT_USDC>",
      "decimals": 6,
      "token_program": "token",
      "logo_url": null,
      "price": "1.0000",
      "change_24h_pct": 0.0,
      "volume_24h_usd": "0",
      "matched_24h_usd": "58900.00",
      "tradable": true,
      "exclusion": null
    }
  ],
  "meta": { "source": "coingecko+indexer", "attribution": { "name": "CoinGecko", "url": "https://www.coingecko.com" }, "as_of": 1765015200000 }
}
```
Catatan:
- `kind`: `"stock" | "cash"`.
- `issuer`: `"xstocks" | "ondo" | "circle" | <lain>`. Penting untuk peringatan wilayah dan "permanent delegate penerbit" (FR-F3).
- `tradable=false` + `exclusion` bila aset dikecualikan: `{ "reason": "NO_PRICE_COVERAGE" | "MINT_HAS_TRANSFER_HOOK" | "MINT_PAUSED" | "SCALED_UI_UNVERIFIED" | "PAUSED_BY_OPERATOR", "detail": "..." }`. Prinsip "aset dikecualikan dengan alasan terlihat" dipertahankan dari versi BNB [PRD 2].
- `matched_24h_usd` berasal dari indexer (nilai yang benar-benar match di SAMA), bukan estimasi.
- Daftar tetap kecil (2 sampai 3 saham demo + USDC): tanpa paginasi.

### 5.2 `GET /v1/assets/{symbol}`

Satu objek `Asset` yang sama + `description` (satu kalimat "NVIDIA designs GPUs…", menggantikan `STOCK_DESCRIPTIONS`) dan `circles: ["nflx-nvda", ...]` (circle yang memuat aset itu, dipakai `StockAbout`). `404 ASSET_NOT_FOUND` bila tidak ada.

### 5.3 `GET /v1/prices`

Snapshot harga acuan terkini, dipakai valuasi portfolio dan panel harga (`price-panel.tsx`, `swap-details.tsx` menampilkan "CoinGecko · HH:MM").

Query: `symbols=NVDA,TSLA` (opsional; default semua tradable).

```json
{
  "data": {
    "snapshot_id": "01JF8Z...",
    "fetched_at": 1765015198000,
    "age_ms": 2000,
    "stale": false,
    "prices": [
      { "symbol": "NVDA", "price": "186.42", "change_24h_pct": 1.84, "market_open": true },
      { "symbol": "USDC", "price": "1.0000", "change_24h_pct": 0.0, "market_open": true }
    ],
    "onchain": { "batch_no": 482113, "posted_at": null, "tx": null }
  },
  "meta": { "source": "coingecko", "attribution": { "name": "CoinGecko", "url": "https://www.coingecko.com" } }
}
```
- `stale=true` bila `age_ms > meta.price.max_age_ms`; FE menampilkan peringatan dan menonaktifkan tanda tangan (`PRICE_STALE`).
- `market_open`: jam bursa AS; dipakai band price guard (`guard_bps` vs `guard_bps_closed_market`).
- `onchain`: terisi bila snapshot yang sama sudah diposting `post_prices` untuk batch tersebut.

---

## 6. Market (saham)

### 6.1 `GET /v1/markets`

Menggantikan `STOCKS`, `filterStocks`, dan "Trending in SAMA".

Query:

| Param | Nilai | Default |
| --- | --- | --- |
| `tab` | `traded` \| `gain` \| `lose` \| `matched` \| `yours` | `traded` |
| `q` | teks cari (simbol/nama) | - |
| `limit` | 1 sampai 100 | 50 |

`tab=yours` butuh sesi (urut nilai kepemilikan); tanpa sesi `401`. `GET /v1/markets/trending` mengembalikan simbol urut trending (menggantikan `TRENDING`).

```json
{
  "data": [
    {
      "symbol": "NVDA", "label": "NVDAx", "name": "NVIDIA",
      "price": "186.42", "change_24h_pct": 1.84,
      "volume_24h_usd": "9120400.00", "matched_24h_usd": "42100.00",
      "spark": [184.1, 184.9, 185.3, 185.0, 186.42],
      "held_usd": "2941.51"
    }
  ],
  "meta": { "source": "coingecko+indexer", "attribution": { "name": "CoinGecko", "url": "https://www.coingecko.com" } }
}
```
- `spark`: 32 titik, 7 hari (sesuai `sparkline`), array number kecil (hanya untuk gambar; bukan untuk hitung uang).
- `held_usd`: hanya ada bila sesi, selain itu field dihilangkan.

### 6.2 `GET /v1/markets/{symbol}`

Query: `range=1D|1W|1M|1Y` (`StockRange`, default `1D`).

```json
{
  "data": {
    "symbol": "NVDA", "label": "NVDAx", "name": "NVIDIA",
    "description": "designs GPUs and AI chips used in data centers, gaming and cars",
    "price": "186.42",
    "range": "1D",
    "change_pct": 1.84,
    "series": [ [1765011600000, 183.9], [1765011900000, 184.1] ],
    "high": "187.10", "low": "183.20",
    "circles": ["nflx-nvda", "nvda-usdc"],
    "stats": { "volume_24h_usd": "9120400.00", "matched_24h_usd": "42100.00", "swaps_matched_24h": 186 }
  },
  "meta": { "source": "coingecko", "attribution": { "name": "CoinGecko", "url": "https://www.coingecko.com" } }
}
```
`series`: pasangan `[ts_ms, harga]` (number untuk gambar grafik; titik: 1D 48, 1W 42, 1M 60, 1Y 73 sesuai `STOCK_RANGES`, boleh dikurangi bila sumber hanya menyediakan lebih sedikit). Cache: 1D 30 dtk, rentang lain 5 menit.

### 6.3 `GET /v1/markets/{symbol}/trades`

Transaksi terakhir pada aset (P2), `limit` default 20:
```json
{
  "data": [
    { "id": "<TX_SIG>", "ts": 1765015000000, "kind": "circle", "side": "sell", "qty": "0.50", "usd": "93.21", "round": 482113 }
  ]
}
```

---

## 7. Pair dan Circle

Catatan konsep [U]: PRD v2 memakai model batch, dan Circles bukan produk di MVP (14.12). FE sudah punya layar Circles, jadi **Circle dipertahankan sebagai tampilan teragregasi per pasangan token** dari data batch, bukan entitas on-chain. `circle_id` = `"{a}-{b}"` terurut. Semua angka Circle dihitung indexer dari ring dan fill yang benar-benar settle.

### 7.1 `GET /v1/pairs/{a}/{b}/stats`

`{a}`/`{b}` simbol (`NVDA`, `USDC`); urutan tidak berpengaruh. Menggantikan `PairStats` / `mockPairStats`.

```json
{
  "data": {
    "pair": "nvda-usdc",
    "status": "busy",
    "people": 31,
    "agents": 3,
    "matched_24h_usd": "58900.00",
    "swaps_matched": 412,
    "avg_saved_pct": 0.33,
    "wait_seconds": 84,
    "samples": 412,
    "window_hours": 24
  }
}
```
- `status`: `"busy" | "steady" | "quiet" | "none"`; `none` berarti belum ada Circle untuk pasangan itu. Aturan hitung (server): berdasarkan `matched_24h_usd` dan `people` dengan ambang yang dikonfigurasi; disimpan di `Config` backend, bukan di FE.
- `people`: dompet unik dengan order terbuka atau settle dalam jendela; `agents`: yang berasal dari `/v1/agent/orders`.
- `avg_saved_pct`: dari Gap Monitor (bagian 18), **hanya** bila `samples >= minimal sampel` [U]; bila belum cukup sampel, `null` dan FE menyembunyikan klaim hemat.
- `wait_seconds`: median waktu dari order masuk sampai settle untuk pasangan ini.

### 7.2 `GET /v1/pairs/{a}/{b}/recent-matches`

Menggantikan `RecentMatch`. `limit` default 4.

```json
{
  "data": [
    {
      "id": "<RING_ID>", "kind": "match", "ts": 1765014800000,
      "sold": { "symbol": "NVDA", "amount": "0.50" },
      "got": { "symbol": "USDC", "amount": "93.20" },
      "people": 2, "saved_usd": "0.33", "round": 482113
    },
    { "id": "<RING_ID>", "kind": "ring", "ts": 1765014500000, "path": ["NVDA", "TSLA", "AAPL"], "people": 4, "saved_usd": "0.51", "round": 482112 }
  ]
}
```
`title`/`detail` dibentuk FE dari field terstruktur ini (jangan kirim kalimat jadi).

### 7.3 `GET /v1/circles`

Menggantikan `Circle[]`. Query: `sort=matched|people|saved|latest` (default `matched`), `tab=all|yours` (`yours` butuh sesi), `q` (opsional).

```json
{
  "data": [
    {
      "id": "nflx-nvda",
      "a": "NFLX", "b": "NVDA",
      "status": "busy",
      "people": 24, "agents": 2,
      "matched_24h_usd": "42100.00",
      "swaps": 186,
      "saved_pct": 0.34,
      "last_match_minutes": 1,
      "waiting": 5,
      "mine": false,
      "open": false,
      "ring": ["NFLX", "NVDA", "TSLA"]
    }
  ],
  "meta": { "source": "indexer", "totals": { "matched_24h_usd": "...", "swaps": 0 } }
}
```
- `mine`/`open` hanya benar bila ada sesi (user pernah swap di pasangan itu / punya order terbuka).
- `ring`: ring 3 token yang Circle ini ikuti (opsional).
- `meta.totals` dipakai `circles-stats.tsx` (`totals()`).

### 7.4 `GET /v1/circles/{id}`

```json
{
  "data": {
    "circle": { "...objek Circle seperti 7.3...": "..." },
    "sealed_orders": {
      "a": [ { "wallet": "4Hk2…9wPq", "seconds": 42 } ],
      "b": [ { "wallet": "9xQd…2LmA", "seconds": 118 } ]
    },
    "closed_matches": [
      { "id": "<RING_ID>", "ts": 1765014800000, "sold": { "symbol": "NFLX", "amount": "0.62" }, "got": { "symbol": "NVDA", "amount": "0.27" }, "people": 2, "saved_usd": "0.31", "round": 482112 }
    ],
    "current_batch": { "batch_no": 482113, "closes_at": 1765015320000 }
  }
}
```
- `sealed_orders`: antrean batch terbuka, **tersegel**: hanya `wallet` disamarkan dan `seconds` (umur order). Tidak ada jumlah. Sesuai PRD 7.2 ("Peer 2" / disamarkan) dan penyegelan level 1.
- `404 CIRCLE_NOT_FOUND`.

### 7.5 `GET /v1/circles/opening-soon`

Menggantikan `OPENING_SOON`: pasangan baru yang akan dibuka.
```json
{ "data": [ { "a": "TSLA", "b": "AAPL", "waiting": 18, "opens_in_seconds": 120 } ] }
```

---

## 8. Quote

### 8.1 `POST /v1/quote`

Menggantikan `buildQuote` (`Quote`). Sesi opsional: bila ada, `balance_ok` dan peringatan delegate dievaluasi untuk wallet itu.

Request (`SwapInput` + slippage):
```json
{
  "from": "NVDA",
  "to": "TSLA",
  "amount": "0.50",
  "mode": "in",
  "slippage": "0.5"
}
```
- `mode`: `"in"` (`amount` = yang dijual) atau `"out"` (`amount` = yang diterima).
- `slippage`: `"0.1" | "0.5" | "1.0" | "auto"`. `auto` dipilih server (berdasarkan `status` pair dan volatilitas) dan dikembalikan sebagai angka di `slippage_pct`.

Response `200`:
```json
{
  "data": {
    "quote_id": "01JF8Z...",
    "expires_at": 1765015230000,
    "from": "NVDA",
    "to": "TSLA",
    "sell": "0.50",
    "receive": "0.2431",
    "min_receive": "0.2419",
    "slippage_pct": 0.5,
    "usd": "93.21",
    "rate": "0.4862",
    "fee_usd": "0.093",
    "reference": {
      "source": "coingecko",
      "snapshot_id": "01JF8Z...",
      "price_from": "186.42",
      "price_to": "383.40",
      "fetched_at": 1765015198000,
      "age_ms": 2000
    },
    "match": {
      "low_pct": 40,
      "high_pct": 60,
      "mid": 0.5,
      "basis": "pair_history",
      "label": "estimate"
    },
    "jupiter": {
      "available": true,
      "receive": "0.2420",
      "price_impact_pct": 0.04,
      "route": "<ROUTE_LABEL>",
      "quoted_at": 1765015199000,
      "age_ms": 1000
    },
    "saved_usd": "0.28",
    "saved_label": "estimate",
    "pair": { "status": "steady", "people": 12, "agents": 1, "matched_24h_usd": "14700.00", "swaps_matched": 96, "avg_saved_pct": 0.3, "wait_seconds": 165 },
    "batch": { "batch_no": 482113, "closes_at": 1765015320000, "state": "open" },
    "guard": { "band_bps": 100, "market_open": true },
    "warnings": [
      { "code": "DELEGATE_WILL_BE_REPLACED", "message": "This token account already has a delegate. Approving SAMA replaces it.", "details": { "current_delegate": "<DELEGATE_BASE58>" } }
    ],
    "error": null
  },
  "meta": { "source": "coingecko+jupiter+indexer", "attribution": { "name": "CoinGecko", "url": "https://www.coingecko.com" } }
}
```
Aturan:
- `receive` = `sell * price_from * (1 - fee) / price_to` di harga acuan (bukan harga Jupiter). `min_receive = receive * (1 - slippage_pct/100)` dibulatkan ke bawah ke atom. Angka inilah yang masuk commitment on-chain.
- `match.low_pct/high_pct`: **estimasi** dari riwayat pair (`basis: "pair_history"`), dikuantisasi 5%; `label: "estimate"` wajib ditampilkan FE. Tidak boleh dipoles menjadi janji.
- `saved_usd`: estimasi berlabel `saved_label: "estimate"`; angka final hanya dari Gap Monitor dan Proof [PRD 7.2]. Bila `pair.avg_saved_pct` null, `saved_usd` null.
- `jupiter` memberi pembanding; `available=false` bila Jupiter gagal (jangan karang).
- `error`: `null` atau `{ "code": ..., "message": ... }` untuk kondisi yang menghalangi tanda tangan, mengganti string `error` di FE: `SAME_ASSET`, `AMOUNT_REQUIRED`, `INSUFFICIENT_BALANCE`, `PRICE_STALE`, `ASSET_PAUSED`, `ASSET_NOT_TRADABLE`, `ORDER_TOO_LARGE`, `ORDER_TOO_SMALL`, `BATCH_NOT_OPEN`. Status HTTP tetap `200` untuk kondisi bisnis ini (FE menampilkan sebagai pesan tombol); `4xx` hanya untuk request cacat (`VALIDATION_FAILED`).
- `warnings` tidak menghalangi, hanya perlu konfirmasi eksplisit (FR-F3, 14.1).
- `quote_id` berlaku sampai `expires_at` (30 detik) dan dikirim kembali saat `POST /v1/orders` agar server tahu snapshot harga mana yang dilihat user (audit, bukan pengikat harga: yang mengikat adalah `min_receive` + band on-chain).

Validasi: `from != to`, `amount` desimal positif, presisi tidak melebihi `decimals` aset, aset tradable.

---

## 9. Order

Alur: (1) FE meminta quote; (2) SDK membangun `place_order` + `approve_checked` dan user menandatangani sekali, transaksi dikirim **FE langsung ke RPC**; (3) FE memanggil `POST /v1/orders` dengan detail tersegel agar engine bisa mencocokkan; (4) server memverifikasi hash terhadap commitment **on-chain** (bagian 9.1) dan mulai melacak.

### 9.1 `POST /v1/orders`

Header: `Authorization`, `Idempotency-Key`.

Request:
```json
{
  "order": "<ORDER_PDA_BASE58>",
  "place_signature": "<TX_SIG_BASE58>",
  "batch_no": 482113,
  "sealed": {
    "owner": "<WALLET_BASE58>",
    "sell_mint": "<MINT_NVDAX>",
    "sell_amount": "50000000",
    "buy_mint": "<MINT_TSLAX>",
    "min_receive": "24190000",
    "nonce": "7",
    "salt": "<BASE64_32_BYTES>"
  },
  "options": { "route_remainder": true, "wait_minutes": 5 },
  "quote_id": "01JF8Z..."
}
```
Server memeriksa berurutan:
1. Sesi cocok dengan `sealed.owner`.
2. Akun order `order` ada on-chain (commitment level `confirmed` atau lebih), dimiliki program, `owner` cocok, status `Open`, `batch_no` cocok dan batch masih `Open`.
3. `sha256(owner ‖ nonce_le ‖ buy_mint ‖ min_receive_le ‖ salt)` sama dengan `commitment` on-chain (rumus di PRD bagian 8). Beda: `422 COMMITMENT_MISMATCH`.
4. `sell_mint`/`sell_amount` sama dengan state on-chain; `buy_mint` ≠ `sell_mint`; kedua aset tradable dan tidak dijeda.
5. Nilai USD ≤ `max_order_usd`; `min_receive > 0`.
6. `route_remainder`: dari setting `jup` FE; `wait_minutes`: dari setting `wait` (1, 3, 5), menentukan kapan sisa dirutekan ke Jupiter (tidak melewati penutupan batch).

Response `201`:
```json
{
  "data": {
    "order_id": "<ORDER_PDA_BASE58>",
    "batch_no": 482113,
    "status": "signed",
    "created_at": 1765015210000,
    "closes_at": 1765015320000,
    "expires_at": 1765015500000,
    "track_url": "/match?order=<ORDER_PDA_BASE58>"
  }
}
```
Idempoten: key sama + body sama = `200` dengan objek yang sama. Order yang sama didaftarkan dua kali dengan key beda: `200` objek yang ada (bukan error).

Error khas: `BATCH_NOT_OPEN`, `COMMITMENT_MISMATCH`, `ORDER_NOT_ON_CHAIN` (RPC belum melihat tx; FE mengulang dengan backoff, tersedia `retry_after_ms`), `ORDER_TOO_LARGE`, `ASSET_PAUSED`, `FORBIDDEN`.

### 9.2 `POST /v1/orders/bulk`

Untuk rebalance (satu tanda tangan, banyak `place_order`). Request:
```json
{
  "group_id": "01JF8Z...",
  "orders": [ { "order": "...", "place_signature": "...", "batch_no": 482113, "sealed": { }, "options": { } } ]
}
```
1 sampai 8 order (batas ukuran transaksi [CEK]). Semua order divalidasi; **atomik di sisi server**: bila satu gagal validasi, tidak ada yang didaftarkan (`422` dengan `details.index`). Response `201`: `{ "group_id", "orders": [ObjectOrder...] }`. `group_id` mengelompokkan leg sebagai satu "rebalance" di Activity.

### 9.3 `GET /v1/orders/{id}`

Satu bentuk untuk stepper `/match`, receipt, dan polling cadangan bila WS terputus. Menggantikan `MatchRun`, `SwapResult`, `RebalanceResult`. Pemilik order (sesi) mendapat detail penuh; publik hanya mendapat bentuk ringkas tersegel selama batch belum Settled (field bertanda **[owner]** dihilangkan).

```json
{
  "data": {
    "order_id": "<ORDER_PDA>",
    "kind": "swap",
    "group_id": null,
    "owner": "<WALLET_BASE58>",
    "status": "matching",
    "phase": "match",
    "outcome": null,
    "batch": { "batch_no": 482113, "state": "sealed", "opens_at": 1765015020000, "closes_at": 1765015320000, "seconds_left": 74 },
    "sell": { "symbol": "NVDA", "amount": "0.50", "usd": "93.21" },
    "buy": { "symbol": "TSLA", "min_receive": "0.2419", "estimate": "0.2431" },
    "circle": { "id": "nvda-tsla", "name": "NVDA · TSLA" },
    "timeline": [
      { "step": "signed", "at": 1765015210000, "tx": "<TX_SIG>" },
      { "step": "finding", "at": 1765015211000, "tx": null },
      { "step": "matching", "at": 1765015250000, "tx": null }
    ],
    "legs": [
      { "side": "sell", "symbol": "NVDA", "units": "0.50", "usd": "93.21", "circle_id": "nvda-tsla", "matched_units": "0.25", "jupiter_units": "0.00", "orders": 2 }
    ],
    "landings": [ { "ts": 1765015260000, "wallet": "4Hk2…9wPq", "units": "0.25", "agent": false } ],
    "result": null
  }
}
```

Setelah selesai, `status` ∈ `settled | routed | partially_matched | rejected | cancelled | expired | failed` dan `result` terisi:

```json
{
  "result": {
    "outcome": "partial",
    "headline": "Partly matched in SAMA",
    "sold": "0.50",
    "received": "0.2433",
    "spent": "0.50",
    "matched_units": "0.25",
    "matched_pct": 50.0,
    "jupiter_units": "0.25",
    "returned_units": "0.00",
    "min_receive": "0.2419",
    "saved_usd": "0.14",
    "saved_basis": "gapmon",
    "price_move_pct": null,
    "fills": [ { "ts": 1765015260000, "wallet": "4Hk2…9wPq", "units": "0.25", "agent": false } ],
    "ring": { "id": "<RING_ID>", "signature": "<TX_SIG>", "slot": 312448901, "path": ["NVDA", "TSLA"] },
    "jupiter": { "signature": "<TX_SIG>", "received": "0.1215", "quoted": "0.1216", "slippage_pct": 0.01 },
    "proof_url": "/explorer/round/482113",
    "verification": { "status": "passed", "checked_at": 1765015330000 }
  }
}
```
Pemetaan hasil ke FE (`Outcome`, bagian 7.3 PRD):

| `outcome` | Arti | Syarat |
| --- | --- | --- |
| `full` | Cocok penuh | `filled_sell == sell_amount` lewat ring |
| `partial` | Sebagian | ring parsial + sisa (Jupiter atau dikembalikan) |
| `none` | Tidak cocok | seluruhnya Jupiter atau dikembalikan |
| `failed` | Ditolak guard | harga basi/melenceng/di luar band, batch Rejected. `price_move_pct` terisi. Tidak ada token yang bergerak |
| `cancelled` | Dibatalkan | `cancel_order` saat batch terbuka, tanpa biaya |

`saved_usd`/`saved_basis`: `"gapmon"` (terukur) atau `null` (tidak tampil). Tidak pernah dari simulasi. Untuk `kind: "rebalance"`, bentuknya `result.legs[]` (per simbol: `side`, `symbol`, `units`, `usd`, `share` (porsi matched 0 sampai 1), `circle_id`), plus `matched_usd`, `jupiter_usd`, `total_after_usd`, `min_after_usd`.

Phase ke stepper FE: `status` `signed`→`find`, `finding`→`find`, `matching`→`match`, `settling`→`settle`, `rejected`→`failed`, sisanya `done`. Server mengirim **keduanya** (`status` rinci dan `phase` untuk stepper) agar FE tidak menurunkan sendiri. `seconds_left` dihitung dari `closes_at` server (bukan timer browser) [PRD US-4].

`404 ORDER_NOT_FOUND`; order orang lain tanpa sesi cocok dan batch belum Settled: bentuk ringkas tersegel (tanpa `buy`, `landings`, `result` rinci).

### 9.4 `GET /v1/me/orders`

Query: `status=open|closed|all` (default `open`), `limit`, `cursor`. Elemen = ringkasan 9.3 (tanpa `timeline`/`legs`). Dipakai menandai Circle `open` dan tombol job (`job-pill`).

### 9.5 Pembatalan (on-chain)

Tidak ada `DELETE /v1/orders`. Pembatalan = user menandatangani `cancel_order` (gratis selama batch Open). Indexer mengamati event dan mengubah status ke `cancelled` (stream `order.cancelled`). `POST /v1/orders/{id}/cancel-intent` **tidak** disediakan agar backend tidak pernah menjadi perantara dana.

### 9.6 `GET /v1/me/approvals`

Untuk "Revoke approval" (US-8, 14.1, FR-C9). Daftar token account milik wallet yang kini mendelegasikan ke PDA `auth`:

```json
{
  "data": [
    {
      "token_account": "<ATA_BASE58>",
      "symbol": "NVDA",
      "mint": "<MINT_NVDAX>",
      "delegate": "<AUTH_PDA>",
      "delegated_amount": "50000000",
      "delegated_display": "0.50",
      "order": "<ORDER_PDA>",
      "order_status": "open",
      "revocable_now": true,
      "revoke_reason": "ORDER_OPEN_OR_BATCH_REJECTED"
    }
  ]
}
```
`revocable_now`: selalu `true` bagi pemilik (revoke adalah operasi token biasa), namun `revoke_reason` menjelaskan bila batch Rejected (jalur keluar tegas, 14.4). FE menandatangani `revoke`/`cancel_order` sendiri.

---

## 10. Batch, Proof, Verifier

### 10.1 `GET /v1/batches/current`

Untuk hitung mundur dan status "Finding a Circle".

```json
{
  "data": {
    "batch_no": 482113,
    "state": "open",
    "opens_at": 1765015020000,
    "closes_at": 1765015320000,
    "seconds_left": 120,
    "order_count": 14,
    "wallets": 11,
    "pairs_open": 6,
    "next_batch_at": 1765015320000,
    "pda": "<BATCH_PDA>"
  }
}
```
`state` ∈ `open | sealed | priced | rejected | settling | settled`. Saat `sealed` ke atas, `closes_at` sudah lewat dan FE menampilkan "Matching".

### 10.2 `GET /v1/batches`

Daftar batch (Explorer). Query: `state`, `limit`, `cursor`. Elemen:
```json
{ "batch_no": 482113, "state": "settled", "opened_at": 1765015020000, "closed_at": 1765015320000, "settled_at": 1765015334000, "orders": 14, "rings": 3, "volume_usd": "1840.20", "matched_usd": "1190.55", "jupiter_usd": "649.65", "saved_usd": "4.05", "rejected_reason": null, "verification": "passed" }
```

### 10.3 `GET /v1/batches/{n}`

Objek di atas + `circle_ids`, `slot_range`, `duration_seconds`, `signatures` (sealed/priced/settled), `price_snapshot_id`.

### 10.4 `GET /v1/batches/{n}/proof`

Halaman Proof (US-6, AC-2). Hanya tersedia untuk batch `settled` atau `rejected` (selainnya `409 BATCH_NOT_FINAL`); di sini detail tersegel dibuka.

```json
{
  "data": {
    "batch_no": 482113,
    "state": "settled",
    "program_id": "<SAMA_PROGRAM_ID>",
    "timeline": {
      "opened": { "slot": 312448001, "signature": "<TX_SIG>", "ts": 1765015020000 },
      "sealed": { "slot": 312448550, "signature": "<TX_SIG>", "ts": 1765015320000 },
      "priced": { "slot": 312448562, "signature": "<TX_SIG>", "ts": 1765015324000 },
      "settled": { "slot": 312448901, "signature": "<TX_SIG>", "ts": 1765015334000 }
    },
    "price_snapshot": {
      "snapshot_id": "01JF8Z...",
      "fetched_at": 1765015322000,
      "age_at_post_ms": 2400,
      "source": "coingecko",
      "attribution": { "name": "CoinGecko", "url": "https://www.coingecko.com" },
      "cross_check": { "source": "pyth|jupiter|none", "max_deviation_bps": 7, "performed_onchain": false },
      "prices": [ { "symbol": "NVDA", "price": "186.42", "market_open": true, "band_bps": 100 } ]
    },
    "rings": [
      {
        "ring_id": "<RING_ID>",
        "signature": "<TX_SIG>",
        "slot": 312448901,
        "path": ["NVDA", "TSLA", "AAPL"],
        "legs": [
          { "order": "<ORDER_PDA>", "wallet": "4Hk2…9wPq", "sell": { "symbol": "NVDA", "amount": "0.50" }, "receive": { "symbol": "TSLA", "amount": "0.2433" }, "min_receive": "0.2419", "min_ok": true, "commitment_ok": true }
        ],
        "compute_units": null,
        "tx_size_bytes": null
      }
    ],
    "jupiter": [
      { "order": "<ORDER_PDA>", "signature": "<TX_SIG>", "sell": { "symbol": "NVDA", "amount": "0.25" }, "received": { "symbol": "TSLA", "amount": "0.1215" }, "quoted": "0.1216", "min_ok": true, "route": "<ROUTE_LABEL>" }
    ],
    "rejected": null,
    "verification": { "status": "passed", "verifier_rpc": "secondary", "checked_at": 1765015340000, "checks": [ { "name": "balances_match_plan", "ok": true }, { "name": "commitments_open_match", "ok": true }, { "name": "min_receive_respected", "ok": true }, { "name": "price_within_band", "ok": true }, { "name": "conservation", "ok": true } ] },
    "disclosures": [ "The reference price comes from one keeper. The program does not cross-check it on-chain for these assets." ]
  }
}
```
- `compute_units`/`tx_size_bytes`: **`null` sampai diukur** [PRD 11 Performa, UKUR]; jangan diisi angka tebakan.
- `disclosures[]`: pernyataan jujur otomatis, antara lain bila cek silang on-chain Pyth tidak ada (14.2) dan penyegelan level 1 (bagian 8 PRD).
- Bila `rejected`: `{ "reason": "PRICE_STALE"|"PRICE_OUT_OF_BAND"|"CROSSCHECK_FAILED"|"PAUSED"|"OPERATOR_REJECT", "detail": "...", "at": <ms>, "revoke_path": true }`; `rings` kosong.

### 10.5 `GET /v1/batches/{n}/verification`

`verification` dari 10.4 saja (ringan, untuk polling badge). Selama belum dijalankan: `{ "status": "pending" }`. Status: `pending | running | passed | failed | unavailable`. Bila `failed`, `checks[].detail` menjelaskan kegagalan (jangan disembunyikan).

### 10.6 `POST /v1/verify` (opsional, tidak disarankan di MVP)

Verifikasi sisi klien memakai `verifyRing` di SDK dengan RPC user (US-7). Endpoint ini **tidak ada**; hasil verifier server hanya dibaca (10.5).

---

## 11. Rebalance dan Target

### 11.1 `GET /v1/target/presets`

Menggantikan `TARGET_PRESETS`:
```json
{ "data": [ { "key": "suggested", "label": "SAMA suggested", "target": { "NVDA": 30, "TSLA": 15, "AAPL": 25, "NFLX": 20, "USDC": 10 } } ], "meta": { "target_symbols": ["NVDA", "TSLA", "AAPL", "NFLX", "USDC"] } }
```
`target_symbols` menggantikan konstanta `TARGET_SYMBOLS`: aset yang tercakup target dan rencana.

### 11.2 `GET /v1/me/target` dan `PUT /v1/me/target`

```json
{ "data": { "target": { "NVDA": 30, "TSLA": 15, "AAPL": 25, "NFLX": 20, "USDC": 10 }, "updated_at": 1765000000000, "is_default": false } }
```
`PUT` body `{ "target": { ... } }` (header `Idempotency-Key`). Validasi: kunci ⊆ `target_symbols`, integer 0 sampai 100, jumlah **tepat 100**, aset tidak dijeda. Gagal: `422 TARGET_INVALID` dengan `details: { "sum": 95, "missing": [], "unknown": [] }`.

### 11.3 `POST /v1/rebalance/plan`

Menggantikan `driftRows`, `buildPlan`, `rebalanceInfo` (FR-B10). Server menghitung dari saldo on-chain terbaru (bukan dari kiriman FE), sehingga tidak ada manipulasi saldo.

Request (target opsional; default target tersimpan):
```json
{ "target": { "NVDA": 30, "TSLA": 15, "AAPL": 25, "NFLX": 20, "USDC": 10 }, "slippage": "0.5" }
```
Response `200`:
```json
{
  "data": {
    "plan_id": "01JF8Z...",
    "expires_at": 1765015230000,
    "portfolio_usd": "6394.58",
    "drift_pct": 19.0,
    "rows": [
      { "symbol": "NVDA", "value_usd": "2941.51", "current_pct": 46.0, "target_pct": 30, "diff_pct": -16.0 }
    ],
    "trades": [
      { "side": "sell", "symbol": "NVDA", "units": "5.4", "usd": "1023.10", "circle_id": "nvda-usdc", "circle_name": "NVDA · USDC", "min_receive": "1011.0" }
    ],
    "total_usd": "1840.20",
    "min_after_usd": "6371.00",
    "skipped": [ { "symbol": "AAPL", "reason": "BELOW_MIN_DIFF", "detail": "Change under 1 point." } ],
    "info": {
      "pairs": [ { "a": "NVDA", "b": "AAPL", "usd": "620.00", "low_pct": 40, "high_pct": 60, "stats": { "status": "steady", "people": 12, "agents": 1, "matched_24h_usd": "14700.00", "swaps_matched": 96, "avg_saved_pct": 0.3, "wait_seconds": 165 } } ],
      "traded_usd": "1840.20",
      "low_pct": 35, "high_pct": 55, "mid": 0.45,
      "people": 24, "circles": 3,
      "wait_seconds": 165,
      "fee_usd": "1.84",
      "saved_usd": "2.10", "saved_label": "estimate"
    },
    "reference": { "snapshot_id": "01JF8Z...", "fetched_at": 1765015198000 },
    "batch": { "batch_no": 482113, "closes_at": 1765015320000 },
    "warnings": []
  },
  "meta": { "source": "coingecko+indexer+jupiter", "attribution": { "name": "CoinGecko", "url": "https://www.coingecko.com" } }
}
```
Aturan: perubahan di bawah `min_diff_pct` (1 poin) dilewati dan dicantumkan di `skipped`. USDC adalah leg kas (tidak muncul sebagai trade). `min_after_usd = portfolio_usd - total_usd * (max slippage)` sesuai minimal yang dijaga. FE lalu membangun satu `place_order` per leg, menandatangani **sekali**, dan memanggil `POST /v1/orders/bulk` dengan `group_id = plan_id`.

Error: `PORTFOLIO_EMPTY` (`422`), `TARGET_INVALID`, `PRICE_STALE`, `UPSTREAM_UNAVAILABLE`.

---

## 12. Portfolio, riwayat nilai, hemat

Kepemilikan sebenarnya dibaca FE dari RPC (PRD 7.1). Endpoint ini kemudahan satu panggilan yang sudah divaluasi dengan harga acuan yang sama dengan sisanya, supaya angka Home konsisten.

### 12.1 `GET /v1/me/portfolio`

Menggantikan `Balances` + tabel "Your assets".
```json
{
  "data": {
    "total_usd": "6394.58",
    "change": { "range": "1D", "usd": "63.31", "pct": 1.0 },
    "holdings": [
      {
        "symbol": "NVDA", "label": "NVDAx", "name": "NVIDIA", "mint": "<MINT_NVDAX>",
        "token_account": "<ATA_BASE58>",
        "balance": "15.78", "balance_atoms": "1578000000",
        "price": "186.42", "value_usd": "2941.51",
        "current_pct": 46.0, "target_pct": 30,
        "delegated_atoms": "0"
      }
    ],
    "asset_count": 5,
    "network": "solana"
  },
  "meta": { "source": "chain+coingecko", "as_of": 1765015200000, "attribution": { "name": "CoinGecko", "url": "https://www.coingecko.com" } }
}
```
`target_pct` dari 11.2; `delegated_atoms` > 0 menandakan approval SAMA (menghubungkan ke 9.6). Wallet baru (tanpa aset): `holdings: []`, `total_usd: "0"` (FE menampilkan keadaan kosong).

### 12.2 `GET /v1/me/portfolio/history`

Menggantikan `mockPortfolioSeries`. Query `range=1H|1D|1W|1M|1Y|All`.
```json
{
  "data": {
    "range": "1D",
    "change_pct": 1.0, "change_usd": "63.31", "word": "today",
    "points": [ [1765011600000, 6331.27], [1765011900000, 6340.10] ]
  }
}
```
Titik dihitung dari snapshot saldo harian + harga historis; untuk wallet baru, rentang dipotong sejak `first_seen`. `points` number (gambar). Bila riwayat belum cukup: `points` kosong dan `meta.partial=true`.

### 12.3 `GET /v1/me/saved`

Menggantikan `MOCK_SAVED_30D`. Query `days=30`.
```json
{ "data": { "days": 30, "saved_usd": "18.42", "trades": 9, "matched_pct": 71, "basis": "gapmon", "since": 1762420000000 } }
```
`basis`: `"gapmon"` bila hemat dihitung dari pengukuran Gap Monitor per ring; `null` + `saved_usd: null` bila belum ada pengukuran (FE menyembunyikan kartu). `matched_pct` = porsi nilai yang match di SAMA dari seluruh order user dalam jendela.

---

## 13. Activity

Menggantikan `Activity[]` (`swap`, `rebalance`, `deposit`, `withdraw`). Sumber: order SAMA (indexer) + transfer token masuk/keluar wallet (parser transaksi; ditandai `deposit`/`withdraw` seperti tipe FE, ditampilkan "Received"/"Sent").

### 13.1 `GET /v1/me/activity`

Query: `kind=swap|rebalance|received|sent|all` (default `all`), `limit`, `cursor`.

Respons (varian per `kind`, tag diskriminator `kind`):
```json
{
  "data": [
    {
      "id": "01JF8Z...", "kind": "swap", "ts": 1765014800000,
      "from": { "symbol": "NVDA", "amount": "0.50" },
      "to": { "symbol": "TSLA", "amount": "0.2433" },
      "matched_pct": 50.0,
      "circle_id": "nvda-tsla", "circle_name": "NVDA · TSLA",
      "saved_usd": "0.14",
      "failed": false, "returned": false,
      "order": "<ORDER_PDA>", "signature": "<TX_SIG>", "round": 482113
    },
    {
      "id": "01JF8Z...", "kind": "rebalance", "ts": 1765010000000,
      "trades": 4, "usd": "1840.20", "matched_pct": 62.0, "saved_usd": "2.10",
      "failed": false, "group_id": "01JF8Z...", "signature": "<TX_SIG>", "round": 482100
    },
    {
      "id": "01JF8Z...", "kind": "received", "ts": 1764990000000,
      "amount": "500.00", "symbol": "USDC", "address": "<FROM_WALLET>", "signature": "<TX_SIG>"
    },
    {
      "id": "01JF8Z...", "kind": "sent", "ts": 1764980000000,
      "amount": "100.00", "symbol": "USDC", "address": "<TO_WALLET>", "signature": "<TX_SIG>"
    }
  ],
  "meta": { "cursor": { "next": null, "has_more": false } }
}
```
Catatan kompatibilitas: tipe FE memakai `"deposit"`/`"withdraw"`; kontrak memakai `received`/`sent` yang lebih benar untuk non-custodial. FE memetakan (`received→deposit`, `sent→withdraw`) di adapter [U], atau mengganti nama tipe FE sekaligus (disarankan, perubahan kecil).
`failed=true` untuk swap yang ditolak guard (tidak ada token bergerak), `returned=true` bila token kembali ke wallet tanpa match.

### 13.2 `GET /v1/me/activity/{id}`

Detail untuk drawer (`activity-detail.tsx`): objek 13.1 + field yang ditampilkan drawer:
```json
{
  "data": {
    "...": "objek aktivitas",
    "paid": { "symbol": "NVDA", "amount": "0.50" },
    "got": { "symbol": "TSLA", "amount": "0.2433" },
    "rest": "jupiter",
    "price_vs_reference": { "within_guard": true, "guard_pct": 1.0, "move_pct": 0.2 },
    "legs": [ ],
    "proof_url": "/explorer/round/482113",
    "explorer_url": "https://explorer.solana.com/tx/<TX_SIG>"
  }
}
```
`rest`: `"none" | "jupiter" | "returned" | "nothing_traded"`.

---

## 14. Notifikasi

Menggantikan `MOCK_ALERTS` (`Alert`). Server membuat notifikasi dari event on-chain/engine dan menyaringnya dengan preferensi user (bagian 15) **di server**, sehingga push dan daftar konsisten.

### 14.1 `GET /v1/me/notifications`

Query: `limit` (default 20), `cursor`, `unread=true`.
```json
{
  "data": [
    {
      "id": "01JF8Z...",
      "kind": "nSwap",
      "icon": "merge",
      "title": "3 swaps matched in Circle NVDA · NFLX",
      "detail": "Saved $4.05 vs Jupiter",
      "href": "/circles/nflx-nvda",
      "created_at": 1765014900000,
      "minutes_ago": 1,
      "read": false
    }
  ],
  "meta": { "unread": 2, "cursor": { "next": null, "has_more": false } }
}
```
- `kind` ∈ `nSwap | nPartial | nRebal | nAgent | nPrice | null` (sama dengan kunci `Settings`); `null` = selalu tampil (mis. "Circle baru dibuka").
- `icon`: nama ikon yang dikenal FE (`IconName`); server memilih dari daftar tetap: `merge | refresh | clock | rebalance | alert | route`.
- `title`/`detail`: teks Inggris jadi dari template server (i18n ID/EN ditangani FE lewat `kind` + `params`; bila diperlukan, tambah `params` objek). [U]

### 14.2 `POST /v1/me/notifications/clear`

Menandai semua terhapus ("clear"): `204`. `POST /v1/me/notifications/read` body `{ "ids": ["..."] }` (kosong = semua) → `204`.

Notifikasi baru juga dikirim lewat stream `notification.created` (bagian 20).

---

## 15. Settings

FE saat ini menyimpan di `localStorage` (`sama.settings`). Sinkron server agar notifikasi tersaring benar dan konsisten antar perangkat. Tema dikelola FE (tidak masuk server).

### 15.1 `GET /v1/me/settings`, `PUT /v1/me/settings`

```json
{
  "data": {
    "slip": "0.5",
    "wait": 5,
    "track": "button",
    "jup": true,
    "nSwap": true,
    "nPartial": true,
    "nRebal": true,
    "nAgent": true,
    "nPrice": false,
    "hide": false,
    "updated_at": 1765000000000
  }
}
```
Pemetaan perilaku: `slip` → default slippage quote; `wait` (1, 3, 5) → `options.wait_minutes` order; `jup` → `options.route_remainder`; `track` → hanya UI; `hide` → hanya UI (masking angka di FE; server tetap mengirim angka); `n*` → filter notifikasi.

`PUT` menerima objek parsial (`PATCH` semantik), mengembalikan objek lengkap. Validasi: `slip ∈ {"0.1","0.5","1.0","auto"}`, `wait ∈ {1,3,5}`, boolean lainnya. `422 VALIDATION_FAILED` selain itu. Tanpa sesi, FE tetap memakai `localStorage` (mode tamu).

---

## 16. Transfer (Receive / Send)

Receive = tampilan alamat + QR (FE, tanpa API). Send = transfer SPL ditandatangani user dan dikirim FE ke RPC. API hanya membantu validasi dan estimasi.

### 16.1 `GET /v1/me/recipients`

Menggantikan "Recent" (dari `activities` bertipe withdraw). Query `limit=3`.
```json
{ "data": [ { "address": "<WALLET_BASE58>", "last_sent_at": 1764980000000, "count": 2 } ] }
```

### 16.2 `POST /v1/transfers/estimate`

Request:
```json
{ "to": "<WALLET_BASE58>", "symbol": "USDC", "amount": "100.00" }
```
Response:
```json
{
  "data": {
    "valid": true,
    "to_is_own_wallet": false,
    "to_is_on_curve": true,
    "recipient_ata_exists": false,
    "needs_ata_creation": true,
    "ata_rent_sol": "0.00203928",
    "network_fee_usd": "0.002",
    "total_fee_usd": "0.35",
    "balance_ok": true,
    "warnings": [ { "code": "RECIPIENT_NEEDS_ACCOUNT", "message": "The recipient has no account for this token yet. Creating it costs a little SOL." } ],
    "error": null
  },
  "meta": { "source": "chain" }
}
```
`error`: `null` atau `{ "code": "INVALID_ADDRESS" | "OWN_WALLET" | "INSUFFICIENT_BALANCE" | "ASSET_NOT_TRANSFERABLE", "message": "..." }` (`200` untuk kondisi bisnis). Penting karena transfer ke wallet tanpa ATA butuh SOL ekstra dan mint Token-2022 bisa punya aturan transfer [CEK]. Estimasi biaya ini menggantikan konstanta `NETWORK_FEE_USD`.

Pengiriman: FE membangun `transfer_checked` (SDK), user menandatangani, FE mengirim ke RPC. Indexer menambah `sent`/`received` ke Activity. Tidak ada `POST /v1/transfers`.

---

## 17. Explorer dan Search

Semua publik. Sumber: indexer on-chain. `mine` dan `counterparties` hanya ada bila relevan/ada sesi.

### 17.1 `GET /v1/explorer/stats`

Menggantikan `network-stats` / angka kepala Explorer.
```json
{
  "data": {
    "tx_24h": 1284, "volume_24h_usd": "184020.55", "saved_24h_usd": "612.30", "saved_basis": "gapmon",
    "tx_total": 1282730, "wallets_total": 48213,
    "current_round": 482113, "rounds_24h": 288,
    "avg_round_seconds": 14, "last_round_at": 1765015334000,
    "verification": { "passed": 286, "failed": 0, "pending": 2 }
  }
}
```
`saved_24h_usd` hanya terisi dari Gap Monitor. Total (`tx_total`, `wallets_total`) hitungan indeks sejak peluncuran, bukan basis rekaan (`TX_BASE`/`WALLET_BASE` di FE adalah fixture).

### 17.2 `GET /v1/explorer/daily`

Menggantikan grafik 7 hari: `days=7`.
```json
{ "data": [ { "date": "2026-12-05", "volume_usd": "20400.10", "tx": 214, "saved_usd": "70.2" } ] }
```

### 17.3 `GET /v1/explorer/txs`

Query: `filter=all|circle|ring|jupiter|failed` (`TxFilter`), `circle`, `symbol`, `wallet`, `limit`, `cursor`.
```json
{
  "data": [
    {
      "id": "<TX_SIG>", "ts": 1765015334000,
      "kind": "ring", "circle_id": "nflx-nvda",
      "a": "NVDA", "b": "TSLA", "third": "AAPL",
      "qty": "0.50", "usd": "93.21", "out": "0.2433",
      "saved_usd": "0.31", "fee_usd": "0.09",
      "wallet": "<WALLET_BASE58>", "counterparties": ["<W2>", "<W3>"],
      "failed": false, "round": 482113, "mine": false
    }
  ],
  "meta": { "cursor": { "next": "...", "has_more": true } }
}
```
`kind`: `circle` (dua arah), `ring` (3+), `jupiter` (tidak match, rute keluar). `round` `null` bila belum diselesaikan. `saved_usd` null bila belum terukur.

### 17.4 `GET /v1/explorer/txs/{signature}`

Objek 17.3 + `slot`, `block_time`, `compute_units` (null sampai diukur), `fee_lamports`, `order`, `ring_id`, `legs[]`, `solana_explorer_url`. `404 TX_NOT_FOUND`.

### 17.5 `GET /v1/explorer/rounds` dan `/rounds/{n}`

Menggantikan `Round`.
```json
{
  "n": 482113, "ts": 1765015334000, "slot": 312448901, "signature": "<TX_SIG>",
  "tx_ids": ["<TX_SIG>"], "volume_usd": "1840.20", "saved_usd": "4.05",
  "circle_ids": ["nflx-nvda"], "duration_seconds": 14,
  "state": "settled", "verification": "passed"
}
```
Detail `/rounds/{n}` = objek ini + 10.3 + daftar `txs` (17.3). `n` = `batch_no` [K].

### 17.6 `GET /v1/explorer/addresses/{address}`

```json
{
  "data": {
    "address": "<WALLET_BASE58>", "short": "7xKp…3fQe",
    "first_seen": 1763000000000, "tx_count": 24, "volume_usd": "5120.40", "saved_usd": "11.20",
    "agent": false, "is_me": false,
    "circles": ["nflx-nvda"],
    "recent_txs": [ ]
  }
}
```
Tidak menampilkan saldo (hanya yang berasal dari aktivitas SAMA). `is_me` hanya benar bila sesi cocok.

### 17.7 `GET /v1/search`

Menggantikan `searchApp` (topbar) **dan** `search.ts` explorer (`SearchHit`). Query: `q` (wajib, 1 sampai 64 karakter), `scope=app|explorer|all` (default `all`), `limit` (default 8, maks 20).

```json
{
  "data": [
    { "type": "Token", "title": "NVDAx · NVIDIA", "detail": "Stock", "href": "/markets/NVDA", "symbols": ["NVDA"], "mono": false },
    { "type": "Circle", "title": "NFLX ↔ NVDA", "detail": "Circle", "href": "/circles/nflx-nvda", "symbols": ["NFLX", "NVDA"], "mono": false },
    { "type": "Round", "title": "Round #482113", "detail": "14 orders · settled", "href": "/explorer/round/482113", "mono": false },
    { "type": "Transaction", "title": "5Kd9…tR2w", "detail": "Ring match", "href": "/explorer/tx/<TX_SIG>", "mono": true },
    { "type": "Wallet", "title": "7xKp…3fQe", "detail": "24 transactions", "href": "/explorer/address/<WALLET_BASE58>", "mono": true }
  ]
}
```
`type`: `Token | Circle | Round | Transaction | Wallet | Page`. Halaman statis (`Page`) tetap dari FE (`NAV`), server tidak mengirimnya. Deteksi pola: angka → Round; 87 sampai 88 karakter base58 → tx; 32 sampai 44 karakter base58 → wallet/mint; selain itu teks → Token/Circle. Cocok persis (tx/wallet) dicari langsung ke indeks tanpa mengembalikan 404 palsu: bila tidak ketemu, `data: []`.

---

## 18. Gap Monitor

Sumber satu-satunya klaim hemat yang boleh tampil (PRD 3, 7.2, FR-B9). Mengukur 20 sampai 30 pasangan pada jam bursa dan akhir pekan: biaya rotasi via USDC (dua langkah Jupiter live) vs penyilangan di harga acuan.

### 18.1 `GET /v1/gapmon/summary`

```json
{
  "data": {
    "window": { "from": 1764400000000, "to": 1765015200000 },
    "pairs_measured": 24,
    "samples": 310,
    "market_open_samples": 190,
    "market_closed_samples": 120,
    "gap_bps": { "median": 38, "p25": 22, "p75": 61, "min": 4, "max": 140 },
    "saved_usd_per_1000": { "median": "3.80", "p25": "2.20", "p75": "6.10" },
    "note": "Measured, not simulated. A small gap means pools are deep and SAMA saves little.",
    "last_run_at": 1765015000000
  },
  "meta": { "source": "gapmon" }
}
```
Dengan sampel terlalu sedikit: `samples` kecil dan `gap_bps` `null`. **Hasil kecil tampil apa adanya** [PRD 15].

### 18.2 `GET /v1/gapmon/pairs`

Elemen: `{ "pair": "nvda-tsla", "samples": 14, "gap_bps_median": 41, "via_usdc_cost_bps": 63, "cross_cost_bps": 22, "market_open_share": 0.62, "last_at": 1765015000000 }`.

---

## 19. Agent API + x402 (P2, potong duluan bila waktu mepet)

`POST /v1/agent/orders` memungkinkan agent mengirim order lewat API berbayar x402 (FR-B11). Tetap non-custodial: agent juga menandatangani `place_order` sendiri; API hanya mendaftarkan detail tersegel (seperti 9.1) dengan label `agent=true` (yang memunculkan "AI agent" di UI).

- Tanpa pembayaran: `402 Payment Required` dengan header `X-Payment-Requirements` (skema x402: jaringan Solana, aset, jumlah, `payTo`, `resource`, `deadline`).
- Dengan header `X-Payment` (bukti pembayaran): server memverifikasi lewat fasilitator, lalu memproses seperti 9.1.
- Request/response = 9.1, ditambah `agent: { "name": "...", "ref": "..." }` (opsional) dan respons memuat `payment: { "settled": true, "signature": "<TX_SIG>" }`.
- Autentikasi agent: tanda tangan permintaan oleh wallet agent (header `X-Sama-Signature` atas hash body + timestamp) alih-alih sesi SIWS.

Detail skema x402 dikunci setelah [CEK] spesifikasi terbaru; endpoint ini tidak boleh memblokir jalur P0.

---

## 20. WebSocket `/v1/stream`

Satu koneksi untuk status order, siklus batch, ticker Explorer, dan notifikasi. Menggantikan timer browser (PRD US-4) dan `Ledger` fixture di Explorer.

### 20.1 Koneksi

`wss://{host}/v1/stream`. Otentikasi opsional: kirim token di pesan pertama (bukan di URL, supaya tidak masuk log):
```json
{ "op": "auth", "token": "<ACCESS_TOKEN>" }
```
→ `{ "op": "auth.ok", "address": "<WALLET_BASE58>" }` atau `{ "op": "error", "code": "TOKEN_EXPIRED" }`.

### 20.2 Pesan klien → server

```json
{ "op": "subscribe", "channels": ["batches", "explorer", "order:<ORDER_PDA>", "me"] }
{ "op": "unsubscribe", "channels": ["explorer"] }
{ "op": "ping", "t": 1765015200000 }
```
| Channel | Auth | Isi |
| --- | --- | --- |
| `batches` | tidak | `batch.*` |
| `explorer` | tidak | `ring.settled`, `proof.verified`, `tx.new` (ticker) |
| `circle:{id}` | tidak | perubahan antrean/ronde Circle |
| `order:{id}` | pemilik | semua event order itu |
| `me` | ya | event semua order milik wallet + `notification.created` |

Batas: 50 channel per koneksi. Channel tak dikenal: `{ "op": "error", "code": "UNKNOWN_CHANNEL" }`.

### 20.3 Pesan server → klien

Format seragam:
```json
{ "op": "event", "channel": "batches", "type": "batch.sealed", "seq": 10492, "ts": 1765015320000, "data": { } }
```
- `seq`: monoton per koneksi. Klien yang menemukan celah memanggil REST untuk sinkron ulang.
- Tidak ada replay penuh; saat reconnect, klien mengambil keadaan terkini lewat REST (9.3, 10.1) lalu subscribe lagi.

| `type` | `data` |
| --- | --- |
| `batch.opened` | `{ "batch_no", "opens_at", "closes_at" }` |
| `batch.sealed` | `{ "batch_no", "orders", "signature" }` |
| `batch.priced` | `{ "batch_no", "snapshot_id", "signature" }` |
| `batch.rejected` | `{ "batch_no", "reason", "revoke_path": true }` |
| `ring.settled` | `{ "batch_no", "ring_id", "signature", "slot", "path", "volume_usd" }` |
| `order.status` | `{ "order_id", "status", "phase", "at" }` (tiap perubahan status) |
| `order.routed` | `{ "order_id", "signature", "received", "units" }` |
| `order.settled` | `{ "order_id", "outcome", "received" }` |
| `order.cancelled` | `{ "order_id", "signature" }` |
| `proof.verified` | `{ "batch_no", "status" }` |
| `tx.new` | objek `Tx` ringkas (17.3), untuk ticker Explorer |
| `notification.created` | objek notifikasi (14.1) |

Heartbeat: server mengirim `{ "op": "ping" }` tiap 20 detik; klien membalas `pong` dalam 10 detik atau koneksi ditutup (`1001`). Penutupan kode `4401` = auth, `4429` = rate limit, `1012` = restart layanan (klien reconnect dengan backoff 1, 2, 4, 8 detik maksimum 30 detik + jitter).

Fallback: bila WS gagal, FE polling `GET /v1/orders/{id}` (2 detik) dan `GET /v1/batches/current` (5 detik).

---

## 21. Model status

### 21.1 Order (`status`)

```
signed ──► finding ──► matching ──► settling ──► settled
   │           │            │            │
   │           │            │            └─► routed (sisa lewat Jupiter) ─► settled|partially_matched
   │           └────────────┴──► rejected   (batch Rejected: guard)
   └─► cancelled   (user, batch Open)
   └─► expired     (melewati expires_at tanpa settle)
   └─► failed      (kegagalan eksekusi, mis. ring gagal total dan Jupiter gagal)
```
| `status` | `phase` (stepper) | Sumber |
| --- | --- | --- |
| `signed` | `find` | event `OrderPlaced` |
| `finding` | `find` | batch Open |
| `matching` | `match` | batch Sealed/Priced |
| `settling` | `settle` | batch Settling |
| `routed` | `settle` | `mark_routed` |
| `settled` / `partially_matched` | `done` | `RingSettled` + routed |
| `rejected` | `failed` | `BatchRejected` |
| `cancelled` | `done` | `OrderCancelled` |
| `expired` / `failed` | `failed` | engine/indexer |

Status hanya berubah berdasarkan **event on-chain atau hasil eksekusi engine yang tercatat**, tidak oleh timer.

### 21.2 Batch (`state`)

`open → sealed → priced → settling → settled`, atau `sealed → rejected`. Mengikuti siklus PRD 8.

### 21.3 Verifikasi

`pending → running → passed | failed | unavailable`.

---

## 22. Katalog kode error

HTTP / `code` / arti / `details`:

| HTTP | `code` | Arti | `details` |
| --- | --- | --- | --- |
| 400 | `BAD_REQUEST` | JSON cacat | - |
| 401 | `UNAUTHENTICATED` | tanpa/invalid token | - |
| 401 | `TOKEN_EXPIRED` | access token habis, refresh dulu | - |
| 401 | `SIGNATURE_INVALID` | tanda tangan SIWS salah | - |
| 401 | `NONCE_INVALID` | nonce dipakai/kedaluwarsa | - |
| 403 | `FORBIDDEN` | sesi bukan pemilik resource | - |
| 403 | `REGION_RESTRICTED` | (hanya peringatan; dipakai bila kebijakan memblokir) | `region` |
| 404 | `NOT_FOUND` | umum | - |
| 404 | `ASSET_NOT_FOUND`, `ORDER_NOT_FOUND`, `BATCH_NOT_FOUND`, `CIRCLE_NOT_FOUND`, `TX_NOT_FOUND`, `ADDRESS_NOT_FOUND` | spesifik | `id` |
| 409 | `IDEMPOTENCY_KEY_REUSED` | key sama, body beda | - |
| 409 | `BATCH_NOT_OPEN` | batch bukan Open | `batch_no`, `state` |
| 409 | `BATCH_NOT_FINAL` | proof diminta sebelum final | `state` |
| 409 | `ORDER_ALREADY_REGISTERED` | beda wallet | - |
| 422 | `VALIDATION_FAILED` | field salah | `fields: [{path, message}]` |
| 422 | `COMMITMENT_MISMATCH` | hash tidak cocok on-chain | - |
| 422 | `ORDER_NOT_ON_CHAIN` | akun order belum terlihat | `retry_after_ms` |
| 422 | `ORDER_TOO_LARGE` / `ORDER_TOO_SMALL` | batas nilai | `max_usd` / `min_usd`, `usd` |
| 422 | `ASSET_PAUSED` / `ASSET_NOT_TRADABLE` | aset dijeda/dikecualikan | `symbol`, `reason` |
| 422 | `TARGET_INVALID` | bobot salah | `sum`, `missing`, `unknown` |
| 422 | `PORTFOLIO_EMPTY` | tidak ada yang direbalance | - |
| 422 | `PRICE_STALE` | harga acuan basi | `age_ms`, `max_age_ms` |
| 429 | `RATE_LIMITED` | terlalu sering | `retry_after_ms` |
| 500 | `INTERNAL` | tak terduga (id untuk laporan) | - |
| 502 | `UPSTREAM_ERROR` | CoinGecko/Jupiter/RPC mengembalikan galat | `upstream` |
| 503 | `UPSTREAM_UNAVAILABLE` | sumber tidak tersedia, tidak ada angka cadangan | `upstream`, `retry_after_ms` |
| 503 | `PAUSED` | protokol dijeda | `scope: global|asset` |
| 503 | `MAINTENANCE` | pemeliharaan | `until` |

Aturan: kondisi bisnis yang diharapkan di UI (saldo kurang, jumlah kosong) di endpoint **quote/estimate** dikembalikan `200` dengan field `error`; di endpoint **tulis** menjadi `4xx` di atas.

---

## 23. Implementasi Rust

Repo: `sama-backend-rust/` (Cargo workspace; kontrak harus identik dengan `sama-api`). Stack: `tokio`, `axum 0.8`, `tower-http`, `serde`, `rust_decimal`, `sqlx` (Postgres 16), `reqwest`, `moka`, `utoipa` (OpenAPI), `ts-rs`, `tracing`, `jsonwebtoken`, `ed25519-dalek`, `solana-*` (versi dikunci hari pertama [CEK]).

### 23.1 Struktur workspace

```
sama-backend-rust/
├─ Cargo.toml                 # [workspace], versi dependency terpusat
├─ rust-toolchain.toml
├─ SAMA_CORE_REV              # tag/commit sama-core (repo contract)
├─ IDL_VERSION
├─ migrations/                # sqlx migrate (bagian 24)
├─ crates/
│  ├─ sama-api/               # axum: routes, extractors, DTO, OpenAPI, ts-rs export  ← kontrak ini
│  │   ├─ src/
│  │   │   ├─ main.rs
│  │   │   ├─ app.rs          # Router, state, layer
│  │   │   ├─ config.rs
│  │   │   ├─ error.rs        # ApiError → IntoResponse
│  │   │   ├─ envelope.rs
│  │   │   ├─ auth/           # siws.rs, jwt.rs, extractor.rs
│  │   │   ├─ middleware/     # request_id.rs, rate_limit.rs, idempotency.rs, cache.rs
│  │   │   ├─ dto/            # tipe request/response (ts-rs + utoipa)
│  │   │   │   ├─ common.rs  assets.rs  markets.rs  pairs.rs  circles.rs  quote.rs
│  │   │   │   ├─ orders.rs  batches.rs  proof.rs  rebalance.rs  portfolio.rs
│  │   │   │   ├─ activity.rs  notifications.rs  settings.rs  transfers.rs
│  │   │   │   └─ explorer.rs  search.rs  gapmon.rs  stream.rs
│  │   │   ├─ routes/         # satu file per domain, tipis: validasi + panggil service
│  │   │   ├─ services/       # logika baca (query, komposisi), tanpa HTTP
│  │   │   └─ ws/             # hub.rs, session.rs, channels.rs
│  │   └─ tests/              # kontrak (bagian 27)
│  ├─ sama-chain/             # RPC, decoding akun/event (declare_program! dari IDL), ATA, delegate
│  ├─ sama-db/                # sqlx repos, query, migrasi
│  ├─ sama-coingecko/         # client + cache + atribusi + deteksi basi
│  ├─ sama-jupiter/           # quote, swap-instructions, simpan quote+signature
│  ├─ sama-matcher/           # port reference-matcher (min-cost circulation), lot grid, deterministik
│  ├─ sama-engine/            # scheduler, keeper, matcher runner, submitter, router, idempotensi
│  ├─ sama-indexer/           # logsSubscribe + backfill → Postgres → NOTIFY → hub WS
│  ├─ sama-verifier/          # RPC kedua, cek ulang batch, tulis verifications
│  ├─ sama-gapmon/            # pengukur selisih biaya
│  └─ sama-types/             # tipe domain bersama (Money, Symbol, Status) tanpa HTTP
└─ bins/
   ├─ api/  engine/  indexer/  verifier/  gapmon/   # biner terpisah, satu image, satu per peran
```
Pemisahan proses **[K]**: `api` (stateless, skala horizontal), `engine` (satu leader, kunci advisory Postgres), `indexer`, `verifier` (kredensial RPC terpisah), `gapmon`. Kunci operator (scheduler/keeper/matcher/router) keypair terpisah dan hanya dimuat proses `engine`; proses `api` **tidak** punya kunci apa pun yang bisa menandatangani transaksi.

### 23.2 Tipe primitif bersama (`sama-types`)

```rust
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use ts_rs::TS;
use utoipa::ToSchema;

/// Epoch milliseconds (UTC). Serialized as a JSON number (safe below 2^53).
pub type Ms = i64;

/// Token symbol without the on-chain suffix: "NVDA", "USDC".
#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS, ToSchema)]
#[serde(transparent)]
pub struct Symbol(pub String);

/// Base58 account or mint address, validated on construction.
#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS, ToSchema)]
#[serde(try_from = "String", into = "String")]
#[ts(type = "string")]
pub struct Address(String);

/// Decimal amount or price, serialized as a JSON string ("12.345678").
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, TS, ToSchema)]
#[serde(transparent)]
#[ts(type = "string")]
pub struct Money(#[serde(with = "rust_decimal::serde::str")] pub Decimal);

/// Integer token amount in the mint's smallest unit, as a string (u64 can exceed 2^53).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, TS, ToSchema)]
#[serde(try_from = "String", into = "String")]
#[ts(type = "string")]
pub struct Atoms(pub u64);

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum Source { Indexer, Chain, Coingecko, Jupiter, Engine, Verifier, Computed, Gapmon }
```
`Address::try_from(String)` memeriksa panjang 32 sampai 44 dan alfabet base58; `Atoms::try_from` menolak non-digit dan nilai > `u64::MAX`.

### 23.3 Envelope, kursor, error

```rust
#[derive(Serialize, TS, ToSchema)]
pub struct Envelope<T: Serialize> {
    pub data: T,
    pub meta: Meta,
}

#[derive(Serialize, TS, ToSchema, Default)]
pub struct Meta {
    pub request_id: String,
    pub as_of: Ms,
    pub source: String,                  // "coingecko+indexer"
    pub attribution: Option<Attribution>,
    pub cursor: Option<CursorMeta>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub partial: Option<bool>,
    #[serde(flatten, skip_serializing_if = "Option::is_none")]
    pub extra: Option<serde_json::Map<String, serde_json::Value>>,
}

#[derive(Serialize, TS, ToSchema)]
pub struct Attribution { pub name: &'static str, pub url: &'static str }
pub const COINGECKO: Attribution = Attribution { name: "CoinGecko", url: "https://www.coingecko.com" };

#[derive(Serialize, TS, ToSchema)]
pub struct CursorMeta { pub next: Option<String>, pub has_more: bool }
```

```rust
use axum::{http::StatusCode, response::{IntoResponse, Response}, Json};

#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("unauthenticated")] Unauthenticated,
    #[error("token expired")] TokenExpired,
    #[error("forbidden")] Forbidden,
    #[error("not found: {0}")] NotFound(&'static str, String),   // code, id
    #[error("validation failed")] Validation(Vec<FieldError>),
    #[error("batch not open")] BatchNotOpen { batch_no: u64, state: &'static str },
    #[error("commitment mismatch")] CommitmentMismatch,
    #[error("order not on chain")] OrderNotOnChain { retry_after_ms: u64 },
    #[error("price stale")] PriceStale { age_ms: u64, max_age_ms: u64 },
    #[error("asset paused")] AssetPaused { symbol: String },
    #[error("order too large")] OrderTooLarge { usd: Money, max_usd: Money },
    #[error("rate limited")] RateLimited { retry_after_ms: u64 },
    #[error("upstream unavailable")] UpstreamUnavailable { upstream: &'static str, retry_after_ms: u64 },
    #[error("internal")] Internal(#[from] anyhow::Error),
    // ... satu varian per kode di bagian 22
}

#[derive(Serialize, TS, ToSchema)]
pub struct ErrorBody { pub error: ErrorInner }
#[derive(Serialize, TS, ToSchema)]
pub struct ErrorInner {
    pub code: &'static str,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")] pub details: Option<serde_json::Value>,
    pub request_id: String,
    #[serde(skip_serializing_if = "Option::is_none")] pub retry_after_ms: Option<u64>,
}

impl ApiError {
    pub fn parts(&self) -> (StatusCode, &'static str, Option<serde_json::Value>, Option<u64>) {
        use ApiError::*;
        match self {
            Unauthenticated => (StatusCode::UNAUTHORIZED, "UNAUTHENTICATED", None, None),
            TokenExpired => (StatusCode::UNAUTHORIZED, "TOKEN_EXPIRED", None, None),
            BatchNotOpen { batch_no, state } => (StatusCode::CONFLICT, "BATCH_NOT_OPEN", Some(serde_json::json!({"batch_no": batch_no, "state": state})), None),
            CommitmentMismatch => (StatusCode::UNPROCESSABLE_ENTITY, "COMMITMENT_MISMATCH", None, None),
            OrderNotOnChain { retry_after_ms } => (StatusCode::UNPROCESSABLE_ENTITY, "ORDER_NOT_ON_CHAIN", None, Some(*retry_after_ms)),
            PriceStale { age_ms, max_age_ms } => (StatusCode::UNPROCESSABLE_ENTITY, "PRICE_STALE", Some(serde_json::json!({"age_ms": age_ms, "max_age_ms": max_age_ms})), None),
            RateLimited { retry_after_ms } => (StatusCode::TOO_MANY_REQUESTS, "RATE_LIMITED", None, Some(*retry_after_ms)),
            UpstreamUnavailable { upstream, retry_after_ms } => (StatusCode::SERVICE_UNAVAILABLE, "UPSTREAM_UNAVAILABLE", Some(serde_json::json!({"upstream": upstream})), Some(*retry_after_ms)),
            Internal(_) => (StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL", None, None),
            _ => todo!("map remaining variants 1:1 with the catalog in section 22"),
        }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, code, details, retry) = self.parts();
        if let ApiError::Internal(e) = &self { tracing::error!(error = ?e, "internal error"); }
        let request_id = crate::middleware::request_id::current();
        let message = if matches!(self, ApiError::Internal(_)) { "Something went wrong.".into() } else { self.to_string() };
        (status, Json(ErrorBody { error: ErrorInner { code, message, details, request_id, retry_after_ms: retry } })).into_response()
    }
}
```
`Internal` tidak pernah menyertakan pesan asli ke klien. Test kontrak memastikan setiap varian `ApiError` punya baris di katalog (kode tidak boleh berubah tanpa sengaja).

### 23.4 DTO inti (cuplikan sumber kebenaran)

```rust
// ---- assets
#[derive(Serialize, TS, ToSchema)]
pub struct Asset {
    pub symbol: Symbol, pub label: String, pub name: String,
    pub kind: AssetKind, pub issuer: String,
    pub mint: Address, pub decimals: u8, pub token_program: TokenProgram,
    pub logo_url: Option<String>,
    pub price: Money, pub change_24h_pct: f64,
    pub volume_24h_usd: Money, pub matched_24h_usd: Money,
    pub tradable: bool, pub exclusion: Option<Exclusion>,
}
#[derive(Serialize, TS, ToSchema)] #[serde(rename_all = "snake_case")] pub enum AssetKind { Stock, Cash }
#[derive(Serialize, TS, ToSchema)] #[serde(rename_all = "kebab-case")] pub enum TokenProgram { Token, Token2022 }
#[derive(Serialize, TS, ToSchema)] #[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ExclusionReason { NoPriceCoverage, MintHasTransferHook, MintPaused, ScaledUiUnverified, PausedByOperator }
#[derive(Serialize, TS, ToSchema)] pub struct Exclusion { pub reason: ExclusionReason, pub detail: String }

// ---- pair / circle
#[derive(Serialize, TS, ToSchema, Clone, Copy)] #[serde(rename_all = "snake_case")]
pub enum PairStatus { Busy, Steady, Quiet, None }
#[derive(Serialize, TS, ToSchema)]
pub struct PairStats {
    pub pair: String, pub status: PairStatus, pub people: u32, pub agents: u32,
    pub matched_24h_usd: Money, pub swaps_matched: u32,
    pub avg_saved_pct: Option<f64>, pub wait_seconds: Option<u32>,
    pub samples: u32, pub window_hours: u32,
}
#[derive(Serialize, TS, ToSchema)]
pub struct Circle {
    pub id: String, pub a: Symbol, pub b: Symbol, pub status: PairStatus,
    pub people: u32, pub agents: u32, pub matched_24h_usd: Money, pub swaps: u32,
    pub saved_pct: Option<f64>, pub last_match_minutes: Option<u32>, pub waiting: u32,
    pub mine: bool, pub open: bool, pub ring: Option<Vec<Symbol>>,
}

// ---- quote
#[derive(Deserialize, TS, ToSchema)]
pub struct QuoteRequest { pub from: Symbol, pub to: Symbol, pub amount: Money, pub mode: SwapMode, pub slippage: SlippageChoice }
#[derive(Deserialize, TS, ToSchema)] #[serde(rename_all = "snake_case")] pub enum SwapMode { In, Out }
#[derive(Deserialize, Serialize, TS, ToSchema)] pub enum SlippageChoice { #[serde(rename = "0.1")] P01, #[serde(rename = "0.5")] P05, #[serde(rename = "1.0")] P10, #[serde(rename = "auto")] Auto }

#[derive(Serialize, TS, ToSchema)]
pub struct Quote {
    pub quote_id: String, pub expires_at: Ms,
    pub from: Symbol, pub to: Symbol,
    pub sell: Money, pub receive: Money, pub min_receive: Money,
    pub slippage_pct: f64, pub usd: Money, pub rate: Money, pub fee_usd: Money,
    pub reference: ReferencePrice, pub r#match: MatchEstimate,
    pub jupiter: JupiterCompare, pub saved_usd: Option<Money>, pub saved_label: Option<&'static str>,
    pub pair: PairStats, pub batch: BatchBrief, pub guard: GuardInfo,
    pub warnings: Vec<Warning>, pub error: Option<QuoteError>,
}
#[derive(Serialize, TS, ToSchema)] pub struct MatchEstimate { pub low_pct: u8, pub high_pct: u8, pub mid: f64, pub basis: &'static str, pub label: &'static str }
#[derive(Serialize, TS, ToSchema)] pub struct QuoteError { pub code: QuoteErrorCode, pub message: String }
#[derive(Serialize, TS, ToSchema)] #[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum QuoteErrorCode { SameAsset, AmountRequired, InsufficientBalance, PriceStale, AssetPaused, AssetNotTradable, OrderTooLarge, OrderTooSmall, BatchNotOpen }

// ---- order
#[derive(Deserialize, TS, ToSchema)]
pub struct PlaceOrderRequest {
    pub order: Address, pub place_signature: String, pub batch_no: u64,
    pub sealed: SealedOrder, pub options: OrderOptions, pub quote_id: Option<String>,
}
#[derive(Deserialize, TS, ToSchema)]
pub struct SealedOrder {
    pub owner: Address, pub sell_mint: Address, pub sell_amount: Atoms,
    pub buy_mint: Address, pub min_receive: Atoms, pub nonce: u64, pub salt: Base64Bytes32,
}
#[derive(Deserialize, TS, ToSchema)] pub struct OrderOptions { pub route_remainder: bool, pub wait_minutes: u8 }

#[derive(Serialize, TS, ToSchema, Clone, Copy)] #[serde(rename_all = "snake_case")]
pub enum OrderStatus { Signed, Finding, Matching, Settling, Routed, Settled, PartiallyMatched, Rejected, Cancelled, Expired, Failed }
#[derive(Serialize, TS, ToSchema, Clone, Copy)] #[serde(rename_all = "snake_case")]
pub enum Phase { Find, Match, Settle, Failed, Done }
#[derive(Serialize, TS, ToSchema, Clone, Copy)] #[serde(rename_all = "snake_case")]
pub enum Outcome { Full, Partial, None, Failed, Cancelled }

#[derive(Serialize, TS, ToSchema)]
pub struct OrderView {
    pub order_id: Address, pub kind: OrderKind, pub group_id: Option<String>, pub owner: Option<Address>,
    pub status: OrderStatus, pub phase: Phase, pub outcome: Option<Outcome>,
    pub batch: BatchClock, pub sell: AmountUsd, pub buy: Option<BuyView>,
    pub circle: Option<CircleRef>, pub timeline: Vec<TimelineStep>,
    pub legs: Vec<LegView>, pub landings: Vec<Landing>, pub result: Option<OrderResult>,
}
#[derive(Serialize, TS, ToSchema)] #[serde(tag = "kind", rename_all = "snake_case")]
pub enum OrderResult { Swap(SwapResult), Rebalance(RebalanceResult) }

// ---- activity (diskriminator "kind")
#[derive(Serialize, TS, ToSchema)] #[serde(tag = "kind", rename_all = "snake_case")]
pub enum Activity {
    Swap(SwapActivity), Rebalance(RebalanceActivity), Received(TransferActivity), Sent(TransferActivity),
}

// ---- stream
#[derive(Serialize, TS, ToSchema)]
#[serde(tag = "type", content = "data")]
pub enum StreamEvent {
    #[serde(rename = "batch.opened")] BatchOpened { batch_no: u64, opens_at: Ms, closes_at: Ms },
    #[serde(rename = "batch.sealed")] BatchSealed { batch_no: u64, orders: u32, signature: String },
    #[serde(rename = "batch.priced")] BatchPriced { batch_no: u64, snapshot_id: String, signature: String },
    #[serde(rename = "batch.rejected")] BatchRejected { batch_no: u64, reason: String, revoke_path: bool },
    #[serde(rename = "ring.settled")] RingSettled { batch_no: u64, ring_id: String, signature: String, slot: u64, path: Vec<Symbol>, volume_usd: Money },
    #[serde(rename = "order.status")] OrderStatusChanged { order_id: Address, status: OrderStatus, phase: Phase, at: Ms },
    #[serde(rename = "order.routed")] OrderRouted { order_id: Address, signature: String, received: Money, units: Money },
    #[serde(rename = "order.settled")] OrderSettled { order_id: Address, outcome: Outcome, received: Money },
    #[serde(rename = "order.cancelled")] OrderCancelled { order_id: Address, signature: String },
    #[serde(rename = "proof.verified")] ProofVerified { batch_no: u64, status: VerificationStatus },
    #[serde(rename = "tx.new")] TxNew(ExplorerTx),
    #[serde(rename = "notification.created")] NotificationCreated(Notification),
}
```
Aturan penulisan DTO:
- Semua enum memakai `rename_all` eksplisit agar string di JSON stabil.
- Tidak ada `f64` untuk uang; `f64` hanya untuk persentase tampilan dan titik grafik.
- Field baru selalu `Option` + `#[serde(skip_serializing_if = "Option::is_none")]` agar kompatibel mundur.
- `#[derive(TS)]` dengan `#[ts(export, export_to = "api-types/")]`; `cargo test export_bindings` menghasilkan file untuk `sama-packages/api-types`.

### 23.5 Router dan state

```rust
pub struct AppState {
    pub db: sqlx::PgPool,
    pub chain: Arc<sama_chain::Chain>,       // RPC utama (baca)
    pub prices: Arc<sama_coingecko::PriceCache>,
    pub jupiter: Arc<sama_jupiter::Client>,
    pub hub: ws::Hub,                         // fan-out dari NOTIFY Postgres
    pub cfg: Arc<Config>,
    pub jwt: auth::JwtKeys,
    pub limiter: middleware::rate_limit::Limiter,
}

pub fn router(state: AppState) -> Router {
    let public = Router::new()
        .route("/meta", get(routes::meta::get))
        .route("/assets", get(routes::assets::list))
        .route("/assets/{symbol}", get(routes::assets::get))
        .route("/prices", get(routes::prices::get))
        .route("/markets", get(routes::markets::list))
        .route("/markets/trending", get(routes::markets::trending))
        .route("/markets/{symbol}", get(routes::markets::detail))
        .route("/markets/{symbol}/trades", get(routes::markets::trades))
        .route("/pairs/{a}/{b}/stats", get(routes::pairs::stats))
        .route("/pairs/{a}/{b}/recent-matches", get(routes::pairs::recent))
        .route("/circles", get(routes::circles::list))          // O: sesi opsional
        .route("/circles/opening-soon", get(routes::circles::opening_soon))
        .route("/circles/{id}", get(routes::circles::detail))
        .route("/quote", post(routes::quote::post))             // O
        .route("/batches/current", get(routes::batches::current))
        .route("/batches", get(routes::batches::list))
        .route("/batches/{n}", get(routes::batches::get))
        .route("/batches/{n}/proof", get(routes::batches::proof))
        .route("/batches/{n}/verification", get(routes::batches::verification))
        .route("/orders/{id}", get(routes::orders::get))        // O
        .route("/target/presets", get(routes::rebalance::presets))
        .route("/explorer/stats", get(routes::explorer::stats))
        .route("/explorer/daily", get(routes::explorer::daily))
        .route("/explorer/txs", get(routes::explorer::txs))
        .route("/explorer/txs/{sig}", get(routes::explorer::tx))
        .route("/explorer/rounds", get(routes::explorer::rounds))
        .route("/explorer/rounds/{n}", get(routes::explorer::round))
        .route("/explorer/addresses/{addr}", get(routes::explorer::address))
        .route("/search", get(routes::search::get))
        .route("/gapmon/summary", get(routes::gapmon::summary))
        .route("/gapmon/pairs", get(routes::gapmon::pairs))
        .route("/auth/challenge", post(routes::auth::challenge))
        .route("/auth/session", post(routes::auth::session))
        .route("/auth/refresh", post(routes::auth::refresh))
        .route("/auth/logout", post(routes::auth::logout))
        .route("/stream", get(ws::upgrade));

    let me = Router::new()                                       // wajib sesi (extractor `Session`)
        .route("/me", get(routes::me::get))
        .route("/me/portfolio", get(routes::portfolio::get))
        .route("/me/portfolio/history", get(routes::portfolio::history))
        .route("/me/saved", get(routes::portfolio::saved))
        .route("/me/activity", get(routes::activity::list))
        .route("/me/activity/{id}", get(routes::activity::get))
        .route("/me/orders", get(routes::orders::mine))
        .route("/me/approvals", get(routes::orders::approvals))
        .route("/me/target", get(routes::rebalance::get_target).put(routes::rebalance::put_target))
        .route("/me/notifications", get(routes::notifications::list))
        .route("/me/notifications/clear", post(routes::notifications::clear))
        .route("/me/notifications/read", post(routes::notifications::read))
        .route("/me/settings", get(routes::settings::get).put(routes::settings::put))
        .route("/me/recipients", get(routes::transfers::recipients))
        .route("/orders", post(routes::orders::place))           // + idempotency layer
        .route("/orders/bulk", post(routes::orders::bulk))
        .route("/rebalance/plan", post(routes::rebalance::plan))
        .route("/transfers/estimate", post(routes::transfers::estimate))
        .layer(axum::middleware::from_fn_with_state(state.clone(), auth::require_session));

    Router::new()
        .route("/health", get(|| async { Json(json!({"status":"ok"})) }))
        .route("/ready", get(routes::ready::get))
        .nest("/v1", public.merge(me))
        .layer(middleware::stack(state.clone()))   // request_id, trace, cors, compression, rate-limit, timeout(10s), body limit 256 KiB
        .with_state(state)
}
```
Extractor: `Session { address: Address, sid: Uuid }` (wajib) dan `MaybeSession(Option<Session>)` untuk endpoint "O". Handler tipis:

```rust
pub async fn place(
    State(s): State<AppState>, session: Session, key: IdempotencyKey, Json(req): Json<PlaceOrderRequest>,
) -> Result<(StatusCode, Json<Envelope<OrderAck>>), ApiError> {
    req.validate(&s.cfg)?;                                   // bentuk, presisi, simbol
    let out = s.orders.register(&session, key, req).await?;  // verifikasi on-chain + commitment + simpan
    Ok((StatusCode::CREATED, Json(env(out, Source::Chain))))
}
```

### 23.6 Verifikasi commitment (sumber kebenaran identik dengan program)

```rust
/// sha256(owner ‖ nonce_le ‖ buy_mint ‖ min_receive_le ‖ salt), exactly as `sama-core` and the program compute it.
pub fn commitment(o: &SealedOrder) -> [u8; 32] {
    use sha2::{Digest, Sha256};
    let mut h = Sha256::new();
    h.update(o.owner.as_bytes());
    h.update(o.nonce.to_le_bytes());
    h.update(o.buy_mint.as_bytes());
    h.update(o.min_receive.0.to_le_bytes());
    h.update(o.salt.0);
    h.finalize().into()
}
```
Dalam implementasi nyata ini **diimpor dari `sama-core`** (git dependency terkunci), bukan ditulis ulang; potongan di atas hanya ilustrasi. `tests/vectors.json` memuat vektor bersama dengan TS (AC-4).

### 23.7 Layanan baca dan cache

- `PriceCache`: tarikan CoinGecko di latar belakang (interval [U] 10 sampai 20 detik, sesuai limit plan), `moka` TTL pendek, tanda `fetched_at`; **bila lebih tua dari `price.max_age_ms`, `stale=true` dan kuotasi/order menolak** (`PRICE_STALE`), tidak pernah mengisi dengan harga lama tanpa label.
- Jupiter: `quote` dipanggil per permintaan dengan timeout 1,5 dtk dan cache 1 dtk per `(from,to,amount_bucket)`; gagal → `jupiter.available=false`.
- Kueri berat (explorer, circles, pairs) berasal dari **tabel agregat** yang diperbarui indexer (bagian 24), bukan scan penuh per permintaan.
- Semua handler baca memakai `sqlx` dengan batas waktu 3 detik dan `LIMIT` wajib.

### 23.8 Indexer → WebSocket

`sama-indexer` menulis event ke Postgres lalu `NOTIFY sama_events, '<json ringkas>'`. `ws::Hub` di setiap instance `api` `LISTEN` pada kanal itu dan fan-out ke langganan lokal (broadcast per channel). Dengan ini `api` dapat diskalakan horizontal tanpa Redis; pesan `NOTIFY` dibatasi 8000 byte, sehingga hanya memuat id + tipe, dan hub mengambil baris lengkap dari DB.

---

## 24. Skema database (Postgres 16)

Migrasi `sqlx` bernomor; angka uang disimpan `NUMERIC(38,12)` atau `BIGINT` atom; timestamp `BIGINT` epoch ms (selaras kontrak; kolom `TIMESTAMPTZ` tidak dipakai agar tak ada konversi zona).

```sql
-- konfigurasi aset (disinkronkan dari on-chain Asset + katalog backend)
CREATE TABLE assets (
  symbol TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('stock','cash')),
  issuer TEXT NOT NULL, mint TEXT NOT NULL UNIQUE, decimals SMALLINT NOT NULL,
  token_program TEXT NOT NULL, coingecko_id TEXT, description TEXT,
  tradable BOOLEAN NOT NULL DEFAULT TRUE, exclusion_reason TEXT, exclusion_detail TEXT,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE price_snapshots (
  id TEXT PRIMARY KEY, fetched_at BIGINT NOT NULL, source TEXT NOT NULL,
  prices JSONB NOT NULL,                      -- {symbol: {price, market_open, change_24h_pct}}
  cross_check JSONB, posted_batch_no BIGINT, posted_tx TEXT
);
CREATE INDEX ON price_snapshots (fetched_at DESC);

CREATE TABLE batches (
  batch_no BIGINT PRIMARY KEY, pda TEXT NOT NULL UNIQUE,
  state TEXT NOT NULL CHECK (state IN ('open','sealed','priced','rejected','settling','settled')),
  opens_at BIGINT NOT NULL, closes_at BIGINT NOT NULL,
  sealed_sig TEXT, sealed_slot BIGINT, priced_sig TEXT, priced_slot BIGINT, settled_sig TEXT, settled_slot BIGINT, settled_at BIGINT,
  price_snapshot_id TEXT REFERENCES price_snapshots(id),
  rejected_reason TEXT, rejected_detail TEXT,
  orders INT NOT NULL DEFAULT 0, rings INT NOT NULL DEFAULT 0,
  volume_usd NUMERIC(38,12) NOT NULL DEFAULT 0, matched_usd NUMERIC(38,12) NOT NULL DEFAULT 0, jupiter_usd NUMERIC(38,12) NOT NULL DEFAULT 0,
  saved_usd NUMERIC(38,12), verification TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX ON batches (state, batch_no DESC);

CREATE TABLE wallets (
  address TEXT PRIMARY KEY, first_seen BIGINT NOT NULL, tx_count INT NOT NULL DEFAULT 0,
  volume_usd NUMERIC(38,12) NOT NULL DEFAULT 0, saved_usd NUMERIC(38,12), is_agent BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE orders (
  order_pda TEXT PRIMARY KEY, batch_no BIGINT NOT NULL REFERENCES batches(batch_no),
  owner TEXT NOT NULL REFERENCES wallets(address), group_id TEXT, agent BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL, place_sig TEXT NOT NULL,
  sell_mint TEXT NOT NULL, sell_amount BIGINT NOT NULL,
  commitment BYTEA NOT NULL,
  -- tersegel: hanya dibuka ke publik setelah batch settled
  buy_mint TEXT, min_receive BIGINT, nonce BIGINT, salt BYTEA,
  route_remainder BOOLEAN NOT NULL DEFAULT TRUE, wait_minutes SMALLINT NOT NULL DEFAULT 5,
  usd_value NUMERIC(38,12) NOT NULL, quote_id TEXT,
  filled_sell BIGINT NOT NULL DEFAULT 0, received BIGINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL, expires_at BIGINT NOT NULL
);
CREATE INDEX ON orders (owner, created_at DESC);
CREATE INDEX ON orders (batch_no, status);
CREATE INDEX ON orders (group_id) WHERE group_id IS NOT NULL;

CREATE TABLE order_events (            -- jejak stepper (append-only)
  id BIGSERIAL PRIMARY KEY, order_pda TEXT NOT NULL REFERENCES orders(order_pda),
  step TEXT NOT NULL, at BIGINT NOT NULL, tx TEXT, slot BIGINT
);
CREATE INDEX ON order_events (order_pda, at);

CREATE TABLE rings (
  ring_id TEXT PRIMARY KEY, batch_no BIGINT NOT NULL REFERENCES batches(batch_no),
  signature TEXT NOT NULL UNIQUE, slot BIGINT NOT NULL, ts BIGINT NOT NULL,
  path TEXT[] NOT NULL, volume_usd NUMERIC(38,12) NOT NULL, saved_usd NUMERIC(38,12),
  compute_units INT, tx_size_bytes INT          -- NULL sampai diukur
);
CREATE INDEX ON rings (batch_no); CREATE INDEX ON rings (ts DESC);

CREATE TABLE fills (                    -- satu baris per order per ring/Jupiter
  id BIGSERIAL PRIMARY KEY, order_pda TEXT NOT NULL REFERENCES orders(order_pda),
  ring_id TEXT REFERENCES rings(ring_id), kind TEXT NOT NULL CHECK (kind IN ('ring','jupiter','returned')),
  sell_amount BIGINT NOT NULL, receive_amount BIGINT NOT NULL, signature TEXT NOT NULL, ts BIGINT NOT NULL,
  jupiter_quote JSONB, saved_usd NUMERIC(38,12)
);
CREATE INDEX ON fills (order_pda); CREATE INDEX ON fills (ring_id);

CREATE TABLE verifications (
  batch_no BIGINT PRIMARY KEY REFERENCES batches(batch_no), status TEXT NOT NULL,
  checks JSONB NOT NULL, checked_at BIGINT NOT NULL, verifier_rpc TEXT NOT NULL
);

CREATE TABLE gap_samples (
  id BIGSERIAL PRIMARY KEY, pair TEXT NOT NULL, ts BIGINT NOT NULL, market_open BOOLEAN NOT NULL,
  via_usdc_cost_bps NUMERIC(10,4) NOT NULL, cross_cost_bps NUMERIC(10,4) NOT NULL, gap_bps NUMERIC(10,4) NOT NULL,
  jupiter_quotes JSONB NOT NULL, snapshot_id TEXT REFERENCES price_snapshots(id)
);
CREATE INDEX ON gap_samples (pair, ts DESC);

-- agregat untuk endpoint baca cepat (diperbarui indexer)
CREATE TABLE pair_stats_24h (
  pair TEXT PRIMARY KEY, people INT, agents INT, matched_usd NUMERIC(38,12), swaps INT,
  avg_saved_pct DOUBLE PRECISION, wait_seconds INT, samples INT, last_match_at BIGINT, status TEXT, updated_at BIGINT
);
CREATE TABLE daily_stats (day DATE PRIMARY KEY, volume_usd NUMERIC(38,12), tx INT, saved_usd NUMERIC(38,12));

-- transfer token masuk/keluar wallet (untuk Activity: received/sent)
CREATE TABLE transfers (
  signature TEXT NOT NULL, ix_index INT NOT NULL, ts BIGINT NOT NULL, wallet TEXT NOT NULL, counterparty TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('in','out')), mint TEXT NOT NULL, amount BIGINT NOT NULL,
  PRIMARY KEY (signature, ix_index, wallet)
);
CREATE INDEX ON transfers (wallet, ts DESC);

-- pengguna dan sesi
CREATE TABLE auth_nonces (nonce TEXT PRIMARY KEY, address TEXT NOT NULL, domain TEXT NOT NULL, expires_at BIGINT NOT NULL, used BOOLEAN NOT NULL DEFAULT FALSE);
CREATE TABLE sessions (sid UUID PRIMARY KEY, address TEXT NOT NULL, family UUID NOT NULL, refresh_hash BYTEA NOT NULL UNIQUE, expires_at BIGINT NOT NULL, revoked BOOLEAN NOT NULL DEFAULT FALSE, created_at BIGINT NOT NULL);
CREATE TABLE user_settings (address TEXT PRIMARY KEY, settings JSONB NOT NULL, updated_at BIGINT NOT NULL);
CREATE TABLE user_targets (address TEXT PRIMARY KEY, target JSONB NOT NULL, updated_at BIGINT NOT NULL);
CREATE TABLE notifications (id TEXT PRIMARY KEY, address TEXT NOT NULL, kind TEXT, icon TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL, href TEXT NOT NULL, created_at BIGINT NOT NULL, read BOOLEAN NOT NULL DEFAULT FALSE, cleared BOOLEAN NOT NULL DEFAULT FALSE);
CREATE INDEX ON notifications (address, created_at DESC);
CREATE TABLE idempotency_keys (key TEXT NOT NULL, address TEXT NOT NULL, request_hash BYTEA NOT NULL, status SMALLINT NOT NULL, response JSONB NOT NULL, created_at BIGINT NOT NULL, PRIMARY KEY (address, key));
CREATE TABLE indexer_cursor (name TEXT PRIMARY KEY, last_slot BIGINT NOT NULL, last_signature TEXT);
```
Aturan: tidak ada `buy_mint`/`min_receive`/`salt` yang dikembalikan oleh query publik sebelum `batches.state = 'settled'` (diterapkan di lapisan `services`, bukan di handler, dan dicakup tes). Retensi `idempotency_keys` 24 jam, `auth_nonces` 1 jam (pekerjaan latar belakang).

---

## 25. Alur data end to end

Dari klik FE sampai receipt dan Proof.

**A. Sebelum order**
1. FE `GET /v1/meta`, `/v1/assets`, `/v1/prices`, `/v1/batches/current`, `/v1/pairs/{a}/{b}/stats`.
2. Pengguna mengetik jumlah → FE `POST /v1/quote` (debounce 300 ms). Hasil menentukan tombol (error/warnings) dan `min_receive`.
3. Sign-in (sekali): `auth/challenge` → wallet menandatangani pesan → `auth/session`.

**B. Order**
4. FE (SDK) membangun `place_order` + `approve_checked` (peringatan delegate dari quote), user **menandatangani sekali**, FE mengirim ke RPC.
5. FE `POST /v1/orders` (idempoten). API memverifikasi akun order + commitment on-chain, menyimpan `orders` (`status=signed`), menulis `order_events`, `NOTIFY`.
6. FE membuka `WS /v1/stream` channel `order:{id}` dan `batches`; menampilkan stepper dari `order.status` (bukan timer lokal).

**C. Batch (engine)**
7. `scheduler`: `open_batch` → tunggu `closes_at` → `seal_batch` (event `BatchSealed`).
8. `keeper`: ambil harga CoinGecko; tolak bila basi; cek silang (Pyth on-chain bila ada, jika tidak Jupiter di backend dan **dicatat jujur di `disclosures`**); `post_prices`. Gagal → `reject_batch` (event `BatchRejected`, status order `rejected`, jalur revoke terbuka FR-C9).
9. `matcher`: bangun graf dari order batch itu (detail tersegel dibaca dari DB), cari siklus 2 sampai 4, pro-rata, cek guard/minimal lokal.
10. `submitter`: buat ATA tujuan dulu (rent masuk anggaran SOL), ALT, satu `settle_ring` per ring, priority fee, retry idempoten (kunci: `(batch_no, ring_hash)`; tabel `rings.signature UNIQUE` mencegah ganda). Program yang menolak = ring tidak terjadi, **bukan** bug backend.
11. `router`: sisa → Jupiter (opsi A `route_remainder` CPI atau opsi B tanda tangan ulang user, belum diputuskan 9 Des); simpan quote + signature; `mark_routed`.

**D. Setelah settle**
12. `indexer` (`logsSubscribe` + backfill dari `indexer_cursor`) menerjemahkan event menjadi baris `rings`, `fills`, perubahan `orders`, agregat, `NOTIFY`.
13. `verifier` (RPC kedua, kredensial terpisah) mengecek ulang: saldo ATA vs rencana, commitment cocok, minimal dihormati, harga dalam band, konservasi; menulis `verifications`; event `proof.verified`.
14. FE menerima `order.settled` → `GET /v1/orders/{id}` untuk receipt; Proof di `GET /v1/batches/{n}/proof` (`Settled` membuka detail tersegel).
15. Notifikasi dibuat (`nSwap`/`nPartial`/…), disaring preferensi, dikirim lewat WS dan tersedia di `GET /v1/me/notifications`.

**Ketahanan:** restart engine tidak menggandakan `settle_ring` (idempotensi + `UNIQUE`); indexer backfill dari `last_slot`; bila `api` mati, order yang sudah ada on-chain tetap diproses (pendaftaran dapat diulang dengan idempotensi).

---

## 26. Konfigurasi, observabilitas, keamanan, deploy

### 26.1 Konfigurasi (env; tidak ada rahasia di repo)

| Variabel | Proses | Arti |
| --- | --- | --- |
| `DATABASE_URL` | semua | Postgres |
| `RPC_PRIMARY_URL`, `RPC_VERIFIER_URL` | api/engine/indexer vs verifier | dua penyedia berbeda |
| `CLUSTER` | semua | `mainnet-beta` |
| `PROGRAM_ID`, `IDL_VERSION` | semua | dari contract |
| `COINGECKO_API_KEY` | api/engine/gapmon | hanya di server |
| `JUPITER_API_URL`, `JUPITER_API_KEY` | api/engine/gapmon | |
| `JWT_SIGNING_KEY` | api | rotasi lewat `kid` |
| `CORS_ORIGINS`, `ALLOWED_DOMAINS` | api | allowlist |
| `SCHEDULER_KEYPAIR`, `KEEPER_KEYPAIR`, `MATCHER_KEYPAIR`, `ROUTER_KEYPAIR` | engine saja | 4 keypair terpisah, saldo SOL minimal, dari secret manager |
| `MAX_PRICE_AGE_MS`, `BATCH_DURATION_MS` | engine/api | sinkron dengan `Config` on-chain |
| `RATE_LIMIT_*` | api | |
| `RUST_LOG`, `OTEL_EXPORTER_OTLP_ENDPOINT` | semua | |

Konfigurasi divalidasi saat boot (gagal cepat). Nilai `Config` on-chain adalah sumber kebenaran untuk batas; backend membaca dan memantau selisih (alert bila beda).

### 26.2 Observabilitas

- `tracing` JSON terstruktur; field wajib: `request_id`, `batch_no`, `order`, `ring_id`, `signature`.
- Metrik Prometheus: latensi per route, `price_age_ms`, `indexer_lag_slots`, `batch_state`, `rings_settled_total`, `settle_failed_total{reason}`, `ws_connections`, `upstream_errors_total{upstream}`, `verification_total{status}`.
- Alert: keeper/matcher gagal, harga basi, indexer lag, verifier `failed`, saldo SOL operator rendah, `/ready` merah.
- Log per batch menyatukan siklus open → settled untuk audit.

### 26.3 Keamanan

- Non-custodial: proses `api` tanpa kunci penandatangan. Keypair operator hanya di `engine`, tiap peran terpisah, rotasi via `Config`, saldo SOL minimal.
- Validasi input di tepi: panjang body (256 KiB), alfabet base58, rentang angka, presisi desimal; tolak field tak dikenal (`#[serde(deny_unknown_fields)]` pada request).
- SQL hanya lewat `sqlx` terparameter (`query!`/`query_as!` terverifikasi saat kompilasi).
- Detail tersegel dibuka hanya setelah `Settled` (diuji).
- Tidak ada angka/alamat rekaan di respons; tidak ada rahasia di log.
- CORS ketat; token di header, bukan URL; WebSocket auth lewat pesan pertama.
- SSRF: tidak ada endpoint yang mengambil URL dari input user.
- Dependensi: `cargo deny` + `cargo audit` di CI.
- Disclosure jujur: README + `disclosures[]` Proof menyebut keeper sebagai titik kepercayaan harga (14.2), keadilan matcher (14.3), dan penyegelan level 1 (bagian 8).

### 26.4 Deploy

Satu image Docker multi-stage (`cargo chef`), lima perintah (`api`, `engine`, `indexer`, `verifier`, `gapmon`), migrasi `sqlx migrate run` sebagai job awal. Engine berjalan satu leader (advisory lock `pg_try_advisory_lock`); `api` ≥ 2 replika. Health: `/health` (liveness), `/ready` (readiness). Pengaturan produksi: `RUST_BACKTRACE=0`, shutdown anggun (`tokio::signal`, drain WS 10 dtk).

---

## 27. Pengujian dan CI

| Jenis | Isi |
| --- | --- |
| Kontrak HTTP | `axum::Router` diuji dengan `tower::ServiceExt::oneshot`; setiap endpoint divalidasi terhadap **skema OpenAPI** (`utoipa`), termasuk setiap varian error di bagian 22 |
| Golden | Contoh JSON di dokumen ini dipindah ke `crates/sama-api/tests/golden/*.json`; test gagal bila bentuk berubah tanpa pembaruan golden |
| Properti | Quote: `min_receive <= receive`, `sell>0`, pembulatan ke bawah, monoton terhadap slippage; Plan: jumlah beli = jumlah jual (kecuali kas), bobot target menjumlah 100 |
| Segel | Query publik tidak mengembalikan `buy_mint`/`min_receive` sebelum `settled` |
| Commitment | Vektor bersama `tests/vectors.json` identik di Rust dan TS (AC-4) |
| Idempotensi | Key sama + body sama = respons sama; body beda = 409; restart engine tidak menggandakan ring |
| Integrasi | Postgres di Testcontainers; RPC di LiteSVM atau validator lokal dengan mint clone; CoinGecko/Jupiter dimock lewat `wiremock` (kasus: basi, 429, timeout) |
| WS | Urutan `seq`, reconnect, batas langganan, penutupan 4401/4429 |
| Beban awal | `k6`/`oha` pada `/v1/quote` dan `/v1/batches/current`; hasil diukur dan dicatat, tidak diklaim sebelumnya [UKUR] |
| CI | `fmt`, `clippy -D warnings`, `cargo test`, `cargo deny`, `sqlx prepare --check`, ekspor ts-rs **tanpa diff** (AC-5), OpenAPI ter-commit tanpa diff |

Sinkronisasi tipe lintas repo (FR-S5): `cargo test export_bindings` → `sama-packages/api-types` (skrip `sync:api-types`). CI repo hilir (`sdk-sama`, `sama-frontend`) gagal bila tipe tersalin tidak sama dengan rilis backend yang dikunci (`API_TYPES_VERSION`).

---

## 28. Pemetaan tipe FE → tipe API dan langkah migrasi dari mock

### 28.1 Pemetaan

| FE (file/tipe) | API | Catatan perbedaan |
| --- | --- | --- |
| `Asset` (`swap/types/swap.ts`) | `Asset` (5.1) | FE: `price/change24h/volume24h/matched24h` number. API: `Money` string + `change_24h_pct`. Adapter mengonversi |
| `PairStats` | `PairStats` (7.1) | `avgSavedPct` bisa `null` (FE harus menyembunyikan klaim); `waitSeconds` bisa `null` |
| `Quote` | `Quote` (8.1) | Tambah `quote_id`, `reference`, `jupiter`, `warnings`, `guard`; `error: string` → `error: {code,message}|null` |
| `SwapInput` | `QuoteRequest` | `slippagePct` number → `slippage` pilihan string |
| `Circle` | `Circle` (7.3) | `matchedUsd`→`matched_24h_usd` (string), `lastMinutes`→`last_match_minutes` |
| `SealedOrder`, `ClosedMatch` | 7.4 | `ClosedMatch.title/detail` dibentuk FE dari field terstruktur |
| `RecentMatch` (`market/constants/pairs.ts`) | 7.2 | idem |
| `OpeningCircle` | 7.5 | |
| `Stock` + `spark` | 6.1 | |
| `StockRange` | `range` 6.2 | |
| `Activity` (`portfolio.ts`) | 13.1 | `deposit/withdraw` → `received/sent` |
| `Balances`, `Target` | 12.1, 11.2 | `Balances` number → string desimal |
| `MatchSpec`, `MatchRun`, `RunState` | `OrderView` (9.3) | `RunState` dihitung FE dari `batch.seconds_left` + `phase`; tidak ada `startedAt/failAt/end` rekaan |
| `SwapResult`, `RebalanceResult` | `OrderView.result` (9.3) | `Outcome` + `cancelled`; `savedUsd` bisa `null` |
| `Landing`, `Leg`, `Trade` | `landings`, `legs` | `angle` hanya untuk animasi, dibuat FE |
| `Settings` | 15.1 | identik; `hide` & `track` bersifat UI |
| `Alert` | 14.1 | `minutesAgo` → `created_at` (+ `minutes_ago` ringkas) |
| `Tx`, `Round`, `SearchHit` | 17.3, 17.5, 17.7 | `Tx.round` bisa null |
| `OverviewRange`, `mockPortfolioSeries` | 12.2 | |
| `MOCK_SAVED_30D` | 12.3 | |
| `NETWORK_FEE_USD`, `BATCH_MINUTES`, `PRICE_GUARD_PCT`, `FEE_RATE`, `TARGET_SYMBOLS` | `GET /v1/meta`, `/v1/target/presets`, `/v1/transfers/estimate` | konstanta FE jadi cadangan tampilan saja |

### 28.2 Seam FE yang diganti (satu file per seam, sesuai komentar di kode)

| Seam di FE | Diganti dengan |
| --- | --- |
| `swap/hooks/use-market-data.ts` (`useMarketData`, saat ini `null` di live) | `GET /v1/assets`, `/v1/pairs/...`, `/v1/prices`, saldo dari `/v1/me/portfolio` |
| `swap/utils/quote.ts` `buildQuote` | `POST /v1/quote` |
| `swap/utils/submit-order.ts` | SDK `place_order` + `POST /v1/orders` |
| `rebalance/utils/submit-rebalance.ts` | SDK batch `place_order` + `POST /v1/orders/bulk` |
| `portfolio/utils/plan.ts` | `POST /v1/rebalance/plan` |
| `match/utils/engine.ts`, `store.ts` (simulasi `MatchRun`) | `WS order:{id}` + `GET /v1/orders/{id}` |
| `portfolio/components/portfolio-provider.tsx` | `GET /v1/me/portfolio`, `/v1/me/activity`; `book()` hanya mock |
| `explorer/utils/ledger.ts` (`Ledger`) | `GET /v1/explorer/*` + WS `explorer` |
| `circles/utils/circles.ts` | `GET /v1/circles*` |
| `market/utils/stocks.ts`, `chart.ts` | `GET /v1/markets*` |
| `overview/constants/overview.ts` | `GET /v1/me/portfolio/history`, `/v1/me/saved` |
| `notifications/utils/alerts.ts` | `GET /v1/me/notifications` + WS |
| `search/utils/search.ts`, `explorer/utils/search.ts` | `GET /v1/search` |
| `settings/utils/settings.ts` | `GET/PUT /v1/me/settings` (cadangan lokal untuk tamu) |
| `transfer/*` (`NETWORK_FEE_USD`, validasi) | `POST /v1/transfers/estimate`, `/v1/me/recipients` |
| `components/wallet/privy-session.tsx` | `auth/challenge` + `auth/session` setelah Privy menandatangani pesan |

Langkah: (1) paket `@sama/api-types` terpasang; (2) buat satu klien tipis `lib/api.ts` (fetch + envelope + error `code` + refresh token + `Idempotency-Key`), bukan library baru; (3) ganti seam satu per satu mulai P0 (assets, prices, batches/current, quote, orders, stream, explorer); (4) mode mock tetap lewat `env.mock` dan banner "Mock data".

---

## 29. Prioritas pengerjaan dan pertanyaan terbuka

### 29.1 Urutan pengerjaan (mengikuti jalur yang tidak boleh dipotong di PRD 13)

**P0 (wajib sampai 12 Des):** `health/ready`, `meta`, `auth/*`, `assets`, `prices`, `pairs/stats`, `quote`, `batches/current`, `orders` (place, get, mine), `batches` (list, get, proof, verification), `explorer/stats|txs|rounds`, `gapmon`, `WS stream`, `me/portfolio`, `me/activity`.

**P1:** `markets*`, `pairs/recent-matches`, `rebalance/plan`, `me/target`, `target/presets`, `me/portfolio/history`, `me/saved`, `notifications`, `me/settings`, `transfers/estimate`, `me/recipients`, `me/approvals`, `orders/bulk`, `explorer/addresses|txs/{sig}|daily`, `search`.

**P2 (potong duluan):** `circles*`, `markets/{symbol}/trades`, `agent/orders` + x402.

### 29.2 Pertanyaan terbuka yang memengaruhi kontrak

| # | Pertanyaan | Dampak pada kontrak | Batas |
| --- | --- | --- | --- |
| 1 | Opsi Jupiter A (CPI `route_remainder`) atau B (tanda tangan ulang) | bentuk `result.jupiter`, status `routed`, apakah ada langkah user kedua | 9 Des |
| 2 | Nilai `max_order_usd`, fee 0 atau 0,10% | `meta.limits`, `fee.protocol_bps`, `fee_usd` di quote | 8 Des |
| 3 | Cek silang Pyth on-chain ada atau tidak untuk aset demo | isi `disclosures[]`, `cross_check` di Proof | 6 sampai 7 Des |
| 4 | Scaled UI Amount: rumus nilai USD dengan multiplier | `balance` vs `balance_atoms`, `ASSET exclusion SCALED_UI_UNVERIFIED` | setelah [CEK] |
| 5 | Circles kembali sebagai produk atau tetap tampilan teragregasi | bagian 7 (tetap read-only) | pasca-hackathon |
| 6 | `activity.kind`: pakai `received/sent` atau tetap `deposit/withdraw` | 13.1 + adapter FE | sebelum FE live |
| 7 | Penyimpanan refresh token (cookie vs memori) dan origin API | 2.2 | sebelum FE live |
| 8 | Teks notifikasi: server menulis Inggris, atau kirim `params` untuk i18n ID/EN | 14.1 `params` | sebelum i18n |
| 9 | Ambang `status` pair (busy/steady/quiet) dan minimal sampel Gap Monitor | 7.1, 18 | 9 Des |
| 10 | Batas jumlah order per `POST /orders/bulk` (ukuran tx, jumlah akun) | 9.2 | setelah spike ukuran tx [UKUR] |
| 11 | SDK Solana (web3.js 1.x atau kit) | tidak memengaruhi API; memengaruhi SDK | 6 Des |
| 12 | Skema x402 terbaru | 19 | sebelum P2 |

### 29.3 Definisi selesai (kontrak)

- Semua endpoint P0 lolos test kontrak dan golden; ekspor ts-rs tanpa diff di CI hilir (AC-5).
- Satu order dari UI mainnet berjalan: sign-in → quote → order → stepper dari WS → receipt → Proof → verifier `passed` (AC-1, AC-2).
- Setiap respons berangka memuat `meta.source`, dan data CoinGecko memuat atribusi.
- Tidak ada angka simulasi di build non-mock (audit angka sebelum rekam 14 Des).
