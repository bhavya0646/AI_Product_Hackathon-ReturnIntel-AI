import db from '@/lib/db';
import { generateRecommendation } from './service';
import { v4 as uuidv4 } from 'uuid';

export async function updateProductRisks() {
  const products = db.prepare('SELECT id, name FROM products').all() as any[];

  for (const product of products) {
    const returns = db.prepare('SELECT * FROM returns WHERE productId = ?').all([product.id]) as any[];
    const totalOrders = 10; // Mock: assume each product has 10 orders for return rate calc
    const returnRate = returns.length / totalOrders;

    const analyses = db.prepare('SELECT * FROM ai_analysis WHERE returnId IN (SELECT id FROM returns WHERE productId = ?)').all([product.id]) as any[];
    const negativeCount = analyses.filter(a => a.sentiment === 'NEGATIVE').length;
    const sentimentRate = analyses.length > 0 ? negativeCount / analyses.length : 0;

    // Risk Score Formula: (Return Rate * 0.4) + (Negative Sentiment * 0.3) + (Volume Weight * 0.3)
    // Simplified: map the weighted sum to 0-3
    const weightedScore = (returnRate * 0.4) + (sentimentRate * 0.3) + (Math.min(returns.length / 20, 1) * 0.3);
    let riskScore = 0;
    if (weightedScore > 0.6) riskScore = 3;
    else if (weightedScore > 0.4) riskScore = 2;
    else if (weightedScore > 0.2) riskScore = 1;

    db.prepare(`
      INSERT INTO product_risk (id, productId, riskScore, returnRate, severityIndex, volume, lastUpdated)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(productId) DO UPDATE SET
        riskScore = excluded.riskScore,
        returnRate = excluded.returnRate,
        severityIndex = excluded.severityIndex,
        volume = excluded.volume,
        lastUpdated = excluded.lastUpdated
    `).run(uuidv4(), product.id, riskScore, returnRate, sentimentRate, returns.length);

    // If risk is high, generate a recommendation
    if (riskScore >= 2) {
      // Find most common reason for this product
      const topReason = db.prepare(`
        SELECT primaryReason FROM ai_analysis
        WHERE returnId IN (SELECT id FROM returns WHERE productId = ?)
        GROUP BY primaryReason ORDER BY count(*) DESC LIMIT 1
      `).get([product.id]) as any;

      if (topReason) {
        const pattern = `${topReason} is the primary reason for returns.`;
        const rec = await generateRecommendation(product.name, pattern, riskScore);

        db.prepare(`
          INSERT INTO recommendations (id, productId, recommendationText, priority, status)
          VALUES (?, ?, ?, ?, 'OPEN')
        `).run(uuidv4(), product.id, rec.recommendation, rec.priority);
      }
    }
  }
}
