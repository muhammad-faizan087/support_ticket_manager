const mongoose = require("mongoose");

const globalCache =
  global.__ticketdeskMongoose ||
  (global.__ticketdeskMongoose = { conn: null, promise: null, listenersBound: false });

const bindConnectionListeners = () => {
  if (globalCache.listenersBound) {
    return;
  }

  mongoose.connection.on("disconnected", () => {
    globalCache.conn = null;
  });

  mongoose.connection.on("error", () => {
    globalCache.conn = null;
    globalCache.promise = null;
  });

  globalCache.listenersBound = true;
};

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is not defined in environment variables.");
  }

  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  if (mongoose.connection.readyState === 1) {
    globalCache.conn = mongoose;
    return mongoose;
  }

  bindConnectionListeners();
  mongoose.set("strictQuery", true);

  if (!globalCache.promise) {
    globalCache.promise = mongoose
      .connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 5,
      })
      .then((mongooseInstance) => {
        console.log(
          `MongoDB connected: ${mongooseInstance.connection.host}/${mongooseInstance.connection.name}`,
        );
        return mongooseInstance;
      })
      .catch((error) => {
        globalCache.promise = null;
        globalCache.conn = null;
        throw error;
      });
  }

  try {
    globalCache.conn = await globalCache.promise;
    return globalCache.conn;
  } catch (error) {
    globalCache.promise = null;
    globalCache.conn = null;
    throw error;
  }
};

const getDBStatus = () => {
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return states[mongoose.connection.readyState] || "unknown";
};

module.exports = { connectDB, getDBStatus };
