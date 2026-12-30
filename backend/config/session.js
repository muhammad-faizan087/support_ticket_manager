const session = require("express-session");
const { MongoStore } = require("connect-mongo");

const SESSION_COOKIE_NAME = "ticketdesk.sid";
const ONE_DAY_MS = 1000 * 60 * 60 * 24;

const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";
  const hasCrossOriginClient = Boolean(process.env.CLIENT_ORIGIN);

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction && hasCrossOriginClient ? "none" : "lax",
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

  return session({
    name: SESSION_COOKIE_NAME,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: mongoUri,
      collectionName: "sessions",
      ttl: ONE_DAY_MS / 1000,
      autoRemove: "native",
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
