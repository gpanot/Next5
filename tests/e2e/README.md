# End-to-end tests (Playwright + local Chrome)

Mock-mode browser runs of the business product. They use the locally installed Google Chrome (`channel: 'chrome'`).

1. Local database: `next5_dev` (see `docs/business-studios/phases/phase-01-data-credits.md` notes), seeded with `npm run db:seed:business`.
2. Start the app with the business flag, mock generation and the local DB (the scenarios below use simulated payments, the local default):
   ```bash
   NEXT5_BUSINESS_ENABLED=true NEXT5_MOCK_GENERATION=true \
   DATABASE_URL=postgres://$USER@localhost:5432/next5_dev npx next dev -p 3100
   ```
   A dev server already running in this folder holds the `.next` lock; run the e2e one beside it with `NEXT_DIST_DIR=.next-e2e`.
3. Run a scenario (screenshots go to `.data/e2e/`):
   ```bash
   node tests/e2e/brand.mjs          # Brand onboarding → trial → Pro checkout (simulated) → dashboard
   node tests/e2e/shop.mjs           # Shop onboarding on 390 px → Studio model → product → trial
   node tests/e2e/brand-create.mjs   # top-up → create 8 × 2 formats → batch → lightbox → redo → library
   node tests/e2e/brand-calendar.mjs # calendar: month grid → post sheet → counts itself → cadence → properties link
   node tests/e2e/brand-listing.mjs  # listing mode: attest → 1 room = 2 photos → looks per room → visible AI label toggle
   node tests/e2e/brand-influencers.mjs # 390 px: describe → 1 variation → create 1 photo with it; gallery + upload faces; key checks; archive
   node tests/e2e/brand-quickstart.mjs  # needs NEXT5_ZILLOW_IMPORT_MOCK=true: home Quickstart → influencer → calendar → Zillow import → hide/show
   E2E_REAL=1 node tests/e2e/brand-influencers.mjs  # with NEXT5_MOCK_GENERATION=false: 1 real portrait + 1 variation + 1 photo (about $0.20)
   node tests/e2e/shop-app.mjs       # bulk add products → create → compare view → redo → zip
   node tests/e2e/studios.mjs        # two studios: legacy redirects, Add Shop Studio, switcher, batch deep link
   node tests/e2e/shop-store.mjs     # needs NEXT5_SHOP_IMPORT_MOCK=true: store import onboarding → trial → TikTok library pack → zip
   node tests/e2e/shop-listing.mjs   # needs NEXT5_SHOP_IMPORT_MOCK=true and GENERATION_MAX_CONCURRENT=30: listing Post Kit, more photos, earlier photos, Remove/Add, 9:16 cover, photos of you, archive a look
   E2E_ADMIN_SECRET=… node tests/e2e/admin-model-test.mjs  # admin model bench: every WaveSpeed model in the picker, a real run of the two cheapest (about $0.02), one result card each
   node tests/e2e/shop-models.mjs    # Studio models for all 5 markets and the market filter (needs a seeded database)
   ```
   Shop onboarding (`/start/shop`) is closed to the public, so `shop*.mjs` and `studios.mjs` cannot pass and `npm run test:e2e`
   leaves them out. Accounts that already own a shop still open `/app/shop`.

   Onboarding creates accounts from your IP; the account rate limit is 5 per hour.
4. Early-access checkout (the production default while payments are not live): restart the server with
   `NEXT5_MOCK_PAYMENTS=false` and run `npm run test:e2e:early` — checks `/` is the business home, a plan choice records a request (no test payment, no simulate button) and admin activation turns it on.
