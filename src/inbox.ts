import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits,
  type ButtonInteraction,
  type GuildTextBasedChannel,
  type Message
} from 'discord.js';
import { Effect, Semaphore } from 'effect';
import { discord } from './discord-io';
import { isUnknownMessageError } from './errors';

const HOUR = 60 * 60 * 1000;
const EXPIRES = 7 * 24 * HOUR;
const MAX_ENTRIES = 500;
const PAGE_SIZE = 5;

interface Question {
  readonly key: string;
  readonly id: string;
  readonly guildId: string;
  readonly url: string;
  readonly at: number;
  readonly category: string;
}

const ASSISTANCE =
  /[?؟]|^(?:help|support)\b|\b((?:need|please|pls) (?:help|assistance)|help me|unable to|who (?:do|can|should)|how (?:do|can|to)|failed|error)\b/i;

function categoryFor(content: string): string | undefined {
  const text = content.normalize('NFKC').trim();
  if (/\b(partnerships?|proposal|pitch|marketing|collab(?:oration)?)\b/i.test(text))
    return 'Proposal';
  if (/\b(integrat(?:e|ing|ion)|build on|build on top of)\b/i.test(text)) return 'Integration';
  if (/\b(token logo|logo for|token listing|list my token)\b/i.test(text)) return 'Listing';
  if (ASSISTANCE.test(text)) return 'Support';
}

function remember<T>(map: Map<string, T>, key: string, value: T) {
  map.delete(key);
  map.set(key, value);
  const oldest = map.keys().next();
  if (map.size > MAX_ENTRIES && !oldest.done) map.delete(oldest.value);
}

function digest(visible: Question[], total: number) {
  const lines = visible.map(
    (q, i) => `${i + 1}. [${q.category}](<${q.url}>) · <t:${Math.floor(q.at / 1000)}:R>`
  );
  if (total > visible.length) lines.push(`${total - visible.length} more waiting`);
  return {
    content: [`**Unclaimed questions (${total})**`, ...lines].join('\n'),
    components: visible.map((q, i) =>
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`inbox:claim:${q.id}`)
          .setStyle(ButtonStyle.Primary)
          .setLabel(`Claim ${i + 1}`),
        new ButtonBuilder()
          .setCustomId(`inbox:resolve:${q.id}`)
          .setStyle(ButtonStyle.Secondary)
          .setLabel(`Resolved ${i + 1}`)
      )
    ),
    allowedMentions: { parse: [] }
  };
}

export function createInbox() {
  const pending = new Map<string, Question>();
  // A staff reply or deletion can arrive before moderation finishes on the original.
  const closed = new Map<string, number>();
  const writer = Semaphore.makeUnsafe(1);
  let report: { message: Message<true>; visible: Question[]; content: string } | undefined;

  function question(message: Message<true>) {
    const at = message.createdTimestamp;
    const key = `${message.guildId}:${message.author.id}`;
    if (closed.has(message.id) || (closed.get(key) ?? -1) >= at) return;
    const current = pending.get(key);
    if (current && current.at <= at && at - current.at < EXPIRES) return;
    const category = categoryFor(message.content);
    if (category) {
      const { id, guildId, url } = message;
      remember(pending, key, { key, id, guildId, url, at, category });
    }
  }

  function close(key: string, at: number) {
    remember(closed, key, Math.max(at, closed.get(key) ?? -1));
    if ((pending.get(key)?.at ?? Infinity) <= at) pending.delete(key);
  }

  function answered(message: Message<true>) {
    const at = message.createdTimestamp;
    for (const id of message.mentions.users.keys()) close(`${message.guildId}:${id}`, at);
    const reference = message.reference?.messageId;
    if (!reference) return;
    remember(closed, reference, at);
    for (const [key, q] of pending) {
      if (q.guildId === message.guildId && q.id === reference) close(key, at);
    }
  }

  function remove(messageId: string) {
    if (report?.message.id === messageId) report = undefined;
    remember(closed, messageId, Date.now());
    for (const [key, q] of pending) {
      if (q.id === messageId) pending.delete(key);
    }
  }

  function waiting(guildId: string, now: number) {
    for (const [key, at] of closed) if (now - at >= EXPIRES) closed.delete(key);
    for (const [key, q] of pending) if (now - q.at >= EXPIRES) pending.delete(key);
    return [...pending.values()]
      .filter(q => q.guildId === guildId && now - q.at >= 2 * HOUR)
      .sort((a, b) => a.at - b.at);
  }

  const flush = Effect.fn('Inbox.flush')(
    function* (channel: GuildTextBasedChannel, now: number) {
      const questions = waiting(channel.guildId, now);
      if (!report && questions.length === 0) return;
      const visible = questions.slice(0, PAGE_SIZE);
      const payload = digest(visible, questions.length);
      const current = report?.message;
      if (current && (current.channelId !== channel.id || payload.content === report?.content))
        return;
      const message = yield* discord('refresh moderator inbox', () =>
        current
          ? current.edit(payload)
          : channel.send({
              ...payload,
              flags: MessageFlags.SuppressNotifications,
              nonce: `inbox:${visible[0].id}`,
              enforceNonce: true
            })
      );
      report = { message, visible, content: payload.content };
    },
    writer.withPermits(1),
    Effect.catch(error => {
      if (isUnknownMessageError(error.cause)) report = undefined;
      return Effect.logWarning('Could not refresh moderator inbox', error);
    })
  );

  function selected(interaction: ButtonInteraction, id: string) {
    if (!report || !interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) return;
    const { message, visible } = report;
    if (interaction.guildId !== message.guildId || interaction.channelId !== message.channelId)
      return;
    if (interaction.message.id !== message.id) return;
    const q = visible.find(item => item.id === id);
    if (!q || pending.get(q.key) !== q || interaction.createdTimestamp - q.at >= EXPIRES) return;
    return { q, channel: message.channel };
  }

  const handle = Effect.fn('Inbox.handle')(
    function* (interaction: ButtonInteraction) {
      if (!interaction.customId.startsWith('inbox:')) return;
      yield* discord('defer inbox button', () =>
        interaction.deferReply({ flags: MessageFlags.Ephemeral })
      );
      const match = /^inbox:(claim|resolve):(\d+)$/.exec(interaction.customId);
      const item = match && selected(interaction, match[2]);
      if (!item) {
        yield* discord('deny inbox action', () =>
          interaction.editReply('This question is unavailable to you.')
        );
        return;
      }
      close(item.q.key, interaction.createdTimestamp);
      const action = match[1] === 'claim' ? 'Claimed' : 'Resolved';
      yield* Effect.logInfo(`${action} question ${item.q.id} by ${interaction.user.id}`);
      yield* flush(item.channel, interaction.createdTimestamp);
      yield* discord('confirm inbox action', () =>
        interaction.editReply(`${action} [question](<${item.q.url}>)`)
      );
    },
    Effect.catch(error => Effect.logWarning('Moderator inbox interaction failed', error))
  );

  return { question, answered, remove, flush, handle };
}
