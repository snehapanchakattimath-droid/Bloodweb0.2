import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(uri = env.mongodbUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);
  return conn;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
