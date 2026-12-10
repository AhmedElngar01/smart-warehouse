function httpError(status, message, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function errorHandler(error, req, res, next) {
  if (error?.issues) {
    return res.status(400).json({ error: error.issues[0]?.message || 'Validation failed', code: 'VALIDATION_ERROR' });
  }
  console.error(error);
  res.status(error.status || 500).json({
    error: error.status ? error.message : 'Internal server error',
    ...(error.code ? { code: error.code } : {})
  });
}

module.exports = { httpError, errorHandler };
