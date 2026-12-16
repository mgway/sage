'use client';

import {ApolloProvider} from '@apollo/client/react';
import {type ReactNode, useMemo} from 'react';
import {apolloClient} from '@/lib/apollo';
import {configureAmplify} from '@/lib/amplify';
import {SpaceProvider} from '@/lib/space';
import {ThemeProvider} from '@/lib/theme';

export function Providers({children}: {children: ReactNode}) {
  useMemo(() => configureAmplify(), []);
  return (
    <ApolloProvider client={apolloClient}>
      <ThemeProvider>
        <SpaceProvider>{children}</SpaceProvider>
      </ThemeProvider>
    </ApolloProvider>
  );
}
