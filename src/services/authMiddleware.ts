import { verifyAccessToken, type TokenPayload } from './authService.ts';

export function extractBearerToken(req: any): string | null {
  const authHeader =
    req?.headers?.authorization ||
    req?.headers?.Authorization ||
    '';
  if (typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function applySecurityHeaders(res: any): void {
  if (typeof res?.setHeader === 'function') {
    try {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Cache-Control', 'no-store');
    } catch {
      // Ignore if headers already sent
    }
  }
}

function sendAuthError(res: any, status: number, error: string): void {
  applySecurityHeaders(res);
  if (typeof res?.status === 'function') res.status(status);
  else if (res) res.statusCode = status;
  if (typeof res?.json === 'function') {
    res.json({ success: false, error });
  } else if (res?.end) {
    if (!res.getHeader || !res.getHeader('Content-Type')) {
      res.setHeader?.('Content-Type', 'application/json');
    }
    res.end(JSON.stringify({ success: false, error }));
  }
}

export interface AuthCheckResult {
  authorized: boolean;
  user: TokenPayload | null;
}

/**
 * Enforces JWT authentication and Role-Based Access Control (RBAC).
 * - Whenever a Bearer token is supplied, it is strictly validated (401) and role-checked (403).
 * - In NODE_ENV === 'production', missing Bearer tokens are rejected with 401 on protected routes.
 */
export function enforceRole(
  req: any,
  res: any,
  allowedRoles?: Array<'customer' | 'driver' | 'admin'>,
  options?: { allowUnauthenticatedInNonProd?: boolean; requireAuthAlways?: boolean }
): AuthCheckResult {
  applySecurityHeaders(res);
  const token = extractBearerToken(req);

  if (token) {
    const decoded = verifyAccessToken(token);
    if (!decoded) {
      sendAuthError(res, 401, 'Invalid or expired authentication token');
      return { authorized: false, user: null };
    }
    if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(decoded.role)) {
      sendAuthError(
        res,
        403,
        `Forbidden: ${decoded.role} role cannot access this resource`
      );
      return { authorized: false, user: decoded };
    }
    return { authorized: true, user: decoded };
  }

  const isProduction = process.env.NODE_ENV === 'production';
  const mustRequireAuth = isProduction || options?.requireAuthAlways === true || options?.allowUnauthenticatedInNonProd === false;

  if (mustRequireAuth) {
    sendAuthError(res, 401, 'Authentication required');
    return { authorized: false, user: null };
  }

  return { authorized: true, user: null };
}
