import { createServer } from 'node:http';

export async function startTestServer(app) {
  const server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen({ host: '127.0.0.1', port: 0 }, resolve);
  });

  const address = server.address();
  if (
    !address
    || typeof address === 'string'
    || !Number.isInteger(address.port)
    || address.port < 1
    || address.port > 65535
  ) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    throw new Error('Test server did not receive a valid TCP port.');
  }

  return {
    baseUrl: new URL(`http://127.0.0.1:${address.port}`),
    close: async () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    })
  };
}
