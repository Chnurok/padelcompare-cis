# PadelCompare CIS

Buyer-facing padel racket decision product for Russian-speaking users.

## Demo

- Product repo: <https://github.com/Chnurok/padelcompare-cis>
- Public GitHub Pages site: <https://chnurok.github.io/padelcompare-cis/> (responsive landing plus a static searchable catalog and client-side comparison)
- Domain-ready config: set `SITE_URL` before production launch

## What the product already does

- buyer-facing home with quick entrypoints into `finder`, `similar`, and `compare`
- searchable/filterable racket catalog
- explainable racket finder based on budget, priority, level, and feel
- lead capture directly from finder with saved shortlist context
- compare flow for 2-4 rackets with shareable URL
- separate deals marketplace entrypoint for price-sensitive discovery
- normalized product detail view
- similar-rackets tool for alternative-first discovery
- brand and collection pages for deeper browsing
- dedicated brand index and merchant pages for entity-based discovery
- collection pages for major buyer intents
- basic analytics events for compare, offer clicks, and lead submits
- internal admin import console for bulk catalog upserts
- import run history with source labels for auditability
- per-racket and per-offer source labels/import timestamps for provenance
- admin leads inbox for product-generated follow-ups
- offer availability, previous price, and price history snapshots
- Prisma-backed catalog and offer data

## Current snapshot

- 51 rackets in the bundled catalog, including 9 sourced from Babolat's official 2026 range and 17 from NOX's 2027 collection
- 9 brands normalized into Prisma
- The seed contains no retailer offers. Import verified offers separately.
- dedicated routes for `/finder`, `/similar`, `/compare`, `/deals`, `/brands`, `/brands/[slug]`, `/shops/[slug]`, `/collections/[slug]`, `/best-for/[slug]`, `/vs/[left]/[right]`
- hub routes for `/collections`, `/best-for`, and `/brands`
- collection routes for `beginner`, `control`, `power`, and `under-300`
- Prisma-backed event collection for compare opens, offer clicks, and lead submits

## Refresh offers from a retailer feed

Normalize an authorized retailer feed into one JSON file per store. Match the retailer SKU
to the exact PadelCompare `id` in `mobile/src/data/catalog.json` before importing. Use the
feed's actual observation timestamp, product URL, EUR price and availability. The structure below
is illustrative. Replace the example values with verified retailer data.

```json
{
  "merchant": "Example Store",
  "checkedAt": "2026-12-02T08:00:00Z",
  "offers": [
    {
      "racketId": "nox-pagenius1827",
      "url": "https://example.com/products/genius-18k-2027",
      "currency": "EUR",
      "price": 389.99,
      "availability": "in_stock"
    }
  ]
}
```

Set `DATABASE_URL` explicitly to the destination database. Start with a staging copy.

```bash
npm run offers:feed -- /path/to/offers.json
npm run offers:feed -- /path/to/offers.json --apply
```

The first command previews counts without writing. Applying the file updates only the named
store and the racket IDs in the batch. A repeated or older observation is skipped. Unknown IDs,
duplicate rows, unsupported currencies, and feeds over 48 hours old fail validation. Import at
most 500 rows per batch. Use `limited`, `preorder`, or `out_of_stock` when reported by the
retailer. Send explicit `out_of_stock` rows to withdraw offers. A missing row leaves the current
offer in place. Include `previousPrice` only when the merchant actually reports it.

For a daily run, point the import command at the retailer's latest normalized file and monitor
the exit code and the created, updated, and skipped counts. Run the read-only audit after import:

```bash
npm run offers:audit -- --strict
```

The report shows each store's latest check and counts of live, stale, unavailable, and unsupported-currency
offers. Strict mode exits unsuccessfully when no store is configured or a store needs attention.
On new requests, the full web app hides offers checked 48 hours ago or earlier. Android expires
offers while the app is open and when it returns to the foreground. Successful imports are visible
on the full web app on the next request. GitHub Pages and the bundled Android catalog contain
specifications only. Android loads current offers from the HTTPS API when configured and refreshed.

## Native Android and iOS app

The repository also contains a production-oriented Expo/React Native client in `mobile/`.
It includes the complete offline catalog, native finder, saved shortlist, comparison,
brand and deal screens, Google Play/App Store metadata, and EAS production profiles.

Android ships first. No local Android Studio, Mac, or Xcode installation is required for
cloud builds: EAS creates the signed `.aab` for Google Play and can later create the `.ipa`
for App Store Connect from Windows.

```bash
npm run mobile:install
npm run mobile:lint
npm run mobile:typecheck
npm run mobile:test
npm run mobile:export:android
```

The website presents the app at `/app` and collects Android-test signups through the
existing leads inbox. Google Play identity, first-upload steps, listing copy, and the
data-safety worksheet are documented in `mobile/google-play/`.

One-time Expo/Google authorization and release commands are documented in
`mobile/README.md`.

## Requirements

- Node.js 24 LTS for web and mobile release checks
- npm 10 or newer

## Run from a clone or downloaded ZIP

```bash
npm ci
npm run db:generate
cp .env.example .env
npm run dev
```

On PowerShell, use `Copy-Item .env.example .env` instead of `cp`.
Then open <http://localhost:3000>. The repository includes `prisma/dev.db` with the release catalog, so seeding is not required for the first launch.

To use the admin, set `ADMIN_PASSWORD` in `.env` to a long random value and serve the site over HTTPS.
The `/admin/*` pages and `/api/admin/*` routes fail closed when admin credentials are absent.
Set `ANALYTICS_ENABLED=true` only when analytics persistence is intentionally enabled.

## Release checks

```bash
npm ci
npm run db:generate
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Copy `.env.example` to `.env` before building locally. The Playwright suite starts the production
server and a Pages preview on loopback ports 3210 and 3211. It uses the bundled database, disables
analytics persistence, and uses test-only admin credentials. Failed runs can leave traces in
`.artifacts/playwright/`.

On GitHub, the release workflow checks the web build, exercises both sites in desktop and mobile
Chrome, and checks the Android bundle in a separate job. The Actions deployment job runs when
both jobs pass and compares the published Pages files with the tested commit. Set **Settings →
Pages → Source** to **GitHub Actions** to make this workflow the only Pages publication path.

## Database reset

The checked-in SQLite snapshot contains the release catalog. Use the commands below to recreate
the local development snapshot from `data/rackets.js`. The seed clears the target database's
catalog, offers, leads, import history, and analytics. Use a separate production database and
back it up before maintenance.

```bash
npm run db:push
npm run db:seed
```

Do not commit a root-level `dev.db`, SQLite journal/WAL files, `.env`, `.next`, or analytics generated during local testing.

## Tests

```bash
npm test
```

## Admin import

- configure `ADMIN_USERNAME` and `ADMIN_PASSWORD`
- open `/admin/import`
- paste a JSON array of racket objects with `offers`
- run `Dry run` first to validate structure
- run full import to upsert brands, rackets, pros/cons, offers, availability, and price history into Prisma

## Current publishing model

- `systemd` runs `next start` on `127.0.0.1:3301`
- `nginx` exposes that preview on `:8087`
- GitHub Pages publishes the static product landing and reference catalog; the full Next.js app, APIs, admin, imports, analytics, and live offer updates require a server deployment
- the self-hosted environment must provide `DATABASE_URL`, `SITE_URL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD`; analytics storage is opt-in via `ANALYTICS_ENABLED=true`
