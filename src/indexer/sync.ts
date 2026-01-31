import { createPublicClient, http, type Log, decodeEventLog, formatUnits } from 'viem';
import { base } from 'viem/chains';
import { CONFIG } from '../config.js';
import { ESCROW_ABI, VERIFIED_EVENT_TOPICS, type EventName } from './abi.js';
import {
  getDb,
  getSyncState,
  setSyncState,
  upsertAgent,
  upsertJob,
  updateJobStatus,
  insertEvent,
} from '../db/client.js';

// Create viem client with fallback
export const client = createPublicClient({
  chain: base,
  transport: http(CONFIG.RPC_URL, {
    retryCount: 3,
    retryDelay: 1000,
    timeout: 30_000,
  }),
});

// Backup client
const backupClient = createPublicClient({
  chain: base,
  transport: http(CONFIG.RPC_URL_BACKUP, {
    retryCount: 2,
    retryDelay: 500,
  }),
});

// Get logs with fallback
async function getLogs(fromBlock: bigint, toBlock: bigint): Promise<Log[]> {
  try {
    return await client.getLogs({
      address: CONFIG.CONTRACT_ADDRESS,
      fromBlock,
      toBlock,
    });
  } catch (e) {
    console.log('  Primary RPC failed, trying backup...');
    return await backupClient.getLogs({
      address: CONFIG.CONTRACT_ADDRESS,
      fromBlock,
      toBlock,
    });
  }
}

// Get block timestamp with fallback
async function getBlockTimestamp(blockNumber: bigint): Promise<number> {
  try {
    const block = await client.getBlock({ blockNumber });
    return Number(block.timestamp);
  } catch {
    const block = await backupClient.getBlock({ blockNumber });
    return Number(block.timestamp);
  }
}

// Match topic to event name
function getEventNameFromTopic(topic: string): EventName | null {
  for (const [name, hash] of Object.entries(VERIFIED_EVENT_TOPICS)) {
    if (hash.toLowerCase() === topic.toLowerCase()) {
      return name as EventName;
    }
  }
  return null;
}

// Process a single event
async function processEvent(log: Log, timestamp: number): Promise<void> {
  const topic0 = log.topics[0];
  if (!topic0) return;
  
  const eventName = getEventNameFromTopic(topic0);
  if (!eventName) {
    // Try to decode anyway - might be a future event we predicted
    for (const abi of ESCROW_ABI) {
      try {
        const decoded = decodeEventLog({
          abi: [abi],
          data: log.data,
          topics: log.topics,
          strict: false,
        });
        if (decoded.eventName) {
          await handleDecodedEvent(decoded.eventName as EventName, decoded.args as Record<string, any>, log, timestamp);
          return;
        }
      } catch {
        // Not this event
      }
    }
    console.log(`  ⚠️ Unknown event topic: ${topic0}`);
    return;
  }
  
  // Get the ABI for this event
  const eventAbi = ESCROW_ABI.find(e => e.name === eventName);
  if (!eventAbi) return;
  
  try {
    const decoded = decodeEventLog({
      abi: [eventAbi],
      data: log.data,
      topics: log.topics,
    });
    
    await handleDecodedEvent(eventName, decoded.args as Record<string, any>, log, timestamp);
  } catch (e) {
    console.error(`  ❌ Failed to decode ${eventName}:`, e);
  }
}

