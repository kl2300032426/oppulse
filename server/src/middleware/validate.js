const ApiError = require('../utils/ApiError');

/**
 * Validates part of the request with a zod schema.
 * On success the clean, typed result is stored in req.valid[part]
 * (Express 5 makes req.query read-only, so we never overwrite it).
 * On failure it sends a 400 with one message per invalid field.
 */
function validate(schema, part = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || part,
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', details));
    }
    req.valid = { ...(req.valid || {}), [part]: result.data };
    return next();
  };
}

module.exports = validate;
