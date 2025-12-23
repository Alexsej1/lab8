import { ApolloClient, InMemoryCache, split, HttpLink, ApolloLink } from '@apollo/client';
import { WebSocketLink } from '@apollo/client/link/ws';
import { getMainDefinition } from '@apollo/client/utilities';

// Get token from localStorage
const getAuthToken = (): string | null => {
  return localStorage.getItem('authToken');
};

// Create auth middleware for HTTP requests
const authMiddleware = new ApolloLink((operation, forward) => {
  const token = getAuthToken();
  
  operation.setContext(({ headers = {} }) => ({
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : null,
    }
  }));
  
  return forward(operation);
});

// Create WebSocket link with auth
const wsLink = new WebSocketLink({
  uri: 'ws://localhost:4000/graphql',
  options: {
    reconnect: true,
    connectionParams: () => {
      const token = getAuthToken();
      return {
        authToken: token || null,
      };
    },
  },
});

// Create HTTP link with auth middleware
const httpLink = new HttpLink({
  uri: 'http://localhost:4000/graphql',
});

const authHttpLink = authMiddleware.concat(httpLink);

const splitLink = split(
  ({ query }) => {
    const definition = getMainDefinition(query);
    return (
      definition.kind === 'OperationDefinition' &&
      definition.operation === 'subscription'
    );
  },
  wsLink,
  authHttpLink
);

const client = new ApolloClient({
  link: splitLink,
  cache: new InMemoryCache(),
});

export { client };
