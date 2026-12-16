import type {APIGatewayProxyEventV2} from 'aws-lambda';
import type {IncomingMessage} from 'node:http';
import {
    GroceryItems,
    GroceryLists,
    Photos,
    Recipes,
    SpaceEmailInvites,
    SpaceUsers,
    Spaces,
    Users,
} from '../dynamoTable.js';

export type GraphQLContext = {
    user: {
        id: string;
    };
    models: {
        users: typeof Users;
        spaces: typeof Spaces;
        spaceUsers: typeof SpaceUsers;
        spaceEmailInvites: typeof SpaceEmailInvites;
        recipes: typeof Recipes;
        photos: typeof Photos;
        groceryLists: typeof GroceryLists;
        groceryItems: typeof GroceryItems;
    };
};

const models: GraphQLContext['models'] = {
    users: Users,
    spaces: Spaces,
    spaceUsers: SpaceUsers,
    spaceEmailInvites: SpaceEmailInvites,
    recipes: Recipes,
    photos: Photos,
    groceryLists: GroceryLists,
    groceryItems: GroceryItems,
};

function headerValue(value: string | string[] | undefined): string {
    if (typeof value === 'string') {
        return value;
    }
    if (Array.isArray(value)) {
        return value[0] ?? '';
    }
    return '';
}

type JwtAuthorizerClaimsContext = {
    requestContext?: {
        authorizer?: {
            jwt?: {
                claims?: Record<string, unknown>;
            };
        };
    };
};

export function createLocalContext(req: IncomingMessage): GraphQLContext {
    return {
        user: {id: headerValue(req.headers['x-user-id'])},
        models,
    };
}

export function createLambdaContext(req: APIGatewayProxyEventV2): GraphQLContext {
    const claims = (req as JwtAuthorizerClaimsContext).requestContext?.authorizer?.jwt?.claims;
    const userSub = typeof claims?.sub === 'string' ? claims.sub : '';
    return {
        user: {id: userSub},
        models,
    };
}
