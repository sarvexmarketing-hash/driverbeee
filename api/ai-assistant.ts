import { processAiAssistantQuery } from '../src/services/aiAssistantService.ts';

export default async function handler(req: any, res: any) {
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

  const method = req.method || 'POST';
  const body = req.body || {};

  try {
    if (method === 'POST') {
      const prompt = body.prompt || body.message || '';
      const userId = body.userId || 'guest_user';

      if (!prompt.trim()) {
        return sendJson(400, { success: false, error: 'Prompt is required' });
      }

      const response = await processAiAssistantQuery(userId, prompt);
      return sendJson(200, {
        success: true,
        ...response,
      });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee AI Assistant API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
