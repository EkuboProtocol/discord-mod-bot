import type { Guide } from './guide';

export const products = {
  docs: {
    title: 'Getting started with Ekubo',
    path: '',
    answer:
      'Ekubo is a decentralized exchange on Starknet and EVM networks. Use **Trade** to swap tokens or schedule an order, and **Pool** to provide liquidity in a price range.',
    questions: [
      'What is Ekubo?',
      'Where can I find the Ekubo docs?',
      'I’m new to Ekubo. Where do I start?'
    ],
    aliases: ['getting started', 'docs', 'Ekubo overview', 'Ekubo docs', 'documentation']
  },
  chains: {
    title: 'Supported networks',
    path: 'reference/chains',
    answer:
      'Ekubo runs on Starknet and EVM networks including Ethereum, Base and Arbitrum. The chain table gives each network’s ID and status. Networks marked **Live** are selectable in the app. Each network has its own liquidity.',
    questions: [
      'Which chains support Ekubo?',
      'Is Ekubo available on Base?',
      'Where can I check the chain IDs and network status?'
    ],
    aliases: [
      'supported chains',
      'chains',
      'networks',
      'supported networks',
      'chain list',
      'network support',
      'chain IDs'
    ]
  },
  fees: {
    title: 'Trading and protocol fees',
    path: 'about-ekubo/fees',
    answer:
      'Swap quotes include the fees of the pools on the route. Network gas is separate. When an LP collects earnings through Ekubo’s Positions contract, a protocol fee applies to the swap fees earned. The principal is exempt.',
    questions: [
      'What fees does Ekubo charge?',
      'Are pool fees included in my swap quote?',
      'Does the protocol fee apply to my LP deposit?'
    ],
    aliases: [
      'trading fees',
      'fees',
      'protocol fee',
      'swap costs',
      'swap fee breakdown',
      'fee on principal'
    ]
  },
  audits: {
    title: 'Audit reports',
    path: 'reference/audits',
    answer:
      'The audit index groups reports by deployment, including EVM V3, the Yul Router, Starknet and governance. Check the scope and date of each report. A review covers the code as it stood at the time.',
    questions: [
      'Has Ekubo been audited?',
      'Where are the Starknet audit reports?',
      'Which reviews cover the Yul Router?'
    ],
    aliases: ['audits', 'audited', 'audit reports', 'security reviews']
  },
  swaps: {
    title: 'Swapping tokens',
    path: 'products/trading#how-to-swap-in-the-app',
    answer:
      'Open **Trade** → **Swap**. The token you select in **From** sets the network. Enter an amount in **From** to sell an exact amount or in **To** to buy an exact amount. **Price details** shows the quote and route.',
    questions: [
      'How do I swap tokens?',
      'How do I pick a network on the swap screen?',
      'Can I specify exactly how much I want to receive?'
    ],
    aliases: ['swap tokens', 'swap', 'swaps', 'make a swap', 'swap screen', 'exact output swap']
  },
  swap_errors: {
    title: 'Swap errors and expired quotes',
    path: 'products/trading#if-a-swap-fails',
    answer:
      '“No route found” means no path was available for that pair and amount on the selected network. Check the pair, network and amount. For “Quote expired” or “Couldn’t fetch a quote”, **Retry** requests a fresh quote.',
    questions: [
      'Why does my swap say no route found?',
      'Why did my swap fail?',
      'What should I do if my quote expired?',
      'Why can’t the app fetch a swap quote?'
    ],
    aliases: [
      'no route',
      'no route found',
      'quote expired',
      'expired quote',
      'swap failed',
      'swap error',
      'couldn’t fetch a quote'
    ]
  },
  slippage: {
    title: 'Slippage and swap limits',
    path: 'products/trading#what-the-quote-shows',
    answer:
      'Open **Price details** to see the slippage percentage for your pair, amount and route. The swap fails if it would give you less than **Min received** for an exact sale or cost more than **Max paid** for an exact purchase.',
    questions: [
      'What does slippage tolerance mean?',
      'Where do I find the minimum amount I’ll receive?',
      'What does Max paid mean on a swap?'
    ],
    aliases: ['slippage', 'min received', 'minimum received', 'max paid']
  },
  price_impact: {
    title: 'Price impact warnings',
    path: 'products/trading#what-the-quote-shows',
    answer:
      'Price impact estimates how far your trade moves the pair’s price. **Unknown** means a token lacks a USD price. **Dangerous** warns that the impact is so large you may be unable to sell the token again.',
    questions: [
      'Why does my swap show a large price impact?',
      'What does unknown price impact mean?',
      'Why is the price impact marked dangerous?'
    ],
    aliases: ['price impact', 'dangerous impact']
  },
  approval: {
    title: 'Token approvals',
    path: 'products/trading#if-a-swap-fails',
    answer:
      'On EVM networks, a token allowance limits how much the contract executing a swap can spend. **Approve** means the allowance is missing or too low. Some tokens require **Reset allowance** before the amount can change.',
    questions: [
      'Why do I see Approve instead of Swap?',
      'What does Reset allowance mean?',
      'Why does my token need an approval?'
    ],
    aliases: ['reset allowance', 'token allowance', 'approve instead of swap', 'token approval']
  },
  private_swaps: {
    title: 'Private swaps on Starknet',
    path: 'user-guides/private-swaps',
    answer:
      'On Starknet, **Private** uses a shielded balance. The swap does not publicly identify the initiating wallet. The pool, amounts and price impact remain visible, as do deposits into the privacy pool and withdrawals to public addresses.',
    questions: [
      'What can people see when I make a private swap?',
      'Which networks have private swaps?',
      'What does the Private switch on the swap page do?'
    ],
    aliases: ['private swap', 'private swaps', 'shielded balance', 'swap privacy']
  },
  orders: {
    title: 'DCA orders',
    path: 'user-guides/dollar-cost-average-orders#how-to-place-a-dca-order',
    answer:
      'A DCA order sells a token over time at a steady rate. In **Trade** → **DCA**, choose the pair, total amount, pool and duration. If the pair has no DCA pool, the form links to **Create DCA pool**.',
    questions: [
      'How do I set up a DCA order?',
      'Can I spread a swap out over time?',
      'Why are there no DCA pools available for my pair?'
    ],
    aliases: [
      'DCA',
      'order',
      'TWAMM',
      'orders',
      'dollar cost averaging',
      'recurring swap',
      'create DCA pool'
    ]
  },
  manage_orders: {
    title: 'Collecting or stopping a DCA order',
    path: 'user-guides/dollar-cost-average-orders#how-to-collect-proceeds',
    answer:
      'Under **Active orders**, choose **Withdraw** in the **Proceeds** column to collect what you bought while the order keeps running. **Stop order** in the **Executed** column ends the sale, collects proceeds and returns unsold tokens.',
    questions: [
      'How do I cancel a TWAMM order?',
      'Can I collect proceeds while a DCA order is still active?',
      'What happens to unsold tokens when I stop an order?'
    ],
    aliases: [
      'stop order',
      'stop a DCA',
      'cancel DCA',
      'cancel a DCA order',
      'cancel a TWAMM order',
      'withdraw proceeds',
      'collect proceeds'
    ]
  },
  limit_orders: {
    title: 'Existing limit orders',
    path: 'products/trading#limit-orders',
    answer:
      'The app no longer accepts new limit orders. You can still withdraw existing Starknet orders through the limit orders page linked in the guide. Ekubo V3 on EVM networks has no limit order extension.',
    questions: ['Can I place a limit order on Ekubo?', 'Where did my old Starknet limit order go?'],
    aliases: ['limit order', 'limit orders']
  },
  order_history: {
    title: 'Finding and tracking DCA orders',
    path: 'user-guides/dollar-cost-average-orders#how-to-monitor-an-order',
    answer:
      'Look below the order form under **Active orders** and **Closed orders**. Check the network filter. **Executed** shows what has sold, **Proceeds** shows what you bought and **Execution price** gives the average so far.',
    questions: [
      'Where is my DCA order?',
      'How do I check how much of my order has executed?',
      'Where do I see my completed TWAMM orders?'
    ],
    aliases: ['order history', 'missing order', 'active orders', 'closed orders', 'track order']
  },
  order_fees: {
    title: 'DCA fees',
    path: 'user-guides/dollar-cost-average-orders#fees',
    answer:
      'Opposing orders can offset each other. Only the remaining volume that trades against the pool pays the pool fee. Ekubo V3 on EVM and Starknet mainnet charge no early cancellation fee. Network gas still applies when placing, collecting or stopping an order.',
    questions: [
      'What fees do DCA orders pay?',
      'Is there a cancellation fee for stopping a TWAMM order?'
    ],
    aliases: ['DCA fee', 'TWAMM fees', 'cancellation fee']
  },
  order_limits: {
    title: 'DCA order limits',
    path: 'user-guides/dollar-cost-average-orders#limits-and-rules',
    answer:
      'DCA sells a specified amount over time without a minimum price. It keeps selling until it ends or you stop it. Start and end times must fall on the network’s time grid, so the app only offers durations that fit.',
    questions: [
      'Can I set a minimum price for my DCA order?',
      'Why can’t I choose any order duration?'
    ],
    aliases: ['DCA limits', 'DCA minimum price', 'order duration', 'time grid']
  },
  pool_types: {
    title: 'Liquidity pool types',
    path: 'user-guides/add-liquidity#pool-types',
    answer:
      'With concentrated liquidity you set a price range. Full-range liquidity spans all prices. Stableswap concentrates liquidity around a configured center price for closely correlated assets. Ekubo V3 on EVM supports all three.',
    questions: ['How do concentrated and full-range pools differ?', 'What is a stableswap pool?'],
    aliases: ['pool types', 'stableswap', 'full range', 'concentrated liquidity']
  },
  lp_risk: {
    title: 'Impermanent loss',
    path: 'user-guides/add-liquidity#risk',
    answer:
      'As the relative price changes, a liquidity position holds more of the token that fell in value against the other. The position can be worth less than holding the original tokens, even after fees. A narrower range can amplify this effect.',
    questions: [
      'What is impermanent loss?',
      'Why is my LP position worth less than holding the tokens?'
    ],
    aliases: ['divergence loss', 'LP risk', 'liquidity risks']
  },
  mev: {
    title: 'MEV capture fees',
    path: 'user-guides/add-liquidity#how-mev-capture-fees-are-credited',
    answer:
      'On EVM, pools with MEV capture charge extra for swaps that move the price significantly. The first pool interaction at a later block timestamp credits those fees to the liquidity active at that time. Several blocks may share one timestamp.',
    questions: ['How does MEV capture work?', 'When do LPs receive MEV capture fees?'],
    aliases: ['MEV', 'MEV capture', 'MEV fees']
  },
  airdrop: {
    title: 'The 2024 EKUBO airdrop',
    path: 'user-guides/ekubo-token#airdrop',
    answer:
      'The 2024 allocation covered Starknet accounts with at least 1,000 leaderboard points. The guide lists no claim deadline. Check **Rewards** in the official Ekubo app with the eligible wallet. Ignore claim links sent by DM.',
    questions: [
      'Can I still claim the 2024 EKUBO airdrop?',
      'Who qualified for the leaderboard airdrop?'
    ],
    aliases: ['airdrop', 'EKUBO airdrop', 'claim airdrop', 'leaderboard points']
  },
  supply: {
    title: 'EKUBO supply and distribution',
    path: 'user-guides/ekubo-token#initial-distribution',
    answer:
      'The total supply is 10 million EKUBO. The initial distribution split it into equal thirds for the airdrop, the team and the DAO sale. The token guide explains each allocation.',
    questions: [
      'What is the total supply of EKUBO?',
      'How were EKUBO tokens originally distributed?'
    ],
    aliases: [
      'total supply',
      'token supply',
      'EKUBO supply',
      'initial distribution',
      'tokenomics',
      'EKUBO tokenomics'
    ]
  },
  proposal: {
    title: 'Creating a governance proposal',
    path: 'products/governance#create-a-proposal',
    answer:
      'Check the current voting weight threshold in **Governance** → **Info**. You need enough voting weight and no other active proposal of your own. Use **Create proposal** to describe the change and add the calls. Keep those calls for execution.',
    questions: [
      'How do I submit a DAO proposal?',
      'What voting weight do I need to create a proposal?'
    ],
    aliases: ['governance proposal', 'create proposal', 'new proposal', 'proposal threshold']
  },
  undelegate: {
    title: 'Unstaking EKUBO',
    path: 'products/governance#stake-and-delegate',
    answer:
      'Connect the Starknet wallet you used to stake. On **Delegates**, open **My delegates**, select **Undelegate** on the relevant delegation and enter the amount. Check the withdrawal details in your wallet.',
    questions: ['How do I unstake EKUBO?', 'Where can I withdraw part of a delegation?'],
    aliases: ['unstake', 'unstaking', 'withdraw staked EKUBO', 'undelegate']
  },
  liquidity: {
    title: 'Adding liquidity',
    path: 'user-guides/add-liquidity#add-liquidity-step-by-step',
    answer:
      'Go to **Pool** → **Create position**. Choose the pair and pool, set a price range if applicable and enter a deposit amount. The form calculates the other token amount. To add to an existing position, open it and choose **Add liquidity**.',
    questions: [
      'How do I provide liquidity?',
      'Where can I create a new LP position?',
      'Can I add more liquidity to an existing position?'
    ],
    aliases: ['provide liquidity', 'liquidity', 'add liquidity', 'create position', 'create a pool']
  },
  positions: {
    title: 'Finding your positions',
    path: 'user-guides/add-liquidity#open-a-position-you-own',
    answer:
      'In **Pool** → **Your positions**, check that you’re using the wallet that owns the position NFT. Newly created positions can take a moment to appear. Select **Show closed** to include positions you’ve fully withdrawn.',
    questions: [
      'Why can’t I find my liquidity position?',
      'Where do I see closed positions?',
      'I just added liquidity. Why is my position missing?'
    ],
    aliases: [
      'missing position',
      'positions',
      'position missing',
      'my positions',
      'closed positions',
      'show closed'
    ]
  },
  withdraw: {
    title: 'Withdrawing liquidity',
    path: 'user-guides/add-liquidity#withdraw-or-close-a-position',
    answer:
      'Open your position under **Pool**, choose **Withdraw** and select a percentage. A partial withdrawal also collects all accrued swap fees less the protocol fee. Withdrawing 100% closes the position.',
    questions: [
      'How do I withdraw liquidity?',
      'Can I take out part of my LP position?',
      'How do I close a position?'
    ],
    aliases: [
      'withdraw liquidity',
      'remove liquidity',
      'close position',
      'close a position',
      'partial withdrawal'
    ]
  },
  collect_fees: {
    title: 'Collecting LP fees',
    path: 'user-guides/add-liquidity#collect-fees',
    answer:
      'Open your position under **Pool**. On EVM chains choose **Claim fees**. On Starknet choose **Withdraw** → **Fees only** to collect swap fees while leaving the liquidity in place.',
    questions: [
      'How do I collect my LP fees?',
      'How can I withdraw only fees on Starknet?',
      'Can I claim swap fees without removing liquidity?'
    ],
    aliases: [
      'claim fees',
      'LP fee',
      'LP fees',
      'collect fees',
      'collect LP fees',
      'claim LP fees',
      'withdraw only my fees',
      'fees only',
      'withdraw only fees'
    ]
  },
  range: {
    title: 'Out-of-range positions',
    path: 'user-guides/add-liquidity#when-the-price-leaves-your-range',
    answer:
      'Outside its price range, a position holds just one token and stops earning swap fees. Earlier fees remain claimable. It starts earning again when the price returns to the range and trades use its liquidity.',
    questions: [
      'What happens when my position goes out of range?',
      'Why is my out-of-range position all in one token?',
      'Can I still collect fees earned before the price left my range?'
    ],
    aliases: ['out of range', 'price leaves my range', 'outside my range']
  },
  rewards: {
    title: 'Claiming rewards',
    path: 'products/rewards#how-to-claim-rewards',
    answer:
      'Open **Rewards** with the wallet that owns the position. Under **Claims**, check **Claimable** for each network. New earnings become claimable after a distribution, and **Merkl rewards** have a separate claim button when ready.',
    questions: [
      'Where do I claim my liquidity rewards?',
      'Why are my Merkl incentives still pending?',
      'Why is my claimable amount lower than my total earned?'
    ],
    aliases: [
      'claim rewards',
      'rewards',
      'claimable',
      'Merkl rewards',
      'Merkl incentives',
      'pending rewards'
    ]
  },
  incentives: {
    title: 'Liquidity incentive eligibility',
    path: 'products/rewards#campaigns',
    answer:
      'Each campaign defines its network, eligible pairs, dates, lockers and extensions. Rewards depend on the market depth your position provides near the current price, so two deposits of equal value can earn different amounts.',
    questions: [
      'How do I know if my position qualifies for incentives?',
      'How are liquidity rewards calculated?',
      'Why do two deposits of the same size earn different rewards?'
    ],
    aliases: [
      'incentive eligibility',
      'incentives',
      'reward eligibility',
      'liquidity incentives',
      'incentive campaigns',
      'rewards calculated'
    ]
  },
  token: {
    title: 'The EKUBO token',
    path: 'user-guides/ekubo-token',
    answer:
      'EKUBO is the DAO’s governance token. It originates on Ethereum and is bridged to Starknet through StarkGate. The token guide lists the official address on each chain and explains how staked EKUBO gives voting power on Starknet.',
    questions: [
      'What is the EKUBO token used for?',
      'Where can I verify the EKUBO token address?',
      'Which network is native EKUBO on?'
    ],
    aliases: ['EKUBO token address', 'native EKUBO', 'EKUBO governance token', 'governance token']
  },
  governance: {
    title: 'Staking, delegation and voting',
    path: 'products/governance#stake-and-delegate',
    answer:
      'Ekubo governance runs on Starknet. On **Delegates**, staked EKUBO can give voting power to your own address or another delegate. If you delegate to yourself, open an active proposal under **Proposals** to vote.',
    questions: [
      'How do I delegate my EKUBO?',
      'Can I vote on DAO proposals myself?',
      'Where does EKUBO staking happen?'
    ],
    aliases: [
      'delegate EKUBO',
      'delegate to myself',
      'stake EKUBO',
      'EKUBO staking',
      'DAO voting',
      'governance'
    ]
  },
  revenue: {
    title: 'Protocol revenue and buybacks',
    path: 'products/revenue',
    answer:
      'The DAO’s buyback contracts use protocol fees from participating Positions contracts to purchase EKUBO over time through DCA orders. The proceeds go to the DAO. Some deployments send revenue through other routes.',
    questions: [
      'How do EKUBO buybacks work?',
      'Where does protocol revenue go?',
      'What funds the DAO’s token buybacks?'
    ],
    aliases: ['buybacks', 'buyback', 'protocol revenue', 'DAO revenue']
  }
} satisfies Record<string, Guide>;
