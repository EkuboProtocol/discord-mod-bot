import { describe, expect, test } from 'bun:test';
import {
  Collection,
  MessageFlags,
  PermissionsBitField,
  type ButtonInteraction,
  type GuildTextBasedChannel,
  type Message
} from 'discord.js';
import { Effect } from 'effect';
import { TestClock } from 'effect/testing';
import { createRepeatReports } from '../src/repeat-report';

type Payload = {
  embeds: { description: string; footer: { text: string } }[];
  components: { components: { data: { custom_id: string; disabled: boolean } }[] }[];
  allowedMentions: { parse: string[] };
  flags?: number;
};

function fixture() {
  const reports = createRepeatReports(0);
  const sent: Payload[] = [];
  const edited: Payload[] = [];
  const replies: { flags: number }[] = [];
  const timeouts: number[] = [];
  const deleted: string[] = [];
  const report = {
    id: 'card',
    author: { id: 'bot' },
    channelId: 'private',
    edit: async (payload: Payload) => {
      edited.push(payload);
      return report;
    }
  };
  const channel = {
    guildId: 'server',
    send: async (payload: Payload) => {
      sent.push(payload);
      return report;
    }
  } as unknown as GuildTextBasedChannel;
  const source = (id: string, channelId: string) => ({
    guildId: 'server',
    id,
    channelId,
    author: { id: 'member' },
    content: 'Anyone on the team?',
    createdTimestamp: 1234567890000,
    mentions: {
      members: new Collection(),
      parsedUsers: new Collection(),
      roles: new Collection()
    },
    editedTimestamp: null as number | null,
    attachments: { size: 0 },
    stickers: { size: 0 },
    messageSnapshots: { size: 0 },
    poll: null,
    pinned: false,
    delete: async () => deleted.push(id)
  });
  const initial = source('first', 'general');
  const next = source('second', 'devs');
  const live = new Map([initial, next].map(m => [m.id, m]));
  const record = (row = next, count = 2, status: 'kept' | 'removed' | 'failed' = 'kept') =>
    reports.record(
      channel,
      row as unknown as Message<true>,
      {
        kind: 'remind',
        reason: 'Duplicate',
        count,
        original: { messageId: initial.id, channelId: initial.channelId }
      },
      status
    );

  const access = new PermissionsBitField(['ViewChannel', 'ReadMessageHistory', 'ManageMessages']);
  const target = {
    moderatable: true,
    roles: { highest: {} },
    isCommunicationDisabled: () => false,
    timeout: async (ms: number) => timeouts.push(ms)
  };
  const guild = {
    ownerId: 'owner',
    channels: {
      cache: {
        get: () => ({
          isTextBased: () => true,
          permissionsFor: () => access,
          messages: {
            fetch: async (op: { message: string; force: boolean; cache: boolean }) => {
              if (!op.force || op.cache) throw new Error('Stale fetch');
              return live.get(op.message);
            }
          }
        })
      }
    },
    members: { fetch: async () => target }
  };
  const click = (action: string, overrides: Record<string, unknown> = {}) => {
    const controls = (edited.at(-1) ?? sent[0]).components[0]?.components;
    const customId = controls?.find(c => c.data.custom_id.endsWith(':' + action))?.data.custom_id;
    return reports.handle({
      inCachedGuild: () => true,
      guildId: 'server',
      guild,
      user: { id: 'moderator' },
      member: { guild, roles: { highest: { comparePositionTo: () => 1 } } },
      memberPermissions: new PermissionsBitField(['ManageMessages', 'ModerateMembers']),
      channelId: 'private',
      client: { user: report.author },
      message: report,
      customId,
      deferReply: async (r: { flags: number }) => replies.push(r),
      reply: async (r: { flags: number }) => replies.push(r),
      editReply: async () => undefined,
      ...overrides
    } as unknown as ButtonInteraction);
  };
  return {
    record,
    click,
    source,
    next,
    initial,
    live,
    sent,
    edited,
    replies,
    timeouts,
    deleted,
    access,
    target
  };
}

