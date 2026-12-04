export function errorHandler(err, _req, res, _next) {
  const status = err.statusCode || err.status || 500;
  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Terjadi kesalahan internal pada server.'
      : err.message || 'Terjadi kesalahan pada server.';

  if (status >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(status).json({
    ok: false,
    message,
  });
}
