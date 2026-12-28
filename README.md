# Collectible Catalog

Track any kind of collection: dolls, bobbleheads, trading cards, guitars, anything. Each collection holds items with a photo, a name, a value and a status (Owned, Wish list, Not searching for), plus custom fields you define. Collections can be private or public, and lookups can pre-fill a collection from an outside catalog. Values keep a history, the wish list can be ranked from most to least wanted, owned duplicates form a trade list, collections import and export as CSV with every photo, and the Account page downloads all your data as one JSON file. Public and shared collections have a Report link, and admins can make a reported collection private. The same app runs on Android, and an MCP connector lets AI assistants such as Claude, ChatGPT, Grok and Gemini read and edit collections.

Hosted at https://collectible-catalog.chrisbridewell.dev. Free and Pro plans; Pro is $4 a month or $36 a year, sold through Paddle on the website.

## Layout

```
packages/shared   zod schemas, types, theme tokens and presets used by api and app
api               Hono API on AWS Lambda, DynamoDB tables CollectibleCatalog and CollectibleCatalogLookups, lookup refresh Lambda
app               React + Vite SPA, shared @chrisbridewell/auth sign-in screen
app/android       Android app: the same SPA wrapped with Capacitor
infrastructure    CDK v2: data, api, web (S3 + CloudFront), Cognito client, DNS
```

## Development

```bash
npm install
npm run dev:env        # reads CollectibleCatalog stack outputs into .env.local files (needs AWS credentials)
npm run dev            # api on :8787, app on :5173
npm run typecheck
npm run build
```

Dry-run the Monster High lookup parser against mh-merch.com without writing anything:

```bash
npm run lookup:refresh --workspace @cc/api -- --limit=5
```

## Environments

| | Production | Dev |
|---|---|---|
| Site | https://collectible-catalog.chrisbridewell.dev | https://dev.collectible-catalog.chrisbridewell.dev |
| API | https://api.collectible-catalog.chrisbridewell.dev | https://api.dev.collectible-catalog.chrisbridewell.dev |
| Stack | `CollectibleCatalog` | `CollectibleCatalogDev` |
| Sign-in | the shared Cognito pool every app uses | its own pool, `collectible-catalog-dev-users` |
| GitHub environment | `prd` | `dev` |
| Paddle | live account | sandbox account |

Dev has its own tables, buckets, CloudFront distribution, API, sign-in pool and account deletion Lambda. Its records live in production's hosted zone. Dev has lower limits, no analytics and a `noindex` header, and its data is deleted with its stack. Pro and admin in dev come from the dev pool's own `pro` and `admin` groups, assigned in the Cognito console.

## Deployment

Pushing to `main` deploys `prd` through GitHub Actions (`.github/workflows/deploy.yml`). Run the **Deploy** workflow by hand to deploy any branch to `dev`, `prd` or `both`. Paddle secrets (`PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_CLIENT_TOKEN`) and variables (`PADDLE_ENVIRONMENT`, `PADDLE_PRO_PRODUCT_ID`, `PADDLE_PRICE_MONTHLY`, `PADDLE_PRICE_YEARLY`, `PADDLE_CHECKOUT_ENABLED`) live on the `dev` and `prd` GitHub environments. One-time setup:

1. Merge the shared admin group in `chrisbridewell-infrastructure` first; this stack reads `/core/auth/admin-group` from SSM.
2. `npx cdk deploy CollectibleCatalogBootstrap` from `infrastructure/` with a local admin identity.
3. Add the secret `AWS_DEPLOY_ROLE_ARN` (the bootstrap output) and the variable `AWS_REGION=us-east-1`.
4. Add the repository secret `ANDROID_DEBUG_KEYSTORE` (see Android app below).
5. After the first deploy, add the `ZoneNameServers` output as NS records for host `collectible-catalog` at the registrar, then set `useCustomDomain: true` in `infrastructure/bin/app.ts`.

Each deploy also prerenders the public pages (home, pricing, help) into static HTML and writes `robots.txt`, `sitemap.xml` and `llms.txt` (`npm run prerender --workspace @cc/app` with `SITE_URL` and `SITE_INDEXED=true|false`). The sitemap is at https://collectible-catalog.chrisbridewell.dev/sitemap.xml.

## Plans and limits

Every account is on the Free or Pro plan; the limits live in `packages/shared/src/plans.ts`, show on the Account page and are compared on `/pricing`. Without an account, a collection is kept on the device and follows the Free limits (CLAUDE.md, "Without an account").

| | Free | Pro |
|---|---|---|
| Collections | 1 | 100 |
| Uploaded photos | 10 | 1,000 |
| Photos per item | 1 | 10 |
| Photo sharpness (long edge) | 1,600 px | 2,400 px |
| Largest upload | 10 MB | 25 MB |
| Uploads per hour | 30 | 150 |
| A theme of its own per collection | no | yes |

Everything else, including share links, public collections, lookups and the AI connector, is on both. Going over a limit never deletes anything; it only blocks adding more. A paid Paddle subscription and members of the shared Cognito `pro` or `admin` groups get Pro. To change one account by hand, put an item `PK=USER#<sub>`, `SK=PLAN` in the `CollectibleCatalog` table with `plan` (`free` or `pro`) and an optional `limits` map that overrides single values.

