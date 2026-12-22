import {
  InteractionType,
  MessageFlags,
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type Guild,
  type GuildMember,
  type GuildTextBasedChannel,
  type Interaction,
  type Message,
  type PartialMessage
} from 'discord.js';
import { type Config, Duration, Effect, type ManagedRuntime, Option, Schedule } from 'effect';
import { AppConfig, type AppConfigShape } from './config';
import { DiscordError } from './errors';
import { DECISION_MODEL, EXTRACTION_MODEL, Moderator, type ContextMessage } from './ai';
import { helpText } from './help';
import { suggestQuestions } from './help/search';
import { CLEAN, skipReason } from './moderation';
import { presenceLoop } from './presence';
import { discord, deleteIfPresent } from './discord-io';
import {
  createRedirects,
  findRoutes,
  isStaff,
  registerHelp,
  staffTargets,
  type Routes
} from './support';
import {
  createRepeatTracker,
  isAttentionOnly,
  type RepeatDecision,
  type RepeatReference
} from './repetition';
import { createRepeatReports } from './repeat-report';
import { createScamModeration } from './scams';
import { createInbox } from './inbox';

export { deleteIfPresent } from './discord-io';

export function getRoleNames(member: GuildMember | null | undefined): string[] {
  if (!member || !member.roles) {
    return [];
  }

  return member.roles.cache.filter(role => role.name !== '@everyone').map(role => role.name);
}

function getRoleIds(member: GuildMember | null | undefined): string[] {
  if (!member || !member.roles) {
    return [];
  }

  return member.roles.cache.map(role => role.id);
}

function fetchContext(
  message: Message<true>,
  count: number
): Effect.Effect<ReadonlyArray<ContextMessage>> {
  if (count <= 0) {
    return Effect.succeed([]);
  }

  return discord('fetch context messages', () =>
    message.channel.messages.fetch({ limit: count, before: message.id })
  ).pipe(
    Effect.map(fetched =>
      fetched
        .map(msg => ({
          author: msg.author.tag,
          roles: getRoleNames(msg.member),
          content: msg.content
        }))
        .reverse()
    ),
    Effect.tap(context => Effect.logDebug(`Fetched ${context.length} previous messages`)),
    Effect.catch(error =>
      Effect.logWarning('Could not fetch previous messages for context', error).pipe(
        Effect.as<ReadonlyArray<ContextMessage>>([])
      )
    )
  );
}

export function describeSetup(client: Client, config: AppConfigShape) {
  return Effect.gen(function* () {
    yield* Effect.logInfo(`Logged in as ${client.user?.tag}`);

    const guild = client.guilds.cache.get(config.serverId);
    if (!guild) {
      const available = client.guilds.cache.map(g => `${g.name} (${g.id})`).join(', ');
      return yield* new DiscordError({
        op: 'locate configured server',
        cause: new Error(
          `Could not find server ${config.serverId}. Available: ${available || 'none'}`
        )
      });
    }

    yield* Effect.logInfo(`Connected to server: ${guild.name}`);
    yield* Effect.logInfo(
      Option.match(config.moderatedChannels, {
        onNone: () => 'Moderating all channels in the server',
        onSome: ids => `Moderating specific channels: ${ids.join(', ')}`
      })
    );
    yield* Effect.logInfo(`Excluded channels: ${config.excludedChannels.join(', ') || 'None'}`);
    yield* Effect.logInfo(`Excluded roles: ${config.excludedRoles.join(', ') || 'None'}`);
    yield* Effect.logInfo(
      `Using Workers AI models: @cf/cloudflare/${DECISION_MODEL}, @cf/cloudflare/${EXTRACTION_MODEL}`
    );
    yield* Effect.logInfo(`Using ${config.contextMessageCount} previous messages for context`);

    yield* Option.match(config.notificationChannelId, {
      onNone: () => Effect.void,
      onSome: id => {
        const channel = privateReports(guild, config);
        return channel
          ? Effect.logInfo(`Using notification channel: #${channel.name}`)
          : Effect.logWarning(`Notification channel ${id} is missing or not a server channel`);
      }
    });
  });
}

