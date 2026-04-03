const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  const token = req.header('Authorization');

  if (!token) {
    return res.status(401).json({ message: 'No token, authorization denied' });
  }

  try {
    // Remove "Bearer " if included
    const decoded = jwt.verify(token.replace('Bearer ', ''), process.env.JWT_SECRET || 'your_super_secret_key');
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};

const adminMiddleware = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ message: 'Access denied. Admin role required.' });
  }
};

const operationMiddleware = (req, res, next) => {
  if (req.user && (req.user.role === 'admin' || req.user.role === 'operation')) {
    next();
  } else {
    res.status(403).json({ message: 'Access denied. Operation or Admin role required.' });
  }
};

module.exports = { authMiddleware, adminMiddleware, operationMiddleware };
