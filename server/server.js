import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  try {
    await connectDB();
    console.log(`Connected to MongoDB (${env.nodeEnv})`);

    const server = app.listen(env.port, () => {
      console.log(`Bloodweb API server listening on port ${env.port}`);
    });

    const shutdown = (signal) => {
      console.log(`Received ${signal}. Closing HTTP server...`);
      server.close(() => {
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start Bloodweb server:', error);
    process.exit(1);
  }
}

startServer();