export function privateReports(
  guild: Guild,
  config: AppConfigShape
): GuildTextBasedChannel | undefined {
  const id = Option.getOrNull(config.notificationChannelId);
  const channel = id && guild.channels.cache.get(id);
  if (!channel || !channel.isTextBased() || !channel.isSendable()) return;
  if (channel.permissionsFor(guild.roles.everyone)?.has('ViewChannel') !== false) return;
  return channel;
}

function skip(message: Message<true>, config: AppConfigShape) {
  return skipReason(
    {
      authorIsBot: message.author.bot,
      guildId: message.guildId,
      channelId: message.channelId,
      roleIds: getRoleIds(message.member),
      content: message.content
    },
    config
  );
}

function inChannel(message: Message<true>, id?: string) {
  return id !== undefined && (message.channelId === id || message.channel.parentId === id);
}

function protectedPost(message: Message<true>) {
  return (
    message.pinned ||
    message.attachments.size > 0 ||
    message.stickers.size > 0 ||
    Boolean(message.poll) ||
    message.messageSnapshots.size > 0
  );
}

type Repeat = Exclude<RepeatDecision, { kind: 'pass' }>;
type Reports = ReturnType<typeof createRepeatReports>;

function record(
  reports: Reports,
  config: AppConfigShape,
  message: Message<true>,
  decision: Repeat,
  result: 'kept' | 'removed' | 'missing' | 'failed'
) {
  const channel = privateReports(message.guild, config);
  return channel ? reports.record(channel, message, decision, result) : Effect.void;
}

const removeRepeat = Effect.fn('removeRepeat')(function* (
  reports: Reports,
  config: AppConfigShape,
  message: Message<true>,
  decision: Repeat
) {
  if (message.editedTimestamp !== null || protectedPost(message)) return;
  const result = yield* deleteIfPresent(message, 'remove excessive short repeat').pipe(
    Effect.map(deleted => (deleted ? ('removed' as const) : ('missing' as const))),
    Effect.catch(error =>
      Effect.logError('Repeat removal failed', error).pipe(Effect.as('failed' as const))
    )
  );
  yield* Effect.logInfo(
    `Repeat ${message.id} in ${message.channelId}: ${result} (${decision.reason})`
  );
  yield* record(reports, config, message, decision, result);
});

const fetchEarlier = Effect.fn('fetchEarlier')(
  function* (message: Message<true>, ref: RepeatReference, config: AppConfigShape) {
    const channel = message.guild.channels.cache.get(ref.channelId);
    if (!channel?.isTextBased()) return;
    const previous = yield* discord('verify previous repeat', () =>
      channel.messages.fetch({ message: ref.messageId, force: true, cache: false })
    );
    if (
      previous.id !== ref.messageId ||
      previous.channelId !== ref.channelId ||
      previous.author.id !== message.author.id ||
      previous.editedTimestamp !== null ||
      protectedPost(previous)
    )
      return;
    const reason = skip(previous, config);
    if (reason !== null && reason !== 'ignored-phrase') return;
    return previous;
  },
  Effect.catch(error => Effect.logDebug('Prior post unavailable', error).pipe(Effect.asVoid))
);

const cleanUp = Effect.fn('cleanUp')(function* (
  reports: Reports,
  config: AppConfigShape,
  message: Message<true>,
  decision: Repeat
) {
  if (decision.kind !== 'remove') return yield* record(reports, config, message, decision, 'kept');
  const original = yield* fetchEarlier(message, decision.original, config);
  if (!original) return yield* record(reports, config, message, decision, 'kept');
  const remove = removeRepeat(reports, config, message, decision);
  const prior = Effect.forEach(decision.copies, ref =>
    Effect.gen(function* () {
      if (ref.messageId === original.id) return;
      const copy = yield* fetchEarlier(message, ref, config);
      if (copy) yield* removeRepeat(reports, config, copy, decision);
    })
  );
  yield* Effect.all([remove, prior], { concurrency: 'unbounded', discard: true });
});

