import {
  getFinancialSummary,
  getLedgerByBooking,
  processRefund,
  closeAccountingPeriod,
  reopenAccountingPeriod,
} from '../src/services/authoritativeLedgerService.ts';
import {
  runFinancialReconciliation,
  resolveFinancialException,
  listFinancialExceptions,
} from '../src/services/financialReconciliationService.ts';
import { enforceRole } from '../src/services/authMiddleware.ts';

export default async function handler(req: any, res: any) {
  const auth = enforceRole(req, res, ['admin']);
  if (!auth.authorized) return;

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

  const method = req.method || 'GET';
  const urlObj = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const query = Object.fromEntries(urlObj.searchParams.entries());
  const body = req.body || {};
  const action = query.action || body.action;

  try {
    if (method === 'GET') {
      if (action === 'ledger' && query.bookingId) {
        const entries = await getLedgerByBooking(query.bookingId);
        return sendJson(200, { success: true, ledger: entries });
      }

      if (action === 'exceptions') {
        const result = await listFinancialExceptions({
          status: query.status,
          severity: query.severity,
          limit: query.limit ? parseInt(query.limit, 10) : undefined,
          offset: query.offset ? parseInt(query.offset, 10) : undefined,
        });
        return sendJson(200, { success: true, ...result });
      }

      if (action === 'reconcile') {
        const result = await runFinancialReconciliation();
        return sendJson(200, { success: true, ...result });
      }

      // Default: Financial KPI Summary
      const summary = await getFinancialSummary(query.period);
      return sendJson(200, { success: true, summary });
    }

    if (method === 'POST') {
      if (action === 'reconcile') {
        const result = await runFinancialReconciliation();
        return sendJson(200, { success: true, ...result });
      }

      if (action === 'resolve-exception') {
        const { exceptionId, decision, reason, adminId } = body;
        if (!exceptionId || !reason) {
          return sendJson(400, { success: false, error: 'exceptionId and reason required' });
        }
        const resolved = await resolveFinancialException(exceptionId, {
          action: decision === 'IGNORE' ? 'IGNORE' : 'RESOLVE',
          reason,
          adminId,
        });
        return sendJson(200, { success: true, exception: resolved });
      }

      if (action === 'refund') {
        const { bookingId, amount, reason, adminId, fullRefund } = body;
        if (!bookingId || !amount) {
          return sendJson(400, { success: false, error: 'bookingId and amount required' });
        }
        const refResult = await processRefund({
          bookingId,
          amount: parseFloat(amount),
          reason: reason || 'Customer service refund',
          adminId,
          fullRefund,
        });
        return sendJson(200, { success: true, ...refResult });
      }

      if (action === 'close-period') {
        const { periodCode, adminId } = body;
        if (!periodCode) return sendJson(400, { success: false, error: 'periodCode required' });
        const closed = await closeAccountingPeriod(periodCode, adminId || 'admin_finance');
        return sendJson(200, { success: true, period: closed });
      }

      if (action === 'reopen-period') {
        const { periodCode, adminId, reason } = body;
        if (!periodCode || !reason) {
          return sendJson(400, { success: false, error: 'periodCode and mandatory reason required' });
        }
        const reopened = await reopenAccountingPeriod(periodCode, adminId || 'admin_finance', reason);
        return sendJson(200, { success: true, period: reopened });
      }

      return sendJson(400, { success: false, error: `Unknown finance action: ${action}` });
    }

    return sendJson(405, { success: false, error: `Method ${method} not allowed` });
  } catch (err: any) {
    console.error('[DriverBee Finance API] Error:', err);
    return sendJson(500, { success: false, error: err.message });
  }
}
