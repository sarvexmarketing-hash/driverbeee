import { requestPhoneOtp, verifyPhoneOtpAndLogin } from '../../src/services/authService.ts';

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
  const { phone, otp, action, role, fullName } = body;

  try {
    if (action === 'request' || !otp) {
      if (!phone) {
        return sendJson(400, { success: false, error: 'Phone number is required' });
      }

      const result = await requestPhoneOtp(phone);
      return sendJson(result.success ? 200 : 429, result);
    }

    if (action === 'verify' || otp) {
      if (!phone || !otp) {
        return sendJson(400, { success: false, error: 'Phone and OTP are required' });
      }

      const result = await verifyPhoneOtpAndLogin(phone, otp, role || 'customer', fullName);
      return sendJson(result.success ? 200 : 401, result);
    }

    return sendJson(400, { success: false, error: 'Invalid request' });
  } catch (err: any) {
    console.error('[API Auth Phone OTP Error]:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
