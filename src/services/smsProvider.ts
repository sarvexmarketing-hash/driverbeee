/**
 * DriverBee - Production SMS Delivery Provider
 * Supports official integrations for Twilio and MSG91 (DLT Compliant for India).
 */

export interface SmsSendResult {
  success: boolean;
  provider: 'twilio' | 'msg91' | 'mock_dev';
  messageId?: string;
  error?: string;
}

/**
 * Dispatch OTP SMS to mobile number via configured production gateway
 */
export async function sendOtpSms(params: {
  phone10Digit: string;
  otp: string;
}): Promise<SmsSendResult> {
  const fullPhone = `+91${params.phone10Digit}`;

  // 1. Check Twilio Configuration
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_PHONE_NUMBER;

  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const authHeader = 'Basic ' + Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const url = `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`;
      const body = new URLSearchParams({
        To: fullPhone,
        From: twilioFrom,
        Body: `Your DriverBee verification code is: ${params.otp}. Valid for 5 minutes. Do not share this OTP with anyone.`,
      });

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });

      const data: any = await response.json();
      if (!response.ok) {
        console.error('[DriverBee SMS] Twilio API Error:', data.message || data.error_code);
        return { success: false, provider: 'twilio', error: data.message || 'Twilio delivery failed' };
      }

      return { success: true, provider: 'twilio', messageId: data.sid };
    } catch (err: any) {
      console.error('[DriverBee SMS] Twilio network error:', err.message);
      return { success: false, provider: 'twilio', error: err.message };
    }
  }

  // 2. Check MSG91 Configuration (India DLT Gateway)
  const msg91AuthKey = process.env.MSG91_AUTH_KEY;
  const msg91TemplateId = process.env.MSG91_TEMPLATE_ID;

  if (msg91AuthKey && msg91TemplateId) {
    try {
      const url = `https://control.msg91.com/api/v5/otp?template_id=${msg91TemplateId}&mobile=91${params.phone10Digit}&authkey=${msg91AuthKey}&otp=${params.otp}`;
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const data: any = await response.json();

      if (data.type !== 'success') {
        console.error('[DriverBee SMS] MSG91 Error:', data.message);
        return { success: false, provider: 'msg91', error: data.message };
      }

      return { success: true, provider: 'msg91', messageId: data.request_id };
    } catch (err: any) {
      console.error('[DriverBee SMS] MSG91 network error:', err.message);
      return { success: false, provider: 'msg91', error: err.message };
    }
  }

  // 3. Fallback in Non-Production Mode
  if (process.env.NODE_ENV === 'production') {
    return {
      success: false,
      provider: 'mock_dev',
      error: 'No production SMS gateway configured. Please set TWILIO_ACCOUNT_SID or MSG91_AUTH_KEY.',
    };
  }

  return {
    success: true,
    provider: 'mock_dev',
    messageId: `mock_${Date.now()}`,
  };
}
