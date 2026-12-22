import { describe, expect, test } from 'bun:test';
import {
  createRepeatTracker,
  isAttentionOnly,
  repeatFingerprint,
  type RepeatInput
} from '../src/repetition';

const minute = 60_000;
const hour = 60 * minute;
const staffTargets = ['12345'];

function fixture(tracker = createRepeatTracker()) {
  let seq = 0;
  return (content: string, overrides: Partial<RepeatInput> = {}) =>
    tracker.observe({
      guildId: 'guild',
      authorId: 'author',
      channelId: 'general',
      messageId: String(++seq),
      content,
      at: seq * 1000,
      staffTargets: [],
      isReply: false,
      hasAttachments: false,
      ...overrides
    });
}

describe('repeat detection', () => {
  test('keeps the question and its appended ping together across channels for a day', () => {
    const post = fixture();
    const question = 'Hello admin I would like to discuss a proposal';
    const original = { channelId: 'support', messageId: '1' };
    expect(post(question, { channelId: 'support', inSupport: true }).kind).toBe('pass');
    expect(
      post('<@12345>', { channelId: 'support', inSupport: true, at: 11_000, staffTargets }).kind
    ).toBe('pass');
    expect(
      post(question + ' <@12345>', { staffTargets, at: 15 * hour, isReply: true })
    ).toMatchObject({
      kind: 'remind',
      count: 2,
      original
    });
    expect(post('<@!12345> pls check', { staffTargets, at: 16 * hour })).toMatchObject({
      kind: 'remove',
      count: 3,
      original,
      copies: [{ channelId: 'general', messageId: '3' }]
    });
  });

  test('the next empty nudge after a real request to staff prompts once', () => {
    const post = fixture();
    expect(post('<@12345> could you review my pull request', { staffTargets }).kind).toBe('pass');
    expect(post('just pushed the fix', { at: 20 * minute }).kind).toBe('pass');
    expect(post('<@12345> pls check', { staffTargets, at: 91 * minute }).kind).toBe('remind');
    expect(post('<@12345> The next build fails', { staffTargets, at: 92 * minute }).kind).toBe(
      'pass'
    );
  });

  test('ten short messages across channels keep one original, warn once, then remove only copies', () => {
    const post = fixture();
    const decisions = Array.from({ length: 10 }, (_, i) =>
      post(i % 2 ? '   TｅAm\u200B??  ' : 'team!', { channelId: i % 2 ? 'general' : 'devs' })
    );
    expect(decisions.map(result => result.kind)).toEqual([
      'pass',
      'remind',
      ...Array<'remove'>(8).fill('remove')
    ]);
    expect(decisions[2]).toMatchObject({ copies: [{ channelId: 'general', messageId: '2' }] });
    expect(decisions[9]).toMatchObject({
      original: { channelId: 'devs', messageId: '1' },
      count: 10,
      copies: []
    });
  });

  test('a redirected member can repost once in support, even if the wording changes', () => {
    const post = fixture();
    const support = { inSupport: true, channelId: 'support' };
    expect(post('team?').kind).toBe('pass');
    expect(post('any admin').kind).toBe('remind');
    expect(post('need help', support).kind).toBe('pass');
    const original = { channelId: 'support', messageId: '3' };
    expect(post('team?').kind).toBe('remind');
    expect(post('team?', support)).toMatchObject({
      kind: 'remove',
      original,
      copies: [{ channelId: 'general', messageId: '4' }]
    });
    expect(post('team?')).toMatchObject({ kind: 'remove', original });
    expect(post('team?', support)).toMatchObject({ kind: 'remove', original });
  });

  test('rotating empty requests and greeting floods count as a burst', () => {
    const post = fixture();
    for (const [index, content] of [
      'Need help',
      'looking for team',
      'Can I speak to the team?',
      'Hi, can I reach the team?',
      'I need to talk to the team',
      'any admin?',
      'hi',
      'hello',
      '???',
      '<@&12345>'
    ].entries()) {
      expect(post(content, { staffTargets: content.includes('@') ? staffTargets : [] }).kind).toBe(
        index === 0 ? 'pass' : index === 1 ? 'remind' : 'remove'
      );
    }
  });

  test('repeated bare staff pings match even outside the burst window', () => {
    const post = fixture();
    expect(post('<@&12345>', { staffTargets }).kind).toBe('pass');
    expect(post('<@!12345>', { staffTargets, at: hour }).kind).toBe('remind');
    expect(post('<@12345>', { staffTargets, at: 2 * hour }).kind).toBe('remove');
  });

  test('exact copy floods work without English keywords', () => {
    const post = fixture();
    expect(post('どなたかいますか？').kind).toBe('pass');
    expect(post('どなたかいますか').kind).toBe('pass');
    expect(post('どなたかいますか!!').kind).toBe('remove');
  });

  test('waits through an introduction, even across multiple greetings', () => {
    const post = fixture();
    for (const s of ['hi', 'hello', 'need help', 'my wallet will not open']) {
      expect(post(s).kind).toBe('pass');
    }
    expect(post('need help').kind).toBe('remind');
  });

  test('preserves substantive follow-ups and normal conversation, even rapid-fire', () => {
    const post = fixture();
    for (const content of [
      'Hello',
      'I tried a swap',
      'ETH on Starknet',
      'The wallet popup never opened',
      'yes',
      'yes',
      'yes',
      'Thanks!',
      'thanks!!',
      'thanks'
    ]) {
      expect(post(content).kind).toBe('pass');
    }
    for (let i = 0; i < 3; i++) {
      expect(post('same here', { isReply: true }).kind).toBe('pass');
    }
  });

  test('files, links, evidence, ordinary mentions and empty events never become deletion candidates', () => {
    const post = fixture();
    for (let i = 0; i < 4; i++) {
      expect(post('help', { hasAttachments: true }).kind).toBe('pass');
      for (const content of [
        '<@777> hello',
        'help 0x456ab',
        'help with PR #8',
        'see `execution reverted`',
        'https://example.org',
        'discord.gg/example',
        '',
        '  '
      ]) {
        expect(post(content).kind).toBe('pass');
      }
    }
    expect(post('help').kind).toBe('pass');
  });

  test('routes long duplicates to human review and never offers them for automatic cleanup', () => {
    const post = fixture();
    const text = 'I would like to contact the team about my project. '.repeat(4);
    expect(post(text).kind).toBe('pass');
    expect(post(text).kind).toBe('remind');
    expect(post(text).kind).toBe('review');
    expect(post(text, { staffTargets }).kind).toBe('review');
    expect(post('<@12345>', { staffTargets })).toMatchObject({ kind: 'remove', copies: [] });
  });

  test('duplicates of an event, stale arrivals, other members and other servers do not escalate', () => {
    const post = fixture();
    expect(post('admin?').kind).toBe('pass');
    expect(post('admin?', { messageId: '1' }).kind).toBe('pass');
    expect(post('admin?', { at: 500 }).kind).toBe('pass');
    expect(post('admin?', { authorId: 'different' }).kind).toBe('pass');
    expect(post('admin?', { guildId: 'other' }).kind).toBe('pass');
    expect(post('admin?')).toMatchObject({ kind: 'remind', count: 2 });
  });

  test('editing or deleting the original protects its replacement, deleting a copy does not', () => {
    const tracker = createRepeatTracker();
    const post = fixture(tracker);
    expect(post('team?').kind).toBe('pass');
    expect(post('team?').kind).toBe('remind');
    tracker.forget('author', 'guild', '2');
    tracker.forget('other', 'guild', '1');
    expect(post('team?').kind).toBe('remove');
    expect(post('Can you review my proposal?').kind).toBe('pass');
    tracker.forget('author', 'guild', '1');
    expect(post('team?').kind).toBe('pass');
    expect(post('Can you review my proposal?').kind).toBe('remind');
  });

  test('only the current support original can reset a redirected case', () => {
    const tracker = createRepeatTracker();
    const post = fixture(tracker);
    post('team?');
    post('team?', { channelId: 'support', inSupport: true });
    tracker.forget('author', 'guild', '1');
    expect(post('team?').kind).toBe('remind');
    tracker.forget('author', 'guild', '2');
    expect(post('team?').kind).toBe('pass');
  });

  test('greetings expire after the burst and even contact requests expire after one day', () => {
    const post = fixture();
    expect(post('hi', { at: 0 }).kind).toBe('pass');
    expect(post('hi', { at: 2 * minute }).kind).toBe('pass');
    expect(post('team?', { at: hour }).kind).toBe('pass');
    expect(post('team?', { at: 24 * hour }).kind).toBe('remind');
    expect(post('team?', { at: 25 * hour }).kind).toBe('pass');
  });

  test('bounded memory preserves the root of a flood and evicts inactive members', () => {
    const post = fixture();
    for (let i = 0; i < 50; i++) post('hello');
    expect(post('hello')).toMatchObject({
      kind: 'remove',
      count: 51,
      original: { messageId: '1' }
    });
    for (let i = 0; i < 2048; i++) post('hello', { authorId: String(i) });
    expect(post('hello')).toEqual({ kind: 'pass' });
  });
});

describe('attention and duplicate helpers', () => {
  test('recognizes explicit staff mentions, rejects unknown mentions and scam instructions', () => {
    expect(isAttentionOnly('<@12345> please check?', staffTargets)).toBe(true);
    expect(isAttentionOnly('Can I speak to the team?', [])).toBe(true);
    expect(isAttentionOnly('<@12345> please check?', [])).toBe(false);
    for (const content of [
      '<@777> ping',
      '',
      'help.tld',
      'please join discord.gg/abc',
      'support DM me',
      'support here',
      'admin is here',
      'contact support',
      'open a ticket',
      'is the team active on Starknet?'
    ]) {
      expect(
        isAttentionOnly(
          content,
          staffTargets.filter(id => content.includes(id))
        )
      ).toBe(false);
    }
  });

  test('copy comparisons preserve unknown mentions and normalize only known staff', () => {
    expect(repeatFingerprint('')).toBe('');
    expect(repeatFingerprint('Hi <@!12345>', staffTargets)).toBe(repeatFingerprint('HI!'));
    expect(repeatFingerprint('Hi <@12345>')).not.toBe(repeatFingerprint('HI!'));
  });
});
