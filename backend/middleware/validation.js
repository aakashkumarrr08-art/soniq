import { apiError } from '../utils/formatters.js';

export const validateRegister = (req, res, next) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return apiError(res, 'Username, email, and password are required', 400, 'MISSING_FIELDS');
  }
  if (username.length < 3) {
    return apiError(res, 'Username must be at least 3 characters', 400, 'INVALID_USERNAME');
  }
  const emailRegex = /^\S+@\S+\.\S+$/;
  if (!emailRegex.test(email)) {
    return apiError(res, 'Please provide a valid email address', 400, 'INVALID_EMAIL');
  }
  if (password.length < 6) {
    return apiError(res, 'Password must be at least 6 characters', 400, 'WEAK_PASSWORD');
  }
  next();
};

export const validateLogin = (req, res, next) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return apiError(res, 'Email and password are required', 400, 'MISSING_FIELDS');
  }
  next();
};
