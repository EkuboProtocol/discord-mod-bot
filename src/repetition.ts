import { createHash } from 'node:crypto';

export interface RepeatReference {
  readonly channelId: string;
  readonly messageId: string;
}

export interface RepeatInput extends RepeatReference {
  readonly guildId: string;
  readonly authorId: string;
  readonly at: number;
  readonly content: string;
  readonly staffTargets: readonly string[];
  readonly hasAttachments: boolean;
  readonly isReply: boolean;
  readonly inSupport?: boolean;
}

interface RepeatDetails {
  readonly reason: string;
  readonly original: RepeatReference;
  readonly count: number;
}

export type RepeatDecision =
  | { readonly kind: 'pass' }
  | (RepeatDetails & { readonly kind: 'remind' | 'review' })
  | (RepeatDetails & { readonly kind: 'remove'; readonly copies: readonly RepeatReference[] });

const DAY = 24 * 60 * 60_000;
const BURST = 2 * 60_000;
const MAX_MEMBERS = 2048;
const MAX_EVENTS = 32;
const SHORT = 120;
const PASS = { kind: 'pass' } as const;

function normalized(content: string, staffTargets: readonly string[]): string {
  const stripped = content
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/<@(?:!|&)?(\d+)>/g, (tag: string, id: string) =>
      staffTargets.includes(id) ? ' ' : tag
    )
    .replace(/\s+/g, ' ')
    .trim();
  return /^[!?.]+$/.test(stripped) ? '?' : stripped.replace(/[!?., ]+$/u, '');
}

function fingerprint(text: string): string {
  return text ? createHash('sha256').update(text).digest('hex') : '';
}

export function repeatFingerprint(content: string, staffTargets: readonly string[] = []): string {
  return fingerprint(normalized(content, staffTargets));
}

const CONTACT =
  /\b(?:admins?|mods?|moderators?|team|staff|devs?|support|help|contact|proposal|partnership|integration)\b/;
// Only empty requests can match other wordings. Anything carrying additional
// context has to be an actual duplicate to qualify for cleanup.
const NUDGE_WORDS = new Set(
  `hey hello hi gm yo pls plz please kindly ping bump help check answer reply respond update updates
   any anyone anybody someone somebody around there here online available are is you
   admin admins mods mod moderator moderators team staff support dev devs`.split(/\s+/)
);
const HELP_REQUEST =
  /^(?:(?:i )?need (?:some )?help|(?:can|could) (?:you|anyone|someone) (?:help|check|respond|reply)(?: me)?)$/;
const REQUEST_PREFIX = /^(?:(?:can|could|may) i|i (?:want|need) to|(?:who|how) (?:do|can) i) /;
const ASK_STAFF =
  /^(?:contact|(?:speak|talk) (?:with|to)|reach|(?:i am )?looking for) (?:(?:a|an|the) )?(?:team(?: member)?|admin|mod|moderator|dev|support)$/;
const ACKNOWLEDGEMENT =
  /^(?:yes|yeah|yep|ok|okay|no|nope|thanks?|thank you|ty|thx|sure|np|alright)$/;
