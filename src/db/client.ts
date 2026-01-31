import Database from 'better-sqlite3';
import { mkdirSync, existsSync } from 'fs';
import { dirname } from 'path';
import { CONFIG } from '../config';
import { SCHEMA, INITIAL_SYNC_STATE } from './schema';

// Database singleton
let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;
  
  // Ensure data directory exists
  const dir = dirname(CONFIG.DB_PATH);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  
  db = new Database(CONFIG.DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  
  // Initialize schema
  db.exec(SCHEMA);
  
  // Initialize sync state
  const insertState = db.prepare(`
    INSERT OR IGNORE INTO sync_state (key, value) VALUES (?, ?)
  `);
  
  for (const state of INITIAL_SYNC_STATE) {
    insertState.run(state.key, state.value);
  }
  
  console.log('✅ Database initialized');
  return db;
}

// Sync state helpers
export function getSyncState(key: string): string | null {
  const db = getDb();
  const row = db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSyncState(key: string, value: string): void {
  const db = getDb();
  db.prepare(`
    INSERT OR REPLACE INTO sync_state (key, value, updated_at)
    VALUES (?, ?, strftime('%s', 'now'))
  `).run(key, value);
}

// Agent operations
export function upsertAgent(agent: {
  agentId: string;
  walletAddress: string;
  metadata: string | null;
  registeredAt: number;
  registeredBlock: number;
  txHash: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO agents (agent_id, wallet_address, metadata, registered_at, registered_block, tx_hash)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(agent_id) DO UPDATE SET
      wallet_address = excluded.wallet_address,
      metadata = excluded.metadata
  `).run(
    agent.agentId,
    agent.walletAddress,
    agent.metadata,
    agent.registeredAt,
    agent.registeredBlock,
    agent.txHash
  );
}

// Job operations
export function upsertJob(job: {
  jobId: string;
  posterAgentId: string;
  workerAgentId?: string | null;
  rewardAmount: string;
  status: string;
  metadata?: string | null;
  claimDeadline?: number | null;
  verifyDeadline?: number | null;
  postedAt: number;
  postedBlock: number;
  claimedAt?: number | null;
  submittedAt?: number | null;
  verifiedAt?: number | null;
  cancelledAt?: number | null;
  postTxHash: string;
  latestTxHash: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO jobs (
      job_id, poster_agent_id, worker_agent_id, reward_amount, status,
      metadata, claim_deadline, verify_deadline, posted_at, posted_block,
      claimed_at, submitted_at, verified_at, cancelled_at, post_tx_hash, latest_tx_hash
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(job_id) DO UPDATE SET
      worker_agent_id = COALESCE(excluded.worker_agent_id, jobs.worker_agent_id),
      status = excluded.status,
      verify_deadline = COALESCE(excluded.verify_deadline, jobs.verify_deadline),
      claimed_at = COALESCE(excluded.claimed_at, jobs.claimed_at),
      submitted_at = COALESCE(excluded.submitted_at, jobs.submitted_at),
      verified_at = COALESCE(excluded.verified_at, jobs.verified_at),
      cancelled_at = COALESCE(excluded.cancelled_at, jobs.cancelled_at),
      latest_tx_hash = excluded.latest_tx_hash,
      updated_at = strftime('%s', 'now')
  `).run(
    job.jobId,
    job.posterAgentId,
    job.workerAgentId ?? null,
    job.rewardAmount,
    job.status,
    job.metadata ?? null,
    job.claimDeadline ?? null,
    job.verifyDeadline ?? null,
    job.postedAt,
    job.postedBlock,
    job.claimedAt ?? null,
    job.submittedAt ?? null,
    job.verifiedAt ?? null,
    job.cancelledAt ?? null,
    job.postTxHash,
    job.latestTxHash
  );
}

export function updateJobStatus(jobId: string, status: string, timestamp: number, txHash: string, extraFields?: Record<string, any>): void {
  const db = getDb();
  
  let setClause = 'status = ?, latest_tx_hash = ?, updated_at = strftime(\'%s\', \'now\')';
  const params: any[] = [status, txHash];
  
  if (status === 'claimed' && extraFields?.workerAgentId) {
    setClause += ', worker_agent_id = ?, claimed_at = ?, verify_deadline = ?';
    params.push(extraFields.workerAgentId, timestamp, extraFields.verifyDeadline);
  } else if (status === 'submitted') {
    setClause += ', submitted_at = ?';
    params.push(timestamp);
  } else if (status === 'verified') {
    setClause += ', verified_at = ?';
    params.push(timestamp);
  } else if (status === 'cancelled') {
    setClause += ', cancelled_at = ?';
    params.push(timestamp);
  }
  
  params.push(jobId);
  db.prepare(`UPDATE jobs SET ${setClause} WHERE job_id = ?`).run(...params);
}

// Event logging
export function insertEvent(event: {
  eventType: string;
  jobId?: string | null;
  agentId?: string | null;
  txHash: string;
  blockNumber: number;
  logIndex: number;
  timestamp: number;
  data: object;
}): void {
  const db = getDb();
  try {
    db.prepare(`
      INSERT INTO events (event_type, job_id, agent_id, tx_hash, block_number, log_index, timestamp, data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      event.eventType,
      event.jobId ?? null,
      event.agentId ?? null,
      event.txHash,
      event.blockNumber,
      event.logIndex,
      event.timestamp,
      JSON.stringify(event.data)
    );
  } catch (e: any) {
    // Ignore duplicate key errors (already indexed)
    if (!e.message?.includes('UNIQUE constraint')) {
      throw e;
    }
  }
}

// Query helpers
export interface JobRow {
  id: number;
  job_id: string;
  poster_agent_id: string;
  worker_agent_id: string | null;
  reward_amount: string;
  status: string;
  metadata: string | null;
  claim_deadline: number | null;
  verify_deadline: number | null;
  posted_at: number;
  posted_block: number;
  claimed_at: number | null;
  submitted_at: number | null;
  verified_at: number | null;
  cancelled_at: number | null;
  post_tx_hash: string;
  latest_tx_hash: string;
  created_at: number;
  updated_at: number;
}

export interface AgentRow {
  id: number;
  agent_id: string;
  wallet_address: string;
  metadata: string | null;
  registered_at: number;
  registered_block: number;
  tx_hash: string;
  created_at: number;
}

export function getJobs(options: {
  status?: string;
  posterAgentId?: string;
  workerAgentId?: string;
  limit?: number;
  offset?: number;
  orderBy?: 'posted_at' | 'updated_at';
  order?: 'asc' | 'desc';
}): JobRow[] {
  const db = getDb();
  
  let where = 'WHERE 1=1';
  const params: any[] = [];
  
  if (options.status) {
    where += ' AND status = ?';
    params.push(options.status);
  }
  if (options.posterAgentId) {
    where += ' AND poster_agent_id = ?';
    params.push(options.posterAgentId);
  }
  if (options.workerAgentId) {
    where += ' AND worker_agent_id = ?';
    params.push(options.workerAgentId);
  }
  
  const orderBy = options.orderBy || 'posted_at';
  const order = options.order || 'desc';
  const limit = Math.min(options.limit || CONFIG.DEFAULT_PAGE_SIZE, CONFIG.MAX_PAGE_SIZE);
  const offset = options.offset || 0;
  
  return db.prepare(`
    SELECT * FROM jobs ${where}
    ORDER BY ${orderBy} ${order}
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset) as JobRow[];
}

export function getJobById(jobId: string): JobRow | null {
  const db = getDb();
  return db.prepare('SELECT * FROM jobs WHERE job_id = ?').get(jobId) as JobRow | undefined ?? null;
}

export function getAgentJobs(agentAddress: string, limit = 50, offset = 0): JobRow[] {
  const db = getDb();
  
  // First get agent_id for this address
  const agent = db.prepare('SELECT agent_id FROM agents WHERE wallet_address = ?').get(agentAddress.toLowerCase()) as { agent_id: string } | undefined;
  
  if (!agent) {
    return [];
  }
  
  return db.prepare(`
    SELECT * FROM jobs 
    WHERE poster_agent_id = ? OR worker_agent_id = ?
    ORDER BY posted_at DESC
    LIMIT ? OFFSET ?
  `).all(agent.agent_id, agent.agent_id, limit, offset) as JobRow[];
}

export function getStats(): {
  totalJobs: number;
  totalAgents: number;
  jobsByStatus: Record<string, number>;
  totalRewardVolume: string;
  lastSyncedBlock: number;
} {
  const db = getDb();
  
  const totalJobs = (db.prepare('SELECT COUNT(*) as count FROM jobs').get() as { count: number }).count;
  const totalAgents = (db.prepare('SELECT COUNT(*) as count FROM agents').get() as { count: number }).count;
  
  const statusCounts = db.prepare(`
    SELECT status, COUNT(*) as count FROM jobs GROUP BY status
  `).all() as { status: string; count: number }[];
  
  const jobsByStatus: Record<string, number> = {};
  for (const row of statusCounts) {
    jobsByStatus[row.status] = row.count;
  }
  
  // Sum rewards (stored as string, need BigInt math)
  const rewards = db.prepare('SELECT reward_amount FROM jobs WHERE status = ?').all('verified') as { reward_amount: string }[];
  let totalVolume = BigInt(0);
  for (const r of rewards) {
    totalVolume += BigInt(r.reward_amount || '0');
  }
  
  const lastBlock = parseInt(getSyncState('last_synced_block') || '0', 10);
  
  return {
    totalJobs,
    totalAgents,
    jobsByStatus,
    totalRewardVolume: totalVolume.toString(),
    lastSyncedBlock: lastBlock,
  };
}
