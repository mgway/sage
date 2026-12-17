import type {SQSEvent} from 'aws-lambda';
import {runRecipeImport} from './recipeImportRun.js';

type ImportJob = {spaceId: string; recipeId: string};

function isSqsEvent(event: unknown): event is SQSEvent {
    return Boolean(event && typeof event === 'object' && Array.isArray((event as SQSEvent).Records));
}

function parseJob(value: unknown): ImportJob {
    if (!value || typeof value !== 'object') {
        throw new Error('spaceId and recipeId are required');
    }
    const spaceId = (value as {spaceId?: unknown}).spaceId;
    const recipeId = (value as {recipeId?: unknown}).recipeId;
    if (typeof spaceId !== 'string' || typeof recipeId !== 'string' || !spaceId || !recipeId) {
        throw new Error('spaceId and recipeId are required');
    }
    return {spaceId, recipeId};
}

export async function handler(event: SQSEvent | ImportJob): Promise<void> {
    if (isSqsEvent(event)) {
        for (const record of event.Records) {
            const job = parseJob(JSON.parse(record.body) as unknown);
            await runRecipeImport(job.spaceId, job.recipeId);
        }
        return;
    }
    const job = parseJob(event);
    await runRecipeImport(job.spaceId, job.recipeId);
}

const entry = process.argv[1] ?? '';
if (entry.endsWith('recipeImportHandler.js') && process.argv[2] && process.argv[3]) {
    handler({spaceId: process.argv[2], recipeId: process.argv[3]}).catch((error: unknown) => {
        console.error(error);
        process.exitCode = 1;
    });
}
