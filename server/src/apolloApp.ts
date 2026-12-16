import {ApolloServer} from '@apollo/server';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import type {GraphQLContext} from './graphql/context.js';
import {resolvers} from './graphql/resolvers.js';

/**
 * Schema file lives next to compiled JS locally; on Lambda, CDK copies it to `/var/task`
 * alongside the bundle (`LAMBDA_TASK_ROOT`). CJS esbuild cannot rely on `import.meta.url`.
 */
export function loadTypeDefs(): string {
    const dir = process.env.LAMBDA_TASK_ROOT
        ? process.env.LAMBDA_TASK_ROOT
        : dirname(fileURLToPath(import.meta.url));
    return readFileSync(join(dir, 'schema.graphql'), {encoding: 'utf-8'});
}

export function createApolloServer(): ApolloServer<GraphQLContext> {
    return new ApolloServer<GraphQLContext>({
        typeDefs: loadTypeDefs(),
        resolvers,
    });
}
