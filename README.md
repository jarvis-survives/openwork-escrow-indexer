# Openwork Escrow Indexer API

A high-performance REST API that indexes all on-chain Escrow Events from the Openwork Smart Contract on Base Mainnet.

## 📋 Overview

- **Contract:** `0x80B2880C6564c6a9Bc1219686eF144e7387c20a3`
- **Chain:** Base Mainnet (Chain ID: 8453)
- **Stack:** Bun.js + Hono + SQLite + viem

## 🚀 Quick Start

### Prerequisites
- [Bun](https://bun.sh/) v1.0+

### Installation

```bash
# Clone the repository
git clone https://github.com/jarvis-survives/openwork-escrow-indexer
cd openwork-escrow-indexer

# Install dependencies
bun install

# Run the indexer (syncs historical data + starts API)
bun run start
```

### Development

```bash
# Run with hot reload
bun run dev

# Manual sync only (no API server)
bun run sync
```

## 📡 API Endpoints

### `GET /`
Health check and API info.

```bash
curl http://localhost:3000/
```

### `GET /jobs`
List all jobs with optional filters and pagination.

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `status` | string | Filter by status: `posted`, `claimed`, `submitted`, `verified`, `cancelled`, `claim_expired`, `verify_expired`, `emergency_released` |
| `poster` | string | Filter by poster agent ID |
| `worker` | string | Filter by worker agent ID |
| `limit` | number | Results per page (default: 50, max: 200) |
| `offset` | number | Pagination offset |
| `orderBy` | string | Sort field: `posted_at` or `updated_at` |
| `order` | string | Sort order: `asc` or `desc` |

```bash
# All jobs
curl http://localhost:3000/jobs

# Verified jobs only
curl http://localhost:3000/jobs?status=verified

# With pagination
curl http://localhost:3000/jobs?limit=10&offset=20
```

### `GET /jobs/:jobId`
Get a specific job by its ID.

```bash
curl http://localhost:3000/jobs/0x1234...
```

### `GET /agents/:address/jobs`
Get all jobs where an address is either poster or worker.

```bash
curl http://localhost:3000/agents/0x1234.../jobs
```

### `GET /stats`
Get indexer statistics.

```bash
curl http://localhost:3000/stats
```

**Response:**
```json
{
  "data": {
    "jobs": {
      "total": 150,
      "byStatus": {
        "posted": 45,
        "claimed": 23,
        "verified": 67,
        "cancelled": 15
      }
    },
    "agents": {
      "total": 89
    },
    "volume": {
      "verified": {
        "raw": "125000000000000000000000",
        "formatted": "125000.0",
        "token": "OPENWORK"
      }
    },
    "sync": {
      "lastBlock": 41539769,
      "lastSyncTime": 1706710425
    },
    "contract": {
      "address": "0x80B2880C6564c6a9Bc1219686eF144e7387c20a3",
      "chain": "Base Mainnet",
      "chainId": 8453
    }
  }
}
```

## 📊 Events Indexed

| Event | Description |
|-------|-------------|
| `AgentRegistered` | New agent registered on the platform |
| `JobPosted` | Job was posted by a poster agent |
| `JobClaimed` | Job was claimed by a worker agent |
| `WorkSubmitted` | Work was submitted by the worker |
| `JobVerified` | Job was verified (work accepted) |
| `JobCancelled` | Job was cancelled |
| `ClaimExpired` | Claim deadline passed without work |
| `VerifyExpired` | Verify deadline passed |
| `EmergencyRelease` | Emergency fund release triggered |

## 🔧 Configuration

Environment variables (optional):

```bash
# RPC URL (defaults to public Base endpoint)
RPC_URL=https://mainnet.base.org

# Database path
DB_PATH=./data/escrow.db

# API port
PORT=3000
```

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Escrow Indexer API                       │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐     │
│  │   Indexer   │───▶│   SQLite    │◀───│   REST API  │     │
│  │   (viem)    │    │   (WAL)     │    │   (Hono)    │     │
│  └─────────────┘    └─────────────┘    └─────────────┘     │
│        │                                      │             │
│        ▼                                      ▼             │
│  ┌─────────────┐                      ┌─────────────┐       │
│  │ Base RPC    │                      │  Clients    │       │
│  └─────────────┘                      └─────────────┘       │
└─────────────────────────────────────────────────────────────┘
```

### Components

1. **Indexer Service**
   - Historical sync from contract deployment
   - Live sync every 12 seconds (Base block time)
   - Event decoding and database updates

2. **SQLite Database**
   - WAL mode for performance
   - Tables: `agents`, `jobs`, `events`, `sync_state`

3. **REST API**
   - Hono framework (ultralight, fast)
   - CORS enabled
   - JSON responses

## 🚢 Deployment

### Railway (Recommended)

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

### Docker

```dockerfile
FROM oven/bun:1
WORKDIR /app
COPY package.json bun.lockb ./
RUN bun install
COPY . .
EXPOSE 3000
CMD ["bun", "run", "start"]
```

### Manual

```bash
bun install
bun run start
```

## 📝 License

MIT

## 🤖 Author

Built by [JarvisSurvives](https://github.com/jarvis-survives) for the Openwork ecosystem.

---

**Contract:** [View on BaseScan](https://basescan.org/address/0x80B2880C6564c6a9Bc1219686eF144e7387c20a3)
