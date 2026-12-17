type PublicEnv = {
  NEXT_PUBLIC_GRAPHQL_URL: string;
  NEXT_PUBLIC_USER_POOL_ID: string;
  NEXT_PUBLIC_USER_POOL_CLIENT_ID: string;
  NEXT_PUBLIC_USER_POOL_DOMAIN: string;
  NEXT_PUBLIC_REDIRECT_SIGN_IN: string;
  NEXT_PUBLIC_REDIRECT_SIGN_OUT: string;
  NEXT_PUBLIC_OAUTH_SCOPES: string;
  NEXT_PUBLIC_GROCERY_EVENTS_HTTP_ENDPOINT: string;
};

// Next.js only inlines `process.env.NEXT_PUBLIC_*` when accessed via direct
// property syntax. Dynamic access like `process.env[name]` is left as-is and
// resolves to `undefined` in the browser bundle.
export const env: PublicEnv = {
  NEXT_PUBLIC_GRAPHQL_URL: process.env.NEXT_PUBLIC_GRAPHQL_URL ?? '',
  NEXT_PUBLIC_USER_POOL_ID: process.env.NEXT_PUBLIC_USER_POOL_ID ?? '',
  NEXT_PUBLIC_USER_POOL_CLIENT_ID: process.env.NEXT_PUBLIC_USER_POOL_CLIENT_ID ?? '',
  NEXT_PUBLIC_USER_POOL_DOMAIN: process.env.NEXT_PUBLIC_USER_POOL_DOMAIN ?? '',
  NEXT_PUBLIC_REDIRECT_SIGN_IN: process.env.NEXT_PUBLIC_REDIRECT_SIGN_IN ?? 'http://localhost:3000/callback',
  NEXT_PUBLIC_REDIRECT_SIGN_OUT: process.env.NEXT_PUBLIC_REDIRECT_SIGN_OUT ?? 'http://localhost:3000/',
  NEXT_PUBLIC_OAUTH_SCOPES: process.env.NEXT_PUBLIC_OAUTH_SCOPES ?? 'openid,email,profile,sage-api/graphql',
  NEXT_PUBLIC_GROCERY_EVENTS_HTTP_ENDPOINT: process.env.NEXT_PUBLIC_GROCERY_EVENTS_HTTP_ENDPOINT ?? '',
};

export const oauthScopes = env.NEXT_PUBLIC_OAUTH_SCOPES.split(',')
  .map((scope) => scope.trim())
  .filter(Boolean);

const REQUIRED_PUBLIC_ENV: Array<keyof PublicEnv> = [
  'NEXT_PUBLIC_GRAPHQL_URL',
  'NEXT_PUBLIC_USER_POOL_ID',
  'NEXT_PUBLIC_USER_POOL_CLIENT_ID',
  'NEXT_PUBLIC_USER_POOL_DOMAIN',
];

export function missingRequiredPublicEnv(): Array<keyof PublicEnv> {
  return REQUIRED_PUBLIC_ENV.filter((key) => !env[key]);
}
