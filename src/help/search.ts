import { topicKeys, topics, type Topic } from './catalog';

const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const common = new Set(
  'a an and are can do does ekubo for how i in is it my of on or the to use using we what where which with you'.split(
    ' '
  )
);
const words = (text: string) =>
  normalize(text)
    .split(' ')
    .filter(word => word && !common.has(word));

const exact = new Map<string, Topic>();
const index = topicKeys.map(topic => {
  const { title, aliases, questions } = topics[topic];
  for (const term of [title, ...aliases, ...questions]) exact.set(normalize(term), topic);
  return {
    topic,
    keywords: words([title, ...aliases].join(' ')),
    labels: [title, ...aliases].map(normalize),
    examples: questions.map(question => ({ question, tokens: words(question) }))
  };
});

// Only resolve whole phrases here. A longer question containing a known term may
// ask something different (e.g. business integration vs integrating the SDK).
export function localTopic(question: string): Topic | undefined {
  const text = normalize(question);
  const subject = text
    .replace(/^(?:(?:how )?(?:do|can|could|should) (?:i|we)|how to|(?:i|we) want to) /, '')
    .replace(/\bour\b/g, 'my');
  return (
    exact.get(text) ??
    exact.get(subject) ??
    exact.get(subject.replace(/ (?:docs|guides?|help)$/, ''))
  );
}

const popular: Topic[] = [
  'integration',
  'swap_errors',
  'collect_fees',
  'rewards',
  'listing',
  'wallet',
  'orders',
  'support'
];

function relevance(terms: string[], tokens: string[], keywords: string[]) {
  let points = 0;
  for (const term of terms) {
    if (tokens.includes(term)) points += 4;
    else if (tokens.some(word => word.startsWith(term))) points += 3;
    else if (keywords.includes(term)) points += 2;
    else if (keywords.some(word => word.startsWith(term))) points++;
    else return 0;
  }
  return points;
}

function bestExample(entry: (typeof index)[number], terms: string[]) {
  let question = topics[entry.topic].questions[0];
  let score = 0;
  for (const example of entry.examples) {
    const points = relevance(terms, example.tokens, entry.keywords);
    if (points > score) {
      question = example.question;
      score = points;
    }
  }
  return { question, score };
}

// Autocomplete runs on each keystroke. Never echo input or call an external service.
export function suggestQuestions(input: string): string[] {
  const match = localTopic(input);
  const query = normalize(input);
  const selected = match && topics[match].questions.find(question => normalize(question) === query);
  if (selected) return [selected];

  const terms = words(input);
  if (!terms.length) return popular.map(topic => topics[topic].questions[0]);

  const hits: { question: string; score: number }[] = [];
  for (const entry of index) {
    const hit = bestExample(entry, terms);
    if (entry.topic === match) hit.score = Infinity;
    if (!hit.score) continue;
    if (entry.labels.some(label => label.startsWith(query))) hit.score += 4;
    hits.push(hit);
  }
  return hits
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(hit => hit.question);
}
