import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {Entity, Table} from 'dynamodb-onetable';
import Dynamo from 'dynamodb-onetable/Dynamo';
import {config as loadEnv} from 'dotenv';

loadEnv({path: process.env.NODE_ENV ? `.env.${process.env.NODE_ENV}` : '.env.local'});

function requiredEnv(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

function optionalEnv(name: string, fallback: string): string {
    return process.env[name] || fallback;
}

const client = new Dynamo({client: new DynamoDBClient({})});

const schema = {
    version: '1.0.0',
    indexes: {
        primary: {hash: 'pk', sort: 'sk'},
        gs1: {hash: 'gs1pk', sort: 'gs1sk', follow: true},
        gs2: {hash: 'gs2pk', sort: 'gs2sk', follow: true},
        gs3: {hash: 'gs3pk', sort: 'gs3sk', follow: true},
        gs4: {hash: 'gs4pk', sort: 'gs4sk', follow: true},
        gs5: {hash: 'gs5pk', sort: 'gs5sk', follow: true},
    },
    models: {
        user: {
            type: {type: String, value: 'user', required: true},
            pk: {type: String, value: 'USER'},
            sk: {type: String, value: '${id}'},
            id: {type: String, required: true},
            login: {type: String},
            displayName: {type: String},
            email: {type: String},
            personalSpaceId: {type: String},
            gs1pk: {type: String, value: 'USER:${login}'},
            gs1sk: {type: String, value: 'USER:'},
        },
        space: {
            type: {type: String, value: 'space', required: true},
            pk: {type: String, value: 'SPACE'},
            sk: {type: String, value: '${id}'},
            id: {type: String, required: true},
            name: {type: String},
            createdAt: {type: String},
            modifiedAt: {type: String},
            deletedAt: {type: String},
            basicIngredients: {type: Array, items: {type: String}},
            menuRecipeIds: {type: Array, items: {type: String}},
            menuGroceryAddedRecipeIds: {type: Array, items: {type: String}},
        },
        spaceUser: {
            type: {type: String, value: 'spaceUser', required: true},
            pk: {type: String, value: 'SPACE#${spaceId}'},
            sk: {type: String, value: 'USER#${userId}'},
            spaceId: {type: String, required: true},
            userId: {type: String, required: true},
            role: {type: String},
            createdAt: {type: String},
            modifiedAt: {type: String},
            deletedAt: {type: String},
            gs2pk: {type: String, value: 'USER#${userId}'},
            gs2sk: {type: String, value: 'SPACE#${spaceId}'},
        },
        spaceEmailInvite: {
            type: {type: String, value: 'spaceEmailInvite', required: true},
            pk: {type: String, value: 'SPACE#${spaceId}'},
            sk: {type: String, value: 'INVITE#${emailNorm}'},
            spaceId: {type: String, required: true},
            emailNorm: {type: String, required: true},
            email: {type: String, required: true},
            role: {type: String, required: true},
            invitedByUserId: {type: String},
            createdAt: {type: String},
            modifiedAt: {type: String},
            deletedAt: {type: String},
            gs1pk: {type: String, value: 'EMAIL#${emailNorm}'},
            gs1sk: {type: String, value: 'SPACE#${spaceId}'},
        },
        recipe: {
            type: {type: String, value: 'recipe', required: true},
            pk: {type: String, value: 'SPACE#${spaceId}'},
            sk: {type: String, value: 'RECIPE#${id}'},
            id: {type: String, required: true},
            spaceId: {type: String, required: true},
            title: {type: String, required: true},
            servings: {type: Number},
            prepMinutes: {type: Number},
            cookMinutes: {type: Number},
            notes: {type: String},
            source: {type: String},
            tags: {type: Array, items: {type: String}},
            ingredients: {
                type: Array,
                items: {
                    type: Object,
                    schema: {
                        id: {type: String, required: true},
                        quantity: {type: String},
                        unit: {type: String},
                        name: {type: String, required: true},
                        note: {type: String},
                        position: {type: Number, required: true},
                        section: {type: Boolean},
                    },
                },
            },
            steps: {
                type: Array,
                items: {
                    type: Object,
                    schema: {
                        id: {type: String, required: true},
                        text: {type: String, required: true},
                        position: {type: Number, required: true},
                    },
                },
            },
            coverPhotoUrl: {type: String},
            coverThumbnailUrl: {type: String},
            draft: {type: Boolean},
            importStatus: {type: String},
            importError: {type: String},
            importUrl: {type: String},
            shareToken: {type: String},
            createdAt: {type: String},
            modifiedAt: {type: String},
            deletedAt: {type: String},
            gs3pk: {type: String, value: 'SHARE#${shareToken}'},
            gs3sk: {type: String, value: 'RECIPE#${id}'},
        },
        photo: {
            type: {type: String, value: 'photo', required: true},
            pk: {type: String, value: 'SPACE#${spaceId}'},
            sk: {type: String, value: 'PHOTO#${recipeId}#${id}'},
            id: {type: String, required: true},
            spaceId: {type: String, required: true},
            recipeId: {type: String, required: true},
            url: {type: String},
            position: {type: Number},
            tags: {type: Array, items: {type: String}},
            fileName: {type: String},
            createdAt: {type: String},
            modifiedAt: {type: String},
            deletedAt: {type: String},
        },
        groceryList: {
            type: {type: String, value: 'groceryList', required: true},
            pk: {type: String, value: 'SPACE#${spaceId}'},
            sk: {type: String, value: 'GROCERYLIST#${id}'},
            id: {type: String, required: true},
            spaceId: {type: String, required: true},
            name: {type: String, required: true},
            createdAt: {type: String},
            modifiedAt: {type: String},
            deletedAt: {type: String},
        },
        groceryItem: {
            type: {type: String, value: 'groceryItem', required: true},
            pk: {type: String, value: 'SPACE#${spaceId}'},
            sk: {type: String, value: 'GROCERYITEM#${listId}#${id}'},
            id: {type: String, required: true},
            spaceId: {type: String, required: true},
            listId: {type: String, required: true},
            name: {type: String, required: true},
            note: {type: String},
            quantity: {type: String},
            unit: {type: String},
            checked: {type: Boolean},
            position: {type: Number},
            createdAt: {type: String},
            modifiedAt: {type: String},
            deletedAt: {type: String},
        },
    },
    params: {
        typeField: 'type',
    },
    format: 'onetable:1.0.0',
} as const;

export type UserType = Entity<typeof schema.models.user>;
export type SpaceType = Entity<typeof schema.models.space>;
export type SpaceUserType = Entity<typeof schema.models.spaceUser>;
export type SpaceEmailInviteType = Entity<typeof schema.models.spaceEmailInvite>;
export type RecipeType = Entity<typeof schema.models.recipe>;
export type PhotoType = Entity<typeof schema.models.photo>;
export type GroceryListType = Entity<typeof schema.models.groceryList>;
export type GroceryItemType = Entity<typeof schema.models.groceryItem>;

export const table = new Table({
    client,
    name: requiredEnv('TABLE_NAME'),
    schema,
    partial: true,
    crypto: {
        primary: {
            cipher: 'aes-256-gcm',
            password: optionalEnv('ENCRYPTION_KEY', 'local-dev-encryption-key'),
        },
    },
});

export const Users = table.getModel<UserType>('user');
export const Spaces = table.getModel<SpaceType>('space');
export const SpaceUsers = table.getModel<SpaceUserType>('spaceUser');
export const SpaceEmailInvites = table.getModel<SpaceEmailInviteType>('spaceEmailInvite');
export const Recipes = table.getModel<RecipeType>('recipe');
export const Photos = table.getModel<PhotoType>('photo');
export const GroceryLists = table.getModel<GroceryListType>('groceryList');
export const GroceryItems = table.getModel<GroceryItemType>('groceryItem');
