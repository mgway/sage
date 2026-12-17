import {SpaceUsers, Spaces} from './dynamoTable.js';
import {parseGroceryListChannel} from './groceryChannel.js';

type SubscribeEvent = {
    identity?: {sub?: unknown; claims?: {sub?: unknown}} | null;
    info?: {
        channel?: {
            path?: unknown;
            segments?: unknown;
        };
    };
};

function userId(identity: SubscribeEvent['identity']): string | null {
    if (!identity) {
        return null;
    }
    if (typeof identity.sub === 'string' && identity.sub.length > 0) {
        return identity.sub;
    }
    if (typeof identity.claims?.sub === 'string' && identity.claims.sub.length > 0) {
        return identity.claims.sub;
    }
    return null;
}

function channel(event: SubscribeEvent): {spaceId: string; listId: string} | null {
    const segments = event.info?.channel?.segments;
    if (Array.isArray(segments) && segments.every((segment) => typeof segment === 'string')) {
        return parseGroceryListChannel(segments);
    }
    const path = event.info?.channel?.path;
    if (typeof path === 'string') {
        return parseGroceryListChannel(path);
    }
    return null;
}

export async function handler(event: SubscribeEvent): Promise<{error: string} | null> {
    const memberId = userId(event.identity);
    const target = channel(event);
    if (!memberId || !target) {
        return {error: 'Forbidden'};
    }
    const space = await Spaces.get({id: target.spaceId});
    if (!space || space.deletedAt) {
        return {error: 'Forbidden'};
    }
    const membership = await SpaceUsers.get({spaceId: target.spaceId, userId: memberId});
    if (!membership || membership.deletedAt) {
        return {error: 'Forbidden'};
    }
    return null;
}
