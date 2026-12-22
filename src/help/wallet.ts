import type { Guide } from './guide';

export const wallet = {
  mcp: {
    title: 'Connecting to the Ekubo MCP server',
    path: 'products/mcp-server',
    answer:
      'Add Ekubo as a remote MCP server using the Streamable HTTP endpoint in the guide. The public server needs no API key. It can read pool data, compare quotes and prepare unsigned transactions.',
    questions: [
      'How do I connect my AI agent to Ekubo’s MCP server?',
      'Do I need an API key to use the public MCP server?',
      'What can an agent do with Ekubo MCP?'
    ],
    aliases: ['MCP', 'MCP server', 'Model Context Protocol', 'public MCP endpoint']
  },
  mcp_protocols: {
    title: 'Protocols and networks in MCP',
    path: 'wallet/protocols',
    answer:
      'The public MCP server supports EVM networks. It can read Uniswap pools, prepare Aave and Morpho actions and compare cross-chain quotes from Across, LayerZero and LI.FI. The protocol table lists the chains and actions available for each service.',
    questions: [
      'Which protocols does the Ekubo MCP server support?',
      'Does MCP work on Starknet or only on EVM networks?',
      'Can my agent use Aave and Morpho through Ekubo MCP?'
    ],
    aliases: ['MCP protocols', 'MCP networks', 'MCP chains', 'MCP protocol support']
  },
  mcp_quotes: {
    title: 'Comparing quotes with an AI agent',
    path: 'integration-guides/compare-swap-quotes-with-an-agent',
    answer:
      'For a same-chain EVM comparison, resolve both tokens with `list_tokens`, express the amount in base units and call `get_quotes_with_plans`. Omit `sender` and `slippage_bps` to get indicative quotes without transaction data.',
    questions: [
      'How can an AI agent compare swap quotes?',
      'Can I compare Ekubo and 0x quotes through MCP without connecting a wallet?',
      'How do I get an indicative quote with get_quotes_with_plans?'
    ],
    aliases: ['MCP quotes', 'get_quotes_with_plans', 'compare quotes with MCP', 'agent swap quotes']
  },
  mcp_positions: {
    title: 'Monitoring LP positions with MCP',
    path: 'integration-guides/manage-lp-positions-with-mcp',
    answer:
      'Use `get_positions_by_owner` to find Ekubo positions. Indexed balances can lag, so use the returned `current_state_reads` for current liquidity and fees. For Uniswap v3 or v4, use `prepare_uniswap_reads` with the position token IDs.',
    questions: [
      'How can an LP bot monitor Ekubo positions and fees?',
      'How do I read Uniswap positions through MCP?',
      'Why does my MCP position balance differ from the on-chain balance?'
    ],
    aliases: [
      'LP bot',
      'MCP positions',
      'get_positions_by_owner',
      'prepare_uniswap_reads',
      'current_state_reads'
    ]
  },
  execution_plans: {
    title: 'Execution plans for Ekubo wallets',
    path: 'wallet/producers',
    answer:
      'An execution plan lists unsigned EVM calls in order. Your MCP server hosts the plan and returns an `artifact_reference`. The agent passes that reference through unchanged so the wallet can fetch and verify the plan itself.',
    questions: [
      'How do I build an MCP server that prepares plans for Ekubo wallets?',
      'What does an execution plan contain?',
      'Should my agent send the plan body or an artifact reference?'
    ],
    aliases: ['execution plan', 'plan producer', 'artifact_reference', 'execution_plan_reference']
  },
  wallet: {
    title: 'Wallet connection and prompts',
    path: 'wallet',
    answer:
      'Check the connected account and network, then open your wallet to look for a pending prompt. Cloud Wallet runs in your browser, and the desktop app needs to be running on your computer. Staff will never DM you first. Never share private keys or a recovery phrase.',
    questions: [
      'Why won’t my wallet connect?',
      'Where is the wallet prompt?',
      'Does Ekubo Wallet run in my browser or on my computer?'
    ],
    aliases: [
      'wallet connection',
      'wallet',
      'connect wallet',
      'wallet popup',
      'wallet prompt',
      'Ekubo Wallet'
    ]
  },
  cloud_wallet: {
    title: 'Ekubo Cloud Wallet',
    path: 'wallet/cloud',
    answer:
      'Cloud Wallet is a hosted EVM wallet. Its remote MCP connection uses OAuth so you can choose which accounts an agent can access and limit it to read-only access. On enabled networks, Ekubo’s service signer has full account authority and the service enforces your rules offchain.',
    questions: [
      'How does an AI agent connect to Ekubo Cloud Wallet?',
      'Can I give an agent read-only access to Cloud Wallet?',
      'Who controls the signer in Cloud Wallet?'
    ],
    aliases: ['cloud wallet', 'hosted wallet', 'cloud wallet OAuth', 'cloud signer']
  },
  wallet_install: {
    title: 'Desktop installation and WalletConnect',
    path: 'wallet/install',
    answer:
      'Ekubo Wallet has desktop builds for Apple Silicon Macs and x86-64 Windows and Linux. To pair a dapp, copy its pairing URI directly into the desktop app’s **WalletConnect** screen. Sessions end when the app quits or updates, so you’ll need to pair again.',
    questions: [
      'Where can I download the Ekubo desktop wallet for Linux, Windows or macOS?',
      'How do I connect a dapp to Ekubo Wallet with WalletConnect?',
      'Why did WalletConnect disconnect after I restarted the desktop app?'
    ],
    aliases: [
      'WalletConnect',
      'install Ekubo Wallet',
      'desktop wallet download',
      'wallet installer'
    ]
  },
  wallet_agents: {
    title: 'Connecting an agent to the desktop wallet',
    path: 'wallet/agents',
    answer:
      'In Ekubo Wallet, open **Settings → Detected agents** and find the agent on your computer. Choose **Install** on its row and keep the wallet running. If the local bridge version is out of date, repair the connection in Settings and start a new agent session.',
    questions: [
      'How do I connect Codex or Claude Code to the desktop wallet?',
      'Does the wallet need to stay open for a local AI agent?',
      'Why is my local wallet bridge failing after an update?'
    ],
    aliases: ['detected agents', 'local wallet MCP', 'local wallet bridge', 'desktop wallet MCP']
  },
  wallet_policy: {
    title: 'Desktop wallet policies and reviews',
    path: 'wallet/policies',
    answer:
      'The desktop wallet checks each call against the account’s rules in order. The first match decides, and an unmatched call needs owner review. A new account starts with no rules, so transaction requests appear in the **Inbox**.',
    questions: [
      'Why does every desktop wallet transaction go to review?',
      'How does Ekubo Wallet decide which policy rule applies?',
      'Where do I find pending desktop wallet reviews?'
    ],
    aliases: ['desktop signing policy', 'wallet policy', 'wallet inbox', 'transaction review']
  },
  wallet_automations: {
    title: 'Desktop wallet automations',
    path: 'wallet/automations',
    answer:
      'Scheduled automations run while the desktop app is running, even if the agent disconnects. Check **Automations** for the recorded reason a task stopped. A failed simulation or a call that needs owner review can disable it.',
    questions: [
      'Does my agent have to stay online for wallet automations?',
      'Why did my scheduled wallet automation stop?',
      'Do automations keep running after I quit Ekubo Wallet?'
    ],
    aliases: [
      'wallet automation',
      'desktop automations',
      'scheduled automation',
      'wallet scheduler'
    ]
  },
  wallet_security: {
    title: 'Desktop wallet security',
    path: 'wallet/security',
    answer:
      'The desktop app stores account keys in your operating system’s credential store. Agents cannot export them through the wallet’s MCP interface. On Windows and Linux, other software running as your user may be able to read the keys.',
    questions: [
      'Where does the desktop wallet store my account keys?',
      'Can an AI agent export keys through the desktop wallet?',
      'What is the wallet’s credential store limitation on Windows and Linux?'
    ],
    aliases: ['wallet security', 'wallet privacy', 'credential store', 'wallet key storage']
  }
} satisfies Record<string, Guide>;
