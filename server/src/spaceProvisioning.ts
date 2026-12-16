import {ulid} from 'ulid';
import {GroceryLists, SpaceUsers, Spaces, type SpaceType} from './dynamoTable.js';
import {nowIso} from './graphql/helpers.js';

const DEFAULT_GROCERY_LIST_NAME = 'Groceries';

export async function createSpaceForUser(userId: string, name: string, timestamp = nowIso()): Promise<SpaceType> {
    const spaceId = ulid();
    const space = await Spaces.create({
        id: spaceId,
        name,
        createdAt: timestamp,
        modifiedAt: timestamp,
    });
    await SpaceUsers.create({
        spaceId,
        userId,
        role: 'OWNER',
        createdAt: timestamp,
        modifiedAt: timestamp,
    });
    await GroceryLists.create({
        id: ulid(),
        spaceId,
        name: DEFAULT_GROCERY_LIST_NAME,
        createdAt: timestamp,
        modifiedAt: timestamp,
    });
    return space;
}
