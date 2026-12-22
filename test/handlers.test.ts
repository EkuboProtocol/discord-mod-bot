import { describe, expect, test } from 'bun:test';
import {
  ApplicationCommandOptionType,
  ChannelType,
  Collection,
  InteractionType,
  MessageFlags,
  PermissionsBitField,
  type Guild,
  type Message,
  type Interaction,
  type MessageReplyOptions
} from 'discord.js';
import { Duration, Effect, Option, Redacted, References } from 'effect';
import { Moderator } from '../src/ai';
import { type AppConfigShape } from '../src/config';
import { createHandlers, privateReports } from '../src/discord';
import { CLEAN, flaggedVerdict, gateEvidence } from '../src/moderation';
import { findRoutes, registerHelp, REMINDER_LIFETIME } from '../src/support';
import { helpText, prepareQuestion, QUESTION_LIMIT } from '../src/help';

const routes = { support: '200', devs: '300', scamReport: '400', rules: '500' };
const everyone = { name: '@everyone', id: '100' };
function fixture(options: { reports?: boolean; replyFails?: boolean } = {}) {
  const config: AppConfigShape = {
    token: Redacted.make('test'),
    cloudflareAccountId: 'test',
    cloudflareApiToken: Redacted.make('test'),
    logLevel: 'Info',
    presence: {
      enabled: false,
      apiBase: 'https://example.org',
      intervalMs: 1,
      rotationMs: 1,
      timeoutMs: 1
    },
    serverId: '100',
    excludedRoles: ['excluded'],
    excludedChannels: ['ignored'],
    moderatedChannels: Option.none(),
    ignoredPhrases: ['gm'],
    contextMessageCount: 0,
    timeoutDuration: 10080,
    notificationChannelId: options.reports ? Option.some('private') : Option.none()
  };
  const handlers = createHandlers(config, routes, Duration.millis(10));
  const actions: string[] = [];
  const replies: MessageReplyOptions[] = [];
  const visible = new Map<string, Message<true>>();
  const reports: unknown[] = [];
  const report = { url: 'private-url', edit: async () => report };
  const guild = {
    id: '100',
    roles: { everyone },
    members: { ban: async () => actions.push('ban') },
    channels: { cache: new Collection<string, ReturnType<typeof channel>>() }
  };
  function channel(id: string, name: string) {
    return {
      id,
      name,
      guildId: '100',
      type: ChannelType.GuildText,
      isTextBased: () => true,
      isSendable: () => true,
      permissionsFor: () => new PermissionsBitField(id === 'private' ? [] : ['ViewChannel']),
      messages: {
        fetch: async ({ message }: { message: string }) => {
          const source = visible.get(message);
          if (!source || source.channelId !== id) throw new Error('Not in this channel');
          return source;
        }
      },
      send: async (body: unknown) => {
        if (id !== 'private') actions.push('unexpected channel post');
        reports.push(body);
        return report;
      }
    };
  }
  for (const [id, name] of [
    ['general', 'general'],
    ['200', '❓│support'],
    ['300', '💻│devs'],
    ['400', '⚠│scam-report'],
    ['500', '📜│rules'],
    ['ignored', 'welcome'],
    ['private', 'moderator-only']
  ]) {
    guild.channels.cache.set(id, channel(id, name));
  }
  const actor = { id: '600', bot: false, tag: 'user' };
  const staff = { roles: { cache: new Collection([['team', { id: 'team', name: 'Team' }]]) } };
  let seq = 0;
  function post(content: string, channelId = 'general', overrides: Record<string, unknown> = {}) {
    const id = String(++seq);
    const message = {
      id,
      content,
      channelId,
      guildId: guild.id,
      guild,
      channel: guild.channels.cache.get(channelId),
      author: actor,
      createdTimestamp: Date.now() + seq,
      editedTimestamp: null,
      inGuild: () => true,
      member: { roles: { cache: new Collection() }, timeout: async () => actions.push('timeout') },
      mentions: {
        parsedUsers: new Collection(content.includes('<@700>') ? [['700', {}]] : []),
        members: new Collection([['700', staff]]),
        roles: new Collection(),
        users: new Collection()
      },
      attachments: new Collection(),
      stickers: new Collection(),
      messageSnapshots: new Collection(),
      poll: null,
      pinned: false,
      reply: async (payload: MessageReplyOptions) => {
        replies.push(payload);
        if (options.replyFails) throw new Error('send failed');
        return { delete: async () => actions.push('expire') };
      },
      delete: async () => {
        visible.delete(id);
        actions.push(`delete ${id}`);
      },
      ...overrides
    } as unknown as Message<true>;
    visible.set(id, message);
    return message;
  }
  const service = Moderator.of({
    helpTopic: question =>
      Effect.sync(() => {
        actions.push('classify');
        return question === 'how can I collect LP fees?'
          ? ('collect_fees' as const)
          : ('other' as const);
      }),
    assess: ({ content }) =>
      Effect.sync(() => {
        actions.push('assess');
        if (!content.includes('discord.gg/')) return CLEAN;
        return flaggedVerdict(
          'high',
          {
            pSpam: 0.95,
            choice: 'high',
            probabilities: { high: 0.9, medium: 0.1, low: 0, none: 0 }
          },
          gateEvidence({}, content)
        );
      }),
    enrich: (_, v) =>
      Effect.sync(() => {
        actions.push('enrich');
        return v;
      }),
    check: () => Effect.die('Should use two-stage assessment'),
    startupCheck: Effect.void
  });
  const run = <A>(effect: Effect.Effect<A, never, Moderator>) =>
    Effect.runPromise(
      effect.pipe(
        Effect.provideService(Moderator, service),
        Effect.provideService(References.MinimumLogLevel, 'None')
      )
    );
  const deliver = (msg: Message<true>, edit = false) => run(handlers.handle(msg, edit));
  const batch = (messages: Message<true>[]) =>
    run(Effect.forEach(messages, msg => handlers.handle(msg), { concurrency: 'unbounded' }));
  return {
    post,
    deliver,
    batch,
    interact: (interaction: Interaction) => run(handlers.interact(interaction)),
    guild: guild as unknown as Guild,
    config,
    actions,
    replies,
    visible,
    reports
  };
}

