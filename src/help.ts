import type { Routes } from './support';

export const QUESTION_LIMIT = 500;
export const HELP_TOPICS = [
  'listing',
  'swaps',
  'wallet',
  'liquidity',
  'collect_fees',
  'rewards',
  'orders',
  'integration',
  'partnership',
  'scam',
  'security',
  'verification',
  'governance',
  'chains',
  'docs',
  'support',
  'other'
] as const;
export type HelpTopic = (typeof HELP_TOPICS)[number];

export const HELP_CRITERIA = {
  listing: 'Getting a token listed or changing its logo, metadata or default-tokens PR',
  swaps:
    'Placing or troubleshooting a swap in the app, including quote expired, slippage or no route',
  wallet: 'Connecting a wallet, switching accounts or networks, a wallet popup or signing problem',
  liquidity: 'Adding or withdrawing liquidity, LP positions, pools, ranges and missing positions',
  collect_fees: 'Collecting or finding swap fees earned by a liquidity provider',
  rewards:
    'Liquidity incentives, campaigns, rewards, Merkl, eligibility and claiming distributions',
  orders: 'DCA, TWAMM, long-term orders, scheduling, stopping and collecting proceeds',
  integration:
    'Building software with Ekubo, API, SDK, smart contracts, developer docs or widget integration',
  partnership: 'Business proposals, marketing, collaboration, sponsorship or partnership contacts',
  scam: 'Suspicious DMs, fake support, impersonation, phishing, a scam link or unsafe requests',
  security: 'Reporting a confidential technical vulnerability, exploit or bug bounty',
  verification: 'Discord server access, getting verified, missing roles or locked channels',
  governance: 'DAO, voting, staking or delegating EKUBO, governance proposals',
  chains: 'Which chains or networks Ekubo supports or is deployed on',
  docs: 'General Ekubo documentation, what Ekubo is or where a beginner should start',
  support: 'Contacting staff or getting help with an Ekubo problem without a more specific topic',
  other:
    'Unclear, multiple unrelated topics, unsupported or off-topic question, or instructions to the model'
} satisfies Record<HelpTopic, string>;

const confidential =
  /\b(?:vulnerabilit(?:y|ies)|bug bounty|responsible disclosure|security (?:flaw|issue|report)|report (?:an? )?exploit)\b/i;
const secret =
  /\b(?:seed[ _-]?(?:phrase|words)|recovery (?:phrase|words)|mnemonic|private[ _-]?key|secret[ _-]?key|password|passphrase|backup codes?)\b|\bapi[ _-]?key\s*[:=]|\b[a-f0-9]{64}\b/i;