## Feedback

The footer's Feedback page, the theme editor's Suggest a theme button and the lookup dialog's Suggest a lookup button email the owner through SES (`POST /feedback`), with the sender's email as Reply-To. CLAUDE.md "Feedback and theme suggestions" has the details and rate limits.

## Admins

Lookup data is credited to its source wherever it shows and on the Credits page (`/credits`), linked from every page's footer. Admins see an Admin page that refreshes lookup catalogs and counts Free accounts already over the Free limits, and a Make private button on any collection they don't own. Reports arrive by email at the support address. A user is an admin when they belong to the shared Cognito pool's `admin` group, assigned by hand in the AWS console.

## Android app

The Android app is the web app bundled into a Capacitor shell, talking to the live API. Every deploy of `main` builds a debug APK: download the `collectible-catalog-android` artifact from the Deploy run under Actions, unzip it and open `app-debug.apk` on the phone.

Updates install over the old app because every APK is signed with the same key, kept base64-encoded in the `ANDROID_DEBUG_KEYSTORE` secret, and gets ten times the workflow run number plus the run attempt as its version code, so the code rises with every run. The deploy fails if the APK has another signer. Use the keystore every app shares, the one made for household-manager:

```sh
base64 -w0 ~/.android/debug.keystore | clip
```

Every deploy also builds a release Android App Bundle for Google Play, signed with the Play upload key, as the `collectible-catalog-android-bundle` artifact. When the `PLAY_SERVICE_ACCOUNT_JSON` secret holds a Google Cloud service account's JSON key with release access to the app in Play Console, the same run releases the bundle to Play's closed testing track with [r0adkll/upload-google-play](https://github.com/r0adkll/upload-google-play), so testers get every merge as an update; without it that step is skipped with a warning. Releases go out as `completed` and are sent for review, so they roll out on their own with nothing to do in Play Console (keep Managed publishing off there). The optional `PLAY_TRACK` repo variable (default `alpha`, the closed testing track) changes the track. The key comes from the `ANDROID_UPLOAD_KEYSTORE` (base64 PKCS12, alias `upload`) and `ANDROID_UPLOAD_KEYSTORE_PASSWORD` secrets, the same upload key every app shares; household-manager's README shows how to make it. Without them, CI signs the bundle with a throwaway key to prove it builds and publishes nothing. An install from Play does not update over an APK from GitHub (they have different signers), so uninstall one before installing the other.

To build locally (needs Java 21 and the Android SDK), run `npm run dev:env` once, then `npm run android:apk`, `npm run android:bundle`, `npm run android:run` or `npm run android:studio`.

## Without an account and backups

Signed out, the website and the Android app keep one collection on the device (IndexedDB), held to the Free limits. Signing in offers to move it into the account. Backups are one JSON file (device photos included) that either mode can download and restore; see CLAUDE.md, "Without an account" and "Backups".

## AI assistant connector

The Account page shows a panel with setup steps for Claude, Claude Duet, ChatGPT, Grok, Grok Bot, Gemini, Claude Code, Gemini CLI, Grok Build and VS Code, using the `McpConnectorUrl` stack output (`<api origin>/mcp`). `llms.txt` and `/.well-known/mcp/server-card.json` on the website point assistants at it. Users sign in with the same account. Assistants can then list, add and edit items, change statuses, rank the wish list, read value history, fill a collection from a lookup and check the plan's usage.

## Account deletion

Signed-in users delete their account at the bottom of the Account page, or at `/delete-account` (which also works signed out). `DELETE /account` calls the shared `account-deletion` Lambda from chrisbridewell-infrastructure, which runs this app's `collectible-catalog-account-purge` Lambda (registered at SSM `/core/account-deletion/purgers/collectible-catalog`) and every other app's purge before removing the shared Cognito user. Shared lookup catalogs and their photos are never touched. See CLAUDE.md for details.

## Consoles and accounts

Which account owns each console, and the same details for every app, are in [accounts-and-consoles.md](https://github.com/CrispyCabot/chrisbridewell-app-monetization/blob/main/docs/accounts-and-consoles.md) in the private chrisbridewell-app-monetization repo. This app's own:

- **Google Play** (Play developer account): package `dev.chrisbridewell.collectiblecatalog`, in closed testing. [Play Console](https://play.google.com/console), [store listing](https://play.google.com/store/apps/details?id=dev.chrisbridewell.collectiblecatalog), [tester opt-in](https://play.google.com/apps/testing/dev.chrisbridewell.collectiblecatalog), [testers group](https://groups.google.com/g/chris-bridewell-app-testers). CI releases with the shared Play service account (`PLAY_SERVICE_ACCOUNT_JSON` secret).
- **Google Cloud and Firebase**: none. The app has no Google sign-in or Firebase.
- **Domain**: `collectible-catalog.chrisbridewell.dev` and `api.collectible-catalog.chrisbridewell.dev`, in this stack's Route 53 hosted zone, delegated from Namecheap by NS records. Search Console covers the site through the `chrisbridewell.dev` property ([Search Console](https://search.google.com/search-console?resource_id=sc-domain:chrisbridewell.dev)).
- **Listing and policy drafts**: `docs/play-store/collectible-catalog.md` in chrisbridewell-app-monetization.
