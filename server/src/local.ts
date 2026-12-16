import {startStandaloneServer} from '@apollo/server/standalone';
import {createApolloServer} from './apolloApp.js';
import {createLocalContext} from './graphql/context.js';

const server = createApolloServer();
const port = Number(process.env.PORT) || 4000;

const {url} = await startStandaloneServer(server, {
    listen: {port},
    context: async ({req}) => createLocalContext(req),
});
console.log(`Server ready at: ${url}`);