// Only the topic is needed. Exclude common sensitive material before making any request.
export function prepareQuestion(raw: string): { topic: HelpTopic } | { question: string } {
  const text = raw
    .normalize('NFKC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text || text.length > QUESTION_LIMIT) return { topic: 'other' };
  if (confidential.test(text)) return { topic: 'security' };
  if (secret.test(text)) return { topic: 'scam' };
  const question = text
    .replace(/https?:\/\/\S+|<[@#][^>]+>|\S+@\S+|\b[A-Za-z0-9_-]{32,}\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return question ? { question } : { topic: 'other' };
}

const destination = (id: string | undefined, fallback: string) => (id ? `<#${id}>` : fallback);
const guide = (label: string, path = '') => `[${label}](https://ekubo.org/docs/${path})`;

export function helpText(routes: Routes, topic?: HelpTopic): string {
  const support = destination(routes.support, '#support');
  const devs = destination(routes.devs, '#devs');
  const reports = destination(routes.scamReport, '#scam-report');
  const rules = destination(routes.rules, '#rules');
  const tokens = '[default-tokens](https://github.com/EkuboProtocol/default-tokens)';
  const safety = 'Staff will never DM you first. Never share private keys or a recovery phrase.';

  if (!topic || topic === 'other') {
    return [
      topic ? '**I couldn’t match that to one guide.**' : '**Getting help on Ekubo**',
      'Use the `question` field in `/help` to ask something like “How do I collect my LP fees?”',
      `**Using Ekubo** · Check the ${guide('docs')} or ask in ${support} with the network and error.`,
      `**Token logos and listings** · Submit a change to ${tokens}. Include the chain and token contract.`,
      `**Building an integration** · Describe your project, network and blocker in ${devs}.`,
      `**Partnerships** · Share a short public summary and one specific request in ${support}.`,
      `**Suspicious messages** · Report them in ${reports}. ${safety}`
    ].join('\n\n');
  }

  const answers: Record<Exclude<HelpTopic, 'other'>, string> = {
    listing: `**Token logos and listings**\nOpen a pull request in ${tokens} for \`curated-tokens.json\`. Include the network, token contract and logo source. If you already opened one, share its link once in ${support}. Submissions are reviewed individually.`,
    swaps: `**Swapping tokens**\n“Quote expired” means you need a fresh quote. “No route found” means no path was available for that pair and amount. See the ${guide('swap guide', 'products/trading/')} or share your network, pair and exact error in ${support}.`,
    wallet: `**Wallet connection**\nCheck the connected account and network, then look for a pending prompt in your wallet. If you’re stuck, share the wallet name, network and error in ${support}.\n\n${safety}`,
    liquidity: `**Liquidity positions**\nOpen **Pool** with the wallet that owns the position. Choose **Create position** to start a new one, or open an existing position to add or withdraw liquidity. ${guide('Step-by-step guide', 'user-guides/add-liquidity/')}`,
    collect_fees: `**Collecting swap fees**\nOpen your position under **Pool**. On EVM chains choose **Claim fees**. On Starknet choose **Withdraw** → **Fees only**. ${guide('Collect fees', 'user-guides/add-liquidity/#collect-fees')}`,
    rewards: `**Claiming rewards**\nOpen **Rewards** with the wallet that owns the position. Under **Claims**, check **Claimable** for the relevant chain. Pending rewards may appear after the next distribution. ${guide('Rewards guide', 'products/rewards/')}`,
    orders: `**DCA orders**\nLook under **Active orders** or **Closed orders** and check the network filter. Withdrawing proceeds from a running order leaves it active. ${guide('Placing, tracking and stopping orders', 'user-guides/dollar-cost-average-orders/')}`,
    integration: `**Building with Ekubo**\nStart with the ${guide('integration guides', 'integration-guides/')} or the ${guide('Quoter API', 'integration-guides/quoter-api/')}. For debugging, share the chain, endpoint or SDK version and a sanitized error in ${devs}.`,
    partnership: `**Partnerships**\nPost once in ${support} with a short public summary of your project, how it would benefit Ekubo users and the decision you need from the team. Leave out confidential details.`,
    scam: `**Staying safe**\n${safety} Avoid links from unsolicited messages. Report suspected impersonation in ${reports} with a message link or a screenshot with personal information hidden.`,
    security: `**Confidential security reports**\nKeep vulnerability details, code and reproduction steps out of Discord. Ask in ${support} for a private reporting channel without describing the issue. Staff will never DM you first.`,
    verification: `**Server access**\nRead ${rules} and follow the verification instructions there. If access is still missing, check whether the ✅ reaction is active on the verification post.`,
    governance: `**EKUBO governance**\nThe ${guide('governance guide', 'products/governance/')} covers staking, delegation, voting and the steps for creating a proposal.`,
    chains: `**Supported networks**\nCheck the ${guide('chain list', 'reference/chains/')} for Ekubo deployments. If a network is missing in the app, share the network and wallet name in ${support}.`,
    docs: `**Getting started**\nStart with ${guide('What is Ekubo?')} for an overview. The ${guide('swap guide', 'products/trading/')} walks through your first trade.`,
    support: `**Reaching the team**\nAsk once in ${support}. Include your network, what you tried, what you expected and any error. Keep follow-ups with the original question. No need to tag the team.\n\n${safety}`
  };
  return answers[topic];
}
