'use client';

import {ApolloClient, ApolloLink, HttpLink, InMemoryCache, from} from '@apollo/client';
import {setContext} from '@apollo/client/link/context';
import {fetchAuthSession} from 'aws-amplify/auth';
import {env} from './env';

const httpLink = new HttpLink({
  uri: env.NEXT_PUBLIC_GRAPHQL_URL,
});

async function fetchAuthHeaderWithTimeout(): Promise<string | null> {
  const timeout = new Promise<null>((resolve) => {
    setTimeout(() => {
      console.warn('[apollo] fetchAuthSession timed out after 5s; sending request without auth header');
      resolve(null);
    }, 5_000);
  });

  try {
    return await Promise.race([
      fetchAuthSession()
        .then((session) => session.tokens?.idToken?.toString() ?? null)
        .catch((error) => {
          console.warn('[apollo] fetchAuthSession failed; sending request without auth header', error);
          return null;
        }),
      timeout,
    ]);
  } catch (error) {
    console.warn('[apollo] unexpected error resolving auth header', error);
    return null;
  }
}

const authLink = setContext(async (_, {headers}) => {
  const token = await fetchAuthHeaderWithTimeout();
  return {
    headers: {
      ...headers,
      ...(token ? {authorization: `Bearer ${token}`} : {}),
    },
  };
});

export const apolloClient = new ApolloClient({
  link: from([authLink as unknown as ApolloLink, httpLink]),
  cache: new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          space: {keyArgs: ['spaceId']},
          recipes: {keyArgs: ['spaceId']},
          recipe: {keyArgs: ['spaceId', 'id']},
          groceryLists: {keyArgs: ['spaceId']},
          groceryList: {keyArgs: ['spaceId', 'id']},
          basicIngredients: {keyArgs: ['spaceId']},
          menu: {keyArgs: ['spaceId']},
        },
      },
    },
  }),
});

if (typeof window !== 'undefined' && !env.NEXT_PUBLIC_GRAPHQL_URL) {
  console.error('[apollo] NEXT_PUBLIC_GRAPHQL_URL is empty — GraphQL requests will fail.');
}
