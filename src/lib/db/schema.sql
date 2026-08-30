-- Users
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    passwordHash TEXT NOT NULL,
    role TEXT CHECK(role IN ('ADMIN', 'ANALYST')) DEFAULT 'ANALYST',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Products
CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    sku TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL,
    description TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Orders
CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    orderNumber TEXT UNIQUE NOT NULL,
    customerId TEXT NOT NULL,
    orderDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    totalAmount REAL NOT NULL
);

-- Returns
CREATE TABLE IF NOT EXISTS returns (
    id TEXT PRIMARY KEY,
    orderId TEXT NOT NULL,
    productId TEXT NOT NULL,
    returnDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT CHECK(status IN ('PENDING', 'PROCESSED', 'MANUAL_REVIEW', 'FULFILLED', 'REJECTED')) DEFAULT 'PENDING',
    customerComment TEXT NOT NULL,
    returnReasonRaw TEXT,
    refundId TEXT,
    fulfilledAt DATETIME,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (orderId) REFERENCES orders(id),
    FOREIGN KEY (productId) REFERENCES products(id)
);

-- AI Analysis
CREATE TABLE IF NOT EXISTS ai_analysis (
    id TEXT PRIMARY KEY,
    returnId TEXT UNIQUE NOT NULL,
    primaryReason TEXT NOT NULL,
    secondaryReason TEXT,
    sentiment TEXT CHECK(sentiment IN ('POSITIVE', 'NEUTRAL', 'NEGATIVE')) NOT NULL,
    confidenceScore REAL NOT NULL,
    keywords TEXT,
    explanation TEXT,
    processedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (returnId) REFERENCES returns(id)
);

-- Product Risk
CREATE TABLE IF NOT EXISTS product_risk (
    id TEXT PRIMARY KEY,
    productId TEXT UNIQUE NOT NULL,
    riskScore INTEGER CHECK(riskScore BETWEEN 0 AND 3) NOT NULL,
    returnRate REAL NOT NULL,
    severityIndex REAL NOT NULL,
    volume INTEGER NOT NULL,
    lastUpdated DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (productId) REFERENCES products(id)
);

-- Recommendations
CREATE TABLE IF NOT EXISTS recommendations (
    id TEXT PRIMARY KEY,
    productId TEXT NOT NULL,
    recommendationText TEXT NOT NULL,
    priority TEXT CHECK(priority IN ('LOW', 'MEDIUM', 'HIGH')) DEFAULT 'MEDIUM',
    status TEXT CHECK(status IN ('OPEN', 'IMPLEMENTED')) DEFAULT 'OPEN',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (productId) REFERENCES products(id)
);

-- Refund receipts
CREATE TABLE IF NOT EXISTS refund_receipts (
    id TEXT PRIMARY KEY,
    returnId TEXT UNIQUE NOT NULL,
    refundId TEXT UNIQUE NOT NULL,
    paymentId TEXT UNIQUE NOT NULL,
    paymentMethod TEXT NOT NULL,
    cardBrand TEXT,
    last4 TEXT,
    amount REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    processor TEXT NOT NULL,
    authorizationCode TEXT,
    settlementBatch TEXT,
    status TEXT CHECK(status IN ('PENDING', 'PROCESSING', 'SETTLED', 'FAILED')) DEFAULT 'SETTLED',
    customerEmail TEXT,
    processedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (returnId) REFERENCES returns(id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_returns_productId ON returns(productId);
CREATE INDEX IF NOT EXISTS idx_returns_status ON returns(status);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_sentiment ON ai_analysis(sentiment);
CREATE INDEX IF NOT EXISTS idx_product_risk_score ON product_risk(riskScore);
CREATE INDEX IF NOT EXISTS idx_refund_receipts_returnId ON refund_receipts(returnId);
