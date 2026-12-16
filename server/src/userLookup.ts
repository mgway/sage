import {Users, type UserType} from './dynamoTable.js';

export async function findUserByLogin(login: string): Promise<UserType | undefined> {
    const rows = await Users.find({login}, {index: 'gs1'});
    return rows[0];
}
