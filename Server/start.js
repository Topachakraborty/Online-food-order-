import dotenv from 'dotenv';
import httpServer, { initializeDatabase } from './server.js';

dotenv.config();

const port = Number(process.env.PORT) || 5000;

try {
  await initializeDatabase();
  httpServer.listen(port, () => {
    console.log(`Foodie server is running on http://localhost:${port}`);
  });
} catch (error) {
  console.error('Unable to start Foodie server:', error.message);
  process.exitCode = 1;
}
