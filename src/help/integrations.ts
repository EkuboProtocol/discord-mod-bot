import type { Guide } from './guide';

export const integrations = {
  integration: {
    title: 'Integrating Ekubo',
    path: 'integration-guides',
    answer:
      'For an app or bot, start with the Quoter API to find a swap route. On EVM, the Yul Router SDK turns that route into calldata. If you’re building a contract, start with the Core lock and callback flow for your chain.',
    questions: [
      'How do I integrate Ekubo into my app?',
      'Where should I start as a developer?',
      'Can I connect my trading bot to Ekubo?',
      'How do I integrate Ekubo into my website?',
      'Which integration guide should I use for my project?'
    ],
    aliases: [
      'integration',
      'integrations',
      'integrate',
      'integrating',
      'integration docs',
      'integration guide',
      'integration with Ekubo',
      'Ekubo integration',
      'integrate with Ekubo',
      'integrate Ekubo into my platform',
      'developer',
      'developers',
      'dev docs',
      'integrate into my app',
      'integrate Ekubo into my app',
      'integrate Ekubo into my website',
      'integrate Ekubo',
      'integrating Ekubo',
      'developer guides',
      'developer docs'
    ]
  },
  architecture: {
    title: 'How Ekubo Core works',
    path: 'concepts/architecture',
    answer:
      'On each deployment, one Core contract holds the pools and tracks balances. Within a lock, Core records how much each operation owes or receives. Only the net amounts need to settle when the lock closes.',
    questions: [
      'Does every pool have its own contract?',
      'How does flash accounting work on Ekubo?',
      'What is the till pattern?'
    ],
    aliases: [
      'protocol architecture',
      'singleton core',
      'flash accounting',
      'till pattern',
      'deferred settlement'
    ]
  },
  quoter: {
    title: 'Getting a swap quote',
    path: 'integration-guides/quoter-api',
    answer:
      'The public Quoter API returns swap routes on EVM and Starknet without an API key. Specify the amount in the token’s base units. Use a positive input amount for exact input or a negative output amount for exact output, with that token as `specifiedToken`.',
    questions: [
      'How do I get a swap quote through the API?',
      'How do I integrate the Quoter API?',
      'Do I need an API key for the quoter?',
      'How do I request an exact output quote?',
      'Which token goes in specifiedToken?'
    ],
    aliases: [
      'quoter',
      'quoter API',
      'swap API',
      'swap quote',
      'get a quote',
      'swap routes',
      'routes',
      'quote API',
      'swap quote API',
      'exact input quote',
      'exact output quote',
      'specifiedToken'
    ]
  },
  quoter_endpoint: {
    title: 'Quoter endpoints',
    path: 'integration-guides/quoter-api#base-url-and-endpoints',
    answer:
      'On `prod-api-quoter.ekubo.org`, request `GET /{chainId}/{amount}/{specifiedToken}/{otherToken}`. Use a decimal chain ID and token addresses. Check the latest indexed block with `GET /{chainId}/health`. The schema is at `/openapi.json`.',
    questions: [
      'What is the Quoter API base URL?',
      'How do I check which block the quoter has indexed?',
      'Where is the OpenAPI schema for the quoter?'
    ],
    aliases: ['quoter URL', 'quoter endpoint', 'quoter health', 'quoter OpenAPI', 'prod-api-quoter']
  },
  quoter_errors: {
    title: 'Quoter errors and rate limits',
    path: 'integration-guides/quoter-api#errors-and-rate-limits',
    answer:
      'Inspect the JSON response fields `code` and `error`. For `invalid_argument`, check the chain ID, token addresses and signed base-unit amount. The API schema lists no rate limit, so check with the team before relying on a particular request rate.',
    questions: [
      'Does the Quoter API have a rate limit?',
      'What does invalid_argument mean on a quote request?',
      'How do I debug a Quoter API error?'
    ],
    aliases: [
      'API rate limit',
      'rate limits',
      'quoter errors',
      'invalid_argument',
      'insufficient_liquidity'
    ]
  },
  quoter_response: {
    title: 'Reading a Quoter API response',
    path: 'integration-guides/quoter-api#read-the-response',
    answer:
      'Each entry in `splits` carries part of the specified amount through an ordered list of hops. `total_calculated` gives the combined result. Hop fees are already included. A null `price_impact` can signal a partial fill or an unavailable reverse quote.',
    questions: [
      'How do I read the splits in a quote response?',
      'Do I need to subtract hop fees from total_calculated?',
      'Why is price_impact null in the API?'
    ],
    aliases: [
      'quote response',
      'split routes',
      'hop accounting',
      'total_calculated',
      'price_impact null'
    ]
  },
  router_limits: {
    title: 'EVM swap limits and deadlines',
    path: 'integration-guides/quoter-api#from-a-quote-to-a-transaction-evm-chains',
    answer:
      'Set `calculatedAmountThreshold` to the minimum total output for exact input, or maximum total input for exact output. The router checks the combined result across splits. Set `deadline` in Unix seconds. Leaving it out creates a route that never expires.',
    questions: [
      'How do I set a deadline on a Yul Router swap?',
      'What should I pass as calculatedAmountThreshold?',
      'Does the router check slippage separately on each split?'
    ],
    aliases: ['router deadline', 'router slippage', 'calculatedAmountThreshold', 'swap deadline']
  },
  router: {
    title: 'Executing a quote on EVM',
    path: 'integration-guides/yul-router',
    answer:
      'Use `@ekubo/yul-router-sdk` to encode a quoted route for the Yul Router on EVM. Get `YUL_ROUTER_ADDRESS` from the same installed package so the destination matches the calldata encoding. The Yul Router replaces the retired HuffRouter.',
    questions: [
      'How do I execute a quote with the Yul Router?',
      'How do I turn a quote into EVM swap calldata?',
      'Which router works with my SDK version?',
      'What replaced HuffRouter?'
    ],
    aliases: [
      'Yul Router',
      'Yul',
      'router',
      'router SDK',
      'Yul Router SDK',
      'YUL_ROUTER_ADDRESS',
      'HuffRouter',
      'swap calldata',
      'encodeRoutes'
    ]
  },
  sdk: {
    title: 'Choosing an Ekubo SDK',
    path: 'integration-guides/sdks',
    answer:
      'Use `ekubo_sdk` in Rust for quotes and swap simulation, or `@ekubo/sdk` in TypeScript for pool math, ticks and pool keys. Both support EVM and Starknet. The separate `@ekubo/yul-router-sdk` encodes EVM swaps.',
    questions: [
      'Is there an Ekubo SDK for TypeScript?',
      'Which SDK should I use to integrate Ekubo?',
      'How can I simulate swaps locally in Rust?',
      'Which package should I use for pool math?'
    ],
    aliases: [
      'SDK',
      'SDKs',
      'SDK integration',
      'SDK docs',
      'TypeScript SDK',
      'Rust SDK',
      '@ekubo/sdk',
      'pool math',
      'simulate swaps locally'
    ]
  },
  aggregators: {
    title: 'Routing through Ekubo as an aggregator',
    path: 'integration-guides/aggregators',
    answer:
      'An EVM aggregator needs to discover pools, keep their state current, quote against that state and encode the chosen route. The guide compares how Tycho, ParaSwap and KyberSwap handle each step, with links to their implementations.',
    questions: [
      'How do I add Ekubo to a DEX aggregator?',
      'What does a solver need to route through Ekubo V3?',
      'Are there open-source examples of aggregator integrations?'
    ],
    aliases: [
      'DEX aggregator',
      'aggregator',
      'aggregator integration',
      'aggregators',
      'solver integration',
      'Tycho',
      'ParaSwap',
      'KyberSwap'
    ]
  },
  price: {
    title: 'Reading a pool’s spot price',
    path: 'integration-guides/reading-pool-price',
    answer:
      'Call `CoreDataFetcher.poolPrice(poolKey)` on EVM or `get_pool_price(pool_key)` on Starknet Core. Both return a tick and a fixed-point square root ratio. Divide the ratio by 2¹²⁸, square it and adjust for the tokens’ decimals to get the spot price.',
    questions: [
      'How do I read the current pool price on-chain?',
      'Where do I get the spot price for a Starknet pool?',
      'How do I convert the poolPrice result to a display price?'
    ],
    aliases: ['pool price', 'spot price', 'poolPrice', 'get_pool_price', 'CoreDataFetcher']
  },
  indexer: {
    title: 'Indexing Ekubo events',
    path: 'products/indexer',
    answer:
      'The open-source indexer stores EVM and Starknet events in PostgreSQL. To start your own database, restore the latest nightly dump, apply the migrations and run one worker per network. The dump saves you from replaying the full event history.',
    questions: [
      'Can I run my own Ekubo indexer?',
      'How do I query historical Ekubo events with SQL?',
      'Where can I get a database dump to start indexing?'
    ],
    aliases: [
      'indexer',
      'index events',
      'indexing',
      'indexing events',
      'PostgreSQL',
      'Postgres',
      'database dump',
      'event history'
    ]
  },
  widget: {
    title: 'Embedding a swap or liquidity widget',
    path: 'integration-guides/embedding',
    answer:
      'Use the embed SDK to show a swap or add-liquidity form for one EVM pool. Your page sets the pool and view, connects the wallet and passes its EIP-1193 provider to the widget. Change the configuration on your page to switch pools.',
    questions: [
      'How do I embed the swap widget on my site?',
      'Can I add a liquidity form to my app?',
      'Why is there no connect button inside the iframe?'
    ],
    aliases: [
      'widget',
      'swap widget',
      'embed a swap widget',
      'liquidity widget',
      'embed',
      'embed SDK',
      'embed Ekubo',
      'iframe',
      'embedded swap',
      'liquidity form'
    ]
  },
  migration: {
    title: 'Porting a Uniswap v3 integration',
    path: 'integration-guides/migrating-from-uniswap-v3',
    answer:
      'An Ekubo V3 adapter on EVM identifies pools by a pool key on Core. Update pool discovery, price and fee encoding, and swap callbacks. When converting ranges, check token order and convert through prices because the two protocols use different tick sizes.',
    questions: [
      'How do I port a Uniswap v3 integration to Ekubo?',
      'Can I reuse my Uniswap v3 pool adapter?',
      'What changes when converting Uniswap v3 ticks to Ekubo?'
    ],
    aliases: [
      'migrate from Uniswap v3',
      'Uniswap v3 integration',
      'Uniswap v3 adapter',
      'Uniswap v3 ticks'
    ]
  },
  swap_contract: {
    title: 'Swapping from a smart contract',
    path: 'integration-guides/swapping',
    answer:
      'On EVM and Starknet, call `lock` on Core and verify that Core is calling your callback. Swap inside the callback, check the result against your limit and settle every net token balance before returning. An outstanding balance reverts the call.',
    questions: [
      'How do I swap from my own smart contract?',
      'When does my contract settle balances inside a Core lock?',
      'Does Core check slippage for my contract?'
    ],
    aliases: [
      'swap from a contract',
      'swap from a smart contract',
      'Solidity swap',
      'lock callback',
      'Core.swap'
    ]
  },
  twamm_contract: {
    title: 'Managing TWAMM orders from code',
    path: 'integration-guides/twamm-orders',
    answer:
      'On EVM, the Orders contract identifies a DCA order by an NFT ID and an order key. The key includes the pair, fee, direction and time window. The guide includes a simulation that creates an order, reads its progress, collects proceeds and cancels it.',
    questions: [
      'How do I manage TWAMM orders programmatically?',
      'What goes into an EVM order key?',
      'Is there an example of simulating a DCA order from code?'
    ],
    aliases: [
      'Orders contract',
      'TWAMM contract',
      'TWAMM order key',
      'orderKey',
      'TWAMM integration'
    ]
  },
  extensions: {
    title: 'How pool extensions work',
    path: 'concepts/extensions',
    answer:
      'Each pool key can specify one extension. Core calls it at selected points in the pool’s lifecycle to add custom behavior. For example, Oracle records price history and TWAMM executes orders over time. The guide lists which extensions run on each chain.',
    questions: [
      'What are Ekubo pool extensions?',
      'Can one pool have multiple extensions?',
      'Which extensions are available on Starknet?'
    ],
    aliases: [
      'pool extensions',
      'extension',
      'extensions',
      'Ekubo extensions',
      'available extensions',
      'Oracle extension'
    ]
  },
  build_extension: {
    title: 'Building an EVM extension',
    path: 'integration-guides/build-an-extension',
    answer:
      'Choose the callbacks your extension needs. On EVM, the top byte of its address encodes those call points, so the deployment address must match. Register the extension with Core and test how your periphery contract locks, forwards actions and settles balances.',
    questions: [
      'How do I build my own Ekubo extension?',
      'How do I specify extension call points on EVM?',
      'Why does the address matter when registering an extension?'
    ],
    aliases: [
      'build an extension',
      'write an extension',
      'custom extension',
      'extension registration',
      'extension call points'
    ]
  },
  exclusive: {
    title: 'Signed exclusive swaps on EVM',
    path: 'integration-guides/signed-exclusive-swaps',
    answer:
      'The `SignedExclusiveSwap` extension supports RFQ pools. A controller authorizes each quote off-chain with its fee and bounds. The pool accepts swaps through `Core.forward` with that authorization and rejects direct swaps.',
    questions: [
      'Does Ekubo support RFQ liquidity?',
      'How do signed exclusive swaps work?',
      'Why do direct swaps revert on a SignedExclusiveSwap pool?'
    ],
    aliases: ['RFQ', 'signed exclusive swaps', 'SignedExclusiveSwap', 'request for quote pools']
  },
  starknet: {
    title: 'Integrating Ekubo on Starknet',
    path: 'integration-guides/starknet',
    answer:
      'Use the `ekubo` Scarb package for Cairo contracts. Core calls `ILocker.locked` after a lock. Starknet uses its own pool keys, price and fee encodings. Off-chain services can use the Quoter API for routes, but the Yul Router is EVM only.',
    questions: [
      'How do I integrate Ekubo on Starknet?',
      'Is there a Cairo package for Ekubo?',
      'Can I use the Yul Router on Starknet?'
    ],
    aliases: [
      'Starknet integration',
      'integrate on Starknet',
      'integrate swaps on Starknet',
      'Starknet developer docs',
      'Cairo',
      'integrate Ekubo on Starknet',
      'Cairo integration',
      'Scarb package',
      'Yul Router on Starknet'
    ]
  }
} satisfies Record<string, Guide>;
