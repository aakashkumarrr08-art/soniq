import { apiError } from '../utils/formatters.js';

export const notFound = (req, res, next) => {
  return apiError(res, `Route not found: ${req.originalUrl}`, 404, 'NOT_FOUND');
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message || 'Internal Server Error';
  let code = 'INTERNAL_ERROR';

  // Mongoose bad ObjectId CastError
  if (err.name === 'CastError') {
    message = `Resource not found with id of ${err.value}`;
    statusCode = 404;
    code = 'RESOURCE_NOT_FOUND';
  }

  // Mongoose duplicate key error (11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `A record with this ${field} already exists`;
    statusCode = 400;
    code = 'DUPLICATE_KEY';
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    message = Object.values(err.errors).map(val => val.message).join(', ');
    statusCode = 400;
    code = 'VALIDATION_ERROR';
  }

  // Multer errors
  if (err.name === 'MulterError') {
    statusCode = 400;
    code = 'UPLOAD_ERROR';
  }

  // Multer file filter custom rejection
  if (err.message && (err.message.includes("Invalid audio format") || err.message.includes("Invalid image format"))) {
    statusCode = 400;
    code = "INVALID_FILE_TYPE";
  }

  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    console.error(`[Server Error] ${err.stack}`);
  }

  return apiError(res, message, statusCode, code);
};
