'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {useEffect, useState, type FormEvent} from 'react';
import {Button} from '@/components/ui/button';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {CURRENT_USER_QUERY, MODIFY_CURRENT_USER_MUTATION} from '@/lib/graphqlDocuments';

export default function SettingsPage() {
  const {data, loading, error} = useQuery<{currentUser: {displayName?: string | null; email?: string | null}}>(CURRENT_USER_QUERY);
  const [displayName, setDisplayName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [modifyUser, {loading: saving}] = useMutation(MODIFY_CURRENT_USER_MUTATION, {
    refetchQueries: [{query: CURRENT_USER_QUERY}],
  });

  useEffect(() => {
    if (data?.currentUser) {
      setDisplayName(data.currentUser.displayName ?? '');
    }
  }, [data?.currentUser]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) {
      setSaveError('Display name is required');
      return;
    }
    setSaveError(null);
    setNotice(null);
    try {
      await modifyUser({variables: {displayName: trimmed}});
      setNotice('Display name saved.');
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : 'Could not save the display name');
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>
      {error ? <p className="text-sm text-red-600">{error.message}</p> : null}
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent>
          {loading && !data ? <p className="text-sm text-slate-500">Loading settings...</p> : (
            <form onSubmit={(event) => void onSubmit(event)} className="space-y-4">
              {data?.currentUser.email ? (
                <div className="space-y-2">
                  <Label htmlFor="settings-email">Email</Label>
                  <Input id="settings-email" value={data.currentUser.email} disabled />
                </div>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="settings-display-name">Display name</Label>
                <Input
                  id="settings-display-name"
                  value={displayName}
                  disabled={saving}
                  onChange={(event) => {
                    setDisplayName(event.target.value);
                    setSaveError(null);
                    setNotice(null);
                  }}
                />
              </div>
              {saveError ? <p className="text-sm text-red-600">{saveError}</p> : null}
              {notice ? <p className="text-sm text-slate-600">{notice}</p> : null}
              <Button type="submit" disabled={saving || !displayName.trim()}>{saving ? 'Saving…' : 'Save'}</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
