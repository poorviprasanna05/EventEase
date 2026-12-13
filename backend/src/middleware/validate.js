import { ApiError } from '../utils/ApiError.js';

/**
 * Express middleware that validates req.body, req.query, and req.params
 * against a Zod schema object `{ body?, query?, params? }`.
 */
export function validate(schemas) {
  return (req, res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (error) {
      if (error?.name === 'ZodError') {
        const details = error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
        return next(
          new ApiError(400, 'Validation failed. Please check your input.', {
            code: 'VALIDATION_ERROR',
            details,
          })
        );
      }
      return next(error);
    }
  };
}
