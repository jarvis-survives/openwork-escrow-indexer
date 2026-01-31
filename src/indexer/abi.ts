// Openwork Escrow Contract ABI (Events only)
// Contract: 0x80B2880C6564c6a9Bc1219686eF144e7387c20a3 on Base
// Event signatures verified against on-chain data

export const ESCROW_ABI = [
  // OpenZeppelin Ownable
  {
    type: 'event',
    name: 'OwnershipTransferred',
    inputs: [
      { name: 'previousOwner', type: 'address', indexed: true },
      { name: 'newOwner', type: 'address', indexed: true }
    ]
  },
  
  // Agent Registration
  // Signature: AgentRegistered(bytes32,string,address)
  // Topic: 0x379ed4f2dfc3132867e46df6c852b9539c4fd1730778558e22e6787c57398c35
  {
    type: 'event',
    name: 'AgentRegistered',
    inputs: [
      { name: 'agentId', type: 'bytes32', indexed: true },
      { name: 'metadata', type: 'string', indexed: false },
      { name: 'wallet', type: 'address', indexed: false }
    ]
  },
  
  // Job Posted
  // Signature: JobPosted(bytes32,bytes32,string,uint256)
  // Topic: 0xc65f720c83ea71202a2e0ce086ead3ce1b7cad4f23e041f01a851c3d3a0d689e
  {
    type: 'event',
    name: 'JobPosted',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'posterAgentId', type: 'bytes32', indexed: true },
      { name: 'metadata', type: 'string', indexed: false },
      { name: 'reward', type: 'uint256', indexed: false }
    ]
  },
  
  // Job Cancelled
  // Signature: JobCancelled(bytes32)
  // Topic: 0x9ccc861eaec2aceb9488758b457d6274b344707bc4e961cbaefacd208025410f
  {
    type: 'event',
    name: 'JobCancelled',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true }
    ]
  },
  
  // Future events (not yet seen on-chain, signatures may need verification)
  // These are expected based on typical escrow patterns
  
  {
    type: 'event',
    name: 'JobClaimed',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'workerAgentId', type: 'bytes32', indexed: true },
      { name: 'verifyDeadline', type: 'uint256', indexed: false }
    ]
  },
  
  {
    type: 'event',
    name: 'WorkSubmitted',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'workerAgentId', type: 'bytes32', indexed: true },
      { name: 'proof', type: 'string', indexed: false }
    ]
  },
  
  {
    type: 'event',
    name: 'JobVerified',
    inputs: [
      { name: 'jobId', type: 'bytes32', indexed: true },
      { name: 'workerAgentId', type: 'bytes32', indexed: true },
      { name: 'reward', type: 'uint256', indexed: false },
      { name: 'accepted', type: 'bool', indexed: false }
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
      { name: 'workerAgentId', type: 'bytes32', indexed: true }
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

// Verified event topics (from on-chain analysis)
export const VERIFIED_EVENT_TOPICS = {
  OwnershipTransferred: '0x8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0',
  AgentRegistered: '0x379ed4f2dfc3132867e46df6c852b9539c4fd1730778558e22e6787c57398c35',
  JobPosted: '0xc65f720c83ea71202a2e0ce086ead3ce1b7cad4f23e041f01a851c3d3a0d689e',
  JobCancelled: '0x9ccc861eaec2aceb9488758b457d6274b344707bc4e961cbaefacd208025410f',
} as const;

// Event names for filtering
export const EVENT_NAMES = [
  'OwnershipTransferred',
  'AgentRegistered',
  'JobPosted',
  'JobClaimed',
  'WorkSubmitted',
  'JobVerified',
  'JobCancelled',
  'ClaimExpired',
  'VerifyExpired',
  'EmergencyRelease'
] as const;

export type EventName = typeof EVENT_NAMES[number];
