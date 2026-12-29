import {GraphQLError} from 'graphql';
import {Users, type UserType} from './dynamoTable.js';
import {cleanName} from './graphql/helpers.js';

export async function modifyCurrentUser(userId: string, displayName: string): Promise<UserType> {
    let name: string;
    try {
        name = cleanName(displayName, 'Display name');
    } catch (error) {
        throw new GraphQLError(error instanceof Error ? error.message : 'Display name is required');
    }
    const existing = await Users.get({id: userId});
    if (existing) {
        const updated = await Users.update({id: userId, displayName: name});
        if (!updated) {
            throw new GraphQLError('Could not save the display name');
        }
        return updated;
    }
    return Users.create({id: userId, displayName: name});
}
