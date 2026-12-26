# Collectible Catalog

Read `CrispyCabot/agent-rules/CLAUDE.md` for the global coding rules. In short: minimal comments (3 lines max), no emojis in files, one TypeScript interface per file, docs written as standalone documentation, update this file and README.md at the end of a task. No tests unless asked (see chrisbridewell-infrastructure PRACTICES.md).

## Environments and deploys

There are two environments, `prd` (`CollectibleCatalog`) and `dev` (`CollectibleCatalogDev`, https://dev.collectible-catalog.chrisbridewell.dev), defined in `infrastructure/lib/environments.ts`; README "Environments" has the details. Environment names, including GitHub environments, follow `dev`/`tst`/`stg`/`prd`. Every push to `main` deploys `prd` and releases Android to closed testing. The owner also runs the **Deploy** workflow by hand to deploy any branch to `dev`, `prd` or `both`; `.github/workflows/deploy-environment.yml` does the deploy for each. A new hardcoded limit goes in `EnvironmentLimits` with a value for each environment, and in `docs/scalability-limits.md` in CrispyCabot/chrisbridewell-app-monetization.

## Google Play

This app ships to Google Play as `dev.chrisbridewell.collectiblecatalog`, so code changes can leave its Play Console entry out of date. When a change touches any of the following, update the matching Play items in the same task:

- Data collected or shared (new fields, uploads, analytics or crash SDKs, third-party services), Android permissions, sign-in, or account deletion: the Data safety answers and the shared privacy policy at `https://chrisbridewell.dev/privacy` (`app/src/routes/Privacy.tsx` in CrispyCabot/chrisbridewell-home-website). Lookup data and photos from outside sources also need their credit and license notes kept current in the listing.
- Features, name, icon, look or anything shown in the screenshots: the store listing text, graphics and screenshots.
- Content (violence, crime, user-generated or public content, chat, ads, purchases) or who the app is for: the content rating questionnaire and target audience.
- Anything behind sign-in that a Play reviewer must reach: the App access notes for the reviewer test account.
- Paid features or purchases: Google Play Billing rules before anything ships. Pro is sold on the website only; the Android app hides Go Pro, Manage billing, `/pricing` links and the Refunds link (`isAndroidApp`), because Play allows only its own billing for digital purchases in an app.

The repo-side copies are in CrispyCabot/chrisbridewell-app-monetization: `docs/play-store/collectible-catalog.md` (listing, Data safety, App content) and `docs/play-store/privacy-policy.md`. Update those and the privacy policy page in their own repos. The Play Console itself is only changed by hand by the owner, so end the task by telling the owner exactly which Console page and field to change and the new value, or that nothing in Play needs to change.

Console links and which account owns each console are in the README's "Consoles and accounts" section and in `docs/accounts-and-consoles.md` in CrispyCabot/chrisbridewell-app-monetization. When a console ID, link, owning account or the app's Play status changes, update both. This repo is public, so it names the accounts only as the personal Google account and the Play developer account, never their addresses.

## Stack

npm workspaces, Node 24, TypeScript strict with `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`, zod v4.

- `packages/shared` (`@cc/shared`): every request and record schema, DynamoDB key helpers, currency formatting, custom field types, statuses, theme tokens and presets, lookup definitions. The api and app import it from source.
- `api` (`@cc/api`): Hono. `src/lambda.ts` is the API Lambda, `src/dev-server.ts` runs it locally, `src/lookups/refresh.ts` is the refresh Lambda.
- `app` (`@cc/app`): React 19, react-router v8, TanStack Query. Sign-in is the shared `@chrisbridewell/auth` package from the `auth-v0.2.0` GitHub release tarball.
- `infrastructure` (`@cc/infrastructure`): CDK. Stacks `CollectibleCatalog` (prd), `CollectibleCatalogDev` (dev) and `CollectibleCatalogBootstrap`, all in us-east-1. `prd` must deploy first: dev reads its hosted zone id from SSM `/collectible-catalog/dns/hosted-zone-id`.

## Auth

In `prd` the Cognito user pool is shared and owned by `CrispyCabot/chrisbridewell-infrastructure`. This app reads `/core/auth/user-pool-id` and `/core/auth/admin-group` from SSM at deploy time and adds its own web client (SRP auth, 365-day refresh). The API verifies access tokens with `aws-jwt-verify`; `AuthedUser.groups` comes from the `cognito:groups` claim. `isAdmin` checks it against the `ADMIN_GROUP` env var. Admin membership is assigned only in the AWS console, never by code.

`dev` has its own pool, `collectible-catalog-dev-users` (`infrastructure/lib/constructs/dev-auth.ts`), with its own `admin` and `pro` groups and hosted domain. Its account deletion goes to `collectible-catalog-dev-account-deletion` (`api/src/account/devAccountDeletion.ts`), which purges the data and then deletes the dev Cognito user, since the shared `account-deletion` Lambda only knows the shared pool.

`GET /me` returns `{ sub, isAdmin }`; the masthead shows the Admin link from it. Admin routes live in `api/src/routes/admin.ts` behind `createAdminMiddleware`.

Anyone viewing a collection they don't own sees a "Report this collection" link at the bottom of it, a `mailto:` to `SUPPORT_EMAIL` with the collection's link. Admins also see "Make private" there, which calls `POST /admin/collections/:id/unpublish` (`unpublishCollection` in `api/src/db/collections.ts`): it sets the visibility to private, drops the `PUBLIC` index keys and bumps the version, so share links stop working and it leaves Browse. Only the owner can make it public again.

## Data model (PK/SK tables, sparse GSI1)

User data lives in the `CollectibleCatalog` table (`TABLE_NAME`, retained if the stack goes away). Lookup catalogs live in `CollectibleCatalogLookups` (`LOOKUPS_TABLE_NAME`, `api/src/db/lookups.ts`); an admin refresh rebuilds it, so it is dropped with the stack. `queryAll` and `batchWrite` take an optional table name.

| PK | SK | Item |
|---|---|---|
| `USER#<sub>` | `SETTINGS` | account settings: currency, theme, display name |
| `USER#<sub>` | `PLAN` | optional plan (`free` or `pro`), per-account `limits` overrides, and the Paddle `billing` record |
| `USER#<sub>` | `IMAGE#<id>` | an uploaded photo: `imageKey`, `bytes`, `createdAt`, `collectionIds` |
| `USER#<sub>` | `UPLOAD#<at>#<id>` | one upload request, for the hourly cap; expires through TTL |
| `USER#<sub>` | `COLLECTION#<id>` | index entry for listing a user's collections |
| `COLLECTION#<id>` | `META` | collection settings and `version`; public ones carry `GSI1PK=PUBLIC` |
| `COLLECTION#<id>` | `WISHLIST` | `itemIds`: the wish list rank order, most wanted first |
| `COLLECTION#<id>` | `ITEM#<id>` | item; lookup imports store `sourceKey = <lookupId>:<sourceId>` for dedupe |
| `COLLECTION#<id>` | `VALUE#<itemId>#<at>` | one value-history point: the item's value (or null) from that moment |
| `LOOKUP#<id>` | `META` | `entryCount`, `refreshedAt`, `refreshing`, `runId`, `startedAt`, `lastDurationMs` (start to finish of the last completed refresh, across continuations) |
| `LOOKUP#<id>` | `ENTRY#<sourceId>` | one catalog entry with `runId` of the refresh that wrote it |

Visibility is `private`, `unlisted` ("Shared by link": anyone with the `/c/<id>` link can open it, ids are random UUIDs, never listed on Browse) or `public` (also listed on Browse). Every plan can use all three. Collection updates use optimistic concurrency: the client sends `version`, a mismatch returns 409. Non-owners never see `value` when `showValue` is false.

## Items and fields

Statuses are `owned`, `wishlist`, `notSearching`. Values are plain numbers shown in the owner's account currency (no conversion). Items carry a `quantity` (default 1). Owned items with a quantity above 1 have `quantity - 1` spares (`spareCount`), which make up the collection's trade list: the "For trade" filter and its Copy trade list button.

Every create or update that changes an item's value writes a `VALUE#` point (`api/src/db/values.ts`); deleting an item deletes its points. `GET /collections/:id/value-history` returns them, and nothing for a non-owner when `showValue` is false. `totalHistory` in shared turns them into the owned total over time, one point per day, for the collection chart; the item editor and details show the item's own history.

The wish list is ranked. `COLLECTION#<id>` / `WISHLIST` holds the ordered item ids (`api/src/db/wishlist.ts`) and `GET /collections/:id` returns them as `wishlistOrder` to every viewer. `rankWishlist` in `packages/shared/src/wishlist.ts` gives the wish list items in that order, then any not ranked yet (new items, or every item before the first ranking) by name. `PUT /collections/:id/wishlist` with `{ itemIds }` (owner only, at most `WISHLIST_RANK_MAX`, 5000, matching the items-per-collection limit) saves the order, keeping only ids that are on the wish list now. Taking an item off the wish list or deleting it removes it from the order, so it starts unranked if it comes back. In the app, picking the Wish list filter sorts by rank (the `rank` sort, which shows each item's rank on its card), and the owner's Rank wish list button opens `WishlistRanker`: a list with a drag handle (dnd-kit, pointer and keyboard) plus Top, up and down buttons, saving after every move with an optimistic update. Saves share a mutation scope so they reach the API in order.

Items have a main `imageKey` and up to `MAX_PHOTOS_PER_ITEM - 1` (9) more in `moreImageKeys`; `itemImageKeys` lists both. The plan's `photosPerItem` (Free 1, Pro 10) is checked by `assertPhotosPerItem`, which only refuses a write that raises the count past the limit, so items already holding more keep them. The editor's `MorePhotos` adds and removes them, and item details shows a thumbnail strip.

Custom fields are per collection: `text`, `enum` (with `options`) and `currency`. `cleanFieldValues` drops values for removed fields and invalid enum choices on save.

Images live in the `collectible-catalog-images` bucket: uploads at `uploads/<userSub>/<uuid>.webp`, lookup photos at `lookups/<lookupId>/<sourceId>.<ext>`. CloudFront serves them at `/images/*`, and the `StripImagesPath` CloudFront Function drops the `/images` prefix before asking S3. An item's `imageKey` is the S3 key; `imageUrlFor` in `packages/shared/src/images.ts` builds the URL and also accepts an absolute `https://` URL as an `imageKey`, for items saved with outside links before they were refused and for lookups in hotlink mode. `IMAGES_PATH` there must match the constant in `infrastructure/lib/constructs/web.ts`.

## Uploads and plan limits

- Uploading is two calls (`api/src/routes/images.ts`). `POST /collections/:id/upload-url` checks the photo count and hourly rate, records an `UPLOAD#<at>#<id>` item (TTL `expiresAt`, two hours) and returns a presigned POST to `incoming/<sub>/<uploadId>` whose policy caps the size. The client posts the file there, then `POST /collections/:id/images` with the `uploadId` re-encodes it with sharp into a WebP of at most the plan's `imageMaxEdgePx` on the long edge (Free 1600, Pro 2400) (`api/src/images/reencode.ts`), writes `uploads/<sub>/<uploadId>.webp`, deletes the original and records `IMAGE#<id>` under `USER#<sub>`.
- The connector uploads in one call instead: `POST /collections/:id/images/direct` with `{ url }` (https only; the API downloads it with `downloadImage` in `api/src/images/download.ts`, at most the plan's upload bytes and `DOWNLOAD_TIMEOUT_MS`, 15 seconds) or `{ data }` (base64, held under the 512 KB request body limit). It runs the same photo count and hourly checks, records the `UPLOAD#` item and stores the WebP the same way, returning the `imageKey` for the caller to save on an item.
- An `IMAGE#` record's `collectionIds` string set lists the collections that use it. `claimImages` (create and update, every key of the item) and `claimImportImages` (CSV import) add the collection; `releaseImages` runs after an item's photo changes, an item or several are deleted, or a collection is deleted, and deletes the file and record once no collection uses it (`api/src/images/ownership.ts`). Uploads never saved on an item are deleted after an hour, on the next upload request.
- `imageKey` on writes may be the caller's own recorded upload, a `lookups/` key, a pre-limit upload under the caller's own `uploads/<sub>/` prefix, or unchanged from the stored item. A new `https://` URL returns 400 `outside_image` and anything else 400 `invalid_image`; CSV import drops both instead. Items that already hold an outside link keep it, and it stays through edits. Pre-limit uploads (`uploads/<sub>/<uuid>.<png|jpg|gif|webp>` with no record) never count and are never deleted.
- Limits are in `api/src/limits/plans.ts` (`PLAN_LIMITS`): collections (Free 1, Pro 100), items per collection (5000 on both, also enforced on fill-from-lookup), uploaded photos (10, 1000), upload bytes (10 MB, 25 MB), uploads per hour (30, 150), photos per item (1, 10) and `imageMaxEdgePx` (1600, 2400). `PLAN_FEATURES` holds the yes/no features: `collectionThemes` (Pro only). Limits only block new additions; nothing already stored is removed when an account is over them. `accountFor` gives Pro to members of the `pro` group or the admin group, or to a live Paddle `billing` record (see Billing), otherwise reads `USER#<sub>` / `PLAN` (`plan` plus a `limits` override map). This is a separate item from `SETTINGS`, which `PUT /settings` overwrites whole. A limit returns 429 `limit_reached` naming the plan.
- `GET /account` returns the plan, limits, features, billing summary and usage; the Account page and the connector's `get_plan_usage` tool show it.
- The bucket is versioned with old versions expiring after 7 days (an undo window), `incoming/` expires after a day, and incomplete multipart uploads abort after a day. The API Lambda may only put, read and delete under `incoming/` and put and delete under `uploads/`. sharp is native, so the API bundle leaves it external and `afterBundling` installs the linux-arm64 build.

## CSV

`parseCsv` and `toCsv` in `packages/shared/src/csv.ts` follow RFC 4180. Export (`app/src/csv/exportCsv.ts`) writes the items currently shown, with columns Name, Status, Quantity, Value, Notes, Image, More images (photo URLs separated by spaces), Source, then one per custom field. Import (`planImport`) matches columns by name, case-insensitively; unknown columns can become new text fields and unknown values of an enum field become new choices. Image and More images under the app's own image URL go back to their keys; other URLs are dropped. The import route keeps only as many photos per item as the plan allows. The dialog saves field changes first, then posts `POST /collections/:id/items/import` in batches of 500, capped by the plan's items-per-collection limit.

## Lookups

A lookup is a shared catalog refreshed from an outside source, then copied into collections on demand.

- Definitions: `LOOKUP_DEFINITIONS` in `packages/shared/src/lookups.ts`. Sources: `LOOKUP_SOURCES` in `api/src/lookups/registry.ts`, each with `listPages` and `parsePage`.
- Monster High Dolls reads MH Merch (mh-merch.com, CC BY-NC 4.0; doll photos belong to Mattel). `listPages` crawls the listing pages: it starts from `/dolls/all/`, `/dolls/name/` and both sitemaps, follows every `/dolls/name/<slug>/` and `/dolls/brand/<slug>/` link it finds (at most 1000 pages), and collects every `/dolls/details/<code>/` link. `/dolls/all/` itself links only a few releases; each character's page links all of theirs; each release page gives Name, Brand (generation), Series, Set and Year, read from the labelled values with the page's links as a fallback, and its `og:image` photo (`api/src/lookups/mhMerch.ts`). The code is the entry's `sourceId` and Model code field. Requests pause 250 ms each.
- Refresh runs only when an admin presses Refresh on the Admin page (no schedule). `POST /admin/lookups/:id/refresh` invokes `collectible-catalog-lookup-refresh` asynchronously. The handler claims the lookup with a conditional write (stale after 2 hours), processes pages until 90 seconds remain, then re-invokes itself with the remaining pages. At the end it deletes entries from older runs and records the count. Its reserved concurrency is 2 (`REFRESH_RESERVED_CONCURRENCY` in `infrastructure/lib/constructs/api.ts`), so the re-invocation starts while the run that sent it is still finishing.
- Every lookup definition carries a `credit` (what it covers, source and license names and links, the changes made, a non-affiliation notice). The app shows it through `LookupCredit` wherever lookup data appears: the Fill from a lookup dialog, below the items of any collection holding lookup items (for every viewer), in the item editor and item details of a lookup item (`ItemSourceCredit`), and on the `/credits` page linked from the footer of every page. The connector's `list_lookups` returns it as text. MH Merch data is CC BY-NC 4.0, so the credit must stay visible and lookups must stay free; photos are copied rather than hotlinked so they keep working.
- Photos are copied to S3 under `lookups/<lookupId>/<sourceId>.<ext>` unless `LOOKUP_IMAGE_MODE=hotlink`. Each object keeps its source URL in `source-url` metadata, and a refresh downloads again only when the source URL changes.
- `POST /collections/:id/lookups/:lookupId` with optional `filters` (facet key to values) adds every matching entry not already in the collection, status `notSearching`, and creates missing text fields named after the lookup's fields.
- The Refresh lookup workflow (`.github/workflows/refresh-lookup.yml`) starts the refresh Lambda with the deploy role, waits for the lookup's META to finish, then prints `entryCount`, `lastDurationMs` and the refresh logs for crawl counts and failures. It runs on its own (manual run) or after a manual Deploy run whose `refresh_lookup` input names a lookup; GitHub had not registered it for manual runs when it was added, so the Deploy route is the one known to work. Agents without AWS access use it to run and check a refresh.
- `npm run lookup:refresh --workspace @cc/api -- [--limit=N]` prints parsed entries; `--write` runs a real refresh locally against the table in `.env.local`. The container that built this could not reach mh-merch.com, so check the parser with the dry run after source changes.
- All source requests go through `politeFetch` with a descriptive User-Agent and backoff on 429 and 5xx.

## AI assistant connector

`POST /mcp` is a stateless MCP server (`api/src/mcp/`), built the same way as poster-walls-editor's. Items include `imageUrl` and `moreImageUrls`; `create_collection` takes `private`, `unlisted` or `public`. Tools: `list_collections`, `get_collection`, `list_items`, `add_item`, `update_item`, `set_item_photo`, `set_items_status`, `rank_wishlist`, `delete_item`, `get_value_history`, `create_collection`, `get_plan_usage`, `list_lookups`, `fill_from_lookup`. Custom fields are passed by name; enum values are validated and errors list the choices. Items carry `wishlistRank` (1 is the most wanted, null off the wish list); `list_items` with status `wishlist` returns them in rank order, and `rank_wishlist` takes ids most wanted first, keeping the rest in their current order after them. `set_item_photo` takes an https `imageUrl` or `imageBase64` data and a `slot` (`main` replaces the main photo, `extra` appends to `moreImageKeys`); it posts to `POST /collections/:id/images/direct`, then saves the item with the new key. Each tool calls the Hono app in-process with `app.fetch`, so all rules live in the REST routes.

OAuth is proxied to the shared Cognito hosted domain (`/core/auth/hosted-domain` in SSM): `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`, and `/oauth/register|authorize|token|callback`. The `ClaudeConnectorClient` Cognito client's only callback is the API's `/oauth/callback`, which forwards the sign-in to the assistant's redirect URI after checking it against the allow-list in `@chrisbridewell/agent-connect/server`. The token verifier accepts both it and the web client. The stack output `McpConnectorUrl` is the address assistants connect to.

The Account page's setup panel is `AgentConnectPanel` from `@chrisbridewell/agent-connect` (CrispyCabot/chrisbridewell-infrastructure), installed from an `agent-connect-v<version>` release in `app` and `api`. Setup steps and the redirect allow-list live in that package, so a new assistant is added there. The panel inherits the `--cba-*` variables that `applyTheme` sets.

## Android

`app/android` is a Capacitor 8 project (`dev.chrisbridewell.collectiblecatalog`) serving the built SPA from `https://localhost`, which the API's CORS allows alongside the web origin. `npm run dev:env` also writes `app/.env.android.local`; `scripts/android.mjs` builds with `vite build --mode android`, runs `cap sync`, then Gradle. Because the app's origin is localhost, it needs `VITE_IMAGE_BASE_URL` and `VITE_WEB_URL` (share links). Downloads go through `saveTextFile` in `app/src/native.ts`, which writes to the cache and opens the share sheet on Android.

"Download my data" on the Account page (`app/src/account/DownloadDataSection.tsx`, `exportMyData.ts`) builds one JSON file in the app from the existing routes: `/account`, `/settings`, `/collections`, then each collection and its value history, one at a time so a large account stays under the API rate limit and no response nears Lambda's 6 MB limit. Each item gains `imageUrl` and `moreImageUrls`. Every feature must work in both the website and the app.

The launcher icon is the same design as `app/public/favicon.svg` and the Play listing icon: pink `#FF2E93` with four white tiles. The adaptive icon uses the vector `res/drawable/ic_launcher_foreground.xml` on the `ic_launcher_background` color; the legacy `ic_launcher`/`ic_launcher_round` PNGs and every `splash.png` (icon on `#0E0B10`) come from `python3 scripts/generate-android-icons.py` (needs Pillow). Android 12+ draws its own splash from the adaptive icon on `splash_background`. Change all of these together with the favicon.

CI builds the APK on pull requests; the deploy workflow builds it after deploying with the stack outputs and uploads the `collectible-catalog-android` artifact. APKs install over the last one because `app/android/app/build.gradle` signs debug builds with the keystore at `ANDROID_KEYSTORE_PATH` (decoded from the shared `ANDROID_DEBUG_KEYSTORE` secret) and takes `versionCode` from `ANDROID_VERSION_CODE` (the run number; the deploy workflow's `Set the version code` step makes it run number times ten plus run attempt so re-runs never repeat a code Play has seen); `scripts/verify-apk-signing.sh` then fails the run if the APK has another signer. A key file at `~/.android/debug.keystore` is not enough: the build ignored it.

Both workflows also build the release bundle for Google Play (`gradlew bundleRelease`). Release builds sign with the keystore at `ANDROID_UPLOAD_KEYSTORE_PATH`, decoded from the shared `ANDROID_UPLOAD_KEYSTORE` secret (alias `upload`, password in `ANDROID_UPLOAD_KEYSTORE_PASSWORD`). Without that secret the job signs with a throwaway key so the release path is still tested, and skips the artifact. `scripts/verify-aab-signing.sh` fails the run if the bundle's signer differs. After a deploy with the real key, the bundle is the `collectible-catalog-android-bundle` artifact. Keep building the debug APK too.

On deploys, `Release to Google Play` uploads that bundle to the Play track in `vars.PLAY_TRACK` (default `alpha`, the closed testing track) with status `completed`, sent for review (rollout is always automatic, never a draft to roll out by hand), using the service account key in the `PLAY_SERVICE_ACCOUNT_JSON` secret, and warns and skips without it. Every merge to `main` therefore reaches testers, and a new versionCode must stay higher than anything already in Play.

## Search engines and AI crawlers

Public pages are prerendered so crawlers that run no JavaScript read real content. `npm run prerender --workspace @cc/app` (run by the deploy after `npm run build`, needs `SITE_URL` and `SITE_INDEXED`) builds `app/src/prerender/entry.tsx` for Node with `vite build --ssr`, then `app/scripts/prerender.mjs` writes into `app/dist`:

- `index.html`, `pricing/index.html`, `help/index.html` and `help/<slug>/index.html`, each the app shell with the page's title, description, canonical and Open Graph tags and its `renderToString` output inside `#root`. The list is `PAGES` in `app/src/prerender/pages.tsx`; React replaces the markup when the app starts. Home and pricing also carry schema.org `SoftwareApplication` JSON-LD (`jsonLd.ts`) with the Free and Pro offers.
- `app.html`, the plain shell, which CloudFront serves for every route without a page of its own (403 and 404 fall back to it).
- `robots.txt` (named allows for `GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, plus the sitemap; dev disallows everything), `sitemap.xml` (every prerendered page) and `llms.txt` (`textFiles.ts`).

The CloudFront viewer-request function `PrerenderedPages` (`infrastructure/lib/constructs/web.ts`) rewrites any path without a dot to `<path>/index.html`. Publish uploads `*.html`, `*.txt` and `*.xml` with `no-cache` and everything else as immutable. Prerendered components must render without auth, queries or Capacitor (`HomeIntro`, `Pricing`, `Help`, `HelpArticleView`). Help content is `HELP_ARTICLES` in `app/src/help/articles.ts`, shown at `/help` and `/help/:slug` and listed in `llms.txt`; a new public page goes in `PAGES` so it is prerendered and in the sitemap. Pricing figures appear in `Pricing.tsx`, `help/articles.ts`, `prerender/jsonLd.ts` and `prerender/textFiles.ts`, so change them together.

## Themes

`ThemeTokens` covers 17 colors, display and body fonts, base size, heading case and tracking, radius, border width, shadow, card style (flat, outlined, raised, stitched, ticket), page and header patterns with color and opacity, and a tagline. A `Theme` is a preset (`monsterHigh`, `cincinnatiSports`, `classicLight`, `classicDark`) plus partial overrides; `resolveTheme` merges them. `DEFAULT_THEME` is `classicDark`: it applies to any account that never saved a theme, and `app/index.html`'s `theme-color` and the Android `splash_background` match its background.

The account theme applies everywhere, on every plan; a collection may set its own, which applies on its page for every viewer. Setting or changing a collection's theme needs Pro (`collectionThemes`): `PATCH /collections/:id` answers 403 `pro_required` otherwise, unless the theme sent equals the stored one, so a Free account keeps a theme it already had and can still save other settings. `app/src/theme/applyTheme.ts` writes CSS variables (`--c-*`, `--font-*`, `--radius`, pattern data URIs) on `<html>` and maps them onto the auth screen's `--cba-*` variables. Fonts come from Fontsource and load only when a theme uses them (`app/src/theme/fonts.ts`). Patterns are inline SVG tiles (`app/src/theme/patterns.ts`), each with its own width and height. Header backgrounds are drawn from the bottom edge, so the `skyline` tile (the Cincinnati Sports header, the app's own drawing) keeps its buildings at the bottom of the header and leaves the rest of its 200px height empty. To add a font or pattern, add it to the shared enum and to the app registry.

## Feedback and theme suggestions

The footer's Feedback link opens `/feedback`, and the theme editor's Suggest a theme button opens the same form in a dialog (`app/src/feedback/FeedbackForm.tsx`). Both ask for the sender's email and a message (`FeedbackRequestSchema`, at most `FEEDBACK_MESSAGE_MAX` characters) and post `POST /feedback` with `kind` `feedback` or `themeSuggestion`, signed in or not. The feedback page also has an optional Subject (at most `FEEDBACK_SUBJECT_MAX` characters, no line breaks), prefilled from the `subject` query parameter and added after the email's fixed subject line.

The Fill from a lookup dialog's Suggest a lookup button (`SuggestLookupLink`) opens `LOOKUP_SUGGESTION_PATH`, the feedback page with the subject Lookup Suggestion, which the sender can still change. The connector's `list_lookups` returns the same page as `suggestLookupUrl`.

- `api/src/routes/feedback.ts` emails it with SES (`sendFeedbackEmail`) from `feedback@chrisbridewell.dev` to `collectiblecatalog@chrisbridewell.dev`, with the sender's email as Reply-To and their account id when signed in. chrisbridewell-infrastructure verifies chrisbridewell.dev in SES and forwards that address to the owner's inbox, so the inbox address never appears here. The Lambda may only send from that one address (`FEEDBACK_*` constants in `infrastructure/lib/constructs/api.ts`).
- Rate limits: a client address may send `feedbackHourlyLimit` messages an hour (5 in both environments) and the app `feedbackDailyLimit` a day (prd 100, dev 20), from `EnvironmentLimits`. Each message records a `FEEDBACK#<sha256 of the address>` entry and a `FEEDBACK#ALL` entry, both expiring after a day; the address itself is never stored. The address comes from API Gateway's request context, so `/feedback` only works in Lambda, not in the local dev server.

## Infrastructure

- `useCustomDomain` in `infrastructure/bin/app.ts` is a two-phase switch: the hosted zone always exists; the ACM certificate and aliases are added only once the zone's NS records are delegated at Namecheap.
- The bootstrap stack references the account's existing GitHub OIDC provider and trusts both the plain and immutable-ID subject forms for this repo.
- Tags: `project=collectible-catalog`, `environment=<prd|dev>`, plus a `component` tag per construct.
- Dev has lower limits (`EnvironmentLimits` in `environments.ts`), its own table, buckets, CloudFront, API and pool, no analytics, and an `X-Robots-Tag: noindex` header. API CORS allows only the environment's own site and the Android origin.
- `ImageBaseUrl` is always the CloudFront domain so local dev can show deployed images.
- The HTTP API stage throttles every route to 20 requests a second (burst 40), across all callers (`API_RATE_LIMIT` and `API_BURST_LIMIT` in `infrastructure/lib/constructs/api.ts`). Per-route limits need explicit routes; a route setting never applies to the `$default` proxy. The API Lambda's reserved concurrency is 5 (`API_RESERVED_CONCURRENCY`, same file), the refresh Lambda's 2 (see Lookups); the account kill switch in `chrisbridewell-infrastructure` sets both to 0 when it trips and restores them.
- Request bodies over 512 KB get 413 `payload_too_large`; `POST /collections/:id/items/import` allows 5 MB, just under Lambda's 6 MB payload limit (`MAX_REQUEST_BODY_BYTES` and `MAX_IMPORT_BODY_BYTES` in `api/src/requestBodyLimit.ts`). The next largest body, a full wish list order, is about 335 KB.
- DynamoDB on-demand maximum throughput: `CollectibleCatalog` and its `GSI1` 2,000 reads and 1,000 writes a second, `CollectibleCatalogLookups` 1,000 and 500 (constants in `infrastructure/lib/constructs/data.ts`). Writes are sized so deleting or filling a 5,000-item collection still fits the API's 29 seconds; DynamoDB throttles anything above the caps instead of billing it.

## Account deletion

One Cognito account signs in to every chrisbridewell.dev app, so deleting it removes the user's data from every app and then the Cognito user. The shared `account-deletion` Lambda and the `DeleteAccountPanel` / `DeleteAccountPage` components (`@chrisbridewell/auth` 0.2.0) live in chrisbridewell-infrastructure; see its `infrastructure/README.md`, section "Account deletion".

- `DELETE /account` first cancels a live Paddle subscription immediately (`cancelLiveSubscription`), then (`api/src/routes/account.ts`) takes the caller's sub from the usual auth middleware and invokes `account-deletion` synchronously (`ACCOUNT_DELETION_FUNCTION`, set to `account-deletion`) with `{ sub, requestedBy: 'collectible-catalog' }`. `{ deleted: true }` returns 204; anything else, including an invoke error, returns 503 `account_not_deleted` with a message telling the user nothing was removed from their sign-in. Tokens issued to the MCP connector client get 403, and the connector has no deletion tool.
- The API role may invoke only `arn:aws:lambda:<region>:<account>:function:account-deletion` for this.
- `collectible-catalog-account-purge` (`api/src/account/purge.ts`, `PurgeFn` in `infrastructure/lib/constructs/api.ts`) takes `{ sub, email }`, rejects anything that is not a Cognito sub, and returns counts (`PurgeSummary`). For every `USER#<sub>` / `COLLECTION#<id>` index entry it deletes the whole `COLLECTION#<id>` partition (META, items, value history; public collections leave the `PUBLIC` index with it) unless META names another owner, then drops the index entry. It then deletes every object version and delete marker under `uploads/<sub>/` and `incoming/<sub>/` in `collectible-catalog-images`, so the 7-day undo window does not keep the photos, and last the whole `USER#<sub>` partition (settings, plan, photo and upload records). The collection index goes last so a failed run can be repeated. Nothing is keyed by email, so `email` is unused.
- Never purged: `CollectibleCatalogLookups` and `lookups/` photos, which are shared lookup data. Items copied from a lookup into the user's collections are the user's and go with their collections.
- Collections have a single owner and no members, so the shared-data rule (keep shared spaces, remove only the user's part) has nothing to hand over here. The owner's display name is read from their settings when a public collection is shown, so no copy is left behind.
- The purge Lambda has a 20-second timeout, reserved concurrency `ACCOUNT_PURGE_RESERVED_CONCURRENCY` (2), log group `/aws/lambda/collectible-catalog-account-purge`, Query/GetItem/DeleteItem/BatchWriteItem on `CollectibleCatalog` only, `s3:DeleteObject*` on `uploads/*` and `incoming/*`, and `s3:ListBucketVersions` limited to those prefixes.
- It is registered by the SSM parameter `/core/account-deletion/purgers/collectible-catalog`, whose value is the function name. The deletion Lambda only invokes functions ending in `-account-purge`.
- The app shows `DeleteAccountPanel` in a danger-zone section at the bottom of the Account page (`app/src/account/DeleteAccountSection.tsx`) and `DeleteAccountPage` at `/delete-account` (`app/src/routes/DeleteAccount.tsx`), outside `RequireAuth` but inside the auth provider, for the web and Android alike. Both share `deleteAccount` and `AccountDataSummary` in `app/src/account/`. CloudFront's SPA fallback serves `/delete-account`. Sign-out has no local cleanup to repeat before the call.

## Analytics

Google Analytics runs behind an opt-in consent banner from `@chrisbridewell/analytics`
(chrisbridewell-infrastructure `packages/analytics`), wired in `app/src/components/Analytics.tsx`. Nothing
loads and no cookie is set until the user presses Accept, on the website and in
the Android app alike. It is off unless the `GA_MEASUREMENT_ID` Actions variable
is set; the deploy passes it as `VITE_GA_MEASUREMENT_ID` to the website and the
Android build. Only the route patterns in `SCREENS` are logged (`:id` segments, never
a real id); a new route gets added there. The Cookie settings button reopens the
banner so the choice can be changed. The shared privacy policy's "Analytics and
cookies" section covers this app.

## Billing (Paddle)

Paddle Billing is the merchant of record, ported from poster-walls-editor and sharing its Paddle accounts (sandbox for `dev`, live for `prd`). Code is in `api/src/billing/`, `api/src/routes/billing.ts` and `app/src/billing/`.

- **Entitlement**: `resolveAccount` gives Pro for a shared Cognito group (`pro`, `admin`), a `billing` record on `USER#<sub>` / `PLAN` whose status is `active`, `trialing` or `past_due` (`grantsPro`), or `plan: "pro"`. The webhook only writes `billing`, never `plan`.
- **Webhook**: `POST /billing/paddle/webhook`, no bearer token, checks `Paddle-Signature` (401 on failure, 404 while no secret is configured). The user comes from `custom_data.userId`, which the checkout transaction carries. Events for products other than `PADDLE_PRO_PRODUCT_ID` are ignored, because the poster editor sells from the same account.
- **Checkout transaction**: `POST /billing/checkout` with `{ priceId }` (one of `PADDLE_PRICE_MONTHLY` and `PADDLE_PRICE_YEARLY`, else 400 `unknown_price`) creates a draft Paddle transaction with `custom_data.userId` and `checkout.url` set to this app's `/checkout` (`createCheckoutTransaction`), and `ProCheckout` opens it by `transactionId`; switching plan creates a new one. The Paddle API keys need `transaction.write` for this.
- **Portal**: `POST /billing/portal` returns a Paddle customer portal link for Manage billing.
- **Secrets**: `PADDLE_API_KEY` and `PADDLE_WEBHOOK_SECRET` (GitHub environment secrets) are written by `deploy-environment.yml` to SSM SecureStrings `/collectible-catalog/paddle/*` (dev: `/collectible-catalog-dev/paddle/*`); the Lambda reads them with `ssm:GetParameters`. `PADDLE_ENVIRONMENT`, `PADDLE_PRO_PRODUCT_ID`, `PADDLE_PRICE_MONTHLY` and `PADDLE_PRICE_YEARLY` are environment variables.
- **SPA**: `paddleCheckoutConfig` returns null unless `VITE_PADDLE_CHECKOUT` (from the `PADDLE_CHECKOUT_ENABLED` variable) is `true` and `VITE_PADDLE_CLIENT_TOKEN`, `VITE_PADDLE_PRICE_MONTHLY` and `VITE_PADDLE_PRICE_YEARLY` are set. `/pricing` compares Free and Pro ($4 a month, $36 a year) and shows Coming soon without checkout. `/checkout` is Paddle's inline one-page checkout beside `CheckoutSummary`; `_ptxn` links open into the same frame (`PaymentLinkCheckout`). The frame's light or dark mode follows the page background (`inlineCheckoutSettings`). Checkout styles are one per Paddle account, shared with the poster editor.
- **Paddle account limits**: the default payment link is one per account and points at the poster editor's `/checkout`. Transactions this app creates carry their own checkout URL, so their links open here; transactions Paddle creates by itself, such as a renewal that fails, use the default link and open on the poster editor (they work, with Poster Walls branding). Each domain needs its own Paddle website approval.
- **Admin**: the Admin page counts Free accounts already over the Free limits (`GET /admin/free-limits`, a full table scan in `api/src/db/freeLimitReport.ts`). It cannot see Cognito groups, so it leaves out only the admin asking and accounts that are Pro by billing or stored plan.
- Footer links on every page: Pricing, Terms, Refunds, Privacy, Copyright (`app/src/components/legalLinks.ts`, the shared chrisbridewell.dev pages), Credits.