const EVIDENCE = /[\d@#`/:=]|\S\.\S/u;

function nudge(text: string, staffTargets: readonly string[]): boolean {
  if (!text) return staffTargets.length > 0;
  if (text.length > SHORT) return false;
  if (text === '?') return true;
  const phrase = text.replace(/[!?,]+/g, ' ').trim();
  if (/^(?:support|admin|staff|moderator|team) (?:is )?here$/.test(phrase)) return false;
  const request = phrase.replace(/^(?:hi|hey|hello|please|pls) +/, '');
  const question = request.replace(REQUEST_PREFIX, '');
  return (
    phrase.split(/\s+/).every(word => NUDGE_WORDS.has(word)) ||
    HELP_REQUEST.test(request) ||
    ((request !== question || /^(?:i am )?looking for /.test(question)) && ASK_STAFF.test(question))
  );
}

/** Narrow enough to exempt from a scam verdict. Unknown mentions, links and details stay out. */
export function isAttentionOnly(content: string, staffTargets: readonly string[]): boolean {
  return nudge(normalized(content, staffTargets), staffTargets);
}

interface Entry extends RepeatReference {
  readonly at: number;
  readonly key: string;
  readonly targets: readonly string[];
  readonly inSupport: boolean;
  readonly attention: boolean;
  readonly contact: boolean;
  readonly disposable: boolean;
  readonly original: RepeatReference;
  readonly groupId: string;
  readonly started: number;
  readonly count: number;
}

function reference({ channelId, messageId }: RepeatReference): RepeatReference {
  return { channelId, messageId };
}

function entry(input: RepeatInput): Entry | undefined {
  const text = normalized(input.content, input.staffTargets);
  if (EVIDENCE.test(text) || ACKNOWLEDGEMENT.test(text)) return;
  const attention = nudge(text, input.staffTargets);
  const contact = CONTACT.test(text) || input.staffTargets.length > 0;
  if (input.isReply && !contact) return;
  if (!text && !attention) return;
  return {
    ...reference(input),
    at: input.at,
    key: fingerprint(text),
    targets: input.staffTargets,
    inSupport: input.inSupport === true,
    attention,
    contact,
    disposable: text.length <= SHORT,
    original: reference(input),
    groupId: input.messageId,
    started: input.at,
    count: 1
  };
}

function sameText(previous: Entry, next: Entry) {
  return next.key !== '' && next.key === previous.key;
}

function match(previous: Entry, next: Entry, consecutive: boolean): boolean {
  // A string of greetings followed by a first request is an introduction.
  if (!previous.contact && next.contact) return false;
  const burst = next.at - previous.at < BURST;
  if (sameText(previous, next) && (burst || next.contact)) return true;
  if (!next.attention) return false;
  if (next.targets.some(id => previous.targets.includes(id))) return true;
  return burst && consecutive && previous.attention;
}

function decision(previous: Entry, next: Entry): RepeatDecision {
  const reason = sameText(previous, next) ? 'Repeated message' : 'Repeated requests for attention';
  const details = { reason, original: next.original, count: next.count };
  if (next.count === 2 && !next.contact) return PASS;
  if (next.count === 2) return { kind: 'remind', ...details };
  if (!next.disposable) return { kind: 'review', ...details };
  const copies = previous.count === 2 && previous.disposable ? [reference(previous)] : [];
  return { kind: 'remove', ...details, copies };
}

function splitMention(last: Entry, next: Entry): boolean {
  return (
    !next.key &&
    next.targets.length > 0 &&
    last.channelId === next.channelId &&
    next.at - last.at < 30_000 &&
    last.count === 1 &&
    last.targets.length === 0 &&
    !last.attention
  );
}

function advance(history: readonly Entry[], next: Entry): { item: Entry; result: RepeatDecision } {
  const last = history.at(-1);
  if (last && splitMention(last, next)) {
    return {
      item: { ...next, groupId: last.groupId, original: last.original, started: last.started },
      result: PASS
    };
  }

  const prior = history.findLast(previous => match(previous, next, previous === last));
  if (!prior) return { item: next, result: PASS };
  // Keep the issue identity even when the member follows a redirect. The support
  // post becomes the new original and alternating channels cannot reset it again.
  const previous = history.findLast(item => item.groupId === prior.groupId) ?? prior;
  if (next.inSupport && !previous.inSupport)
    return { item: { ...next, groupId: previous.groupId }, result: PASS };

  const item = {
    ...next,
    contact: previous.contact || next.contact,
    groupId: previous.groupId,
    inSupport: previous.inSupport,
    started: previous.started,
    original: previous.original,
    count: previous.count + 1
  };
  return { item, result: decision(previous, item) };
}

/** One tracker per gateway. Observe synchronously in arrival order, before any remote work. */
export function createRepeatTracker() {
  const members = new Map<string, Entry[]>();
  return {
    forget(authorId: string, guildId: string, messageId: string): void {
      const key = `${guildId}:${authorId}`;
      const history = members.get(key);
      if (!history) return;
      const root = history.findLast(item => item.original.messageId === messageId);
      if (!root) return;
      // A support redirect may have replaced this original. Deleting an older
      // message or one of our own cleanup targets must not clear the new case.
      const latest = history.findLast(item => item.groupId === root.groupId);
      if (latest?.original.messageId !== messageId) return;
      const keep = history.filter(item => item.groupId !== root.groupId);
      if (keep.length) members.set(key, keep);
      else members.delete(key);
    },
    observe(input: RepeatInput): RepeatDecision {
      if (input.hasAttachments) return PASS;
      const next = entry(input);
      if (!next) return PASS;
      const key = `${input.guildId}:${input.authorId}`;
      const history = (members.get(key) ?? []).filter(item => next.at - item.started < DAY);
      if (history.some(item => item.messageId === next.messageId || item.at > next.at)) return PASS;
      const { item, result } = advance(history, next);
      members.delete(key);
      members.set(key, [...history.slice(1 - MAX_EVENTS), item]);
      for (const [id, events] of members) {
        if (members.size <= MAX_MEMBERS && next.at - events[events.length - 1].at < DAY) break;
        members.delete(id);
      }
      return result;
    }
  };
}
