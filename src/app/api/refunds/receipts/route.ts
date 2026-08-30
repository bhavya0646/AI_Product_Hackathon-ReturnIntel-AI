import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const receipts = query(`
      SELECT rr.*, r.customerComment, p.name AS productName, p.sku, o.orderNumber, o.totalAmount
      FROM refund_receipts rr
      JOIN returns r ON rr.returnId = r.id
      JOIN products p ON r.productId = p.id
      JOIN orders o ON r.orderId = o.id
      ORDER BY rr.processedAt DESC
    `) as any[];

    return NextResponse.json({ data: receipts });
  } catch (error) {
    console.error('Refund receipts fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
