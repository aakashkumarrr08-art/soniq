import { apiError } from '../utils/formatters.js';

export const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    return apiError(res, 'Access forbidden: Administrator privileges required', 403, 'FORBIDDEN_ADMIN_ONLY');
  }
};
