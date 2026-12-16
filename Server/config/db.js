import mongoose from 'mongoose';

// Connect to MongoDB using the URI stored in the environment.
const connectDB = async () => {
  try {
    if (mongoose.connection.readyState === 1) return mongoose.connection;

    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('MONGO_URI (or MONGODB_URI) is not configured.');
    }

    const connection = await mongoose.connect(uri);
    console.log(`MongoDB connected: ${connection.connection.host}`);
    return connection.connection;
  } catch (error) {
    throw error;
  }
};

export default connectDB;
