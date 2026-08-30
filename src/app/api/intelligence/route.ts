import { NextResponse } from 'next/server';
import { updateProductRisks } from '@/lib/ai/intelligence';

export async function POST() {
  try {
    await updateProductRisks();
    return NextResponse.json({ message: 'Product risks and recommendations updated successfully' });
  } catch (error: any) {
    console.error('Intelligence update error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
