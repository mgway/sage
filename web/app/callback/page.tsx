'use client';

import {getCurrentUser} from 'aws-amplify/auth';
import {Hub} from 'aws-amplify/utils';
import {useRouter} from 'next/navigation';
import {useEffect} from 'react';

export default function CallbackPage() {
  const router = useRouter();

  useEffect(() => {
    const goHome = () => {
      const next = sessionStorage.getItem('sage.auth.next') || '/recipes';
      sessionStorage.removeItem('sage.auth.next');
      router.replace(next);
    };

    const stopListening = Hub.listen('auth', ({payload}) => {
      if (payload.event === 'signedIn' || payload.event === 'signInWithRedirect') {
        goHome();
      }
      if (payload.event === 'signInWithRedirect_failure') {
        router.replace('/login');
      }
    });

    getCurrentUser()
      .then(goHome)
      .catch(() => {
        // The OAuth listener may still be exchanging the code.
      });

    return () => {
      stopListening();
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
        Completing sign in...
      </div>
    </main>
  );
}
