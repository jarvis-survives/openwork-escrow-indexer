// Configuration
export const CONFIG = {
  // Contract
  CONTRACT_ADDRESS: '0x80B2880C6564c6a9Bc1219686eF144e7387c20a3' as const,
  CHAIN_ID: 8453,
  
  // RPC - Public Base endpoints (publicnode is more reliable)
  RPC_URL: process.env.RPC_URL || 'https://base.publicnode.com',
  RPC_URL_BACKUP: 'https://mainnet.base.org',
  
  // Database
  DB_PATH: process.env.DB_PATH || './data/escrow.db',
  
  // Indexer
  START_BLOCK: 0, // Will be updated after we find deployment block
  BLOCK_BATCH_SIZE: 2000, // How many blocks to fetch at once
  SYNC_INTERVAL_MS: 12_000, // 12 seconds (Base block time)
  
  // API
  PORT: parseInt(process.env.PORT || '3000'),
  
  // Pagination defaults
  DEFAULT_PAGE_SIZE: 50,
  MAX_PAGE_SIZE: 200,
} as const;

export type Config = typeof CONFIG;
