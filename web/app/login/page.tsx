'use client';

import {signInWithRedirect} from 'aws-amplify/auth';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {ThemeToggle} from '@/components/ThemeToggle';
import {Button} from '@/components/ui/button';
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card';

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-500">Loading...</p>}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const searchParams = useSearchParams();
  const [isRedirecting, setIsRedirecting] = useState(false);

  useEffect(() => {
    const next = searchParams.get('next');
    if (next) {
      sessionStorage.setItem('sage.auth.next', next);
    }
  }, [searchParams]);

  async function handleLogin() {
    setIsRedirecting(true);
    await signInWithRedirect();
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="fixed right-4 top-4 z-30">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign in to Sage</CardTitle>
          <CardDescription>Use your account to keep recipes and grocery lists.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button className="w-full" onClick={handleLogin} disabled={isRedirecting}>
            {isRedirecting ? 'Redirecting...' : 'Continue'}
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
