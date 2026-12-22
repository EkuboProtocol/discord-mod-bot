import {
  ApplicationCommand,
  ApplicationCommandOptionType,
  ApplicationCommandType,
  ChannelType,
  MessageFlags,
  type ChatInputApplicationCommandData,
  type Guild,
  type GuildMember,
  type Message,
  type Role
} from 'discord.js';
import { Duration, Effect } from 'effect';
import { deleteIfPresent, discord } from './discord-io';
import { QUESTION_LIMIT } from './help';
import type { RepeatReference } from './repetition';

export interface Routes {
  readonly support?: string;
  readonly devs?: string;
  readonly scamReport?: string;
  readonly rules?: string;
}

export function findRoutes(guild: Guild): Routes {
  const channels = [...guild.channels.cache.values()].filter(
    ch => ch.type === ChannelType.GuildText
  );
  const unique = (name: string) => {
    const matches = channels.filter(ch => ch.name.split('│').at(-1)?.trim().toLowerCase() === name);
    return matches.length === 1 ? matches[0].id : undefined;
  };
  return {
    support: unique('support'),
    devs: unique('devs'),
    scamReport: unique('scam-report'),
    rules: unique('rules')
  };
}

const staffRole = (role: Role) => /^(team|moderator)$/i.test(role.name);

export function isStaff(member: GuildMember | null): boolean {
  return member?.roles.cache.some(staffRole) ?? false;
}

export function staffTargets(message: Message<true>): string[] {
  const members = message.mentions.members;
  const staff = [...message.mentions.parsedUsers.keys()].filter(id =>
    isStaff(members.get(id) ?? null)
  );
  return [...staff, ...message.mentions.roles.filter(staffRole).keys()];
}

const destination = (id: string | undefined, fallback: string) => (id ? `<#${id}>` : fallback);

const helpCommand = {
  name: 'help',
  description: 'Ask a question about Ekubo or see the help menu. Only you can see the answer.',
  options: [
    {
      name: 'question',
      description:
        'Type or pick a question. Cloudflare AI may match it to a guide. Leave out secrets.',
      type: ApplicationCommandOptionType.String,
      required: false,
      autocomplete: true,
      maxLength: QUESTION_LIMIT
    }
  ]
} as const satisfies ChatInputApplicationCommandData;

function matchesHelp(command: ApplicationCommand) {
  return (
    command.description === helpCommand.description &&
    ApplicationCommand.optionsEqual(command.options, helpCommand.options)
  );
}

export const registerHelp = Effect.fn('registerHelp')(
  function* (guild: Guild) {
    const commands = yield* discord('look up help command', () => guild.commands.fetch());
    const existing = commands.find(
      c => c.type === ApplicationCommandType.ChatInput && c.name === 'help'
    );
    let active = existing;
    if (!existing) {
      active = yield* discord('register help command', () => guild.commands.create(helpCommand));
    } else if (!matchesHelp(existing)) {
      active = yield* discord('update help command', () => existing.edit(helpCommand));
    }
    if (!active || !matchesHelp(active)) {
      return yield* Effect.logWarning('Discord returned an unexpected /help command definition');
    }
    yield* Effect.logInfo('Private /help command ready with question autocomplete');
  },
  Effect.catch(error => Effect.logWarning('Could not enable /help', error))
);

export function reminderText(
  message: Message<true>,
  original: RepeatReference,
  routes: Routes
): string {
  const support = destination(routes.support, '#support');
  const inSupport =
    message.channelId === routes.support || message.channel.parentId === routes.support;
  if (!inSupport && original.channelId !== routes.support) {
    return `Automated reply · Please ask once in ${support} with the details. No need to tag the team.`;
  }
  const first =
    original.channelId === message.channelId
      ? `[your first post](https://discord.com/channels/${message.guildId}/${original.channelId}/${original.messageId})`
      : 'your question';
  return `Automated reply · Please keep updates with ${first} in ${support}. No need to repeat or tag the team.`;
}

export const REMINDER_LIFETIME = Duration.seconds(20);
const DAY_MS = 86_400_000;

// Reserve before sending. Concurrent copies wait for the single reply before
// cleaning up its source. Never retry an uncertain send as a standalone post.
export function createRedirects(routes: Routes, lifetime = REMINDER_LIFETIME) {
  const notices = new Map<string, { at: number; sent: Effect.Effect<void> }>();
  const reply = Effect.fn('supportRedirect')(
    function* (message: Message<true>, original: RepeatReference) {
      const notice = yield* discord('reply with support route', () =>
        message.reply({
          content: reminderText(message, original, routes),
          allowedMentions: { parse: [], repliedUser: false },
          flags: [MessageFlags.SuppressNotifications, MessageFlags.SuppressEmbeds],
          nonce: `ask:${original.messageId}`,
          enforceNonce: true,
          failIfNotExists: true
        })
      );
      yield* Effect.sleep(lifetime).pipe(
        Effect.andThen(deleteIfPresent(notice, 'remove support reminder')),
        Effect.catch(error => Effect.logWarning('Could not delete support reminder', error)),
        Effect.forkDetach
      );
    },
    Effect.catch(error => Effect.logWarning('Could not send support reminder', error))
  );

  return Effect.fn('redirectOnce')(function* (message: Message<true>, original: RepeatReference) {
    const key = `${message.guildId}:${message.author.id}`;
    const now = message.createdTimestamp;
    for (const [id, entry] of notices) {
      if (now - entry.at >= DAY_MS) notices.delete(id);
    }
    const sent = yield* Effect.cached(reply(message, original));
    const existing = notices.get(key);
    if (existing) return yield* existing.sent;
    if (notices.size >= 2048) notices.delete(notices.keys().next().value!);
    const entry = { at: now, sent };
    notices.set(key, entry);
    yield* sent;
    entry.sent = Effect.void;
  });
}