function observe(
  tracker: ReturnType<typeof createRepeatTracker>,
  message: Message<true>,
  targets: readonly string[],
  routes: Routes
) {
  return tracker.observe({
    guildId: message.guildId,
    authorId: message.author.id,
    messageId: message.id,
    channelId: message.channelId,
    at: message.createdTimestamp,
    content: message.content,
    staffTargets: targets,
    hasAttachments: protectedPost(message),
    isReply: !!message.reference?.messageId,
    inSupport: inChannel(message, routes.support)
  });
}

const autocompleteHelp = Effect.fn('autocompleteHelp')(
  function* (interaction: AutocompleteInteraction<'cached'>) {
    if (interaction.commandName !== 'help') return;
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'question' || typeof focused.value !== 'string') return;
    const choices = suggestQuestions(focused.value).map(question => ({
      name: question,
      value: question
    }));
    yield* discord('suggest help questions', () => interaction.respond(choices));
  },
  Effect.catchCause(() => Effect.logWarning('Could not deliver /help suggestions'))
);

const answerHelp = Effect.fn('answerHelp')(
  function* (interaction: ChatInputCommandInteraction<'cached'>, routes: Routes) {
    if (interaction.commandName !== 'help') return;
    const question = interaction.options.getString('question')?.trim();
    const allowedMentions = { parse: [] };
    if (!question) {
      yield* discord('answer /help privately', () =>
        interaction.reply({
          content: helpText(routes),
          flags: MessageFlags.Ephemeral,
          allowedMentions
        })
      );
      return;
    }

    // Acknowledge privately before inference. Editing the same response preserves visibility.
    yield* discord('acknowledge /help privately', () =>
      interaction.deferReply({ flags: MessageFlags.Ephemeral })
    );
    const moderator = yield* Moderator;
    const topic = yield* moderator.helpTopic(question);
    yield* discord('answer the private question', () =>
      interaction.editReply({ content: helpText(routes, topic), allowedMentions })
    );
  },
  Effect.catchCause(() => Effect.logWarning('Could not deliver private /help response'))
);

