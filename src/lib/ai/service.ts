import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface AIAnalysisResult {
  primaryReason: string;
  secondaryReason: string | null;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  confidenceScore: number;
  keywords: string[];
  explanation: string;
}

const RETURN_REASONS = [
  'Damaged Product',
  'Defective Product',
  'Wrong Product',
  'Wrong Size',
  'Poor Quality',
  'Product Not as Described',
  'Missing Items',
  'Late Delivery',
  'Packaging Issue',
  'Color Difference',
  'Customer Changed Mind',
  'Fit Issue',
  'Other',
];

function fallbackAnalyzeReturn(comment: string): AIAnalysisResult {
  const text = comment.toLowerCase();
  const keywords = Array.from(new Set(comment.toLowerCase().split(/[^a-z]+/).filter(Boolean).slice(0, 6)));

  let primaryReason = 'Other';
  let secondaryReason: string | null = null;

  if (/(damaged|broke|broken|cracked|scratched|arrived damaged|box damaged|tear)/.test(text)) {
    primaryReason = 'Damaged Product';
  } else if (/(battery|not working|stopped working|defective|malfunction|faulty|charging|dead|broken)/.test(text)) {
    primaryReason = 'Defective Product';
  } else if (/(late|arrived late|delay|delivered late|shipping delay|slow delivery)/.test(text)) {
    primaryReason = 'Late Delivery';
  } else if (/(small|smaller|tiny|tight|too small|runs small|size|xs|sizing|fit)/.test(text)) {
    primaryReason = 'Wrong Size';
    secondaryReason = 'Fit Issue';
  } else if (/(different color|color is|shade|too dark|too light|not the same color)/.test(text)) {
    primaryReason = 'Color Difference';
  } else if (/(wrong item|wrong product|different product|not the item|ordered.*but)/.test(text)) {
    primaryReason = 'Wrong Product';
  } else if (/(quality|cheap|poor|low quality|fell apart|frayed|rashes|smells|material)/.test(text)) {
    primaryReason = 'Poor Quality';
  } else if (/(not as described|description|advertised|claimed|looked different|does not match)/.test(text)) {
    primaryReason = 'Product Not as Described';
  } else if (/(missing|missing items|parts missing|item missing|not included)/.test(text)) {
    primaryReason = 'Missing Items';
  } else if (/(packaging|box|wrapped|package|damaged packaging)/.test(text)) {
    primaryReason = 'Packaging Issue';
  } else if (/(fit|comfortable|narrow|wide|heel slips|blisters)/.test(text)) {
    primaryReason = 'Fit Issue';
  }

  const sentiment: AIAnalysisResult['sentiment'] = /(love|great|perfect|good|amazing|excellent|happy)/.test(text)
    ? 'POSITIVE'
    : /(terrible|bad|poor|damaged|broken|rash|blisters|small|late|wrong|defective)/.test(text)
      ? 'NEGATIVE'
      : 'NEUTRAL';

  const confidenceScore = Math.min(0.96, Math.max(0.7, 0.75 + (keywords.length / 20)));

  return {
    primaryReason,
    secondaryReason,
    sentiment,
    confidenceScore: Number(confidenceScore.toFixed(2)),
    keywords: keywords.length > 0 ? keywords : ['return', 'customer', 'issue'],
    explanation: `The comment indicates a recurring ${primaryReason.toLowerCase()} issue based on specific return-related language and customer feedback.`,
  };
}

export async function analyzeReturn(comment: string): Promise<AIAnalysisResult> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return fallbackAnalyzeReturn(comment);
  }

  try {
    const prompt = `
      You are an expert e-commerce return analyst. Analyze the following customer comment and classify the return.

      Customer Comment: "${comment}"

      Available Categories:
      ${RETURN_REASONS.join(', ')}

      Please respond in JSON format with the following structure:
      {
        "primaryReason": "One of the categories",
        "secondaryReason": "Another category or null",
        "sentiment": "POSITIVE" | "NEUTRAL" | "NEGATIVE",
        "confidenceScore": number (0.0 to 1.0),
        "keywords": ["keyword1", "keyword2"],
        "explanation": "Explain why you chose this classification based on the comment text"
      }
    `;

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20240620',
      max_tokens: 1000,
      temperature: 0,
      system: 'You are a helpful assistant that outputs only valid JSON.',
      messages: [{ role: 'user', content: prompt }],
    });

    const content = response.content[0];
    if (typeof content !== 'string') {
      throw new Error('Invalid response from AI');
    }

    return JSON.parse(content);
  } catch (error) {
    console.warn('Falling back to heuristic return analysis:', error);
    return fallbackAnalyzeReturn(comment);
  }
}

export async function generateRecommendation(productName: string, pattern: string, riskScore: number): Promise<{ recommendation: string; priority: string }> {
  if (!process.env.ANTHROPIC_API_KEY) {
    const priority = riskScore >= 2 ? 'HIGH' : riskScore === 1 ? 'MEDIUM' : 'LOW';
    const recommendation = `Review the product issue pattern for ${productName} and tighten controls around the root cause in ${pattern.toLowerCase()}.`;
    return { recommendation, priority };
  }

  try {
    const prompt = `
      Product: ${productName}
      Detected Pattern: ${pattern}
      Risk Score: ${riskScore}/3

      Provide a specific, actionable business recommendation to reduce these returns.
      Include the expected impact and priority (LOW, MEDIUM, HIGH).

      Respond in JSON:
      {
        "recommendation": "Specific action",
        "priority": "LOW" | "MEDIUM" | "HIGH"
      }
    `;

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20240620',
      max_tokens: 500,
      temperature: 0.7,
      system: 'You are a business strategy expert for e-commerce.',
      messages: [{ role: 'user', content: prompt }],
    });

    const content = response.content[0];
    if (typeof content !== 'string') {
      throw new Error('Invalid response from AI');
    }

    return JSON.parse(content);
  } catch (error) {
    console.warn('Falling back to heuristic recommendation generation:', error);
    const priority = riskScore >= 2 ? 'HIGH' : riskScore === 1 ? 'MEDIUM' : 'LOW';
    const recommendation = `Review the product issue pattern for ${productName} and tighten controls around the root cause in ${pattern.toLowerCase()}.`;
    return { recommendation, priority };
  }
}
