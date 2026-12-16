import {handlers, startServerAndCreateLambdaHandler} from '@as-integrations/aws-lambda';
import {CognitoJwtVerifier} from 'aws-jwt-verify';
import type {APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2} from 'aws-lambda';
import {createApolloServer} from './apolloApp.js';
import {createLambdaContext} from './graphql/context.js';

const server = createApolloServer();

let jwtVerifier: ReturnType<typeof CognitoJwtVerifier.create> | undefined;

function cognitoVerifier(): ReturnType<typeof CognitoJwtVerifier.create> {
    if (!jwtVerifier) {
        const userPoolId = process.env.COGNITO_USER_POOL_ID;
        if (!userPoolId) {
            throw new Error('COGNITO_USER_POOL_ID is not set');
        }
        jwtVerifier = CognitoJwtVerifier.create({
            userPoolId,
            tokenUse: null,
            clientId: null,
        });
    }
    return jwtVerifier;
}

function bearerToken(event: APIGatewayProxyEventV2): string | null {
    const headers = event.headers ?? {};
    const auth = headers.authorization ?? headers.Authorization;
    if (!auth) {
        return null;
    }
    const [scheme, token] = auth.split(' ');
    if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
        return null;
    }
    return token;
}

function unauthorized(): APIGatewayProxyStructuredResultV2 {
    return {
        statusCode: 401,
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({message: 'Unauthorized'}),
    };
}

async function cognitoAuthMiddleware(
    event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2 | void> {
    const method = event.requestContext.http.method;
    if (method === 'OPTIONS') {
        return {statusCode: 204, body: ''};
    }
    const token = bearerToken(event);
    if (!token) {
        return unauthorized();
    }
    try {
        const payload = await cognitoVerifier().verify(token);
        (event.requestContext as {authorizer?: {jwt?: {claims: Record<string, unknown>}}}).authorizer = {
            jwt: {claims: payload as unknown as Record<string, unknown>},
        };
    } catch {
        return unauthorized();
    }
}

export const graphqlHandler = startServerAndCreateLambdaHandler(
    server as never,
    handlers.createAPIGatewayProxyEventV2RequestHandler(),
    {
        context: async ({event}) => createLambdaContext(event),
        middleware: [cognitoAuthMiddleware],
    },
);