describe('private repeat controls', () => {
  test('coalesces parallel arrivals into one card and one edit, without pings or raw text', async () => {
    const f = fixture();
    await Effect.runPromise(
      Effect.all(
        [
          f.record(),
          ...Array.from({ length: 8 }, (_, i) =>
            f.record(f.source(String(i), 'another'), 3 + i, 'removed')
          )
        ],
        { concurrency: 'unbounded' }
      )
    );
    expect(f.sent).toHaveLength(1);
    expect(f.sent[0].allowedMentions.parse).toEqual([]);
    expect(f.sent[0].flags).toBe(MessageFlags.SuppressNotifications);
    expect(f.sent[0].embeds[0].description).toContain('/general/first');
    expect(f.sent[0].embeds[0].description).toContain('/devs/second');
    expect(f.sent[0].embeds[0].description).not.toContain(f.next.content);
    expect(f.edited).toHaveLength(1);
    expect(f.edited[0].embeds[0].description).toContain('10 posts');
    expect(f.edited[0].embeds[0].description).toContain('/devs/second');
    expect(f.edited[0].components[0].components[1].data.disabled).toBe(false);
    await Effect.runPromise(f.record(f.next, 10, 'removed'));
    await Effect.runPromise(f.record(f.next, 2, 'kept'));
    expect(f.edited).toHaveLength(2);
    expect(f.edited[1].components[0].components[1].data.disabled).toBe(true);
  });
  test('manual cleanup fetches live copies, keeps the original and skips unrelated or edited content', async () => {
    const f = fixture();
    f.next.content += ' <@123>';
    f.next.mentions.parsedUsers.set('123', {});
    f.next.mentions.members.set('123', {
      roles: { cache: new Collection([['staff', { name: 'Team' }]]) }
    });
    await Effect.runPromise(f.record());
    const edited = f.source('edit', 'general');
    const other = f.source('other', 'general');
    const attachment = f.source('file', 'general');
    const author = f.source('reassigned', 'general');
    const mention = f.source('mention', 'general');
    mention.content += ' <@456>';
    mention.mentions.parsedUsers.set('456', {});
    const untracked = f.source('untracked', 'general');
    f.live.set(untracked.id, untracked);
    for (const [i, item] of [edited, other, attachment, author, mention].entries()) {
      f.live.set(item.id, item);
      await Effect.runPromise(f.record(item, i + 3));
    }
    edited.editedTimestamp = 123;
    other.content = 'Here is a transaction number';
    attachment.attachments.size = 1;
    author.author.id = 'different';
    await Effect.runPromise(f.click('remove'));
    expect(f.deleted).toEqual(['second']);
    expect(f.edited.at(-1)?.components).toHaveLength(0);
    expect(f.replies).toEqual([{ flags: MessageFlags.Ephemeral }]);
  });
  test('does not delete if the original changed or the moderator lacks channel access', async () => {
    for (const condition of ['edits', 'access']) {
      const f = fixture();
      await Effect.runPromise(f.record());
      if (condition === 'edits') f.initial.editedTimestamp = 1;
      else f.access.remove('ManageMessages');
      await Effect.runPromise(f.click('remove'));
      expect(f.deleted).toEqual([]);
      expect(f.edited.at(-1)?.embeds[0].footer.text).toContain('No messages removed');
    }
  });
  test('refuses stale, forged, cross-channel and unauthorized controls', async () => {
    const f = fixture();
    await Effect.runPromise(f.record());
    const customId = f.sent[0].components[0].components[2].data.custom_id;
    await Effect.runPromise(f.record(f.next, 3, 'removed'));
    for (const overrides of [
      { customId },
      { channelId: 'other' },
      { guildId: 'other' },
      { message: { id: 'different' } },
      { memberPermissions: new PermissionsBitField('ManageMessages') }
    ]) {
      await Effect.runPromise(f.click('timeout', overrides));
    }
    expect(f.replies).toHaveLength(5);
    expect(f.timeouts).toEqual([]);
    expect(f.deleted).toEqual([]);
  });
  test('accepts only one simultaneous timeout and never shortens a current timeout', async () => {
    for (const prior of [false, true]) {
      const f = fixture();
      f.target.isCommunicationDisabled = () => prior;
      await Effect.runPromise(f.record());
      await Effect.runPromise(
        Effect.all([f.click('timeout'), f.click('timeout')], { concurrency: 'unbounded' })
      );
      expect(f.timeouts).toEqual(prior ? [] : [600_000]);
      expect(f.replies).toHaveLength(2);
    }
  });
  test('Keep closes the card without a sanction and expires old buttons after a day', async () => {
    const f = fixture();
    await Effect.runPromise(f.record());
    await Effect.runPromise(f.click('keep'));
    expect(f.edited.at(-1)?.components).toHaveLength(0);
    expect(f.deleted).toEqual([]);
    expect(f.timeouts).toEqual([]);
    const expired = fixture();
    await Effect.runPromise(
      Effect.gen(function* () {
        yield* expired.record();
        yield* TestClock.adjust('24 hours');
        yield* expired.click('timeout');
      }).pipe(Effect.provide(TestClock.layer()))
    );
    expect(expired.timeouts).toEqual([]);
    expect(expired.replies).toHaveLength(1);
  });
});
