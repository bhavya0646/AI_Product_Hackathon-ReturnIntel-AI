import db from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

async function seed() {
  console.log('Seeding database...');

  // Clear existing data
  db.exec(`
    DELETE FROM recommendations;
    DELETE FROM product_risk;
    DELETE FROM ai_analysis;
    DELETE FROM returns;
    DELETE FROM orders;
    DELETE FROM products;
    DELETE FROM users;
  `);

  const categories = ['Apparel', 'Electronics', 'Home', 'Beauty', 'Shoes'];
  const products = [
    { sku: 'APP-DRS-001', name: 'Summer Silk Dress', category: 'Apparel', price: 89.99, description: 'A light and elegant silk dress for summer.' },
    { sku: 'ELE-HDP-002', name: 'NoiseCancel Pro', category: 'Electronics', price: 299.99, description: 'Professional noise-canceling headphones.' },
    { sku: 'HOM-WTR-003', name: 'Eco-Friendly Water Bottle', category: 'Home', price: 25.00, description: 'Sustainable stainless steel bottle.' },
    { sku: 'SHO-HEL-004', name: 'Velvet Night Heels', category: 'Shoes', price: 120.00, description: 'Elegant velvet heels for evening wear.' },
    { sku: 'BTY-SRM-005', name: 'Glow Serum', category: 'Beauty', price: 45.00, description: 'Advanced brightening serum for all skin types.' },
  ];

  const productIds: Record<string, string> = {};

  for (const p of products) {
    const id = uuidv4();
    db.prepare('INSERT INTO products (id, sku, name, category, price, description) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, p.sku, p.name, p.category, p.price, p.description);
    productIds[p.sku] = id;
  }

  // Generate Orders & Returns
  const comments: Record<string, string[]> = {
    'APP-DRS-001': [
      'Too small, fits like an XS',
      'Size is much smaller than expected',
      'Beautiful dress but the waist is too tight',
      'Sizing is off, ordered M but it is tiny',
      'Love the fabric but it does not fit me at all',
    ],
    'ELE-HDP-002': [
      'Battery dies after 2 hours',
      'Right earbud stopped working after a week',
      'Charging port is loose',
      'Poor battery life compared to description',
      'The noise canceling is not working as advertised',
    ],
    'HOM-WTR-003': [
      'Perfect!',
      'Leaked slightly after a month',
      'Great bottle',
    ],
    'SHO-HEL-004': [
      'Terribly uncomfortable',
      'Blisters after 10 minutes of wearing',
      'Fit is weird, heel slips',
      'Too narrow in the toe',
    ],
    'BTY-SRM-005': [
      'Gave me a rash',
      'Not as brightening as claimed',
      'Smells weird',
      'Skin reacted poorly to this serum',
    ],
  };

  // Create dummy orders and returns
  for (const sku in comments) {
    const productId = productIds[sku];
    const productComments = comments[sku];

    // Create a few returns for each product
    productComments.forEach((comment: string) => {
      const returnId = uuidv4();
      const orderId = uuidv4();

      // Create Order
      db.prepare('INSERT INTO orders (id, orderNumber, customerId, totalAmount) VALUES (?, ?, ?, ?)')
        .run(orderId, `ORD-${Math.floor(Math.random() * 100000)}`, uuidv4(), 100.00);

      // Create Return
      db.prepare('INSERT INTO returns (id, orderId, productId, customerComment) VALUES (?, ?, ?, ?)')
        .run(returnId, orderId, productId, comment);

      // Create initial AI Analysis (Mocking the AI part for the seed)
      let primaryReason = 'Other';
      let sentiment = 'NEUTRAL';

      if (sku === 'APP-DRS-001') { primaryReason = 'Wrong Size'; sentiment = 'NEGATIVE'; }
      else if (sku === 'ELE-HDP-002') { primaryReason = 'Defective Product'; sentiment = 'NEGATIVE'; }
      else if (sku === 'SHO-HEL-004') { primaryReason = 'Fit Issue'; sentiment = 'NEGATIVE'; }
      else if (sku === 'BTY-SRM-005') { primaryReason = 'Poor Quality'; sentiment = 'NEGATIVE'; }
      else { primaryReason = 'Customer Changed Mind'; sentiment = 'NEUTRAL'; }

      db.prepare('INSERT INTO ai_analysis (id, returnId, primaryReason, sentiment, confidenceScore, keywords, explanation) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(uuidv4(), returnId, primaryReason, sentiment, 0.95, 'size,fit,quality', 'AI detected this based on keywords in the comment.');
    });
  }

  // Calculate and Insert Product Risk
  for (const sku in productIds) {
    const productId = productIds[sku];
    const row = db.prepare('SELECT count(*) as count FROM returns WHERE productId = ?').get(productId) as { count: number } | undefined;
    const returnCount = row?.count ?? 0;
    const returnRate = returnCount / 10.0; // Assuming 10 orders per product for simplicity
    const riskScore = returnRate > 0.4 ? 3 : returnRate > 0.2 ? 2 : returnRate > 0.1 ? 1 : 0;

    db.prepare('INSERT INTO product_risk (id, productId, riskScore, returnRate, severityIndex, volume) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), productId, riskScore, returnRate, 0.5, returnCount);
  }

  console.log('Database seeded successfully!');
}

seed().catch(console.error);
