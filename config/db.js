const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/retailmanagement', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
      bufferCommands: false
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

    await mongoose.connection.db.admin().ping();
    console.log('✅ MongoDB ping successful');

  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);

    if (error.name === 'MongoServerSelectionError') {
      console.log('💡 Make sure MongoDB is running on your system');
      console.log('💡 On Windows, run: net start MongoDB');
      console.log('💡 Or install MongoDB: https://www.mongodb.com/try/download/community');
    }

    process.exit(1);
  }
};

// Connection events
mongoose.connection.on('connected', () => console.log('✅ Mongoose connected to MongoDB'));
mongoose.connection.on('error', (err) => console.error('❌ Mongoose connection error:', err));
mongoose.connection.on('disconnected', () => console.log('⚠️ Mongoose disconnected from MongoDB'));

module.exports = connectDB;
