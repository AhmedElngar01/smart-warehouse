const API_BASE = (
  process.env.STOCKLY_API_URL ||
  'http://backend:3000/api'
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function stocklyRequest(
  token,
  path,
  { method = 'GET', body } = {}
) {
  if (!token) {
    throw new ApiError(401, 'Authentication required');
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json'
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined
        ? undefined
        : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new ApiError(503, 'Stockly API unavailable');
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      response.status,
      response.status === 401
        ? 'Invalid or expired credentials'
        : response.status === 403
        ? 'Permission denied'
        : response.status === 404
        ? 'Resource not found'
        : response.status === 409
        ? 'Operation conflicts with current stock'
        : 'Stockly API request failed'
    );
  }

  if (data === null) {
    throw new ApiError(502, 'Invalid API response');
  }

  return data;
}
