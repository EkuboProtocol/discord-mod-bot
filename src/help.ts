import type { Routes } from './support';
import {
  guides,
  isDeveloperGuide,
  isGuide,
  topics,
  type GuideTopic,
  type HelpTopic
} from './help/catalog';
import { localTopic } from './help/search';

export { HELP_CRITERIA, HELP_TOPICS, type HelpTopic } from './help/catalog';

export const QUESTION_LIMIT = 500;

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
  if (!question) return { topic: 'other' };
  const topic = localTopic(question);
  return topic ? { topic } : { question };
}

const destination = (id: string | undefined, fallback: string) => (id ? `<#${id}>` : fallback);

function guide(topic: GuideTopic, label: string) {
  const [page, section] = guides[topic].path.split('#');
  const path = (page ? page + '/' : '') + (section ? '#' + section : '');
  return `[${label}](https://ekubo.org/docs/${path})`;
}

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
      'Use the `question` field in `/help` to type a question or pick a suggestion. Try “How do I collect my LP fees?”',
      `**Using Ekubo** · Read the ${guide('docs', 'docs')} or ask in ${support} with the network and error.`,
      `**Building with Ekubo** · Start with the ${guide('integration', 'integration guides')}, ${guide('api', 'API reference')} or ${guide('sdk', 'SDKs')}. Ask in ${devs} for help.`,
      `**Token logos and listings** · Submit a change to ${tokens}. Include the chain and token contract.`,
      `**Partnerships** · Share a short public summary and one specific request in ${support}.`,
      `**Suspicious messages** · Report them in ${reports}. ${safety}`
    ].join('\n\n');
  }

  const title = `**${topics[topic].title}**`;
  if (isGuide(topic)) {
    const links = [guide(topic, topic === 'integration' ? 'Integration guides' : 'Read the guide')];
    if (topic === 'integration') {
      links.push(
        guide('quoter', 'Quoter API'),
        guide('router', 'Yul Router'),
        guide('sdk', 'SDKs'),
        guide('widget', 'Widgets'),
        guide('contracts', 'Contracts'),
        guide('starknet', 'Starknet')
      );
    } else if (topic === 'api') {
      links.push(guide('quoter', 'Quoter API'));
    }
    const followUp = isDeveloperGuide(topic)
      ? `Questions? Ask in ${devs}.`
      : `Need help? Ask in ${support}.`;
    return `${title}\n${guides[topic].answer}\n\n${links.join(' · ')}\n${followUp}`;
  }

  const answers = {
    listing: `Open a pull request in ${tokens} for \`curated-tokens.json\`. Include the network, token contract and logo source. If you already opened one, share its link once in ${support}. Submissions are reviewed individually.`,
    partnership: `Post once in ${support} with a short public summary of your project, how it would benefit Ekubo users and the decision you need from the team. Leave out confidential details.`,
    scam: `${safety} Avoid links from unsolicited messages. Report suspected impersonation in ${reports} with a message link or a screenshot with personal information hidden.`,
    security: `Keep vulnerability details, code and reproduction steps out of Discord. Ask in ${support} for a private reporting channel without describing the issue. Staff will never DM you first.`,
    verification: `Read ${rules} and follow the verification instructions there. If access is still missing, check whether the ✅ reaction is active on the verification post.`,
    support: `Ask once in ${support}. Include your network, what you tried, what you expected and any error. Keep follow-ups with the original question. No need to tag the team.\n\n${safety}`
  };
  return `${title}\n${answers[topic]}`;
}
