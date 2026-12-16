'use client';

import {Amplify} from 'aws-amplify';
import 'aws-amplify/auth/enable-oauth-listener';
import {env, missingRequiredPublicEnv, oauthScopes} from './env';

let configured = false;

export function configureAmplify() {
  if (configured) {
    return;
  }

  const missing = missingRequiredPublicEnv();
  if (missing.length > 0) {
    const message =
      `Amplify cannot configure Cognito because these env vars are empty: ${missing.join(', ')}.\n` +
      `Set them in web/.env.local and restart \`next dev\` (NEXT_PUBLIC_* vars are inlined at build time).`;
    if (typeof window !== 'undefined') {
      console.error(message);
    }
    throw new Error(message);
  }

  // Amplify requires redirect URLs to match the current page origin or it throws
  // InvalidOriginException. Static exports bake NEXT_PUBLIC_REDIRECT_* at build time, so production
  // builds must not rely on those for the browser — use the live origin instead.
  const redirectSignIn = typeof window !== 'undefined'
    ? [`${window.location.origin}/callback`]
    : [env.NEXT_PUBLIC_REDIRECT_SIGN_IN];
  const redirectSignOut = typeof window !== 'undefined'
    ? [`${window.location.origin}/`]
    : [env.NEXT_PUBLIC_REDIRECT_SIGN_OUT];

  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: env.NEXT_PUBLIC_USER_POOL_ID,
        userPoolClientId: env.NEXT_PUBLIC_USER_POOL_CLIENT_ID,
        loginWith: {
          oauth: {
            domain: env.NEXT_PUBLIC_USER_POOL_DOMAIN,
            scopes: oauthScopes,
            redirectSignIn,
            redirectSignOut,
            responseType: 'code',
          },
        },
      },
    },
  });
  configured = true;
}

if (typeof window !== 'undefined') {
  try {
    configureAmplify();
  } catch (error) {
    console.error(error);
  }
}
