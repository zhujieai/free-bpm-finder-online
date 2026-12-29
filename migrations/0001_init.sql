-- The site's own D1 tables (bound as DB). The backend contract declares three
-- stores: sign-in sessions, the platform's subscription state, and the contact
-- inbox. A fourth tiny table counts contact submissions per IP per hour so the
-- form's rate limit is a real D1 count, not a promise.

CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY,
  user_ref TEXT,
  email TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_ref);

CREATE TABLE IF NOT EXISTS subscription_state (
  user_ref TEXT PRIMARY KEY,
  tier TEXT,
  period TEXT,
  status TEXT,
  provider TEXT,
  order_id TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  path TEXT,
  ip_hash TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_created ON shipsite_contact_messages(created_at);

CREATE TABLE IF NOT EXISTS shipsite_contact_rate (
  ip_hash TEXT NOT NULL,
  hour_bucket INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, hour_bucket)
);
