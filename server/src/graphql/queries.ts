import {GraphQLError} from 'graphql';
import {listBasicIngredients} from '../basicIngredients.js';
import {menuForSpace} from '../menu.js';
import {sharedRecipe} from '../recipeService.js';
import type {GraphQLContext} from './context.js';
import {activeOnly, activeOrNull} from './helpers.js';
import {requireSpaceMember} from './spaceAccess.js';

export const queryResolvers = {
    Query: {
        async currentUser(_: unknown, __: unknown, context: GraphQLContext) {
            if (!context.user.id) {
                throw new GraphQLError('Authentication required');
            }
            const existing = await context.models.users.get({id: context.user.id});
            return existing ?? {id: context.user.id};
        },
        async space(_: unknown, {spaceId}: {spaceId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return activeOrNull(await context.models.spaces.get({id: spaceId}));
        },
        async recipes(_: unknown, {spaceId}: {spaceId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            const recipes = activeOnly(await context.models.recipes.find({spaceId}));
            return recipes.sort((left, right) => (left.title ?? '').localeCompare(right.title ?? ''));
        },
        async recipe(_: unknown, {spaceId, id}: {spaceId: string; id: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return activeOrNull(await context.models.recipes.get({spaceId, id}));
        },
        async sharedRecipe(_: unknown, {token}: {token: string}) {
            return sharedRecipe(token);
        },
        async groceryLists(_: unknown, {spaceId}: {spaceId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            const lists = activeOnly(await context.models.groceryLists.find({spaceId}));
            return lists.sort((left, right) => (left.createdAt ?? '').localeCompare(right.createdAt ?? ''));
        },
        async groceryList(_: unknown, {spaceId, id}: {spaceId: string; id: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return activeOrNull(await context.models.groceryLists.get({spaceId, id}));
        },
        async basicIngredients(_: unknown, {spaceId}: {spaceId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return listBasicIngredients(spaceId);
        },
        async menu(_: unknown, {spaceId}: {spaceId: string}, context: GraphQLContext) {
            await requireSpaceMember(context, spaceId);
            return menuForSpace(spaceId);
        },
    },
};
