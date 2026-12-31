const { connectDB, getDBStatus } = require("../config/db");

const getHealth = async (req, res) => {
  try {
    await connectDB();
  } catch (error) {
    console.error("Health check database error:", error.message);
  }

  const dbStatus = getDBStatus();
  const isHealthy = dbStatus === "connected";

  return res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    status: isHealthy ? "ok" : "degraded",
    database: dbStatus,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};

module.exports = { getHealth };
