import {GraphQLError} from 'graphql';
import {SpaceEmailInvites, SpaceUsers, Spaces, Users} from './dynamoTable.js';
import {activeOnly, cleanName, nowIso} from './graphql/helpers.js';
import {normalizeInviteEmail} from './inviteEmail.js';
import {createSpaceForUser} from './spaceProvisioning.js';
import {findUserByLogin} from './userLookup.js';

export async function createSpace(userId: string, name: string) {
    return createSpaceForUser(userId, cleanName(name, 'Space name'));
}

export async function modifySpace(spaceId: string, name: string) {
    const updated = await Spaces.update({
        id: spaceId,
        name: cleanName(name, 'Space name'),
        modifiedAt: nowIso(),
    });
    if (!updated) {
        throw new GraphQLError('Space not found');
    }
    return updated;
}

export async function deleteSpace(spaceId: string): Promise<boolean> {
    const timestamp = nowIso();
    await Spaces.update({id: spaceId, deletedAt: timestamp, modifiedAt: timestamp});
    const members = activeOnly(await SpaceUsers.find({spaceId}));
    for (const member of members) {
        await SpaceUsers.update({
            spaceId,
            userId: member.userId,
            deletedAt: timestamp,
            modifiedAt: timestamp,
        });
        if (member.role === 'OWNER') {
            const user = await Users.get({id: member.userId});
            if (user?.personalSpaceId === spaceId) {
                await Users.update({id: member.userId, personalSpaceId: null});
            }
        }
    }
    const invites = activeOnly(await SpaceEmailInvites.find({spaceId}));
    for (const invite of invites) {
        await SpaceEmailInvites.update({
            spaceId,
            emailNorm: invite.emailNorm,
            deletedAt: timestamp,
            modifiedAt: timestamp,
        });
    }
    return true;
}

export async function inviteSpaceMember(spaceId: string, email: string, inviterId: string) {
    const emailNorm = normalizeInviteEmail(email);
    if (!emailNorm.includes('@') || emailNorm.startsWith('@') || emailNorm.endsWith('@')) {
        throw new GraphQLError('Enter an email address');
    }
    const timestamp = nowIso();
    const existingUser = await findUserByLogin(emailNorm);
    if (existingUser) {
        const membership = await SpaceUsers.get({spaceId, userId: existingUser.id});
        if (membership && !membership.deletedAt) {
            throw new GraphQLError('That person is already in this space');
        }
        if (membership?.deletedAt) {
            await SpaceUsers.update({
                spaceId,
                userId: existingUser.id,
                role: 'MEMBER',
                deletedAt: null,
                modifiedAt: timestamp,
            });
        } else {
            await SpaceUsers.create({
                spaceId,
                userId: existingUser.id,
                role: 'MEMBER',
                createdAt: timestamp,
                modifiedAt: timestamp,
            });
        }
        return {pending: false, email: emailNorm};
    }

    const existingInvite = await SpaceEmailInvites.get({spaceId, emailNorm});
    if (existingInvite && !existingInvite.deletedAt) {
        await SpaceEmailInvites.update({
            spaceId,
            emailNorm,
            invitedByUserId: inviterId,
            modifiedAt: timestamp,
        });
    } else if (existingInvite?.deletedAt) {
        await SpaceEmailInvites.update({
            spaceId,
            emailNorm,
            email: emailNorm,
            role: 'MEMBER',
            invitedByUserId: inviterId,
            deletedAt: null,
            createdAt: timestamp,
            modifiedAt: timestamp,
        });
    } else {
        await SpaceEmailInvites.create({
            spaceId,
            emailNorm,
            email: emailNorm,
            role: 'MEMBER',
            invitedByUserId: inviterId,
            createdAt: timestamp,
            modifiedAt: timestamp,
        });
    }
    return {pending: true, email: emailNorm};
}

export async function revokeSpaceInvite(spaceId: string, email: string): Promise<boolean> {
    const emailNorm = normalizeInviteEmail(email);
    const invite = await SpaceEmailInvites.get({spaceId, emailNorm});
    if (!invite || invite.deletedAt) {
        return false;
    }
    const timestamp = nowIso();
    await SpaceEmailInvites.update({
        spaceId,
        emailNorm,
        deletedAt: timestamp,
        modifiedAt: timestamp,
    });
    return true;
}

export async function removeSpaceMember(spaceId: string, userId: string): Promise<boolean> {
    const membership = await SpaceUsers.get({spaceId, userId});
    if (!membership || membership.deletedAt) {
        throw new GraphQLError('That person is not in this space');
    }
    if (membership.role === 'OWNER') {
        throw new GraphQLError('The owner cannot be removed');
    }
    const timestamp = nowIso();
    await SpaceUsers.update({
        spaceId,
        userId,
        deletedAt: timestamp,
        modifiedAt: timestamp,
    });
    return true;
}
