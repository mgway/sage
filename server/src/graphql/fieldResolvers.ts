import {Spaces, type GroceryItemType, type RecipeType, type SpaceUserType} from '../dynamoTable.js';
import {coverPhotoFrom} from '../recipeCover.js';
import type {GraphQLContext} from './context.js';
import {activeOnly, photoThumbnailUrlFromOriginalUrl} from './helpers.js';
import {requireSpaceMember, requireSpaceOwner} from './spaceAccess.js';

const coverLoads = new WeakMap<GraphQLContext, Map<string, Promise<string | null>>>();

function recipeCoverUrl(context: GraphQLContext, parent: {spaceId: string; id: string}): Promise<string | null> {
    let cached = coverLoads.get(context);
    if (!cached) {
        cached = new Map();
        coverLoads.set(context, cached);
    }
    const key = `${parent.spaceId}:${parent.id}`;
    const existing = cached.get(key);
    if (existing) {
        return existing;
    }
    const pending = context.models.photos.find({spaceId: parent.spaceId, recipeId: parent.id}).then((photos) => {
        return coverPhotoFrom(activeOnly(photos))?.url ?? null;
    });
    cached.set(key, pending);
    return pending;
}

type WithSpace = {spaceId: string};
type Step = {position?: number | null; text?: string | null};

export const fieldResolvers = {
    RecipeIngredient: {
        section(parent: {section?: boolean | null}) {
            return Boolean(parent.section);
        },
    },
    RecipePhoto: {
        thumbnailUrl(parent: {url?: string | null}) {
            if (!parent.url) {
                return null;
            }
            return photoThumbnailUrlFromOriginalUrl(parent.url);
        },
        tags(parent: {tags?: string[] | null}) {
            return parent.tags ?? [];
        },
    },
    Recipe: {
        async coverPhotoUrl(parent: RecipeType, _: unknown, context: GraphQLContext) {
            return recipeCoverUrl(context, {spaceId: parent.spaceId, id: parent.id});
        },
        async coverThumbnailUrl(parent: RecipeType, _: unknown, context: GraphQLContext) {
            const url = await recipeCoverUrl(context, {spaceId: parent.spaceId, id: parent.id});
            return url ? photoThumbnailUrlFromOriginalUrl(url) : null;
        },
        draft(parent: RecipeType) {
            return Boolean(parent.draft);
        },
        shareToken(parent: RecipeType) {
            return parent.shareToken ?? null;
        },
        tags(parent: RecipeType) {
            return parent.tags ?? [];
        },
        ingredients(parent: RecipeType) {
            return [...(parent.ingredients ?? [])].sort((left, right) => (left.position ?? 0) - (right.position ?? 0));
        },
        steps(parent: RecipeType) {
            return [...(parent.steps ?? [])].sort((left: Step, right: Step) => (left.position ?? 0) - (right.position ?? 0));
        },
        async photos(parent: WithSpace & {id: string}, _: unknown, context: GraphQLContext) {
            const photos = activeOnly(await context.models.photos.find({spaceId: parent.spaceId, recipeId: parent.id}));
            return photos.sort((left, right) => (left.position ?? 0) - (right.position ?? 0));
        },
    },
    GroceryList: {
        async items(parent: WithSpace & {id: string}, _: unknown, context: GraphQLContext) {
            const items = activeOnly(await context.models.groceryItems.find({spaceId: parent.spaceId, listId: parent.id}));
            return items.sort((left: GroceryItemType, right: GroceryItemType) => (left.position ?? 0) - (right.position ?? 0));
        },
    },
    GroceryItem: {
        checked(parent: GroceryItemType) {
            return Boolean(parent.checked);
        },
        position(parent: GroceryItemType) {
            return parent.position ?? 0;
        },
    },
    Space: {
        async members(parent: {id: string}, _: unknown, context: GraphQLContext) {
            await requireSpaceMember(context, parent.id);
            return activeOnly(await context.models.spaceUsers.find({spaceId: parent.id}));
        },
        async pendingInvites(parent: {id: string}, _: unknown, context: GraphQLContext) {
            try {
                await requireSpaceOwner(context, parent.id);
            } catch {
                return [];
            }
            return activeOnly(await context.models.spaceEmailInvites.find({spaceId: parent.id})).map((invite) => ({
                email: invite.email,
                role: invite.role,
                createdAt: invite.createdAt,
                invitedByUserId: invite.invitedByUserId ?? null,
            }));
        },
    },
    User: {
        async memberOf(parent: {id: string}, _: unknown, context: GraphQLContext) {
            const memberships = await context.models.spaceUsers.find({userId: parent.id}, {index: 'gs2'});
            const visible: SpaceUserType[] = [];
            for (const membership of memberships) {
                if (membership.deletedAt) {
                    continue;
                }
                const space = await Spaces.get({id: membership.spaceId});
                if (!space || space.deletedAt) {
                    continue;
                }
                visible.push(membership);
            }
            return visible;
        },
    },
    SpaceUser: {
        async space(parent: {spaceId: string}, _: unknown, context: GraphQLContext) {
            return context.models.spaces.get({id: parent.spaceId});
        },
        async user(parent: {userId: string}, _: unknown, context: GraphQLContext) {
            const user = await context.models.users.get({id: parent.userId});
            return user ?? {id: parent.userId};
        },
    },
};
