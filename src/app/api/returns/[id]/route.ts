import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

function generateRefundId() {
  return `RFND-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function generatePaymentId() {
  return `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function createRefundReceipt(returnId: string, amount: number, paymentMethod?: string, customerEmail?: string) {
  const method = paymentMethod || 'Visa •••• 4242';
  const brand = method.toLowerCase().includes('amex') ? 'Amex' : method.toLowerCase().includes('mastercard') ? 'Mastercard' : 'Visa';
  const last4 = (method.match(/\d{4}$/) || ['4242'])[0];
  const paymentId = generatePaymentId();
  const authorizationCode = `AUTH-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const settlementBatch = `SET-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const existing = query('SELECT id FROM refund_receipts WHERE returnId = ?', [returnId])[0] as { id: string } | undefined;
  if (existing) {
    return query('SELECT * FROM refund_receipts WHERE returnId = ?', [returnId])[0] as any;
  }

  const refundId = generateRefundId();
  execute(`
    INSERT INTO refund_receipts (id, returnId, refundId, paymentId, paymentMethod, cardBrand, last4, amount, currency, processor, authorizationCode, settlementBatch, status, customerEmail)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'Stripe', ?, ?, 'SETTLED', ?)
  `, [uuidv4(), returnId, refundId, paymentId, method, brand, last4, Number(amount || 0), authorizationCode, settlementBatch, customerEmail || 'customer@example.com']);

  return { refundId, paymentId, paymentMethod: method, amount: Number(amount || 0), currency: 'USD', processor: 'Stripe', authorizationCode, settlementBatch, cardBrand: brand, last4 };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ret = query('SELECT * FROM returns WHERE id = ?', [id])[0] as any;

    if (!ret) {
      return NextResponse.json({ error: 'Return not found' }, { status: 404 });
    }

    const analysis = query('SELECT * FROM ai_analysis WHERE returnId = ?', [id])[0] as any;
    const product = query('SELECT * FROM products WHERE id = ?', [ret.productId])[0] as any;

    return NextResponse.json({
      return: ret,
      analysis,
      product,
    });
  } catch (error: any) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let requestBody: any = null;
  try {
    const { id } = await params;
    requestBody = await req.json();
    const body = requestBody;
    const { primaryReason, secondaryReason, sentiment, confidenceScore, explanation } = body;
    const SENTIMENT_CONFIDENCE: Record<string, number> = { 'NEGATIVE': 0.9, 'NEUTRAL': 0.7, 'POSITIVE': 0.95 };
    const requestedStatus = String(body.status || body.action || 'MANUAL_REVIEW').trim().toUpperCase();

    const sentimentNorm = sentiment ? String(sentiment).trim().toUpperCase() : undefined;
    let confidenceValue: number | undefined = confidenceScore != null ? Number(confidenceScore) : undefined;
    if (sentimentNorm) {
      const mapped = SENTIMENT_CONFIDENCE[sentimentNorm] ?? undefined;
      // If confidence not provided or differs greatly (>0.2), use mapping
      if (confidenceValue == null || Math.abs((confidenceValue || 0) - (mapped || 0)) > 0.2) {
        confidenceValue = mapped;
      }
    }

    const existingReturn = query('SELECT * FROM returns WHERE id = ?', [id])[0] as any;

    if (!existingReturn) {
      return NextResponse.json({ error: 'Return not found' }, { status: 404 });
    }

    let refundId = existingReturn.refundId || null;
    let fulfilledAt = existingReturn.fulfilledAt || null;

    if (requestedStatus === 'FULFILLED') {
      refundId = refundId || String(body.refundId || '').trim() || generateRefundId();
      fulfilledAt = fulfilledAt || String(body.fulfilledAt || new Date().toISOString()).trim();
      execute(
        'UPDATE returns SET status = ?, refundId = ?, fulfilledAt = ? WHERE id = ?',
        [requestedStatus, refundId, fulfilledAt, id]
      );

      const order = query('SELECT * FROM orders WHERE id = ?', [existingReturn.orderId])[0] as { totalAmount?: number } | undefined;
      const amount = Number(body.amount ?? order?.totalAmount ?? 0);
      const paymentMethod = String(body.paymentMethod || 'Visa •••• 4242').trim();
      const customerEmail = String(body.customerEmail || 'customer@example.com').trim();
      const receipt = createRefundReceipt(id, amount, paymentMethod, customerEmail);
      refundId = receipt?.refundId || refundId;
    } else {
      execute('UPDATE returns SET status = ? WHERE id = ?', [requestedStatus, id]);
    }

    if (primaryReason || secondaryReason || sentiment || confidenceScore != null || explanation) {
      const existing = query('SELECT * FROM ai_analysis WHERE returnId = ?', [id])[0] as any;
      const finalSentiment = sentimentNorm || sentiment || existing?.sentiment || 'NEGATIVE';
      const finalConfidence = confidenceValue != null ? Number(confidenceValue) : Number(existing?.confidenceScore ?? 0.85);
      const finalPrimaryReason = primaryReason || existing?.primaryReason || 'Other';
      const finalSecondaryReason = secondaryReason ?? existing?.secondaryReason ?? null;
      const finalExplanation = explanation || existing?.explanation || `Updated status for return ${id}`;

      if (existing) {
        execute(
          'UPDATE ai_analysis SET primaryReason = ?, secondaryReason = ?, sentiment = ?, confidenceScore = ?, explanation = ? WHERE returnId = ?',
          [finalPrimaryReason, finalSecondaryReason, finalSentiment, finalConfidence, finalExplanation, id]
        );
      } else {
        execute(
          'INSERT INTO ai_analysis (id, returnId, primaryReason, secondaryReason, sentiment, confidenceScore, explanation) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [uuidv4(), id, finalPrimaryReason, finalSecondaryReason, finalSentiment, finalConfidence, finalExplanation]
        );
      }
    }

    return NextResponse.json({
      message: requestedStatus === 'FULFILLED' ? 'Return fulfilled successfully' : 'Return reviewed successfully',
      status: requestedStatus,
      refundId,
      fulfilledAt,
    });
  } catch (error: any) {
    console.error('Return PATCH error:', error);
    try {
      const errMsg = error instanceof Error ? error.stack || error.message : String(error);
      await execute('INSERT INTO error_logs (id, route, payload, error) VALUES (?, ?, ?, ?)', [uuidv4(), '/api/returns/[id] PATCH', requestBody ? JSON.stringify(requestBody) : null, errMsg]);
    } catch (logErr) {
      console.error('Failed to write error log:', logErr);
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const existing = query('SELECT * FROM returns WHERE id = ?', [id])[0] as any;

    if (!existing) {
      return NextResponse.json({ error: 'Return not found' }, { status: 404 });
    }

    execute('DELETE FROM refund_receipts WHERE returnId = ?', [id]);
    execute('DELETE FROM ai_analysis WHERE returnId = ?', [id]);
    execute('DELETE FROM returns WHERE id = ?', [id]);

    return NextResponse.json({ message: 'Return deleted permanently' });
  } catch (error: any) {
    console.error('Return DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
