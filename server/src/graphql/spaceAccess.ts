import {GraphQLError} from 'graphql';
import type {GraphQLContext} from './context.js';

export type SpaceRoleLevel = 'MEMBER' | 'OWNER';

const RANK: Record<SpaceRoleLevel, number> = {
    MEMBER: 0,
    OWNER: 1,
};

export function coerceSpaceRole(role: string | null | undefined): SpaceRoleLevel {
    if (role === 'OWNER' || role === 'MEMBER') {
        return role;
    }
    throw new GraphQLError('Invalid space role');
}

export async function requireSpaceMember(context: GraphQLContext, spaceId: string): Promise<SpaceRoleLevel> {
    if (!context.user.id) {
        throw new GraphQLError('Authentication required');
    }
    const space = await context.models.spaces.get({id: spaceId});
    if (!space || space.deletedAt) {
        throw new GraphQLError(`Unknown space: ${spaceId}`);
    }
    const row = await context.models.spaceUsers.get({spaceId, userId: context.user.id});
    if (!row || row.deletedAt) {
        throw new GraphQLError('Forbidden: not a member of this space');
    }
    return coerceSpaceRole(row.role);
}

export async function requireSpaceOwner(context: GraphQLContext, spaceId: string): Promise<void> {
    const role = await requireSpaceMember(context, spaceId);
    if (RANK[role] < RANK.OWNER) {
        throw new GraphQLError('Only the owner of this space can do that');
    }
}
