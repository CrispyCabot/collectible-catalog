# Collectible Catalog

Read `CrispyCabot/agent-rules/CLAUDE.md` for the global coding rules. In short: minimal comments (3 lines max), no emojis in files, one TypeScript interface per file, docs written as standalone documentation, update this file and README.md at the end of a task. No tests unless asked (see chrisbridewell-infrastructure PRACTICES.md).

## Stack

npm workspaces, Node 24, TypeScript strict with `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`, zod v4.

- `packages/shared` (`@cc/shared`): every request and record schema, DynamoDB key helpers, currency formatting, custom field types, statuses, theme tokens and presets, lookup definitions. The api and app import it from source.
- `api` (`@cc/api`): Hono. `src/lambda.ts` is the API Lambda, `src/dev-server.ts` runs it locally, `src/lookups/refresh.ts` is the refresh Lambda.
- `app` (`@cc/app`): React 19, react-router v8, TanStack Query. Sign-in is the shared `@chrisbridewell/auth` package from the `auth-v0.1.0` GitHub release tarball.
- `infrastructure` (`@cc/infrastructure`): CDK. Stacks `CollectibleCatalog` and `CollectibleCatalogBootstrap`, both in us-east-1.

## Auth

The Cognito user pool is shared and owned by `CrispyCabot/chrisbridewell-infrastructure`. This app reads `/core/auth/user-pool-id` and `/core/auth/admin-group` from SSM at deploy time and adds its own web client (SRP auth, 365-day refresh). The API verifies access tokens with `aws-jwt-verify`; `AuthedUser.groups` comes from the `cognito:groups` claim. `isAdmin` checks it against the `ADMIN_GROUP` env var. Admin membership is assigned only in the AWS console, never by code.

`GET /me` returns `{ isAdmin }`; the masthead shows the Admin link from it. Admin routes live in `api/src/routes/admin.ts` behind `createAdminMiddleware`.

## Data model (single table, PK/SK, sparse GSI1)

| PK | SK | Item |
|---|---|---|
| `USER#<sub>` | `SETTINGS` | account settings: currency, theme, display name |
| `USER#<sub>` | `COLLECTION#<id>` | index entry for listing a user's collections |
| `COLLECTION#<id>` | `META` | collection settings and `version`; public ones carry `GSI1PK=PUBLIC` |
| `COLLECTION#<id>` | `ITEM#<id>` | item; lookup imports store `sourceKey = <lookupId>:<sourceId>` for dedupe |
| `LOOKUP#<id>` | `META` | `entryCount`, `refreshedAt`, `refreshing`, `runId`, `startedAt` |
| `LOOKUP#<id>` | `ENTRY#<sourceId>` | one catalog entry with `runId` of the refresh that wrote it |

Collection updates use optimistic concurrency: the client sends `version`, a mismatch returns 409. Non-owners never see `value` when `showValue` is false.

## Items and fields

Statuses are `owned`, `wishlist`, `notSearching`. Values are plain numbers shown in the owner's account currency (no conversion). Custom fields are per collection: `text`, `enum` (with `options`) and `currency`. `cleanFieldValues` drops values for removed fields and invalid enum choices on save.

Images are uploaded with a presigned S3 PUT under `i/u/...` and served by CloudFront at `/i/*` (CloudFront keeps the `/i/` prefix, so keys are stored under `i/`). An item's `imageKey` is the part after `i/`; the app also accepts an absolute `https://` URL as an `imageKey`.

## Lookups

A lookup is a shared catalog refreshed from an outside source, then copied into collections on demand.

- Definitions: `LOOKUP_DEFINITIONS` in `packages/shared/src/lookups.ts`. Sources: `LOOKUP_SOURCES` in `api/src/lookups/registry.ts`, each with `listPages` and `parsePage`.
- Monster High Dolls reads the Monster High Fandom wiki's MediaWiki API (`api.php`). It lists every `<Character> (G1|G2|G3)/merchandise` page and parses each section heading plus its Series/Line, Release, Assortment number and Model number lines (`api/src/lookups/monsterHigh.ts`). Wiki content is CC BY-SA; the doll photos belong to Mattel.
- Refresh runs only when an admin presses Refresh on the Admin page (no schedule). `POST /admin/lookups/:id/refresh` invokes `collectible-catalog-lookup-refresh` asynchronously. The handler claims the lookup with a conditional write (stale after 2 hours), processes pages until 90 seconds remain, then re-invokes itself with the remaining pages. At the end it deletes entries from older runs and records the count. Reserved concurrency is 1.
- Photos are copied to S3 under `i/l/<lookupId>/<sha1>.<ext>` unless `LOOKUP_IMAGE_MODE=hotlink`.
- `POST /collections/:id/lookups/:lookupId` with optional `filters` (facet key to values) adds every matching entry not already in the collection, status `notSearching`, and creates missing text fields named after the lookup's fields.
- `npm run lookup:refresh --workspace @cc/api -- [--limit=N]` prints parsed entries; `--write` runs a real refresh locally against the table in `.env.local`. The container that built this could not reach the wiki, so check the parser with the dry run after source changes.
- All wiki requests go through `politeFetch` with a descriptive User-Agent and backoff on 429 and 5xx.

## Themes

`ThemeTokens` covers 17 colors, display and body fonts, base size, heading case and tracking, radius, border width, shadow, card style (flat, outlined, raised, stitched, ticket), page and header patterns with color and opacity, and a tagline. A `Theme` is a preset (`monsterHigh`, `cincinnatiSports`, `classicLight`, `classicDark`) plus partial overrides; `resolveTheme` merges them.

The account theme applies everywhere; a collection may set its own, which applies on its page for every viewer. `app/src/theme/applyTheme.ts` writes CSS variables (`--c-*`, `--font-*`, `--radius`, pattern data URIs) on `<html>` and maps them onto the auth screen's `--cba-*` variables. Fonts come from Fontsource and load only when a theme uses them (`app/src/theme/fonts.ts`). Patterns are inline SVG tiles (`app/src/theme/patterns.ts`). To add a font or pattern, add it to the shared enum and to the app registry.

## Infrastructure

- `useCustomDomain` in `infrastructure/bin/app.ts` is a two-phase switch: the hosted zone always exists; the ACM certificate and aliases are added only once the zone's NS records are delegated at Namecheap.
- The bootstrap stack references the account's existing GitHub OIDC provider and trusts both the plain and immutable-ID subject forms for this repo.
- Tags: `project=collectible-catalog`, `environment=prd`, plus a `component` tag per construct.
- `ImageBaseUrl` is always the CloudFront domain so local dev can show deployed images.
