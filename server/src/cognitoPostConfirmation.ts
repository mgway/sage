import type {PostConfirmationTriggerHandler} from 'aws-lambda';
import {SpaceEmailInvites, SpaceUsers, Spaces, Users} from './dynamoTable.js';
import {nowIso} from './graphql/helpers.js';
import {normalizeInviteEmail} from './inviteEmail.js';
import {createSpaceForUser} from './spaceProvisioning.js';

function displayNameFromAttributes(attrs: Record<string, string>): string {
    const given = attrs.given_name?.trim() ?? '';
    const family = attrs.family_name?.trim() ?? '';
    const combined = `${given} ${family}`.trim();
    if (combined.length > 0) {
        return combined;
    }
    const email = attrs.email?.trim() ?? '';
    const local = email.split('@')[0]?.trim();
    return local || 'User';
}

async function fulfillPendingInvites(userId: string, email: string, timestamp: string): Promise<void> {
    const emailNorm = normalizeInviteEmail(email);
    const pending = await SpaceEmailInvites.find({emailNorm}, {index: 'gs1'});
    for (const invite of pending) {
        if (invite.deletedAt) {
            continue;
        }
        const existingMembership = await SpaceUsers.get({spaceId: invite.spaceId, userId});
        if (existingMembership && !existingMembership.deletedAt) {
            await SpaceEmailInvites.update({
                spaceId: invite.spaceId,
                emailNorm: invite.emailNorm,
                deletedAt: timestamp,
                modifiedAt: timestamp,
            });
            continue;
        }
        if (existingMembership?.deletedAt) {
            await SpaceUsers.update({
                spaceId: invite.spaceId,
                userId,
                role: 'MEMBER',
                deletedAt: null,
                modifiedAt: timestamp,
            });
        } else {
            await SpaceUsers.create({
                spaceId: invite.spaceId,
                userId,
                role: 'MEMBER',
                createdAt: timestamp,
                modifiedAt: timestamp,
            });
        }
        await SpaceEmailInvites.update({
            spaceId: invite.spaceId,
            emailNorm: invite.emailNorm,
            deletedAt: timestamp,
            modifiedAt: timestamp,
        });
    }
}

async function ensurePersonalSpace(userId: string, firstName: string, timestamp: string): Promise<void> {
    const user = await Users.get({id: userId});
    const personalId = user?.personalSpaceId;
    if (personalId) {
        const existing = await Spaces.get({id: personalId});
        if (existing && !existing.deletedAt) {
            return;
        }
    }
    const space = await createSpaceForUser(userId, `${firstName}'s space`, timestamp);
    await Users.update({id: userId, personalSpaceId: space.id});
}

export const postConfirmationHandler: PostConfirmationTriggerHandler = async (event) => {
    if (event.triggerSource !== 'PostConfirmation_ConfirmSignUp') {
        return event;
    }
    const attrs = event.request.userAttributes;
    const sub = attrs.sub;
    const email = attrs.email;
    if (!sub || !email) {
        console.error('postConfirmationHandler: missing sub or email', {
            hasSub: Boolean(sub),
            hasEmail: Boolean(email),
        });
        throw new Error('Missing required Cognito user attributes (sub, email)');
    }
    const displayName = displayNameFromAttributes(attrs);
    const timestamp = nowIso();
    const loginNorm = normalizeInviteEmail(email);
    const existingUser = await Users.get({id: sub});
    if (!existingUser) {
        await Users.create({
            id: sub,
            login: loginNorm,
            displayName,
            email: email.trim(),
        });
    } else {
        await Users.update({
            id: sub,
            displayName,
            email: email.trim(),
            login: loginNorm,
        });
    }
    await fulfillPendingInvites(sub, email, timestamp);
    const firstName = attrs.given_name?.trim() || displayName;
    await ensurePersonalSpace(sub, firstName, timestamp);
    return event;
};