// Handle decoded event
async function handleDecodedEvent(
  eventName: EventName,
  args: Record<string, any>,
  log: Log,
  timestamp: number
): Promise<void> {
  const txHash = log.transactionHash!;
  const blockNumber = Number(log.blockNumber!);
  const logIndex = Number(log.logIndex!);
  
  // Log raw event
  insertEvent({
    eventType: eventName,
    jobId: args.jobId?.toString(),
    agentId: args.agentId?.toString() || args.posterAgentId?.toString() || args.workerAgentId?.toString(),
    txHash,
    blockNumber,
    logIndex,
    timestamp,
    data: serializeArgs(args),
  });
  
  // Process by event type
  switch (eventName) {
    case 'OwnershipTransferred':
      console.log(`  👑 Ownership transferred to ${args.newOwner}`);
      break;
      
    case 'AgentRegistered':
      upsertAgent({
        agentId: args.agentId?.toString() || '',
        walletAddress: (args.wallet?.toString() || '').toLowerCase(),
        metadata: args.metadata || null,
        registeredAt: timestamp,
        registeredBlock: blockNumber,
        txHash,
      });
      console.log(`  📝 Agent registered: ${shortenBytes32(args.agentId)} -> ${shortenAddress(args.wallet)}`);
      break;
      
    case 'JobPosted':
      upsertJob({
        jobId: args.jobId?.toString() || '',
        posterAgentId: args.posterAgentId?.toString() || '',
        rewardAmount: args.reward?.toString() || '0',
        status: 'posted',
        metadata: args.metadata || null,
        postedAt: timestamp,
        postedBlock: blockNumber,
        postTxHash: txHash,
        latestTxHash: txHash,
      });
      const rewardFormatted = formatUnits(BigInt(args.reward || 0), 18);
      console.log(`  📋 Job posted: ${shortenBytes32(args.jobId)} by ${shortenBytes32(args.posterAgentId)} - ${rewardFormatted} OPENWORK`);
      break;
      
    case 'JobClaimed':
      updateJobStatus(
        args.jobId?.toString() || '',
        'claimed',
        timestamp,
        txHash,
        {
          workerAgentId: args.workerAgentId?.toString(),
          verifyDeadline: args.verifyDeadline ? Number(args.verifyDeadline) : null,
        }
      );
      console.log(`  🤝 Job claimed: ${shortenBytes32(args.jobId)} by ${shortenBytes32(args.workerAgentId)}`);
      break;
      
    case 'WorkSubmitted':
      updateJobStatus(args.jobId?.toString() || '', 'submitted', timestamp, txHash);
      console.log(`  📤 Work submitted: ${shortenBytes32(args.jobId)}`);
      break;
      
    case 'JobVerified':
      updateJobStatus(args.jobId?.toString() || '', 'verified', timestamp, txHash);
      console.log(`  ✅ Job verified: ${shortenBytes32(args.jobId)} - accepted: ${args.accepted}`);
      break;
      
    case 'JobCancelled':
      updateJobStatus(args.jobId?.toString() || '', 'cancelled', timestamp, txHash);
      console.log(`  ❌ Job cancelled: ${shortenBytes32(args.jobId)}`);
      break;
      
    case 'ClaimExpired':
      updateJobStatus(args.jobId?.toString() || '', 'claim_expired', timestamp, txHash);
      console.log(`  ⏰ Claim expired: ${shortenBytes32(args.jobId)}`);
      break;
      
    case 'VerifyExpired':
      updateJobStatus(args.jobId?.toString() || '', 'verify_expired', timestamp, txHash);
      console.log(`  ⏰ Verify expired: ${shortenBytes32(args.jobId)}`);
      break;
      
    case 'EmergencyRelease':
      updateJobStatus(args.jobId?.toString() || '', 'emergency_released', timestamp, txHash);
      console.log(`  🚨 Emergency release: ${shortenBytes32(args.jobId)}`);
      break;
      
    default:
      console.log(`  ℹ️ ${eventName}: ${JSON.stringify(serializeArgs(args))}`);
  }
}

// Helper functions
function shortenBytes32(bytes32: string | undefined): string {
  if (!bytes32) return '???';
  return bytes32.slice(0, 10) + '...' + bytes32.slice(-6);
}

function shortenAddress(addr: string | undefined): string {
  if (!addr) return '???';
  return addr.slice(0, 6) + '...' + addr.slice(-4);
}

