import { validationResult } from 'express-validator';
import ApiError from '../utils/ApiError.js';

/** Collects express-validator failures into one 422 with per-field details. */
export const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array({ onlyFirstError: true }).map((e) => ({
    // v7 exposes `path`; v6 used `param`. Support both.
    field: e.path ?? e.param,
    message: e.msg,
  }));

  next(ApiError.unprocessable('Validation failed', details));
};