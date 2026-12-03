import mongoose from 'mongoose';
import config from './env.js';

export default async function connectDatabase() {
  try {
    await mongoose.connect(config.mongoUri);
    console.log(`[db] connected to ${mongoose.connection.name}`);
  } catch (err) {
    console.error('[db] could not connect:', err.message);
    console.error('[db] Is MongoDB running? Is MONGO_URI correct?');
    process.exit(1);
  }
}
