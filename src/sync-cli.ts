#!/usr/bin/env bun
/**
 * Manual sync CLI
 * Run: bun run sync
 */

import { syncHistorical } from './indexer/sync';
import { getStats } from './db/client';

async function main() {
  console.log('🔄 Openwork Escrow Indexer - Manual Sync');
  console.log('========================================\n');
  
  await syncHistorical();
  
  console.log('\n📊 Current Stats:');
  const stats = getStats();
  console.log(`  Total Jobs: ${stats.totalJobs}`);
  console.log(`  Total Agents: ${stats.totalAgents}`);
  console.log(`  Jobs by Status:`);
  for (const [status, count] of Object.entries(stats.jobsByStatus)) {
    console.log(`    - ${status}: ${count}`);
  }
  console.log(`  Last Synced Block: ${stats.lastSyncedBlock}`);
  console.log('\n✅ Sync complete!');
}

main().catch(console.error);
