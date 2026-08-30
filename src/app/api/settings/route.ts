import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const email = String(searchParams.get('email') || 'adminuser@gmail.com');

    const rows = db.prepare('SELECT key, value FROM settings WHERE userEmail = ?').all(email) as Array<{ key: string; value: string }>;
    const result: Record<string, any> = {};
    for (const r of rows) {
      try {
        result[r.key] = JSON.parse(r.value);
      } catch (e) {
        result[r.key] = r.value;
      }
    }

    return NextResponse.json({ data: result });
  } catch (error) {
    console.error('Settings GET error', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || 'adminuser@gmail.com');
    const key = String(body.key);
    const value = JSON.stringify(body.value ?? {});

    const id = uuidv4();
    db.prepare(`INSERT INTO settings (id, userEmail, key, value, updatedAt) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(userEmail, key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`).run(id, email, key, value);

    return NextResponse.json({ message: 'Saved', key, email });
  } catch (error) {
    console.error('Settings POST error', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
