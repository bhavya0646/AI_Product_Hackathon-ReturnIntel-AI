import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { analyzeReturn } from '@/lib/ai/service';
import { v4 as uuidv4 } from 'uuid';

export async function POST() {
  try {
    const pendingReturns = db.prepare('SELECT * FROM returns WHERE status = ? LIMIT 50').all(['PENDING']) as any[];

    if (pendingReturns.length === 0) {
      return NextResponse.json({ message: 'No pending returns to process' });
    }

    let processedCount = 0;

    for (const ret of pendingReturns) {
      try {
        const analysis = await analyzeReturn(ret.customerComment);

        db.transaction(() => {
          // Store AI Analysis
          db.prepare(`
            INSERT INTO ai_analysis (id, returnId, primaryReason, secondaryReason, sentiment, confidenceScore, keywords, explanation)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            uuidv4(),
            ret.id,
            analysis.primaryReason,
            analysis.secondaryReason,
            analysis.sentiment,
            analysis.confidenceScore,
            JSON.stringify(analysis.keywords),
            analysis.explanation
          );

          // Update return status
          db.prepare('UPDATE returns SET status = ? WHERE id = ?').run('PROCESSED', ret.id);
        })();

        processedCount++;
      } catch (err) {
        console.error(`Error analyzing return ${ret.id}:`, err);
        // Mark as failed or keep pending for retry
      }
    }

    return NextResponse.json({
      message: `Processed ${processedCount} returns successfully`,
    });

  } catch (error: any) {
    console.error('Analysis trigger error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
