import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/jwt.js';

export const generateToken = (id) => {
  const secret = getJwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign({ id }, secret, {
    expiresIn,
  });
};
