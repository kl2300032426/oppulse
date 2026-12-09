const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const { config } = require('../config/env');

/** 404 for any route that did not match. */
function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Turns any error into one JSON shape:
 * { success: false, error: { code, message, details? } }
 * Known errors keep their status. Unknown errors become 500 and their
 * real message is hidden in production.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  let error = err;

  if (err instanceof mongoose.Error.CastError) {
    error = ApiError.badRequest(`Invalid value for ${err.path}`);
  } else if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = ApiError.badRequest('Validation failed', details);
  } else if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    error = ApiError.conflict(`An account with this ${field} already exists`);
  } else if (err && err.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Request body is not valid JSON');
  } else if (err && err.type === 'entity.too.large') {
    error = new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }

  if (!(error instanceof ApiError)) {
    if (!config.isTest) console.error(err);
    error = new ApiError(
      500,
      'INTERNAL_ERROR',
      config.isProduction ? 'Something went wrong' : err.message || 'Something went wrong'
    );
  }

  const body = { success: false, error: { code: error.code, message: error.message } };
  if (error.details) body.error.details = error.details;
  res.status(error.statusCode).json(body);
}

module.exports = { notFound, errorHandler };
