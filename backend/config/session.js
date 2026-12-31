const session = require("express-session");
const { MongoStore } = require("connect-mongo");

const SESSION_COOKIE_NAME = "ticketdesk.sid";
const ONE_DAY_MS = 1000 * 60 * 60 * 24;
const VALID_SAME_SITES = new Set(["none", "lax", "strict"]);

const isHttpsEnvironment = () => {
  return process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
};

const resolveSameSite = (isHttps) => {
  const configured =
    typeof process.env.COOKIE_SAME_SITE === "string"
      ? process.env.COOKIE_SAME_SITE.trim().toLowerCase()
      : "";

  if (VALID_SAME_SITES.has(configured)) {
    if (configured === "none" && !isHttps) {
      return "lax";
    }
    return configured;
  }

  if (isHttps && (process.env.VERCEL === "1" || Boolean(process.env.CLIENT_ORIGIN))) {
    return "none";
  }

  return "lax";
};

const getCookieOptions = () => {
  const isHttps = isHttpsEnvironment();
  const sameSite = resolveSameSite(isHttps);

  return {
    httpOnly: true,
    secure: sameSite === "none" ? true : isHttps,
    sameSite,
    path: "/",
    maxAge: ONE_DAY_MS,
  };
};

const getClearCookieOptions = () => {
  const { maxAge, ...clearOptions } = getCookieOptions();
  return clearOptions;
};

const createSessionMiddleware = () => {
  const sessionSecret = process.env.SESSION_SECRET;
  const mongoUri = process.env.MONGODB_URI;

  if (!sessionSecret) {
    throw new Error("SESSION_SECRET is not defined in environment variables.");
  }

  if (!mongoUri) {
    throw new Error("MONGODB_URI is not defined in environment variables.");
  }

  const isHttps = isHttpsEnvironment();

  return session({
    name: SESSION_COOKIE_NAME,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    proxy: isHttps,
    store: MongoStore.create({
      mongoUrl: mongoUri,
      collectionName: "sessions",
      ttl: ONE_DAY_MS / 1000,
      autoRemove: "native",
      mongoOptions: {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 5,
      },
    }),
    cookie: getCookieOptions(),
  });
};

module.exports = {
  SESSION_COOKIE_NAME,
  getCookieOptions,
  getClearCookieOptions,
  createSessionMiddleware,
};
