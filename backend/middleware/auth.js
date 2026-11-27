// auth.js - middleware = a function that runs BEFORE a route.
// It protects routes so only logged-in users with the right role get in.

// Allow only logged-in users
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ message: 'Please login first.' });
  }
  next();
}

// Allow only the given roles, e.g. requireRole('admin') or requireRole('faculty','admin')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user) {
      return res.status(401).json({ message: 'Please login first.' });
    }
    if (!roles.includes(req.session.user.role)) {
      return res.status(403).json({ message: 'You are not allowed to access this.' });
    }
    next();
  };
}

module.exports = { requireLogin, requireRole };
