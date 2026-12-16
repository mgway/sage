import {fieldResolvers} from './fieldResolvers.js';
import {mutationResolvers} from './mutations.js';
import {queryResolvers} from './queries.js';
import {scalarResolvers} from './scalars.js';

export const resolvers = {
    ...scalarResolvers,
    ...queryResolvers,
    ...mutationResolvers,
    ...fieldResolvers,
};
