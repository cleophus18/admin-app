import 'dotenv/config';
import { app, config } from './app.js';

export const server = app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`ORBIT API listening on port ${config.PORT}`);
});

server.on('error', (error) => {
  console.error('Failed to start ORBIT API:', error.message);
  process.exitCode = 1;
});
