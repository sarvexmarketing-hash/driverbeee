import { refreshAccessToken, logoutUser } from '../../src/services/authService.ts';

export default async function handler(req: any, res: any) {
  const method = req.method || 'POST';

  const sendJson = (status: number, data: any) => {
    if (typeof res.status === 'function') res.status(status);
    else res.statusCode = status;
    if (typeof res.json === 'function') res.json(data);
    else {
      if (!res.getHeader || !res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'application/json');
      }
      res.end(JSON.stringify(data));
    }
  };

  const body = req.body || {};
  const { refreshToken, action } = body;

  try {
    if (!refreshToken) {
      return sendJson(400, { success: false, error: 'refreshToken is required' });
    }

    if (action === 'logout' || action === 'revoke') {
      const result = await logoutUser(refreshToken);
      return sendJson(200, result);
    }

    const result = await refreshAccessToken(refreshToken);
    return sendJson(result.success ? 200 : 401, result);
  } catch (err: any) {
    return sendJson(500, { success: false, error: err.message });
  }
}
