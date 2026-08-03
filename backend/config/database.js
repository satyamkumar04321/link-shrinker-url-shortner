import mongoose from 'mongoose';

const connectDB = async () => {
  // In development, skip Atlas and use in-memory MongoDB directly
  if (process.env.NODE_ENV !== 'production') {
    try {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      const uri = mongod.getUri();
      const conn = await mongoose.connect(uri);
      console.log(`MongoDB Connected (in-memory): ${conn.connection.host}`);
      return;
    } catch (error) {
      console.error('Error starting in-memory MongoDB:', error);
      process.exit(1);
    }
  }

  // Production: use Atlas
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB Connected (Atlas): ${conn.connection.host}`);
  } catch (error) {
    console.error('Error connecting to MongoDB Atlas:', error);
    process.exit(1);
  }
};

export default connectDB;
