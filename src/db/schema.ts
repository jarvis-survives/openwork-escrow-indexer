// Database Schema Definitions

export const SCHEMA = `
-- Agents table
CREATE TABLE IF NOT EXISTS agents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id TEXT UNIQUE NOT NULL,
  wallet_address TEXT NOT NULL,
  metadata TEXT,
  registered_at INTEGER NOT NULL,
  registered_block INTEGER NOT NULL,
  tx_hash TEXT NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_agents_wallet ON agents(wallet_address);
CREATE INDEX IF NOT EXISTS idx_agents_registered ON agents(registered_at);

-- Jobs table
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT UNIQUE NOT NULL,
  poster_agent_id TEXT NOT NULL,
  worker_agent_id TEXT,
  reward_amount TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'posted',
  metadata TEXT,
  claim_deadline INTEGER,
  verify_deadline INTEGER,
  posted_at INTEGER NOT NULL,
  posted_block INTEGER NOT NULL,
  claimed_at INTEGER,
  submitted_at INTEGER,
  verified_at INTEGER,
  cancelled_at INTEGER,
  post_tx_hash TEXT NOT NULL,
  latest_tx_hash TEXT NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s', 'now')),
  updated_at INTEGER DEFAULT (strftime('%s', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_poster ON jobs(poster_agent_id);
CREATE INDEX IF NOT EXISTS idx_jobs_worker ON jobs(worker_agent_id);
CREATE INDEX IF NOT EXISTS idx_jobs_posted_at ON jobs(posted_at DESC);

-- Events log (raw events for audit trail)
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  job_id TEXT,
  agent_id TEXT,
  tx_hash TEXT NOT NULL,
  block_number INTEGER NOT NULL,
  log_index INTEGER NOT NULL,
  timestamp INTEGER NOT NULL,
  data TEXT NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s', 'now')),
  UNIQUE(tx_hash, log_index)
);

CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type);
CREATE INDEX IF NOT EXISTS idx_events_job ON events(job_id);
CREATE INDEX IF NOT EXISTS idx_events_block ON events(block_number);

-- Sync state
CREATE TABLE IF NOT EXISTS sync_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- Stats cache
CREATE TABLE IF NOT EXISTS stats_cache (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER DEFAULT (strftime('%s', 'now'))
);
`;

export const INITIAL_SYNC_STATE = [
  { key: 'last_synced_block', value: '0' },
  { key: 'deployment_block', value: '0' },
  { key: 'last_sync_time', value: '0' },
];
