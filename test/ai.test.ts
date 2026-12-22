import { describe, expect, test } from 'bun:test';
import { Effect, Exit, Redacted } from 'effect';
import {
  buildState,
  clairicRequest,
  clefRequest,
  createModerator,
  decodeClairic,
  decodeClef,
  FIELDS,
  formatRolesForDisplay,
  modelUrl,
  PREAMBLE,
  QUESTIONS,
  toScores
} from '../src/ai';
import { CLEAN } from '../src/moderation';
import { clairicBody, clefBody } from './fixtures';

describe('formatRolesForDisplay', () => {
  test('states that a member has no roles rather than leaving it blank', () => {
    expect(formatRolesForDisplay([])).toBe('None');
    expect(formatRolesForDisplay(null)).toBe('None');
    expect(formatRolesForDisplay(undefined)).toBe('None');
  });

  test('joins real roles', () => {
    expect(formatRolesForDisplay(['Mod', 'Core'])).toBe('Mod, Core');
  });
});

describe('buildState', () => {
  const input = {
    content: 'click here',
    previousMessages: [],
    meta: { author: 'spammer#0', roles: ['Member'] }
  };

  test('opens with the measured preamble and ends with the message under analysis', () => {
    expect(buildState(input)).toBe(
      `${PREAMBLE}\n\nAuthor: spammer#0\nRoles: Member\nMessage: click here`
    );
  });

  test('sends the bare message when nothing is known about the author', () => {
    expect(buildState({ ...input, meta: null })).toBe(`${PREAMBLE}\n\nMessage: click here`);
  });

  test('puts channel history before the message and marks which one is evaluated', () => {
    const state = buildState({
      ...input,
      previousMessages: [
        { author: 'alice', roles: ['Mod'], content: 'hi' },
        { author: 'bob', roles: [], content: 'hey' }
      ]
    });

    expect(state).toStartWith(PREAMBLE);
    expect(state).toContain('[alice | Roles: Mod]: hi\n[bob | Roles: None]: hey');
    expect(state.indexOf('[bob')).toBeLessThan(state.indexOf('New message to evaluate:'));
    expect(state).toEndWith('Author: spammer#0\nRoles: Member\nMessage: click here');
  });
});

describe('requests', () => {
  const input = { content: 'click here', previousMessages: [], meta: null };

  test('Clef 2 gets the measured questions', () => {
    expect(clefRequest(input)).toEqual({
      model: 'clef-2',
      state: buildState(input),
      questions: QUESTIONS
    });
    expect(Object.keys(QUESTIONS.severity.criteria)).toEqual(['high', 'medium', 'low', 'none']);
  });

  test('distinguishes requests and scam reports from fake support redirects', () => {
    const { spam_or_scam, severity } = clefRequest(input).questions;
    expect(spam_or_scam.instructions).toContain(
      'repetition and unfamiliar links alone are not spam'
    );
    expect(severity.criteria.none).toContain('partnership inquiries');
    expect(severity.criteria.none).toContain('reporting scams');
    expect(severity.criteria.high).toContain('Fake support directing users to DMs');
  });

  test('Clairic reads the raw message, without the preamble', () => {
    expect(clairicRequest('hello')).toEqual({ model: 'clairic', state: 'hello', fields: FIELDS });
  });

  test('calls the per-model Workers AI endpoint', () => {
    expect(modelUrl('abc', 'clef-2')).toBe(
      'https://api.cloudflare.com/client/v4/accounts/abc/ai/run/@cf/cloudflare/clef-2'
    );
  });
});

describe('assess and enrich', () => {
  const input = {
    content: 'For help, open a ticket at https://discord.gg/fake and contact @scammer',
    previousMessages: [],
    meta: null
  };

  function models(clef: unknown, clairic: unknown) {
    const requests: string[] = [];
    const moderator = createModerator({
      accountId: 'acct',
      apiToken: Redacted.make('test-only-token'),
      fetch: url => {
        requests.push(url);
        return Promise.resolve(Response.json(url.endsWith('/clef-2') ? clef : clairic));
      }
    });
    return { moderator, requests };
  }

  test('the first verdict includes local evidence before any optional request starts', async () => {
    const { moderator, requests } = models(clefBody(0.97, 'high', 0.91), clairicBody());
    const verdict = await Effect.runPromise(moderator.assess(input));
    expect(requests).toEqual([modelUrl('acct', 'clef-2')]);
    if (verdict._tag !== 'Flagged') throw new Error('Expected flagged verdict');
    expect(verdict.evidence.discordInvites).toEqual(['fake']);
    expect(verdict.evidence.offPlatformHandle).toBeNull();
    const enriched = await Effect.runPromise(moderator.enrich(input.content, verdict));
    expect(requests).toEqual([modelUrl('acct', 'clef-2'), modelUrl('acct', 'clairic')]);
    expect(enriched.severity).toBe(verdict.severity);
    expect(enriched.scores).toEqual(verdict.scores);
    expect(enriched.evidence.discordInvites).toEqual(['fake']);
    expect(enriched.evidence.offPlatformHandle).toBe('@scammer');
    expect(enriched.reason).toContain('directs to an off-platform contact');
  });

  test('bad extraction preserves the entire initial verdict including local evidence', async () => {
    const { moderator } = models(clefBody(0.97, 'high', 0.91), { success: false });
    const verdict = await Effect.runPromise(moderator.assess(input));
    if (verdict._tag !== 'Flagged') throw new Error('Expected flagged verdict');
    expect(await Effect.runPromise(moderator.enrich(input.content, verdict))).toEqual(verdict);
  });

  test('a failed assessment leaves even a suspicious message alone', async () => {
    const { moderator, requests } = models({ success: false }, clairicBody());
    expect(await Effect.runPromise(moderator.assess(input))).toEqual(CLEAN);
    expect(requests).toEqual([modelUrl('acct', 'clef-2')]);
  });
});

const decodes = <A>(effect: Effect.Effect<A, unknown>) =>
  Exit.isSuccess(Effect.runSyncExit(effect));

describe('decodeClef', () => {
  test('reads the probabilities out of the result envelope', () => {
    const response = Effect.runSync(decodeClef(clefBody(0.97, 'high', 0.91)));

    expect(toScores(response)).toEqual({
      pSpam: 0.97,
      choice: 'high',
      probabilities: { high: 0.91, medium: 0.03, low: 0.03, none: 0.03 }
    });
  });

  test.each([
    ['success: false', { ...clefBody(0.97, 'high', 0.91), success: false }],
    ['no envelope', clefBody(0.97, 'high', 0.91).result],
    ['missing question', { success: true, result: { answers: { severity: {} } } }],
    ['probability out of range', clefBody(1.5, 'high', 0.91)],
    ['unknown choice', clefBody(0.97, 'critical', 0.91)],
    ['not an object', 'Internal Server Error'],
    ['null', null]
  ])('rejects %s', (_name, body) => {
    expect(decodes(decodeClef(body))).toBe(false);
  });
});

describe('decodeClairic', () => {
  test('accepts a full answer set', () => {
    expect(decodes(decodeClairic(clairicBody()))).toBe(true);
  });

  test('tolerates fields Clairic left out', () => {
    expect(decodes(decodeClairic({ success: true, result: { answers: {} } }))).toBe(true);
  });

  test('rejects a mistyped value', () => {
    const body = clairicBody({ cut_percent: { value: 'ten', confidence: 1 } });

    expect(decodes(decodeClairic(body))).toBe(false);
  });
});
