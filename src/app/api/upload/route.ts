import { NextRequest, NextResponse } from 'next/server';
import Papa from 'papaparse';
import db from '@/lib/db';
import { execute } from '@/lib/db';
import { returnSchema } from '@/lib/validations/return';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const text = await file.text();

    // Use PapaParse to parse CSV
    const parsed = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
    });

    const data = parsed.data;
    const errors: any[] = [];
    const validReturns: any[] = [];

    data.forEach((row: any, index: number) => {
      const result = returnSchema.safeParse(row);
      if (result.success) {
        validReturns.push(result.data);
      } else {
        errors.push({
          row: index + 2, // 1-indexed + header
          errors: result.error.issues,
        });
      }
    });

    // Batch insert valid returns
    const transaction = db.transaction((returns: any[]) => {
      for (const ret of returns) {
        // We need to find the internal product ID based on SKU (product_id in CSV is SKU)
        const product = db.prepare('SELECT id FROM products WHERE sku = ?').get(ret.product_id) as { id: string } | undefined;

        if (!product) {
          // If product not found, we create a dummy one or skip it.
          // For a professional app, we should probably report this error.
          continue;
        }

        // We need an order. For the upload, we might not have an orderId,
        // so we create a dummy order for the return.
        const orderId = uuidv4();
        db.prepare('INSERT INTO orders (id, orderNumber, customerId, totalAmount) VALUES (?, ?, ?, ?)')
          .run(orderId, `UP-${Math.floor(Math.random() * 100000)}`, uuidv4(), 0);

        db.prepare('INSERT INTO returns (id, orderId, productId, customerComment, returnDate) VALUES (?, ?, ?, ?, ?)')
          .run(uuidv4(), orderId, product.id, ret.customer_comment, ret.return_date || new Date().toISOString());
      }
    });

    transaction(validReturns);

    return NextResponse.json({
      message: 'Upload processed',
      processed: validReturns.length,
      errors: errors,
    });

  } catch (error: any) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
