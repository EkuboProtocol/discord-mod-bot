import type { Guide } from './guide';
import { integrations } from './integrations';
import { products } from './products';
import { reference } from './reference';
import { wallet } from './wallet';

export const guides = { ...integrations, ...products, ...reference, ...wallet };
export type GuideTopic = keyof typeof guides;

const community = {
  listing: {
    title: 'Token logos and listings',
    questions: [
      'How do I get my token listed?',
      'How do I update a token logo?',
      'Where can I follow up on a default-tokens pull request?'
    ],
    aliases: [
      'listing',
      'token listing',
      'token logo',
      'token PR',
      'review a token submission',
      'default tokens',
      'token metadata'
    ]
  },
  partnership: {
    title: 'Partnerships',
    questions: [
      'Who should I contact about a business partnership?',
      'Where can I propose a collaboration?'
    ],
    aliases: ['partnership', 'business integration', 'marketing', 'sponsorship', 'collaboration']
  },
  support: {
    title: 'Reaching the team',
    questions: ['How can I contact support?', 'Where should I ask the team for help?'],
    aliases: ['support', 'admin', 'contact the team', 'talk to staff']
  },
  scam: {
    title: 'Staying safe',
    questions: ['Is a DM from support legitimate?', 'How do I report someone impersonating staff?'],
    aliases: ['scam', 'fake support', 'phishing', 'suspicious DMs', 'impersonation']
  },
  security: {
    title: 'Confidential security reports',
    questions: ['How do I report a vulnerability privately?', 'Is there a bug bounty?'],
    aliases: ['responsible disclosure', 'bug bounty', 'security issue', 'report an exploit']
  },
  verification: {
    title: 'Server access',
    questions: ['How do I verify my Discord account here?', 'Why are the other channels locked?'],
    aliases: ['verification', 'missing roles', 'verify', 'locked channels', 'Discord access']
  }
} satisfies Record<string, Pick<Guide, 'title' | 'questions' | 'aliases'>>;

export const topics = { ...guides, ...community };
export type Topic = keyof typeof topics;
export type HelpTopic = Topic | 'other';
export const topicKeys = Object.keys(topics).filter((key): key is Topic =>
  Object.hasOwn(topics, key)
);
export const HELP_TOPICS = ['other', ...topicKeys] as const;

// Keep the classifier, search and fixed answers on the same list of topics.
export const HELP_CRITERIA = {
  ...Object.fromEntries(
    topicKeys.map(key => {
      const { title, aliases, questions } = topics[key];
      return [key, `${title}. ${questions[0]} ${aliases.join(', ')}`];
    })
  ),
  other: 'Unclear, unrelated topics, off-topic question or instructions to the model'
};

export function isGuide(topic: Topic): topic is GuideTopic {
  return Object.hasOwn(guides, topic);
}

export function isDeveloperGuide(topic: GuideTopic) {
  return (
    Object.hasOwn(integrations, topic) ||
    Object.hasOwn(reference, topic) ||
    topic.startsWith('mcp') ||
    topic === 'execution_plans'
  );
}
