const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const express = require("express");
const cors = require("cors");
const passport = require("passport");

const { connectDB } = require("./config/db");
const { createSessionMiddleware } = require("./config/session");
const { configurePassport } = require("./config/passport");
const authRoutes = require("./routes/authRoutes");
const ticketRoutes = require("./routes/ticketRoutes");
const healthRoutes = require("./routes/healthRoutes");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

app.disable("x-powered-by");

if (isProduction) {
  app.set("trust proxy", 1);
}

if (process.env.CLIENT_ORIGIN) {
  const allowedOrigins = process.env.CLIENT_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS."));
      },
      credentials: true,
    }),
  );
}

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: false, limit: "16kb" }));

app.use(createSessionMiddleware());

configurePassport(passport);
app.use(passport.initialize());
app.use(passport.session());

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/tickets", ticketRoutes);

app.use("/api", (req, res) => {
  return res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

const frontendDir = path.join(__dirname, "..", "frontend");

app.use("/dist", express.static(path.join(frontendDir, "dist")));

const publicFiles = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/login.html", "login.html"],
  ["/signup.html", "signup.html"],
  ["/auth.js", "auth.js"],
  ["/script.js", "script.js"],
  ["/style.css", "style.css"],
]);

publicFiles.forEach((filename, routePath) => {
  app.get(routePath, (req, res) => {
    res.sendFile(path.join(frontendDir, filename));
  });
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload.",
    });
  }

  console.error("Server error:", err.message);

  const statusCode = err.status || err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500 && isProduction
        ? "Internal server error."
        : err.message || "Internal server error.",
  });
});

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`TicketDesk server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
