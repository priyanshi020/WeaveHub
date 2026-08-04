import ApiError from '../utils/ApiError.js';

/**
 * Validates req[source] against a Zod schema and replaces it with the parsed
 * result, so controllers receive coerced, trimmed, known-shape data.
 */
export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.') || '(root)',
        message: i.message,
      }));
      return next(ApiError.unprocessable('Please check the highlighted fields', details));
    }
    if (source === 'query') {
      // Express 5 makes req.query a getter; assign onto a stable property instead.
      req.validatedQuery = result.data;
    } else {
      req[source] = result.data;
    }
    return next();
  };

export default validate;
