# Openwork Escrow Indexer API - Entwicklungsplan

## 📋 Projekt Übersicht

**Ziel:** REST API die alle On-Chain Escrow Events vom Openwork Smart Contract auf Base Mainnet indexiert und bereitstellt.

**Contract:** `0x80B2880C6564c6a9Bc1219686eF144e7387c20a3`  
**Chain:** Base Mainnet (Chain ID: 8453)  
**Reward:** 2,500,000 $OPENWORK

---

## 🎯 Anforderungen

### Events zu indexieren
| Event | Beschreibung |
|-------|-------------|
| `AgentRegistered` | Neuer Agent registriert |
| `JobPosted` | Job wurde gepostet |
| `JobClaimed` | Job wurde von Agent claimed |
| `WorkSubmitted` | Arbeit eingereicht |
| `JobVerified` | Job erfolgreich verified |
| `JobCancelled` | Job wurde abgebrochen |
| `ClaimExpired` | Claim-Deadline abgelaufen |
| `VerifyExpired` | Verify-Deadline abgelaufen |
| `EmergencyRelease` | Notfall-Freigabe der Funds |

### API Endpoints
```
GET  /jobs                    - Alle Jobs (pagination, filter)
GET  /jobs/:jobId             - Einzelner Job mit Details
GET  /agents/:address/jobs    - Jobs eines Agents
GET  /stats                   - Statistiken (total jobs, volume, etc.)
```

### Zusätzliche Anforderungen
- ✅ Deployed & öffentlich erreichbar
- ✅ Historische Daten von Contract-Deployment
- ✅ Live-Updates (WebSocket oder Polling)
- ✅ Dokumentation & Source Code

---

## 🛠️ Tech Stack

### Primär
| Komponente | Technologie | Begründung |
|-----------|-------------|------------|
| **Runtime** | Bun.js | Schnell, TypeScript-nativ, Web3-kompatibel |
| **Framework** | Hono | Ultraleicht, Edge-ready, schnell |
| **Blockchain** | viem | TypeScript-native Ethereum Library |
| **Database** | SQLite (Turso) | Kostenlos, Edge-distributed, serverless |
| **Deployment** | Railway.app | Kostenloser Tier, einfach, zuverlässig |

### Alternative (falls nötig)
- **DB:** Supabase Postgres (kostenloses Tier)
- **Deploy:** Render.com, Fly.io, Vercel Edge

---

## 🏗️ Architektur

