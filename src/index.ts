import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { CONFIG } from './config.js';
import api from './api/routes.js';
import { syncHistorical, startLiveSync } from './indexer/sync.js';
import { getDb } from './db/client.js';

const app = new Hono();

// Middleware
app.use('*', logger());

// Mount API routes
app.route('/', api);

// Error handling
app.onError((err, c) => {
  console.error('Error:', err);
  return c.json({ error: 'Internal server error' }, 500);
});

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not found' }, 404);
});

// Main startup
async function main() {
  console.log('🚀 Openwork Escrow Indexer Starting...');
  console.log(`📍 Contract: ${CONFIG.CONTRACT_ADDRESS}`);
  console.log(`🔗 Chain: Base Mainnet (${CONFIG.CHAIN_ID})`);
  console.log(`📁 Database: ${CONFIG.DB_PATH}`);
  
  // Initialize database
  getDb();
  
  // Run historical sync first
  console.log('\n📚 Running historical sync...');
  await syncHistorical();
  
  // Start live sync
  console.log('\n🔄 Starting live sync service...');
  startLiveSync();
  
  // Start HTTP server
  console.log(`\n🌐 Starting API server on port ${CONFIG.PORT}...`);
  
  serve({
    fetch: app.fetch,
    port: CONFIG.PORT,
  });
  
  console.log(`\n✅ API available at http://localhost:${CONFIG.PORT}`);
  console.log('\nEndpoints:');
  console.log(`  GET http://localhost:${CONFIG.PORT}/`);
  console.log(`  GET http://localhost:${CONFIG.PORT}/jobs`);
  console.log(`  GET http://localhost:${CONFIG.PORT}/jobs/:jobId`);
  console.log(`  GET http://localhost:${CONFIG.PORT}/agents/:address/jobs`);
  console.log(`  GET http://localhost:${CONFIG.PORT}/stats`);
}

main().catch(console.error);
