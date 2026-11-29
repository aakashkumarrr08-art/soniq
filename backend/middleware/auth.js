import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { apiError } from '../utils/formatters.js';
import { getJwtSecret } from '../config/jwt.js';

export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return apiError(res, 'Not authorized, access token missing', 401, 'UNAUTHORIZED_ACCESS');
  }

  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return apiError(res, 'The user belonging to this token no longer exists', 401, 'USER_NOT_FOUND');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return apiError(res, "Access token has expired", 401, "TOKEN_EXPIRED");
    }
    return apiError(res, "Not authorized, token invalid or expired", 401, "INVALID_TOKEN");
  }
};

export const optionalAuth = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (token) {
    try {
      const secret = getJwtSecret();
      const decoded = jwt.verify(token, secret);
      req.user = await User.findById(decoded.id).select('-password');
    } catch {
      // Ignore token failure for optional endpoints
    }
  }
  next();
};
