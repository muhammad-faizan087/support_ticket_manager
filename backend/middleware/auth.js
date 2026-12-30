const isAuthenticated = (req, res, next) => {
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    return next();
  }

  return res.status(401).json({
    success: false,
    message: "Authentication required. Please log in to continue.",
  });
};

module.exports = { isAuthenticated };
