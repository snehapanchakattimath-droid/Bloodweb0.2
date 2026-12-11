import http from 'http';
import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { initTrackingSocket } from './services/trackingSocket.js';

async function startServer() {
  try {
    await connectDB();
    console.log(`Connected to MongoDB (${env.nodeEnv})`);

    const httpServer = http.createServer(app);
    initTrackingSocket(httpServer);

    const server = httpServer.listen(env.port, () => {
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
