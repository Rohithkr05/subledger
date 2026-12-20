export class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

export function notFound(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, _req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Operational AppError
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  // Oversized JSON payload from body-parser
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({
      error: {
        message: 'Request payload is too large',
      },
    });
  }

  // Zod validation error
  if (err.name === 'ZodError') {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return res.status(400).json({
      error: {
        message: 'Validation failed',
        details,
      },
    });
  }

  // Malformed JSON request body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: {
        message: 'Malformed JSON payload',
      },
    });
  }

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    return res.status(400).json({
      error: {
        message: `Invalid identifier for field "${err.path}"`,
      },
    });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      error: {
        message: 'Database validation failed',
        details,
      },
    });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return res.status(409).json({
      error: {
        message: `Duplicate value for ${fields.join(', ') || 'unique field'}`,
      },
    });
  }

  console.error('Unhandled error:', err);
  const isProd = process.env.NODE_ENV === 'production';
  return res.status(500).json({
    error: {
      message: isProd ? 'Internal server error' : err.message || 'Internal server error',
    },
  });
}
