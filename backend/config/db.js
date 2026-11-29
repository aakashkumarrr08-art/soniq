import mongoose from 'mongoose';

export const connectDB = async () => {
  try {
    const rawUri = process.env.MONGODB_URI;
    const mongoUri = rawUri ? rawUri.trim() : 'mongodb://localhost:27017/vasufy?directConnection=true';
    const isLocal = mongoUri.includes('localhost') || mongoUri.includes('127.0.0.1');

    const conn = await mongoose.connect(mongoUri, {
      autoIndex: true,
      serverSelectionTimeoutMS: 15000,
      directConnection: isLocal,
    });
    console.log(`[MongoDB] Connected successfully to host: ${conn.connection.host}, database: ${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error(`[MongoDB] Connection error: ${error.message}`);
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
  }
};
