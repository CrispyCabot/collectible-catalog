# Collectible Catalog

Track any kind of collection: dolls, bobbleheads, trading cards, guitars, anything. Each collection holds items with a photo, a name, a value and a status (Owned, Wish list, Not searching for), plus custom fields you define. Collections can be private or public, and lookups can pre-fill a collection from an outside catalog.

Hosted at https://collectible-catalog.chrisbridewell.dev once DNS is delegated.

## Layout

```
packages/shared   zod schemas, types, theme tokens and presets used by api and app
api               Hono API on AWS Lambda, DynamoDB single table, lookup refresh Lambda
app               React + Vite SPA, shared @chrisbridewell/auth sign-in screen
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

Dry-run the Monster High lookup parser against the live wiki without writing anything:

```bash
npm run lookup:refresh --workspace @cc/api -- --limit=5
```

## Deployment

Pushing to `main` deploys through GitHub Actions (`.github/workflows/deploy.yml`). One-time setup:

1. Merge the shared admin group in `chrisbridewell-infrastructure` first; this stack reads `/core/auth/admin-group` from SSM.
2. `npx cdk deploy CollectibleCatalogBootstrap` from `infrastructure/` with a local admin identity.
3. Add the repository secret `AWS_DEPLOY_ROLE_ARN` (the bootstrap output) and the variable `AWS_REGION=us-east-1`.
4. After the first deploy, add the `ZoneNameServers` output as NS records for host `collectible-catalog` at the registrar, then set `useCustomDomain: true` in `infrastructure/bin/app.ts`.

## Admins

Admins see an Admin page that refreshes lookup catalogs. A user is an admin when they belong to the shared Cognito pool's `admin` group, assigned by hand in the AWS console.