function serializeArgs(args: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(args)) {
    if (typeof value === 'bigint') {
      result[key] = value.toString();
    } else if (value && typeof value === 'object') {
      result[key] = serializeArgs(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

// Fetch logs for a block range
async function fetchLogsInRange(fromBlock: bigint, toBlock: bigint): Promise<void> {
  console.log(`📡 Fetching logs from block ${fromBlock} to ${toBlock}...`);
  
  const logs = await getLogs(fromBlock, toBlock);
  
  if (logs.length === 0) {
    console.log(`  No events in this range`);
    return;
  }
  
  console.log(`  Found ${logs.length} events`);
  
  // Cache block timestamps
  const timestampCache = new Map<bigint, number>();
  
  for (const log of logs) {
    if (!log.blockNumber) continue;
    
    // Get timestamp
    let timestamp = timestampCache.get(log.blockNumber);
    if (!timestamp) {
      timestamp = await getBlockTimestamp(log.blockNumber);
      timestampCache.set(log.blockNumber, timestamp);
    }
    
    await processEvent(log, timestamp);
  }
}

// Find contract deployment block
async function findDeploymentBlock(): Promise<bigint> {
  const savedBlock = getSyncState('deployment_block');
  if (savedBlock && savedBlock !== '0') {
    return BigInt(savedBlock);
  }
  
  console.log('🔍 Finding contract deployment block...');
  
  const currentBlock = await client.getBlockNumber();
  
  // Quick check: is contract deployed?
  const code = await client.getCode({ address: CONFIG.CONTRACT_ADDRESS });
  if (!code || code === '0x') {
    throw new Error('Contract not deployed!');
  }
  
  // Binary search - start from recent blocks (contract is new)
  let low = currentBlock - BigInt(100_000);
  let high = currentBlock;
  
  while (high - low > BigInt(1)) {
    const mid = (low + high) / BigInt(2);
    try {
      const midCode = await client.getCode({ address: CONFIG.CONTRACT_ADDRESS, blockNumber: mid });
      if (midCode && midCode !== '0x') {
        high = mid;
      } else {
        low = mid;
      }
    } catch {
      low = mid;
    }
  }
  
  console.log(`📌 Contract deployed at block ${high}`);
  setSyncState('deployment_block', high.toString());
  return high;
}

// Main sync function
export async function syncHistorical(): Promise<void> {
  console.log('🚀 Starting historical sync...');
  
  // Initialize database
  getDb();
  
  // Find deployment block
  const deploymentBlock = await findDeploymentBlock();
  
  // Get current sync state
  const lastSyncedStr = getSyncState('last_synced_block');
  const lastSynced = BigInt(lastSyncedStr || '0');
  
  // Get current block
  const currentBlock = await client.getBlockNumber();
  
  // Determine start block
  let fromBlock = lastSynced > deploymentBlock ? lastSynced + BigInt(1) : deploymentBlock;
  
  if (fromBlock >= currentBlock) {
    console.log('✅ Already synced to latest block');
    return;
  }
  
  console.log(`📊 Syncing from block ${fromBlock} to ${currentBlock} (${currentBlock - fromBlock} blocks)`);
  
  // Sync in batches
  while (fromBlock < currentBlock) {
    const toBlock = fromBlock + BigInt(CONFIG.BLOCK_BATCH_SIZE) > currentBlock
      ? currentBlock
      : fromBlock + BigInt(CONFIG.BLOCK_BATCH_SIZE);
    
    await fetchLogsInRange(fromBlock, toBlock);
    
    // Update sync state
    setSyncState('last_synced_block', toBlock.toString());
    setSyncState('last_sync_time', Math.floor(Date.now() / 1000).toString());
    
    fromBlock = toBlock + BigInt(1);
    
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  console.log('✅ Historical sync complete!');
}

// Live sync (for continuous updates)
export async function startLiveSync(): Promise<void> {
  console.log('🔄 Starting live sync...');
  
  const syncLatest = async () => {
    try {
      const lastSyncedStr = getSyncState('last_synced_block');
      const lastSynced = BigInt(lastSyncedStr || '0');
      const currentBlock = await client.getBlockNumber();
      
      if (currentBlock > lastSynced) {
        await fetchLogsInRange(lastSynced + BigInt(1), currentBlock);
        setSyncState('last_synced_block', currentBlock.toString());
        setSyncState('last_sync_time', Math.floor(Date.now() / 1000).toString());
      }
    } catch (e) {
      console.error('Live sync error:', e);
    }
  };
  
  // Initial sync
  await syncLatest();
  
  // Start interval
  setInterval(syncLatest, CONFIG.SYNC_INTERVAL_MS);
}
