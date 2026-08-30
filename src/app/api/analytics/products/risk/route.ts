import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

type ProductRiskRow = {
  id: string;
  productId: string;
  riskScore: number;
  returnRate: number;
  severityIndex: number;
  volume: number;
  lastUpdated: string | null;
  name: string;
  category: string;
  sku: string;
  mostCommonReason: string | null;
  returnCount?: number;
  recommendationId?: string;
};

function getRecommendedAction(reason: string): string {
  const normalized = reason.toLowerCase();

  if (normalized.includes('size') || normalized.includes('fit')) {
    return 'Review the product size chart and add detailed measurement guidance with a runs-small warning on the product page.';
  }

  if (normalized.includes('damage') || normalized.includes('packaging')) {
    return 'Inspect packaging quality and add protective packaging upgrades before the item is shipped.';
  }

  if (normalized.includes('described') || normalized.includes('quality')) {
    return 'Refresh product images and copy to match the real customer experience more accurately.';
  }

  if (normalized.includes('delivery') || normalized.includes('late')) {
    return 'Review fulfillment SLAs and partner shipping performance for this category.';
  }

  if (normalized.includes('defect') || normalized.includes('product')) {
    return 'Audit the supplier quality check process and tighten inspection thresholds for incoming inventory.';
  }

  return 'Monitor the issue trend closely and run a focused post-purchase review with the merchandising and fulfilment teams.';
}

export async function GET() {
  try {
    const risks = query(`
      SELECT
        pr.*, p.name, p.category, p.sku,
        (
          SELECT a.primaryReason
          FROM ai_analysis a
          JOIN returns r ON r.id = a.returnId
          WHERE r.productId = p.id
          GROUP BY a.primaryReason
          ORDER BY COUNT(*) DESC, a.primaryReason
          LIMIT 1
        ) AS mostCommonReason,
        (
          SELECT COUNT(*)
          FROM returns r
          WHERE r.productId = p.id
        ) AS returnCount,
        (
          SELECT id
          FROM recommendations
          WHERE productId = p.id AND status = 'OPEN'
          ORDER BY createdAt DESC, id
          LIMIT 1
        ) AS recommendationId
      FROM product_risk pr
      JOIN products p ON pr.productId = p.id
      ORDER BY pr.riskScore DESC, pr.returnRate DESC
    `) as ProductRiskRow[];

    const normalized = risks.map((item) => {
      const topReason = item.mostCommonReason || 'Mixed issues';
      const patternSummary = `${topReason} is the leading reason behind ${item.name} returns, with recurring customer complaints in the ${item.category} category.`;

      return {
        ...item,
        volume: item.returnCount ?? item.volume,
        patternSummary,
        recommendedAction: getRecommendedAction(topReason),
        topReason,
      };
    });

    return NextResponse.json(normalized);
  } catch (error: unknown) {
    console.error('Risk analytics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
