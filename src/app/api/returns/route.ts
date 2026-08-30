import { NextRequest, NextResponse } from 'next/server';
import db, { query } from '@/lib/db';
import { updateProductRisks } from '@/lib/ai/intelligence';
import { v4 as uuidv4 } from 'uuid';

function generateRefundId() {
  return `RFND-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function generatePaymentId() {
  return `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

type ProductRow = {
  id: string;
  sku: string;
  name: string;
  category: string;
  refundAmount?: number | null;
  price?: number | null;
  description?: string | null;
};

function generateReceiptFromReturn(returnId: string, amount: number, paymentMethod?: string, customerEmail?: string) {
  const method = paymentMethod || 'Visa •••• 4242';
  const brand = method.toLowerCase().includes('amex') ? 'Amex' : method.toLowerCase().includes('mastercard') ? 'Mastercard' : 'Visa';
  const last4 = (method.match(/\d{4}$/) || ['4242'])[0];
  const refundId = generateRefundId();
  const paymentId = generatePaymentId();
  const processor = 'Stripe';
  const authorizationCode = `AUTH-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const settlementBatch = `SET-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  db.prepare(`
    INSERT OR IGNORE INTO refund_receipts (id, returnId, refundId, paymentId, paymentMethod, cardBrand, last4, amount, currency, processor, authorizationCode, settlementBatch, status, customerEmail)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SETTLED', ?)
  `).run(
    uuidv4(),
    returnId,
    refundId,
    paymentId,
    method,
    brand,
    last4,
    Number(amount || 0),
    'USD',
    processor,
    authorizationCode,
    settlementBatch,
    customerEmail || 'customer@example.com'
  );

  return { refundId, paymentId, paymentMethod: method, amount: Number(amount || 0), currency: 'USD', processor, authorizationCode, settlementBatch, cardBrand: brand, last4 };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get('productId');
  const sentiment = searchParams.get('sentiment');
  const status = searchParams.get('status');
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '20');
  const offset = (page - 1) * limit;

  let sql = `
    SELECT r.*, a.primaryReason, a.sentiment, a.confidenceScore
    FROM returns r
    LEFT JOIN ai_analysis a ON r.id = a.returnId
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (productId) {
    sql += ' AND r.productId = ?';
    params.push(productId);
  }
  if (sentiment) {
    sql += ' AND a.sentiment = ?';
    params.push(sentiment);
  }
  if (status) {
    sql += ' AND r.status = ?';
    params.push(status);
  }

  sql += ' ORDER BY r.createdAt DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  try {
    const returns = query(sql, params);
    const total = query('SELECT count(*) as count FROM returns', [])[0] as { count: number };

    return NextResponse.json({
      data: returns,
      pagination: {
        total,
        page,
        limit,
      },
    });
  } catch (error: unknown) {
    console.error('Returns fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let body: any = undefined;
  try {
    body = await req.json();
    const customerComment = String(body.customerComment || '').trim();
    const productSku = String(body.productSku || body.productId || '').trim();

    if (!customerComment) {
      return NextResponse.json({ error: 'Customer comment is required' }, { status: 400 });
    }

    let product: ProductRow | undefined = productSku
      ? (query('SELECT * FROM products WHERE id = ? OR sku = ? LIMIT 1', [productSku, productSku])[0] as ProductRow | undefined)
      : undefined;

    if (!product) {
      const fallbackSku = String(body.productSku || body.sku || `MANUAL-${Date.now()}`).trim() || `MANUAL-${Date.now()}`;
      const newProductId = uuidv4();
      const newName = String(body.productName || 'Manual Product').trim() || 'Manual Product';
      const newCategory = String(body.category || 'General').trim() || 'General';
      const newPrice = Number(body.price ?? 0);
      const refundAmount = Number(body.refundAmount ?? body.amount ?? (newPrice * 0.2));
      db.prepare('INSERT INTO products (id, sku, name, category, price, description, refundAmount) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(newProductId, fallbackSku, newName, newCategory, newPrice, body.description || 'Manually added product', refundAmount);
      product = { id: newProductId, sku: fallbackSku, name: newName, category: newCategory, refundAmount, price: newPrice, description: body.description || 'Manually added product' };
    }

    if (!product) {
      throw new Error('Unable to resolve or create a product for the return.');
    }

    // Perform order + return insertion inside a DB transaction to avoid FK races
    const txResult = db.transaction(() => {
      const orderId = uuidv4();
      const customerId = String(body.customerId || uuidv4()).trim();
      const baseOrderNumber = String(body.orderNumber || 'ORD').trim() || 'ORD';
      const orderNumber = `${baseOrderNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const totalAmount = Number(body.totalAmount ?? 0);
      db.prepare('INSERT INTO orders (id, orderNumber, customerId, totalAmount) VALUES (?, ?, ?, ?)')
        .run(orderId, orderNumber, customerId, totalAmount);

      // Determine refund amount: prefer body.amount (from upload/manual), then product.refundAmount, then order total
      const providedAmount = body.amount != null ? Number(body.amount) : undefined;
      const productRefundAmountRow = db.prepare('SELECT refundAmount FROM products WHERE id = ?').get(product.id) as { refundAmount?: number } | undefined;
      const computedRefundAmount = providedAmount ?? productRefundAmountRow?.refundAmount ?? totalAmount;

      const returnId = uuidv4();
      const returnDate = String(body.returnDate || new Date().toISOString()).trim();
      const status = String(body.status || 'PENDING').trim().toUpperCase();
      const returnReasonRaw = String(body.returnReasonRaw || body.primaryReason || '').trim() || null;
      const refundId = status === 'FULFILLED' ? (String(body.refundId || '').trim() || generateRefundId()) : null;
      const fulfilledAt = status === 'FULFILLED' ? (String(body.fulfilledAt || new Date().toISOString()).trim() || new Date().toISOString()) : null;

      db.prepare('INSERT INTO returns (id, orderId, productId, customerComment, returnDate, status, returnReasonRaw, refundId, fulfilledAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(returnId, orderId, product.id, customerComment, returnDate, status, returnReasonRaw, refundId, fulfilledAt);

      // If there is a refund amount (computedRefundAmount), create a receipt when fulfilled
      if (status === 'FULFILLED') {
        const amountToUse = computedRefundAmount;
        const paymentMethod = String(body.paymentMethod || 'Visa •••• 4242').trim();
        const customerEmail = String(body.customerEmail || `${String(body.customerId || 'customer').trim() || 'customer'}@example.com`).trim();
        generateReceiptFromReturn(returnId, amountToUse, paymentMethod, customerEmail);
      }

      return { returnId, orderId, productId: product.id, computedRefundAmount };
    })();

    const returnId = txResult.returnId;
    const orderId = txResult.orderId;
    const primaryReason = String(body.primaryReason || 'Other').trim();
    const secondaryReason = body.secondaryReason ? String(body.secondaryReason).trim() : null;
    const sentiment = String(body.sentiment || 'NEGATIVE').trim();
    const SENTIMENT_CONFIDENCE: Record<string, number> = { 'NEGATIVE': 0.9, 'NEUTRAL': 0.7, 'POSITIVE': 0.95 };
    const confidenceScore = body.confidenceScore != null ? Number(body.confidenceScore) : (SENTIMENT_CONFIDENCE[sentiment] ?? 0.85);
    const keywords = Array.isArray(body.keywords) ? body.keywords : [primaryReason.toLowerCase()];

    // Upsert analysis record to avoid UNIQUE constraint errors if a retry/duplicate occurs
    db.prepare(`INSERT INTO ai_analysis (id, returnId, primaryReason, secondaryReason, sentiment, confidenceScore, keywords, explanation)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(returnId) DO UPDATE SET
        primaryReason = excluded.primaryReason,
        secondaryReason = excluded.secondaryReason,
        sentiment = excluded.sentiment,
        confidenceScore = excluded.confidenceScore,
        keywords = excluded.keywords,
        explanation = excluded.explanation,
        processedAt = CURRENT_TIMESTAMP
    `)
      .run(
        uuidv4(),
        returnId,
        primaryReason,
        secondaryReason,
        sentiment,
        confidenceScore,
        JSON.stringify(keywords),
        String(body.explanation || `Manually captured return for ${product.name}: ${customerComment}`).trim()
      );

    await updateProductRisks();

    return NextResponse.json({
      message: 'Return added successfully',
      returnId,
      productId: product.id,
    });
  } catch (error: unknown) {
    console.error('Manual return creation error:', error);
    try {
      const payload = typeof body !== 'undefined' ? JSON.stringify(body) : null;
      const errMsg = error instanceof Error ? error.stack || error.message : String(error);
      db.prepare('INSERT INTO error_logs (id, route, payload, error) VALUES (?, ?, ?, ?)').run(uuidv4(), '/api/returns', payload, errMsg);
    } catch (logErr) {
      console.error('Failed to write error log:', logErr);
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
