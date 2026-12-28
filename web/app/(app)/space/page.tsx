'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {
  CREATE_SPACE_MUTATION,
  CURRENT_USER_QUERY,
  DELETE_SPACE_MUTATION,
  INVITE_SPACE_MEMBER_MUTATION,
  MODIFY_SPACE_MUTATION,
  REMOVE_SPACE_MEMBER_MUTATION,
  REVOKE_SPACE_INVITE_MUTATION,
  SPACE_QUERY,
} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';
import type {SpaceDetails} from '@/lib/types';

export default function SpacePage() {
  const {selectedSpaceId, isSpaceOwner, selectSpace} = useSpace();
  const {data, error} = useQuery<{space: SpaceDetails | null}>(SPACE_QUERY, {
    variables: {spaceId: selectedSpaceId ?? ''},
    skip: !selectedSpaceId,
  });
  const space = data?.space;
  const refetch = selectedSpaceId ? [{query: SPACE_QUERY, variables: {spaceId: selectedSpaceId}}] : [];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [newSpaceName, setNewSpaceName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [modifySpace] = useMutation(MODIFY_SPACE_MUTATION, {refetchQueries: [...refetch, {query: CURRENT_USER_QUERY}]});
  const [invite] = useMutation<{inviteSpaceMember: {pending: boolean; email: string}}>(INVITE_SPACE_MEMBER_MUTATION, {refetchQueries: refetch});
  const [revoke] = useMutation(REVOKE_SPACE_INVITE_MUTATION, {refetchQueries: refetch});
  const [removeMember] = useMutation(REMOVE_SPACE_MEMBER_MUTATION, {refetchQueries: refetch});
  const [deleteSpace] = useMutation(DELETE_SPACE_MUTATION, {refetchQueries: [{query: CURRENT_USER_QUERY}]});
  const [createSpace, {loading: creating}] = useMutation<{createSpace?: {id: string} | null}>(CREATE_SPACE_MUTATION, {
    refetchQueries: [{query: CURRENT_USER_QUERY}],
  });

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">{space?.name ?? 'Space'}</h1>
      </div>
      {error ? <p className="text-sm text-red-600">{error.message}</p> : null}
      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {notice ? <p className="text-sm text-slate-600">{notice}</p> : null}
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {(space?.members ?? []).map((member) => (
              <li key={member.user.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">{member.user.displayName || member.user.email || member.user.id}</p>
                  <p className="text-sm text-slate-500">{member.user.email} · {member.role === 'OWNER' ? 'Owner' : 'Member'}</p>
                </div>
                {isSpaceOwner && member.role !== 'OWNER' ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => selectedSpaceId && void removeMember({variables: {spaceId: selectedSpaceId, userId: member.user.id}})}>
                    Remove
                  </Button>
                ) : null}
              </li>
            ))}
            {(space?.pendingInvites ?? []).map((pendingInvite) => (
              <li key={pendingInvite.email} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">{pendingInvite.email}</p>
                  <p className="text-sm text-slate-500">Pending invite</p>
                </div>
                {isSpaceOwner ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => selectedSpaceId && void revoke({variables: {spaceId: selectedSpaceId, email: pendingInvite.email}})}>
                    Revoke
                  </Button>
                ) : null}
              </li>
            ))}
            {isSpaceOwner ? (
              <li className="px-4 py-3">
                <form
                  className="space-y-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!selectedSpaceId || !email.trim()) {
                      return;
                    }
                    void invite({variables: {spaceId: selectedSpaceId, email: email.trim()}}).then((result) => {
                      const pending = result.data?.inviteSpaceMember.pending;
                      setNotice(pending ? 'Invite saved. They will join when they sign up with that email.' : 'They are in this space now.');
                      setEmail('');
                    });
                  }}
                >
                  <Label htmlFor="invite-email">Email</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="invite-email"
                      type="email"
                      value={email}
                      placeholder="someone@example.com"
                      onChange={(event) => setEmail(event.target.value)}
                    />
                    <Button type="submit" className="shrink-0" disabled={!email.trim()}>Add</Button>
                  </div>
                  <p className="text-sm text-slate-500">Invites are stored and applied when that email signs up. Sage does not send an email.</p>
                </form>
              </li>
            ) : null}
          </ul>
        </CardContent>
      </Card>
      {isSpaceOwner ? (
        <Card>
          <CardHeader>
            <CardTitle>Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!selectedSpaceId || !name.trim()) {
                  return;
                }
                void modifySpace({variables: {spaceId: selectedSpaceId, name: name.trim()}});
                setName('');
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="space-name">Rename space</Label>
                <Input id="space-name" value={name} onChange={(event) => setName(event.target.value)} placeholder={space?.name ?? ''} />
              </div>
              <Button type="submit" disabled={!name.trim()}>Rename</Button>
            </form>
            <hr className="border-slate-200" />
            <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>Delete space</Button>
          </CardContent>
        </Card>
      ) : null}
      <Button type="button" variant="outline" onClick={() => setCreateOpen(true)}>Create a new space</Button>
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this space?</DialogTitle>
            <DialogDescription>Members lose access. Recipes and lists in the space are left in place but the space is closed.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!selectedSpaceId) {
                  return;
                }
                void deleteSpace({variables: {spaceId: selectedSpaceId}});
                setDeleteOpen(false);
              }}
            >
              Delete space
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new space</DialogTitle>
            <DialogDescription>Add another space. You will be the owner.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = newSpaceName.trim();
              if (!trimmed) {
                return;
              }
              void createSpace({variables: {name: trimmed}}).then((result) => {
                const newId = result.data?.createSpace?.id;
                setNewSpaceName('');
                setCreateOpen(false);
                if (newId) {
                  selectSpace(newId);
                }
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="new-space-name">Space name</Label>
              <Input id="new-space-name" value={newSpaceName} onChange={(event) => setNewSpaceName(event.target.value)} placeholder="e.g. Weeknight kitchen" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={creating || !newSpaceName.trim()}>{creating ? 'Creating…' : 'Create'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