describe('Discord moderation events', () => {
  test('ten concurrent copies across channels leave only the first and one short-lived reply', async () => {
    const f = fixture({ reports: true });
    const posts = Array.from({ length: 10 }, (_, i) =>
      f.post('Can I speak to the team?', i % 2 ? '300' : 'general')
    );
    await f.batch(posts);
    expect([...f.visible.keys()]).toEqual(['1']);
    expect(f.replies).toHaveLength(1);
    expect(f.replies[0]).toMatchObject({
      failIfNotExists: true,
      allowedMentions: { parse: [], repliedUser: false },
      flags: [MessageFlags.SuppressNotifications, MessageFlags.SuppressEmbeds]
    });
    expect(f.replies[0].content).toContain('<#200>');
    expect(f.reports).toHaveLength(1);
    expect(Duration.toMillis(REMINDER_LIFETIME)).toBe(20000);
    await Bun.sleep(35);
    expect(f.actions.filter(a => a === 'expire')).toHaveLength(1);
    expect(f.actions.filter(a => !a.startsWith('delete'))).toEqual(['expire']);
  });
  test('does not erase a redirected question or its details in support', async () => {
    const f = fixture();
    for (const message of [
      f.post('Team?'),
      f.post('Hello admin?'),
      f.post('Team?', '200'),
      f.post('Wallet will not connect', '200'),
      f.post('On Starknet', '200')
    ])
      await f.deliver(message);
    expect(f.replies).toHaveLength(1);
    expect(f.visible.size).toBe(5);
  });
  test('a second staff nudge in support refers to the first without echoing mentions', async () => {
    const f = fixture();
    await f.deliver(f.post('<@700> can you check my pull request?', '200'));
    await f.deliver(f.post('<@700> pls check', '200'));
    expect(f.replies[0].content).toContain('https://discord.com/channels/100/200/1');
    expect(f.replies[0].content).not.toContain('<@');
  });
  test('ordinary conversation, staff, exclusions, bots and other guilds are untouched', async () => {
    const f = fixture();
    for (const s of ['hello', 'need help', 'the swap failed', 'on Starknet', 'with my wallet'])
      await f.deliver(f.post(s));
    for (let i = 0; i < 5; i++) {
      await f.deliver(f.post('team?', 'ignored'));
      await f.deliver(f.post('team?', 'general', { guildId: 'elsewhere' }));
      await f.deliver(f.post('team?', 'general', { author: { id: 'bot', bot: true } }));
      await f.deliver(
        f.post('team?', 'general', {
          member: {
            roles: { cache: new Collection([['excluded', { id: 'excluded', name: 'Trusted' }]]) }
          }
        })
      );
    }
    expect(f.replies).toEqual([]);
    expect(f.visible.size).toBe(25);
  });
  test('a failed reply never turns into a channel post or prevents repeat cleanup', async () => {
    const f = fixture({ replyFails: true });
    await f.batch(['gm', 'gm', 'gm', 'gm'].map(t => f.post(t)));
    expect(f.replies).toHaveLength(1);
    expect([...f.visible.keys()]).toEqual(['1']);
    expect(f.actions).not.toContain('unexpected channel post');
  });
  test.each([
    { pinned: true },
    { editedTimestamp: 1 },
    { attachments: new Collection([['file', {}]]) }
  ])('spares a changed earlier copy', async patch => {
    const f = fixture();
    await f.deliver(f.post('team?'));
    const copy = f.post('team?');
    await f.deliver(copy);
    Object.assign(copy, patch);
    await f.deliver(f.post('team?'));
    expect([...f.visible.keys()]).toEqual(['1', '2']);
  });
  test('a missing original protects a later repeat', async () => {
    const f = fixture();
    await f.deliver(f.post('admin?'));
    await f.deliver(f.post('admin?'));
    f.visible.delete('1');
    await f.deliver(f.post('admin?'));
    expect([...f.visible.keys()]).toEqual(['2', '3']);
  });
  test('an edited invite is assessed, removed before enrichment and reported only in private', async () => {
    const f = fixture({ reports: true });
    const msg = f.post('hi');
    await f.deliver(msg);
    msg.content = 'open your ticket at discord.gg/Example';
    await f.deliver(msg, true);
    expect(f.actions).toEqual(['assess', 'delete 1', 'ban', 'enrich']);
    expect(f.replies).toEqual([]);
    expect(f.reports).toHaveLength(1);
    expect(JSON.stringify(f.reports[0])).toContain('Block invite for 24h');
    expect(JSON.stringify(f.reports[0])).not.toContain('Delete Recent Messages');
  });
  test('simultaneous scam posts get one sanction while both are removed', async () => {
    const f = fixture({ reports: true });
    await f.batch([
      f.post('ticket at discord.gg/Example'),
      f.post('use discord.gg/Example', '200')
    ]);
    expect(f.visible.size).toBe(0);
    expect(f.actions.filter(a => a === 'ban')).toHaveLength(1);
    expect(f.reports).toHaveLength(1);
    expect(f.replies).toEqual([]);
  });
  test('a moderator can block just a reported invite without sanctioning every author', async () => {
    const f = fixture({ reports: true });
    await f.deliver(f.post('open a ticket at discord.gg/Example'));
    const answers: string[] = [];
    const message = {
      author: { id: 'bot' },
      components: [
        { components: [{ customId: 'unban:600:100' }, { customId: 'invite:block:Example' }] }
      ],
      edit: async () => f.actions.push('edit controls')
    };
    const click = (id: string, permitted = true, channelId = 'private') =>
      f.interact({
        customId: id,
        message,
        guild: f.guild,
        guildId: '100',
        channelId,
        client: { user: { id: 'bot' } },
        user: { id: '800' },
        memberPermissions: new PermissionsBitField(permitted ? ['BanMembers'] : []),
        inCachedGuild: () => true,
        isChatInputCommand: () => false,
        isButton: () => true,
        deferReply: async () => {},
        reply: async (body: { content: string }) => answers.push(body.content),
        editReply: async (body: { content: string }) => answers.push(body.content)
      } as unknown as Interaction);
    await click('invite:block:Example', true, 'general');
    expect(answers).toEqual([]);
    await click('invite:block:Example', false);
    await click('ban:700:100');
    await click('invite:block:Unrelated');
    expect(answers).toEqual([
      'You cannot use this control.',
      'Unavailable control.',
      'This invite control is unavailable.'
    ]);
    await click('invite:block:Example');
    expect(answers.at(-1)).toContain('24 hours');
    const nextUser = { author: { id: '900', bot: false, tag: 'other' } };
    await f.deliver(f.post('discord.com/invite/Example', 'general', nextUser));
    await f.deliver(f.post('reporting discord.com/invite/Example', '400', nextUser));
    expect([...f.visible.keys()]).toEqual(['3']);
    expect(f.actions).toEqual([
      'assess',
      'delete 1',
      'ban',
      'enrich',
      'edit controls',
      'delete 2',
      'assess'
    ]);
    expect(f.replies).toHaveLength(0);
  });
  test('only the configured private moderator channel can receive copies of member content', () => {
    const f = fixture({ reports: true });
    expect(privateReports(f.guild, f.config)?.id).toBe('private');
    expect(
      privateReports(f.guild, { ...f.config, notificationChannelId: Option.some('general') })
    ).toBeUndefined();
    expect(
      privateReports(f.guild, { ...f.config, notificationChannelId: Option.none() })
    ).toBeUndefined();
  });
});

