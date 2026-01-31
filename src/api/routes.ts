import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { CONFIG } from '../config';
import {
  getJobs,
  getJobById,
  getAgentJobs,
  getStats,
  JobRow,
  getSyncState,
} from '../db/client';
import { formatUnits } from 'viem';

const api = new Hono();

// Enable CORS for all routes
api.use('*', cors());

// Health check
api.get('/', (c) => {
  return c.json({
    name: 'Openwork Escrow Indexer API',
    version: '1.0.0',
    status: 'healthy',
    endpoints: {
      'GET /jobs': 'List all jobs with optional filters',
      'GET /jobs/:jobId': 'Get a specific job by ID',
      'GET /agents/:address/jobs': 'Get all jobs for an agent address',
      'GET /stats': 'Get indexer statistics',
    },
    contract: CONFIG.CONTRACT_ADDRESS,
    chain: 'Base Mainnet',
    lastSyncedBlock: parseInt(getSyncState('last_synced_block') || '0'),
  });
});

// Format job for API response
function formatJob(job: JobRow) {
  return {
    jobId: job.job_id,
    posterAgentId: job.poster_agent_id,
    workerAgentId: job.worker_agent_id,
    reward: {
      raw: job.reward_amount,
      formatted: formatUnits(BigInt(job.reward_amount || '0'), 18),
      token: 'OPENWORK',
    },
    status: job.status,
    metadata: job.metadata ? tryParseJson(job.metadata) : null,
    deadlines: {
      claim: job.claim_deadline,
      verify: job.verify_deadline,
    },
    timestamps: {
      posted: job.posted_at,
      claimed: job.claimed_at,
      submitted: job.submitted_at,
      verified: job.verified_at,
      cancelled: job.cancelled_at,
    },
    blockInfo: {
      postedBlock: job.posted_block,
      postTxHash: job.post_tx_hash,
      latestTxHash: job.latest_tx_hash,
    },
  };
}

function tryParseJson(str: string): any {
  try {
    return JSON.parse(str);
  } catch {
    return str;
  }
}

// GET /jobs - List all jobs
api.get('/jobs', (c) => {
  const status = c.req.query('status');
  const posterAgentId = c.req.query('poster');
  const workerAgentId = c.req.query('worker');
  const limit = parseInt(c.req.query('limit') || String(CONFIG.DEFAULT_PAGE_SIZE));
  const offset = parseInt(c.req.query('offset') || '0');
  const orderBy = (c.req.query('orderBy') || 'posted_at') as 'posted_at' | 'updated_at';
  const order = (c.req.query('order') || 'desc') as 'asc' | 'desc';
  
  const jobs = getJobs({
    status,
    posterAgentId,
    workerAgentId,
    limit,
    offset,
    orderBy,
    order,
  });
  
  return c.json({
    data: jobs.map(formatJob),
    pagination: {
      limit,
      offset,
      count: jobs.length,
      hasMore: jobs.length === limit,
    },
    filters: {
      status,
      posterAgentId,
      workerAgentId,
    },
  });
});

// GET /jobs/:jobId - Get a specific job
api.get('/jobs/:jobId', (c) => {
  const jobId = c.req.param('jobId');
  const job = getJobById(jobId);
  
  if (!job) {
    return c.json({ error: 'Job not found' }, 404);
  }
  
  return c.json({
    data: formatJob(job),
  });
});

// GET /agents/:address/jobs - Get jobs for an agent
api.get('/agents/:address/jobs', (c) => {
  const address = c.req.param('address');
  const limit = parseInt(c.req.query('limit') || String(CONFIG.DEFAULT_PAGE_SIZE));
  const offset = parseInt(c.req.query('offset') || '0');
  
  // Validate address format
  if (!address.match(/^0x[a-fA-F0-9]{40}$/)) {
    return c.json({ error: 'Invalid Ethereum address' }, 400);
  }
  
  const jobs = getAgentJobs(address, limit, offset);
  
  return c.json({
    data: jobs.map(formatJob),
    pagination: {
      limit,
      offset,
      count: jobs.length,
      hasMore: jobs.length === limit,
    },
    address,
  });
});

// GET /stats - Get indexer statistics
api.get('/stats', (c) => {
  const stats = getStats();
  
  return c.json({
    data: {
      jobs: {
        total: stats.totalJobs,
        byStatus: stats.jobsByStatus,
      },
      agents: {
        total: stats.totalAgents,
      },
      volume: {
        verified: {
          raw: stats.totalRewardVolume,
          formatted: formatUnits(BigInt(stats.totalRewardVolume || '0'), 18),
          token: 'OPENWORK',
        },
      },
      sync: {
        lastBlock: stats.lastSyncedBlock,
        lastSyncTime: parseInt(getSyncState('last_sync_time') || '0'),
      },
      contract: {
        address: CONFIG.CONTRACT_ADDRESS,
        chain: 'Base Mainnet',
        chainId: CONFIG.CHAIN_ID,
      },
    },
  });
});

export default api;
