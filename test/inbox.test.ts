import { describe, expect, test } from 'bun:test';
import {
  MessageFlags,
  PermissionFlagsBits,
  type ButtonInteraction,
  type GuildTextBasedChannel,
  type Message,
  type MessageCreateOptions
} from 'discord.js';
import { Effect } from 'effect';
import { createInbox } from '../src/inbox';

const START = Date.UTC(2026, 0, 1);
const HOUR = 3_600_000;
const DUE = START + 2 * HOUR;
const WEEK = 7 * 24 * HOUR;

function message(id: string, content: string, author = id, at = START): Message<true> {
  return {
    id,
    content,
    guildId: 'guild',
    author: { id: author },
    createdTimestamp: at,
    url: `https://discord.com/channels/guild/support/${id}`
  } as unknown as Message<true>;
}

function answer(user?: string, reference?: string) {
  return {
    guildId: 'guild',
    mentions: { users: new Set(user ? [user] : []) },
    reference: { messageId: reference },
    createdTimestamp: START + 10
  } as unknown as Message<true>;
}

function fixture() {
  const inbox = createInbox();
  const posts: MessageCreateOptions[] = [];
  const edits: MessageCreateOptions[] = [];
  const channel: GuildTextBasedChannel = {
    id: 'private',
    guildId: 'guild',
    send: async (payload: MessageCreateOptions) => {
      posts.push(payload);
      return report;
    }
  } as unknown as GuildTextBasedChannel;
  const report = {
    id: 'report',
    guildId: channel.guildId,
    channelId: channel.id,
    channel,
    edit: async (payload: MessageCreateOptions) => {
      edits.push(payload);
      return report;
    }
  };
  const flush = (at = DUE) => Effect.runPromise(inbox.flush(channel, at));
  const click = async (customId: string, overrides = {}) => {
    let response = '';
    const button = {
      customId,
      message: report,
      memberPermissions: { has: (bit: bigint) => bit === PermissionFlagsBits.ManageMessages },
      guildId: channel.guildId,
      channelId: channel.id,
      createdTimestamp: DUE + 10,
      user: { id: 'moderator' },
      deferReply: async (payload: unknown) =>
        expect(payload).toEqual({ flags: MessageFlags.Ephemeral }),
      editReply: async (text: string) => {
        response = text;
      },
      ...overrides
    } as unknown as ButtonInteraction;
    await Effect.runPromise(inbox.handle(button));
    return response;
  };
  return { inbox, posts, edits, flush, click };
}

describe('unclaimed questions', () => {
  test('coalesces by author and quietly edits one report only when needed', async () => {
    const { inbox, posts, edits, flush } = fixture();
    inbox.question(message('1', 'gm'));
    inbox.question(message('2', 'I want to pitch a very secret plan', 'author'));
    inbox.question(message('3', 'Who is on the team?', 'author', START + 20));
    inbox.question(message('4', 'My transfer failed'));
    inbox.question(message('5', 'Building an integration', 'other', START + HOUR));
    await flush(DUE - 1);
    expect(posts).toHaveLength(0);
    await Promise.all([flush(), flush()]);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({
      flags: MessageFlags.SuppressNotifications,
      allowedMentions: { parse: [] }
    });
    expect(posts[0].content).toContain('Unclaimed questions (2)');
    expect(posts[0].content).toContain(
      '[Proposal](<https://discord.com/channels/guild/support/2>)'
    );
    expect(posts[0].content).toContain('Support');
    expect(posts[0].content).not.toContain('very secret plan');
    expect(posts[0].components).toHaveLength(2);
    expect(edits).toHaveLength(0);
    await flush(DUE + HOUR);
    await flush(DUE + 2 * HOUR);
    expect(edits).toHaveLength(1);
    expect(edits[0].content).toContain('Integration');
    await flush(START + HOUR + WEEK);
    expect(edits[1].components).toHaveLength(0);
    expect(posts).toHaveLength(1);
  });

  test('staff mentions, replies and deletions count before and after assessment', async () => {
    const { inbox, flush, posts } = fixture();
    inbox.answered(answer('1'));
    inbox.answered(answer(undefined, '2'));
    inbox.remove('3');
    for (const id of ['1', '2', '3', '4', '5', '6']) inbox.question(message(id, 'Help me'));
    inbox.answered(answer('4'));
    inbox.answered(answer(undefined, '5'));
    inbox.remove('6');
    await flush();
    expect(posts).toHaveLength(0);
    inbox.question(message('7', 'New problem?', '1', START + 11));
    inbox.answered(answer('1'));
    await flush(DUE + 11);
    expect(posts[0].content).toContain('/support/7>');
  });

  test('a claimed or resolved question leaves the queue and cannot be claimed twice', async () => {
    const { inbox, flush, posts, edits, click } = fixture();
    for (let i = 1; i <= 6; i++)
      inbox.question(message(String(i), 'How can I upload my token logo?'));
    await flush();
    expect(posts[0].content).toContain('1 more waiting');
    expect(posts[0].components).toHaveLength(5);
    expect(await click('inbox:claim:6')).toContain('unavailable');
    const results = await Promise.all([click('inbox:claim:1'), click('inbox:claim:1')]);
    expect(results.filter(text => text.startsWith('Claimed'))).toHaveLength(1);
    expect(edits[0].content).toContain('/support/6>');
    expect(await click('inbox:resolve:6')).toContain('Resolved');
    expect(edits[1].content).not.toContain('/support/6>');
    expect(posts).toHaveLength(1);
  });

  test('rejects stale, malformed, unauthorized and unrelated controls', async () => {
    const { inbox, flush, edits, click } = fixture();
    inbox.question(message('1', 'Question?'));
    await flush();
    for (const overrides of [
      { guildId: 'other' },
      { channelId: 'other' },
      { message: { id: 'other' } },
      { memberPermissions: null },
      { createdTimestamp: START + WEEK }
    ]) {
      expect(await click('inbox:resolve:1', overrides)).toContain('unavailable');
    }
    expect(await click('inbox:resolve:1:2')).toContain('unavailable');
    expect(await click('other:claim:1')).toBe('');
    inbox.remove('1');
    expect(await click('inbox:claim:1')).toContain('unavailable');
    expect(edits).toHaveLength(0);
  });
});