// A gateway edit, including one that adds an invite to a previously harmless
// message, gets a fresh scam check, never another strike for repetition.
export function createHandlers(
  config: AppConfigShape,
  routes: Routes,
  lifetime?: Duration.Duration
) {
  const tracker = createRepeatTracker();
  const reports = createRepeatReports();
  const inbox = createInbox();
  const scams = createScamModeration();
  const redirect = createRedirects(routes, lifetime);

  function forget(message: Message | PartialMessage) {
    if (message.guildId !== config.serverId) return;
    inbox.remove(message.id);
    if (message.author) tracker.forget(message.author.id, message.guildId, message.id);
  }

  const assess = Effect.fn('assess')(function* (
    message: Message<true>,
    content: string,
    targets: readonly string[],
    ignored: boolean
  ) {
    if (ignored || (isAttentionOnly(content, targets) && !protectedPost(message))) return CLEAN;
    const moderator = yield* Moderator;
    return yield* moderator.assess({
      content,
      previousMessages: yield* fetchContext(message, config.contextMessageCount),
      meta: { author: message.author.tag, roles: getRoleNames(message.member) }
    });
  });

  const process = Effect.fn('moderate')(function* (
    message: Message<true>,
    edit: boolean,
    ignored: boolean
  ) {
    const content = message.content;
    const targets = staffTargets(message);
    const decision = edit
      ? ({ kind: 'pass' } as const)
      : observe(tracker, message, targets, routes);
    if (!inChannel(message, routes.scamReport) && (yield* scams.removeBlocked(message))) return;

    const verdict = yield* assess(message, content, targets, ignored);
    if (message.content !== content) return;
    if (verdict._tag === 'Flagged') {
      return yield* scams.flagged(
        message,
        content,
        verdict,
        config.timeoutDuration,
        privateReports(message.guild, config)
      );
    }
    if (decision.kind !== 'pass') {
      yield* redirect(message, decision.original);
      return yield* cleanUp(reports, config, message, decision);
    }
    if (!edit && (inChannel(message, routes.support) || inChannel(message, routes.devs))) {
      inbox.question(message);
    }
  });

  const handle = Effect.fn('handleMessage')(
    function* (message: Message, edit = false) {
      if (!message.inGuild() || message.guildId !== config.serverId || message.author.bot) return;
      if (isStaff(message.member)) {
        if (!edit) inbox.answered(message);
        return;
      }
      const reason = skip(message, config);
      if (reason !== null && reason !== 'ignored-phrase') return;
      if (edit) tracker.forget(message.author.id, message.guildId, message.id);
      yield* process(message, edit, reason === 'ignored-phrase');
    },
    Effect.catchCause(cause => Effect.logError('Error processing message', cause))
  );

  const buttonHandlers = new Map([
    ['repeat', reports.handle],
    ['inbox', inbox.handle],
    ['ban', scams.handle],
    ['unban', scams.handle],
    ['invite', scams.handle]
  ]);

  const interact = Effect.fn('handleInteraction')(
    function* (interaction: Interaction) {
      if (!interaction.inCachedGuild() || interaction.guildId !== config.serverId) return;
      if (interaction.type === InteractionType.ApplicationCommandAutocomplete) {
        return yield* autocompleteHelp(interaction);
      }
      if (interaction.isChatInputCommand()) {
        return yield* answerHelp(interaction, routes);
      }
      if (!interaction.isButton() || interaction.message.author.id !== interaction.client.user.id)
        return;
      if (privateReports(interaction.guild, config)?.id !== interaction.channelId) return;
      const handler = buttonHandlers.get(interaction.customId.split(':')[0]);
      if (handler) yield* handler(interaction);
    },
    Effect.catchCause(cause => Effect.logError('Error processing interaction', cause))
  );

  const flush = (guild: Guild) =>
    Effect.suspend(() => {
      const channel = privateReports(guild, config);
      return channel ? inbox.flush(channel, Date.now()) : Effect.void;
    });

  return { handle, interact, forget, flush };
}

export const setupBot = (
  client: Client,
  runtime: ManagedRuntime.ManagedRuntime<AppConfig | Moderator, Config.ConfigError>
): Effect.Effect<void, DiscordError, AppConfig> =>
  Effect.gen(function* () {
    const config = yield* AppConfig;
    const guild = client.guilds.cache.get(config.serverId);
    if (!guild)
      return yield* new DiscordError({
        op: 'enable moderation',
        cause: new Error('Missing server')
      });
    const routes = findRoutes(guild);
    const handlers = createHandlers(config, routes);
    const fork = (effect: Effect.Effect<void, never, AppConfig | Moderator>) => {
      runtime.runFork(effect);
    };

    client.on('messageCreate', message => fork(handlers.handle(message)));
    client.on('messageUpdate', (before, message) => {
      if (before.content !== message.content && !message.partial)
        fork(handlers.handle(message, true));
    });
    client.on('messageDelete', message => handlers.forget(message));
    client.on('messageDeleteBulk', messages => messages.forEach(handlers.forget));
    client.on('interactionCreate', interaction => fork(handlers.interact(interaction)));
    client.on('error', error => fork(Effect.logError('Discord client error', error)));
    client.on('shardError', error => fork(Effect.logError('Discord websocket error', error)));

    fork(presenceLoop(client, config.presence));
    fork(registerHelp(guild));
    fork(
      handlers
        .flush(guild)
        .pipe(Effect.repeat(Schedule.spaced(Duration.minutes(10))), Effect.asVoid)
    );
    yield* Effect.logInfo(
      `Repeat moderation active. Support channel ${routes.support ?? 'unresolved'}, developer channel ${routes.devs ?? 'unresolved'}`
    );
    if (Option.isSome(config.notificationChannelId) && !privateReports(guild, config)) {
      yield* Effect.logError(
        'Moderator channel unavailable or visible to everyone. Private reports disabled.'
      );
    }
  });
