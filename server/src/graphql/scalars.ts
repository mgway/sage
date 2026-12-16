import {GraphQLError, GraphQLScalarType, Kind} from 'graphql';
import {DateTimeISOResolver} from 'graphql-scalars';

export const DecimalScalar = new GraphQLScalarType({
    name: 'Decimal',
    description: 'Decimal serialized as a string to avoid precision loss',
    serialize(value) {
        if (value === null || value === undefined) {
            return null;
        }
        return String(value);
    },
    parseValue(value) {
        if (typeof value !== 'string' && typeof value !== 'number') {
            throw new GraphQLError('Decimal must be provided as a string or number');
        }
        return String(value);
    },
    parseLiteral(ast) {
        if (ast.kind === Kind.STRING || ast.kind === Kind.INT || ast.kind === Kind.FLOAT) {
            return ast.value;
        }
        throw new GraphQLError('Decimal must be a string, int, or float literal');
    },
});

export const scalarResolvers = {
    DateTimeISO: DateTimeISOResolver,
    Decimal: DecimalScalar,
};
