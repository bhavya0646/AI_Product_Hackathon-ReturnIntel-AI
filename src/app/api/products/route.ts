import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sku = searchParams.get('sku');
    const id = searchParams.get('id');

    if (!sku && !id) {
      return NextResponse.json({ error: 'sku or id required' }, { status: 400 });
    }

    const sql = sku ? 'SELECT * FROM products WHERE sku = ? LIMIT 1' : 'SELECT * FROM products WHERE id = ? LIMIT 1';
    const param = sku || id;
    const prod = query(sql, [param])[0] as any;
    if (!prod) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json(prod);
  } catch (err) {
    console.error('Product fetch error', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
