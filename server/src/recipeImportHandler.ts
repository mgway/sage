import {runRecipeImport} from './recipeImportRun.js';

export async function handler(event: {spaceId?: string; recipeId?: string}): Promise<void> {
    if (!event.spaceId || !event.recipeId) {
        throw new Error('spaceId and recipeId are required');
    }
    await runRecipeImport(event.spaceId, event.recipeId);
}

const entry = process.argv[1] ?? '';
if (entry.endsWith('recipeImportHandler.js') && process.argv[2] && process.argv[3]) {
    handler({spaceId: process.argv[2], recipeId: process.argv[3]}).catch((error: unknown) => {
        console.error(error);
        process.exitCode = 1;
    });
}
