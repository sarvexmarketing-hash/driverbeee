import { loginOrRegisterWithGoogle } from '../../src/services/authService.ts';
import { applySecurityHeaders } from '../../src/services/authMiddleware.ts';

export default async function handler(req: any, res: any) {
  applySecurityHeaders(res);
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

  if (req.method !== 'POST') {
    return sendJson(405, { success: false, error: 'Method not allowed' });
  }

  const body = req.body || {};
  let { email, fullName, googleId, avatarUrl, phone, role, idToken } = body;

  try {
    const isProduction = process.env.NODE_ENV === 'production';
    if (isProduction && !idToken) {
      return sendJson(401, { success: false, error: 'Verified Google ID token is required in production' });
    }

    // If client provides a Google OAuth idToken, verify it with Google's tokeninfo endpoint
    if (idToken) {
      try {
        const tokenRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
        if (!tokenRes.ok) {
          return sendJson(401, { success: false, error: 'Invalid Google ID token' });
        }
        const tokenInfo: any = await tokenRes.json();
        const allowedAudiences = [
          process.env.GOOGLE_WEB_CLIENT_ID,
          process.env.GOOGLE_ANDROID_CLIENT_ID,
          process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
          process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
        ].filter(Boolean);
        if (allowedAudiences.length > 0 && tokenInfo.aud && !allowedAudiences.includes(tokenInfo.aud)) {
          return sendJson(401, { success: false, error: 'Google ID token audience mismatch' });
        }
        if (tokenInfo.email_verified === 'false' || tokenInfo.email_verified === false) {
          return sendJson(401, { success: false, error: 'Google email is not verified' });
        }
        email = tokenInfo.email || email;
        fullName = tokenInfo.name || fullName;
        googleId = tokenInfo.sub || googleId;
        avatarUrl = tokenInfo.picture || avatarUrl;
      } catch {
        if (isProduction) {
          return sendJson(401, { success: false, error: 'Unable to verify Google token' });
        }
      }
    }

    if (!email) {
      return sendJson(400, { success: false, error: 'Google email is required' });
    }

    const result = await loginOrRegisterWithGoogle({
      email,
      fullName,
      googleId,
      avatarUrl,
      phone,
      roleHint: role === 'driver' ? 'driver' : 'customer',
    });

    return sendJson(result.success ? 200 : 400, result);
  } catch (err: any) {
    console.error('[API Auth Google Error]:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
