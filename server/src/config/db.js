import mongoose from 'mongoose';
import env from './env.js';
import logger from '../utils/logger.js';

mongoose.set('strictQuery', true);

export async function connectDB(uri = env.mongoUri) {
  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 20,
    });
    logger.info(`MongoDB connected → ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (err) {
    logger.error(`MongoDB connection failed: ${err.message}`);
    logger.error(
      'Is mongod running? Start it with:\n' +
        '  mongod --dbpath <your-data-dir> --port 27017\n' +
        'or point MONGODB_URI at a MongoDB Atlas cluster.'
    );
    throw err;
  }
}

export async function disconnectDB() {
  await mongoose.connection.close();
}

export default connectDB;
