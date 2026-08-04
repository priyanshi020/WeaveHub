import mongoose from 'mongoose';
import ApiError from '../utils/ApiError.js';
import logger from '../utils/logger.js';
import env from '../config/env.js';

export const notFound = (req, _res, next) =>
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist`));

/** Translates driver/ODM failures into the same envelope the API uses elsewhere. */
const normalise = (err) => {
  if (err instanceof ApiError) return err;

  if (err instanceof mongoose.Error.ValidationError) {
    return ApiError.unprocessable(
      'Please check the highlighted fields',
      Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }))
    );
  }

  if (err instanceof mongoose.Error.CastError) {
    return ApiError.badRequest(`Invalid ${err.path}: ${err.value}`);
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    const label = field === 'email' ? 'An account with this email already exists' : `That ${field} is already taken`;
    return ApiError.conflict(label);
  }

  if (err?.name === 'MulterError') {
    return ApiError.badRequest(
      err.code === 'LIMIT_FILE_SIZE' ? 'Image must be under 5 MB' : err.message
    );
  }

  return new ApiError(err.statusCode || 500, err.message || 'Something went wrong');
};

// eslint-disable-next-line no-unused-vars -- Express identifies error middleware by arity
export const errorHandler = (err, req, res, _next) => {
  const error = normalise(err);

  if (error.statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} →`, err);
  }

  res.status(error.statusCode).json({
    success: false,
    message: error.message,
    ...(error.details ? { details: error.details } : {}),
    ...(env.isProd ? {} : { stack: error.statusCode >= 500 ? err.stack : undefined }),
  });
};