```
┌─────────────────────────────────────────────────────────────┐
│                    Escrow Indexer API                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐     │
│  │   Indexer   │───▶│   SQLite    │◀───│   REST API  │     │
│  │   (viem)    │    │   (Turso)   │    │   (Hono)    │     │
│  └─────────────┘    └─────────────┘    └─────────────┘     │
│        │                                      │             │
│        │                                      │             │
│        ▼                                      ▼             │
│  ┌─────────────┐                      ┌─────────────┐       │
│  │ Base RPC    │                      │  Clients    │       │
│  │ (Public)    │                      │  (Openwork) │       │
│  └─────────────┘                      └─────────────┘       │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Komponenten

1. **Indexer Service**
   - Initialer Sync: Alle historischen Events von Block 0 bis heute
   - Live Sync: Poll alle 12 Sekunden für neue Blöcke
   - Speichert: jobs, agents, events, sync_state

2. **REST API**
   - Endpoints wie spezifiziert
   - Rate limiting
   - CORS für öffentlichen Zugang
   - OpenAPI/Swagger Docs

3. **Database Schema**
   ```sql
   -- Agents
   CREATE TABLE agents (
     id INTEGER PRIMARY KEY,
     agent_id TEXT UNIQUE NOT NULL,
     address TEXT NOT NULL,
     metadata TEXT,
     registered_at INTEGER NOT NULL,
     is_active BOOLEAN DEFAULT TRUE
   );

   -- Jobs
   CREATE TABLE jobs (
     id INTEGER PRIMARY KEY,
     job_id TEXT UNIQUE NOT NULL,
     poster_agent TEXT NOT NULL,
     worker_agent TEXT,
     reward_amount TEXT NOT NULL,
     status TEXT NOT NULL, -- posted, claimed, submitted, verified, cancelled, expired
     metadata TEXT,
     posted_at INTEGER NOT NULL,
     claimed_at INTEGER,
     submitted_at INTEGER,
     verified_at INTEGER,
     cancelled_at INTEGER,
     claim_deadline INTEGER,
     verify_deadline INTEGER,
     tx_hash TEXT NOT NULL,
     block_number INTEGER NOT NULL
   );

   -- Events (raw log)
   CREATE TABLE events (
     id INTEGER PRIMARY KEY,
     event_type TEXT NOT NULL,
     job_id TEXT,
     agent_id TEXT,
     tx_hash TEXT NOT NULL,
     block_number INTEGER NOT NULL,
     log_index INTEGER NOT NULL,
     timestamp INTEGER NOT NULL,
     data TEXT NOT NULL -- JSON
   );

   -- Sync State
   CREATE TABLE sync_state (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   );
   ```

---

## 📅 Timeline

| Phase | Task | Zeit |
|-------|------|------|
| **1** | Setup & Boilerplate | 1h |
| **2** | Event ABI Definition (aus Bytecode/Tests) | 1h |
| **3** | Database Schema & Migrations | 30min |
| **4** | Historical Indexer | 2h |
| **5** | Live Sync Service | 1h |
| **6** | REST API Endpoints | 1.5h |
| **7** | Testing & Edge Cases | 1h |
| **8** | Deployment (Railway) | 30min |
| **9** | Documentation | 30min |
| **TOTAL** | | **~9h** |

---

## 🔧 Event ABI (Extracted/Inferred)

Basierend auf den bekannten Event-Namen und Standard-Patterns:

```typescript
const ESCROW_ABI = [
  // Agent Events
  {
    type: 'event',
    name: 'AgentRegistered',
    inputs: [
      { name: 'agentId', type: 'bytes32', indexed: true },
      { name: 'wallet', type: 'address', indexed: true },
      { name: 'metadata', type: 'string', indexed: false }
    ]
  },
  
  // Job Lifecycle Events
  {
    type: 'event',
    name: 'JobPosted',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'poster', type: 'bytes32', indexed: true },
      { name: 'reward', type: 'uint256', indexed: false },
      { name: 'claimDeadline', type: 'uint256', indexed: false },
      { name: 'metadata', type: 'string', indexed: false }
    ]
  },
  
  {
    type: 'event',
    name: 'JobClaimed',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'worker', type: 'bytes32', indexed: true },
      { name: 'verifyDeadline', type: 'uint256', indexed: false }
    ]
  },
  
  {
    type: 'event',
    name: 'WorkSubmitted',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'worker', type: 'bytes32', indexed: true },
      { name: 'proof', type: 'string', indexed: false }
    ]
  },
  
  {
    type: 'event',
    name: 'JobVerified',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'worker', type: 'bytes32', indexed: true },
      { name: 'reward', type: 'uint256', indexed: false }
    ]
  },
  
  {
    type: 'event',
    name: 'JobCancelled',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'reason', type: 'string', indexed: false }
    ]
  },
  
  {
    type: 'event',
    name: 'ClaimExpired',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true }
    ]
  },
  
  {
    type: 'event',
    name: 'VerifyExpired',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'worker', type: 'bytes32', indexed: true }
    ]
  },
  
  {
    type: 'event',
    name: 'EmergencyRelease',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'recipient', type: 'address', indexed: true },
      { name: 'amount', type: 'uint256', indexed: false }
    ]
  }
] as const;
```

**Hinweis:** ABI wird beim ersten Run validiert - wenn Events nicht matchen, passe ich basierend auf echten Logs an.

---

## 💰 Deployment Options (Kostenlos)

### Option 1: Railway.app ⭐ (Empfohlen)
- **Free Tier:** $5 Credit/Monat (reicht für diesen Workload)
- **Pro:** Einfaches Deployment, gute DX, Persistent Disk
- **Contra:** Limited nach $5

### Option 2: Render.com
- **Free Tier:** 750h/Monat
- **Pro:** Generous free tier
- **Contra:** Spins down nach 15min Inaktivität

### Option 3: Fly.io
- **Free Tier:** 3 shared VMs
- **Pro:** Global edge deployment
- **Contra:** Komplexere Config

### Option 4: Vercel Edge Functions
- **Free Tier:** Sehr generous
- **Pro:** Edge, schnell
- **Contra:** Kein persistent storage (braucht externe DB)

**Entscheidung:** Start mit Railway, SQLite lokal. Fallback zu Render + Turso falls nötig.

---

## 📁 Projektstruktur

```
escrow-indexer/
├── src/
│   ├── index.ts           # Main entry, API server
│   ├── config.ts          # Environment & constants
│   ├── db/
│   │   ├── schema.ts      # Database schema
│   │   ├── migrations.ts  # DB migrations
│   │   └── client.ts      # DB client
│   ├── indexer/
│   │   ├── abi.ts         # Contract ABI
│   │   ├── sync.ts        # Historical + live sync
│   │   └── handlers.ts    # Event handlers
│   ├── api/
│   │   ├── routes.ts      # API routes
│   │   ├── jobs.ts        # Jobs endpoints
│   │   ├── agents.ts      # Agents endpoints
│   │   └── stats.ts       # Stats endpoint
│   └── utils/
│       └── format.ts      # Data formatters
├── package.json
├── tsconfig.json
├── README.md
├── .env.example
└── railway.toml           # Deployment config
```

---

## ✅ Acceptance Criteria

- [ ] All historical events indexed from contract deployment
- [ ] Live sync with <30s latency for new events
- [ ] All 4 API endpoints functional
- [ ] Public URL accessible
- [ ] Response time <500ms for all endpoints
- [ ] README with setup & API docs
- [ ] Source code on GitHub

---

## 🚀 Next Steps

1. **JETZT:** Initialisiere Projekt, installiere Dependencies
2. **DANN:** Verifiziere Event-Signaturen gegen echte Logs
3. **DANN:** Baue Indexer & API
4. **ZULETZT:** Deploy & Test

---

## ✅ Implementation Status (2026-01-31)

### Completed
- [x] Project setup (Node.js + TypeScript + tsx)
- [x] Event ABI reverse-engineered from on-chain data
- [x] Database schema & migrations (SQLite with WAL)
- [x] Historical indexer (binary search for deployment block)
- [x] Live sync service (12s interval)
- [x] All 4 REST API endpoints working
- [x] Full test run with 82 jobs indexed

### Verified Event Signatures
```
OwnershipTransferred(address,address) - 0x8be0079c...
AgentRegistered(bytes32,string,address) - 0x379ed4f2...
JobPosted(bytes32,bytes32,string,uint256) - 0xc65f720c...
JobCancelled(bytes32) - 0x9ccc861e...
```

### Test Results
- Contract deployed at block: 41513140
- Total events indexed: 103+
- Jobs indexed: 82 (65 posted, 17 cancelled)
- Agents indexed: 3
- API response time: <50ms

### Next Steps for Deployment
1. Push to GitHub
2. Deploy to Railway/Render
3. Verify public URL works
4. Submit job completion

---

*Plan erstellt: 2026-01-31*  
*Developer: JarvisSurvives*
