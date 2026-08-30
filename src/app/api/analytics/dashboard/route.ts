import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const totalOrders = query('SELECT count(*) as count FROM orders')[0] as { count: number };
    const totalReturns = query('SELECT count(*) as count FROM returns')[0] as { count: number };
    const fulfilledReturns = query('SELECT count(*) as count FROM returns WHERE status = ?', ['FULFILLED'])[0] as { count: number };
    const refundIdsIssued = query('SELECT count(*) as count FROM returns WHERE status = ? AND refundId IS NOT NULL', ['FULFILLED'])[0] as { count: number };
    const returnRate = totalOrders.count > 0 ? (totalReturns.count / totalOrders.count) * 100 : 0;

    const highRiskProducts = query('SELECT count(*) as count FROM product_risk WHERE riskScore >= 2')[0] as { count: number };

    const mostCommonReason = query(`
      SELECT primaryReason, count(*) as count
      FROM ai_analysis
      GROUP BY primaryReason
      ORDER BY count DESC
      LIMIT 1
    `)[0] as { primaryReason: string; count: number } | undefined;

    const totalAnalysis = query('SELECT count(*) as count FROM ai_analysis')[0] as { count: number };
    const negativeAnalysis = query('SELECT count(*) as count FROM ai_analysis WHERE sentiment = ?', ['NEGATIVE'])[0] as { count: number };
    const negativeSentimentRate = totalAnalysis.count > 0 ? (negativeAnalysis.count / totalAnalysis.count) * 100 : 0;

    // Potentially preventable returns: Those with high confidence and "Poor Quality" or "Wrong Size"
    const preventableReturns = query(`
      SELECT count(*) as count
      FROM ai_analysis
      WHERE primaryReason IN ('Poor Quality', 'Wrong Size', 'Product Not as Described')
      AND confidenceScore > 0.8
    `)[0] as { count: number };

    return NextResponse.json({
      kpis: {
        totalOrders: totalOrders.count,
        totalReturns: totalReturns.count,
        fulfilledReturns: fulfilledReturns.count,
        refundsIssued: refundIdsIssued.count,
        returnRate: `${returnRate.toFixed(2)}%`,
        highRiskProducts: highRiskProducts.count,
        mostCommonReason: mostCommonReason?.primaryReason || 'N/A',
        negativeSentimentRate: `${negativeSentimentRate.toFixed(2)}%`,
        preventableReturns: preventableReturns.count,
      },
      charts: {
        returnTrends: query(`
          SELECT date(returnDate) as date, count(*) as count
          FROM returns
          GROUP BY date
          ORDER BY date ASC
        `),
        reasonDistribution: query(`
          SELECT primaryReason as label, count(*) as value
          FROM ai_analysis
          GROUP BY primaryReason
        `),
        productRanking: query(`
          SELECT p.name as label, pr.returnRate as value
          FROM product_risk pr
          JOIN products p ON pr.productId = p.id
          ORDER BY pr.returnRate DESC
          LIMIT 10
        `),
      },
    });
  } catch (error: any) {
    console.error('Analytics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