describe('user-initiated help', () => {
  test('finds the decorated channels and avoids guessing among duplicate names', () => {
    const f = fixture();
    expect(findRoutes(f.guild)).toEqual(routes);
    f.guild.channels.cache.set('other', {
      ...f.guild.channels.cache.get('200'),
      id: 'other'
    } as NonNullable<ReturnType<typeof f.guild.channels.cache.get>>);
    expect(findRoutes(f.guild).support).toBeUndefined();
  });
  test('registers a single command and never replaces an existing one', async () => {
    const added: { name: string; type: number; options: unknown[] }[] = [];
    const guild = {
      commands: {
        fetch: async () => new Collection(added.map(c => [c.name, c])),
        create: async (c: { name: string; options: unknown[] }) => {
          const saved = { ...c, type: 1 };
          added.push(saved);
          return saved;
        }
      }
    } as unknown as Guild;
    await Effect.runPromise(registerHelp(guild));
    await Effect.runPromise(registerHelp(guild));
    expect(added).toHaveLength(1);
    expect(added[0].options).toEqual([
      expect.objectContaining({
        type: ApplicationCommandOptionType.String,
        name: 'question',
        required: false,
        autocomplete: true,
        maxLength: QUESTION_LIMIT
      })
    ]);
  });

  test('upgrades only our existing slash command in place and leaves a current definition alone', async () => {
    const edits: unknown[] = [];
    const current = {
      id: 'original',
      type: 1,
      name: 'help',
      description: 'Old help menu',
      options: [],
      edit: async (definition: object) => {
        edits.push(definition);
        Object.assign(current, definition);
        return current;
      }
    };
    const unrelated = { id: 'other', type: 2, name: 'help' };
    const commands = {
      fetch: async () =>
        new Collection<string, unknown>([
          ['other', unrelated],
          ['original', current]
        ])
    };
    const guild = { commands } as unknown as Guild;
    await Effect.runPromise(registerHelp(guild));
    await Effect.runPromise(registerHelp(guild));
    expect(edits).toHaveLength(1);
    expect(current).toMatchObject({
      id: 'original',
      options: [{ name: 'question', required: false, autocomplete: true }]
    });
    expect(unrelated).toEqual({ id: 'other', type: 2, name: 'help' });
  });
  test('suggests only reviewed questions privately, without classification or moderation', async () => {
    const f = fixture({ reports: true });
    const responses: { name: string; value: string }[][] = [];
    const interaction = {
      type: InteractionType.ApplicationCommandAutocomplete,
      inCachedGuild: () => true,
      guildId: '100',
      commandName: 'help',
      options: { getFocused: () => ({ name: 'question', value: 'swap wid' }) },
      respond: async (choices: { name: string; value: string }[]) => responses.push(choices)
    };
    for (const change of [
      { guildId: '200' },
      { inCachedGuild: () => false },
      { commandName: 'unrelated' },
      { options: { getFocused: () => ({ name: 'other', value: 'swap wid' }) } }
    ]) {
      await f.interact({ ...interaction, ...change } as unknown as Interaction);
    }
    expect(responses).toHaveLength(0);
    await f.interact(interaction as unknown as Interaction);
    expect(responses).toHaveLength(1);
    const first = responses[0][0];
    expect(first.name).toBe(first.value);
    expect(prepareQuestion(first.value)).toEqual({ topic: 'widget' });
    expect(f.actions).toEqual([]);
    expect(f.replies).toEqual([]);
    expect(f.reports).toEqual([]);
  });

  test.each([null, '   '])(
    'shows the private menu without classifying a blank question (%s)',
    async value => {
      const f = fixture();
      const replies: unknown[] = [];
      const click = {
        inCachedGuild: () => true,
        guildId: '100',
        isChatInputCommand: () => true,
        commandName: 'help',
        options: { getString: () => value },
        reply: async (data: unknown) => replies.push(data)
      } as unknown as Interaction;
      await f.interact(click);
      expect(f.actions).toEqual([]);
      expect(replies).toEqual([
        { content: helpText(routes), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } }
      ]);
      expect(helpText(routes)).toContain('default-tokens');
      expect(helpText(routes)).toContain('<#300>');
      expect(helpText(routes)).toContain('never DM');
    }
  );

  test.each([
    ['  how can I collect LP fees?  ', 'Claim fees'],
    ['unclear text <@1234>', 'couldn’t match']
  ])('defers privately before matching and edits that answer for %s', async (input, expected) => {
    const f = fixture({ reports: true });
    const replies: { content: string }[] = [];
    const click = {
      inCachedGuild: () => true,
      guildId: '100',
      isChatInputCommand: () => true,
      commandName: 'help',
      options: { getString: (name: string) => (name === 'question' ? input : null) },
      deferReply: async (data: { flags: number }) => {
        f.actions.push('defer ' + String(data.flags));
      },
      editReply: async (data: { content: string }) => {
        f.actions.push('edit');
        replies.push(data);
      },
      reply: async () => f.actions.push('unexpected reply')
    } as unknown as Interaction;
    await f.interact(click);
    expect(f.actions).toEqual(['defer ' + String(MessageFlags.Ephemeral), 'classify', 'edit']);
    expect(replies).toHaveLength(1);
    expect(replies[0]).toMatchObject({ allowedMentions: { parse: [] } });
    expect(replies[0].content).toContain(expected);
    expect(replies[0].content).not.toContain(input.trim());
    expect(f.reports).toEqual([]);
    expect(f.replies).toEqual([]);
  });

  test('a failed private acknowledgement never starts classification or sends another reply', async () => {
    const f = fixture();
    await f.interact({
      inCachedGuild: () => true,
      guildId: '100',
      isChatInputCommand: () => true,
      commandName: 'help',
      options: { getString: () => 'unknown' },
      deferReply: async () => {
        f.actions.push('defer');
        throw new Error('unavailable');
      },
      editReply: async () => f.actions.push('edit'),
      reply: async () => f.actions.push('reply')
    } as unknown as Interaction);
    expect(f.actions).toEqual(['defer']);
  });
});
