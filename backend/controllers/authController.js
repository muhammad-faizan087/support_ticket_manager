const bcrypt = require("bcryptjs");
const passport = require("passport");
const User = require("../models/User");
const {
  SESSION_COOKIE_NAME,
  getClearCookieOptions,
} = require("../config/session");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BCRYPT_SALT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

const validateRegistrationInput = (body = {}) => {
  const errors = {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const hasConfirmPassword = Object.prototype.hasOwnProperty.call(
    body,
    "confirmPassword",
  );
  const confirmPassword =
    typeof body.confirmPassword === "string" ? body.confirmPassword : "";

  if (!name) {
    errors.name = "Full name is required.";
  } else if (name.length < 2) {
    errors.name = "Full name must be at least 2 characters long.";
  } else if (name.length > 80) {
    errors.name = "Full name must not exceed 80 characters.";
  }

  if (!email) {
    errors.email = "Email address is required.";
  } else if (!EMAIL_REGEX.test(email) || email.length > 254) {
    errors.email = "Please provide a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  } else if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    errors.password = `Password must not exceed ${MAX_PASSWORD_BYTES} bytes.`;
  }

  if (hasConfirmPassword && confirmPassword !== password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: { name, email, password },
  };
};

const validateLoginInput = (body = {}) => {
  const errors = {};
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email) {
    errors.email = "Email address is required.";
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = "Please provide a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: { email, password },
  };
};

const formatMongooseErrors = (error) => {
  const errors = {};
  if (error.errors) {
    Object.keys(error.errors).forEach((field) => {
      errors[field] = error.errors[field].message;
    });
  }
  return errors;
};

const register = async (req, res, next) => {
  try {
    const { isValid, errors, data } = validateRegistrationInput(req.body);

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Validation failed. Please check your input.",
        errors,
      });
    }

    const existingUser = await User.findOne({ email: data.email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
        errors: {
          email: "An account with this email already exists.",
        },
      });
    }

    const hashedPassword = await bcrypt.hash(data.password, BCRYPT_SALT_ROUNDS);

    const user = await User.create({
      name: data.name,
      email: data.email,
      password: hashedPassword,
    });

    return res.status(201).json({
      success: true,
      message: "Account created successfully. Please log in.",
      user: user.toSafeObject(),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
        errors: {
          email: "An account with this email already exists.",
        },
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Validation failed. Please check your input.",
        errors: formatMongooseErrors(error),
      });
    }

    return next(error);
  }
};

const login = (req, res, next) => {
  const { isValid, errors, data } = validateLoginInput(req.body);

  if (!isValid) {
    return res.status(400).json({
      success: false,
      message: "Validation failed. Please check your input.",
      errors,
    });
  }

  req.body.email = data.email;
  req.body.password = data.password;

  passport.authenticate("local", (authErr, user, info) => {
    if (authErr) {
      return next(authErr);
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: info?.message || "Invalid email or password.",
      });
    }

    req.session.regenerate((regenErr) => {
      if (regenErr) {
        return next(regenErr);
      }

      req.login(user, (loginErr) => {
        if (loginErr) {
          return next(loginErr);
        }

        req.session.save((saveErr) => {
          if (saveErr) {
            return next(saveErr);
          }

          return res.status(200).json({
            success: true,
            message: "Login successful.",
            user: user.toSafeObject(),
          });
        });
      });
    });
  })(req, res, next);
};

const getMe = (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeObject(),
  });
};

const logout = (req, res, next) => {
  const finishLogout = () => {
    res.clearCookie(SESSION_COOKIE_NAME, getClearCookieOptions());
    return res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  };

  const destroySession = () => {
    if (!req.session) {
      return finishLogout();
    }

    return req.session.destroy((destroyErr) => {
      if (destroyErr) {
        return next(destroyErr);
      }
      return finishLogout();
    });
  };

  if (
    req.isAuthenticated &&
    req.isAuthenticated() &&
    typeof req.logout === "function"
  ) {
    return req.logout((logoutErr) => {
      if (logoutErr) {
        return next(logoutErr);
      }
      return destroySession();
    });
  }

  return destroySession();
};

module.exports = {
  register,
  login,
  getMe,
  logout,
};
