# Sage Web

Next.js frontend for the Sage GraphQL API. The app is a client-rendered SPA (`output: 'export'`). Production serves `web/out/` from S3 and CloudFront.

## Local setup

Copy the environment template and fill it from the CDK outputs:

```bash
cp .env.local.example .env.local
```

- `NEXT_PUBLIC_GRAPHQL_URL`: `HttpApiUrl` plus `/graphql`
- `NEXT_PUBLIC_USER_POOL_ID`: `UserPoolId`
- `NEXT_PUBLIC_USER_POOL_CLIENT_ID`: `UserPoolWebClientId`
- `NEXT_PUBLIC_USER_POOL_DOMAIN`: host from `UserPoolDomainBaseUrl` without `https://`
- `NEXT_PUBLIC_REDIRECT_SIGN_IN`: `http://localhost:3000/callback`
- `NEXT_PUBLIC_REDIRECT_SIGN_OUT`: `http://localhost:3000/`

```bash
npm install
npm run codegen
npm run dev
```

The API in `server/` needs `TABLE_NAME` and AWS credentials. Photo import also needs the media bucket settings and `BEDROCK_MODEL_ID`.

## Static build

```bash
npm run build
```

Next exports static assets to `web/out/`.

## Deploy

Deploy `sage-prod` first, then from the repo root run `scripts/deploy-static-prod.sh`. That script reads the backend outputs, builds `web/out`, and deploys `sage-prod-frontend` at `sage.silverbottle.net`.
