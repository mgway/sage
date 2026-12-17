import {InvokeCommand, LambdaClient} from '@aws-sdk/client-lambda';
import {SQSClient, SendMessageCommand} from '@aws-sdk/client-sqs';
import {spawn} from 'node:child_process';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const lambda = new LambdaClient({});
const sqs = new SQSClient({});

/** Queue or invoke the import Lambda to read a draft recipe. Locally, spawn the handler so the GraphQL process does not load sharp. */
export async function startRecipeImportJob(spaceId: string, recipeId: string): Promise<void> {
    const queueUrl = process.env.RECIPE_IMPORT_QUEUE_URL?.trim();
    if (queueUrl) {
        await sqs.send(new SendMessageCommand({
            QueueUrl: queueUrl,
            MessageBody: JSON.stringify({spaceId, recipeId}),
        }));
        return;
    }
    const functionName = process.env.RECIPE_IMPORT_FUNCTION_NAME?.trim();
    if (functionName) {
        await lambda.send(new InvokeCommand({
            FunctionName: functionName,
            InvocationType: 'Event',
            Payload: Buffer.from(JSON.stringify({spaceId, recipeId})),
        }));
        return;
    }
    if (process.env.AWS_LAMBDA_FUNCTION_NAME) {
        throw new Error('Recipe import is not configured');
    }
    const handlerPath = join(dirname(fileURLToPath(import.meta.url)), 'recipeImportHandler.js');
    const child = spawn(process.execPath, [handlerPath, spaceId, recipeId], {
        detached: true,
        stdio: 'ignore',
        env: process.env,
    });
    child.unref();
}
