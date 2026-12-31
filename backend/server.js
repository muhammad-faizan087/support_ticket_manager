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
const isVercel = process.env.VERCEL === "1";
const isHttpsDeployment = isProduction || isVercel;

const normalizeOrigin = (origin) => {
  return String(origin || "").trim().replace(/\/+$/, "");
};

const DEFAULT_ALLOWED_ORIGINS = [
  "https://ticketdesk-frontend-green.vercel.app",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
];

const LOCAL_DEV_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
];

const parseAllowedOrigins = () => {
  const envOrigins = [process.env.CLIENT_ORIGIN, process.env.CLIENT_URL]
    .filter(Boolean)
    .flatMap((value) => value.split(","))
    .map(normalizeOrigin)
    .filter(Boolean);

  return [
    ...DEFAULT_ALLOWED_ORIGINS,
    ...(!isHttpsDeployment ? LOCAL_DEV_ORIGINS : []),
    ...envOrigins,
  ];
};

const isLocalDevOrigin = (origin) => {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
};

const buildCorsOptions = () => {
  const configuredOrigins = parseAllowedOrigins();
  const allowAnyReflected =
    configuredOrigins.includes("*") && !isProduction && !isVercel;

  if (configuredOrigins.includes("*") && isHttpsDeployment) {
    console.warn(
      "Wildcard '*' in CLIENT_ORIGIN is ignored with credentials enabled. Set explicit frontend URL(s) instead.",
    );
  }

  const explicitOrigins = new Set(
    configuredOrigins.filter((origin) => origin !== "*"),
  );

  return {
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }

      const normalized = normalizeOrigin(origin);

      if (explicitOrigins.has(normalized)) {
        return callback(null, true);
      }

      if (allowAnyReflected) {
        return callback(null, true);
      }

      if (!isHttpsDeployment && isLocalDevOrigin(normalized)) {
        return callback(null, true);
      }

      const corsError = new Error("Origin not allowed by CORS.");
      corsError.status = 403;
      return callback(corsError);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204,
  };
};

app.disable("x-powered-by");

if (isHttpsDeployment) {
  app.set("trust proxy", 1);
}

const corsOptions = buildCorsOptions();
app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: false, limit: "16kb" }));

configurePassport(passport);
app.use(passport.initialize());

let sessionMiddleware = null;
const getSessionMiddleware = () => {
  if (!sessionMiddleware) {
    sessionMiddleware = createSessionMiddleware();
  }
  return sessionMiddleware;
};

const requireDatabase = async (req, res, next) => {
  if (req.method === "OPTIONS") {
    return next();
  }

  try {
    await connectDB();
    return next();
  } catch (error) {
    return next(error);
  }
};

const runSession = (req, res, next) => {
  if (req.method === "OPTIONS") {
    return next();
  }
  return getSessionMiddleware()(req, res, next);
};

const runPassportSession = (req, res, next) => {
  if (req.method === "OPTIONS") {
    return next();
  }
  return passport.session()(req, res, next);
};

app.use("/api/health", healthRoutes);
app.use(
  "/api/auth",
  requireDatabase,
  runSession,
  runPassportSession,
  authRoutes,
);
app.use(
  "/api/tickets",
  requireDatabase,
  runSession,
  runPassportSession,
  ticketRoutes,
);

app.use("/api", (req, res) => {
  return res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

if (isVercel) {
  app.get("/", (req, res) => {
    return res.status(200).json({
      success: true,
      service: "TicketDesk API",
      health: "/api/health",
    });
  });
} else {
  const frontendDir = path.join(__dirname, "..", "frontend");

  app.use("/dist", express.static(path.join(frontendDir, "dist")));

  const publicFiles = new Map([
    ["/", "index.html"],
    ["/index.html", "index.html"],
    ["/login.html", "login.html"],
    ["/signup.html", "signup.html"],
    ["/config.js", "config.js"],
    ["/auth.js", "auth.js"],
    ["/script.js", "script.js"],
    ["/style.css", "style.css"],
  ]);

  publicFiles.forEach((filename, routePath) => {
    app.get(routePath, (req, res) => {
      res.sendFile(path.join(frontendDir, filename));
    });
  });
}

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload.",
    });
  }

  const statusCode = err.status || err.statusCode || 500;
  console.error("Server error:", err.message);

  if (statusCode === 403 && err.message === "Origin not allowed by CORS.") {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed by CORS.",
    });
  }

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500 && isHttpsDeployment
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

app.startServer = startServer;

if (require.main === module && !isVercel) {
  startServer();
}

module.exports = app;
