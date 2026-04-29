const mongoose = require("mongoose");

module.exports = async () => {
  try {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    await mongoose.connect(uri);
    const { host, name } = mongoose.connection;
    console.log(`MongoDB Connected: ${name} @ ${host}`);
    try {
      const usersCount = await mongoose.connection.db
        .collection("users")
        .countDocuments();
      console.log(`MongoDB users count: ${usersCount}`);
    } catch (countError) {
      console.warn("MongoDB users count failed:", countError.message);
    }
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};
