import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/db';

export async function GET() {
  try {
    const recs = query(`
      SELECT r.*, p.name as productName, p.category as productCategory
      FROM recommendations r
      JOIN products p ON r.productId = p.id
      WHERE r.status = 'OPEN'
      ORDER BY r.priority ASC, r.createdAt DESC
    `);

    return NextResponse.json(recs);
  } catch (error: any) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    execute('UPDATE recommendations SET status = ? WHERE id = ?', ['IMPLEMENTED', id]);

    return NextResponse.json({ message: 'Recommendation marked as implemented' });
  } catch (error: any) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
