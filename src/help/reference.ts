import type { Guide } from './guide';

export const reference = {
  api: {
    title: 'Ekubo API reference',
    path: 'api',
    answer:
      'Use the Ekubo API for indexed pool, position and token data. Use the Quoter API for executable swap routes. In the reference, select the API and search by endpoint to see its parameters, response schema and examples.',
    questions: [
      'Where are the Ekubo API docs?',
      'How do I find the REST endpoints for pool data?',
      'Is there an OpenAPI spec?'
    ],
    aliases: [
      'API',
      'APIs',
      'API documentation',
      'API integration',
      'REST API',
      'API reference',
      'OpenAPI',
      'data API',
      'API docs',
      'endpoints'
    ]
  },
  price_history: {
    title: 'Price history and candles',
    path: 'api',
    answer:
      'In the Ekubo API, search for `/price/{chainId}/{baseToken}/{quoteToken}/ohlc` for candles or the pair’s `/history` endpoint for historical prices. To look up just one pool, search for `/pools/{chainId}/{coreAddress}/{poolId}/price/history`.',
    questions: [
      'How do I fetch historical prices over HTTP?',
      'Where do I get OHLC candles for a token pair?'
    ],
    aliases: ['candles', 'OHLC', 'price history API', 'historical prices', 'price history']
  },
  contracts: {
    title: 'Finding contract addresses',
    path: 'reference/contracts',
    answer:
      'Start with the deployment directory. Select EVM V3 or Starknet, then the network and the contract you need. Core, token, router and position manager addresses serve different purposes.',
    questions: ['Where can I find Ekubo contract addresses?', 'What is the Core contract address?'],
    aliases: [
      'contract addresses',
      'contracts',
      'contract address',
      'deployment addresses',
      'core address',
      'deployed contracts'
    ]
  },
  evm_contracts: {
    title: 'EVM V3 deployments',
    path: 'reference/contracts/evm-v3',
    answer:
      'Core has the same address across supported EVM chains. Look up Positions and Orders in the table for your chain. For the Yul Router, use the address exported by the same SDK version that encoded the route.',
    questions: [
      'Where is Ekubo Core deployed on Ethereum?',
      'Do Positions and Orders have the same address on every EVM chain?',
      'Where are the V3 contract addresses?'
    ],
    aliases: [
      'EVM contracts',
      'EVM addresses',
      'V3 contracts',
      'V3 contract addresses',
      'Ethereum contracts'
    ]
  },
  starknet_contracts: {
    title: 'Starknet mainnet contracts',
    path: 'reference/contracts/starknet',
    answer:
      'The Starknet mainnet directory lists Core, Positions, extensions and router versions. Use the section for the component you need and check the version before using an address.',
    questions: [
      'What is the Core address on Starknet?',
      'Where are Starknet mainnet router addresses listed?'
    ],
    aliases: [
      'Starknet contracts',
      'Starknet addresses',
      'Starknet mainnet contracts',
      'Starknet contract address'
    ]
  },
  starknet_sepolia: {
    title: 'Starknet Sepolia contracts',
    path: 'reference/contracts/starknet-sepolia',
    answer:
      'Use the Starknet Sepolia directory for testnet deployments. Only components deployed to Sepolia appear there. Mainnet has a separate directory.',
    questions: [
      'Where can I find the Starknet Sepolia addresses?',
      'Is there a Starknet testnet deployment?'
    ],
    aliases: ['Starknet Sepolia', 'Starknet testnet', 'Sepolia testnet']
  },
  governance_contracts: {
    title: 'Governance deployments',
    path: 'reference/contracts/governance',
    answer:
      'The mainnet directory groups the token, Staker, Governor and Streamed Payments on Starknet, and the token and L1 Starknet Proxy on Ethereum. It also links to the source code.',
    questions: [
      'What are the governance contract addresses?',
      'Where are the Governor and Staker deployed?'
    ],
    aliases: ['governance contracts', 'governor address', 'staker address', 'L1 Starknet Proxy']
  },
  governance_testnet: {
    title: 'Governance on Sepolia',
    path: 'reference/contracts/governance-sepolia',
    answer:
      'Use the governance testnet directory for Sepolia. Check the network column to distinguish Ethereum Sepolia from Starknet Sepolia before looking up a component.',
    questions: [
      'Where are the Sepolia governance contracts?',
      'What is the testnet Governor address?'
    ],
    aliases: [
      'Sepolia governance',
      'governance testnet',
      'governance on Sepolia',
      'testnet governor'
    ]
  },
  periphery: {
    title: 'Peripheral contract ownership',
    path: 'reference/contracts/peripheral-ownership',
    answer:
      'The October 2026 ownership record documents transfers for the EVM Positions, Orders and Auctions contracts. It links to the transactions and DAO owner proxies. Check current ownership on-chain before relying on that snapshot.',
    questions: [
      'Who owned the EVM peripheral contracts at the migration?',
      'Where are the Positions and Orders ownership transfers recorded?'
    ],
    aliases: [
      'peripheral ownership',
      'periphery ownership',
      'ownership transfers',
      'DAO owner proxies'
    ]
  },
  encoding: {
    title: 'Ticks and price encoding',
    path: 'reference/price-representation',
    answer:
      'Tick `i` corresponds to a raw price of `1.000001^i` in token1 base units per token0 base unit. Account for token decimals when displaying prices. Square root ratios and fees use different encodings on EVM and Starknet.',
    questions: [
      'How do I convert a tick to a price?',
      'How are fees and square root ratios encoded?',
      'How big is one Ekubo tick?'
    ],
    aliases: [
      'tick math',
      'fee encoding',
      'sqrt ratio',
      'sqrtRatio',
      'price encoding',
      'tick to price',
      'tick size'
    ]
  },
  gas: {
    title: 'Gas benchmarks',
    path: 'reference/gas-efficiency',
    answer:
      'The benchmark measures the same swaps through different routers on an Ethereum mainnet fork. Compare like-for-like routes and pool counts. Actual gas depends on the route and current pool state.',
    questions: [
      'How much gas does an Ekubo swap use?',
      'Are there gas benchmarks against Uniswap?'
    ],
    aliases: ['gas costs', 'gas cost', 'gas efficiency', 'gas comparison', 'gas benchmarks']
  },
  glossary: {
    title: 'Ekubo terminology',
    path: 'concepts/key-concepts',
    answer:
      'A pool key identifies a pool using its token pair and configuration. A tick is a price index, and tick spacing limits which ticks can be position boundaries. The glossary covers these and other protocol terms.',
    questions: [
      'What is a pool key?',
      'Where are the AMM terms defined?',
      'What do tick and tick spacing mean?'
    ],
    aliases: ['glossary', 'key concepts', 'pool key', 'poolkey', 'terminology']
  },
  license: {
    title: 'Ekubo V3 licensing',
    path: 'about-ekubo/license',
    answer:
      'The V3 EVM contracts use the Ekubo DAO Shared Revenue License 1.0. The guide links to the license text and explains its scope. Check the license in the specific repository for other components.',
    questions: [
      'What license applies to the V3 contracts?',
      'Where can I read the shared revenue license?'
    ],
    aliases: ['license', 'licensing', 'licence', 'shared revenue license']
  },
  whitepaper: {
    title: 'Ekubo V3 whitepaper',
    path: 'about-ekubo/v3-whitepaper',
    answer:
      'The whitepaper explains how multiple products can share pools and settlement through one Core contract per EVM chain. It covers the design and trade-offs of that shared liquidity model.',
    questions: [
      'Where can I read the V3 whitepaper?',
      'What does shared liquidity as a public good mean?'
    ],
    aliases: ['whitepaper', 'white paper', 'shared liquidity as a public good']
  },
  uniswap: {
    title: 'Ekubo V3 and Uniswap v4',
    path: 'comparisons/ekubo-vs-uniswap-v4',
    answer:
      'Both designs use one contract for many pools and settle net balances at the end of a lock. The guide compares custom pool logic through extensions and hooks, plus tick sizes, fee settings and licensing.',
    questions: [
      'How does Ekubo compare to Uniswap v4?',
      'How do Ekubo extensions compare with Uniswap hooks?'
    ],
    aliases: ['Uniswap v4 comparison', 'vs Uniswap v4', 'Uniswap hooks', 'Ekubo vs Uniswap']
  },
  range_comparison: {
    title: 'Comparing liquidity range widths',
    path: 'comparisons/concentrated-liquidity-ranges',
    answer:
      'The smallest range spans one tick spacing of the pool. At spacing 1, an Ekubo V3 tick is 0.0001% of price and a Uniswap v3 or v4 tick is 0.01%. A tighter range can move out of range sooner.',
    questions: [
      'How narrow can a liquidity range be?',
      'How does minimum range width compare with Uniswap?'
    ],
    aliases: ['minimum range', 'narrowest range', 'range width', 'narrow ranges']
  },
  twap_comparison: {
    title: 'TWAMM and TWAP orders',
    path: 'comparisons/twamm-and-twap-orders',
    answer:
      'Ekubo spreads a trade over time inside a TWAMM pool. Other TWAP designs split the trade into scheduled orders. The comparison covers execution, timing and price limits for Ekubo, CoW and Fraxswap.',
    questions: [
      'What is the difference between TWAMM and TWAP orders?',
      'How does Ekubo DCA compare to CoW TWAP?'
    ],
    aliases: ['TWAMM vs TWAP', 'DCA vs TWAP', 'CoW TWAP', 'Fraxswap']
  }
} satisfies Record<string, Guide>;
