import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  type ButtonInteraction,
  type GuildMember,
  type GuildTextBasedChannel,
  type Message
} from 'discord.js';
import { Clock, Effect } from 'effect';
import { discord, deleteIfPresent } from './discord-io';
import { repeatFingerprint, type RepeatDecision, type RepeatReference } from './repetition';
import { staffTargets } from './support';

type Repeat = Exclude<RepeatDecision, { kind: 'pass' }>;
type Status = 'kept' | 'removed' | 'missing' | 'failed';
type Copy = RepeatReference & { status: Status; fingerprint: string; at: number };
type Action = 'keep' | 'remove' | 'timeout';
type Click = ButtonInteraction<'cached'>;

interface Incident {
  guildId: string;
  authorId: string;
  original: RepeatReference;
  expires: number;
  count: number;
  reason: string;
  copies: Map<string, Copy>;
  revision: number;
  published: number;
  report?: Message;
  closed?: string;
}

const MAX_CASES = 256;
const MAX_COPIES = 8;
const DAY = 24 * 60 * 60 * 1000;

function controls(item: Incident) {
  const button = (action: Action, label: string, style: ButtonStyle) =>
    new ButtonBuilder()
      .setCustomId(`repeat:${item.original.messageId}:${item.revision}:${action}`)
      .setLabel(label)
      .setStyle(style);
  const canRemove = Array.from(item.copies.values()).some(isVisible);
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    button('keep', 'Keep', ButtonStyle.Secondary),
    button('remove', 'Remove copies', ButtonStyle.Primary).setDisabled(!canRemove),
    button('timeout', '10-minute timeout', ButtonStyle.Danger)
  );
}

function reportBody(item: Incident) {
  const link = (ref: RepeatReference, label: string) =>
    `[${label}](https://discord.com/channels/${item.guildId}/${ref.channelId}/${ref.messageId}) in <#${ref.channelId}>`;
  const lines = Array.from(item.copies.values(), copy => {
    const status = isVisible(copy)
      ? link(copy, copy.status)
      : `${copy.status} in <#${copy.channelId}>`;
    return `${status} · <t:${Math.floor(copy.at / 1000)}:R>`;
  });
  return {
    allowedMentions: { parse: [] },
    embeds: [
      {
        title: 'Repeated messages',
        description: [
          `<@${item.authorId}> · ${item.count} posts · ${item.reason}`,
          link(item.original, 'Original'),
          ...lines
        ].join('\n'),
        footer: {
          text: item.closed ?? 'Recent repeats only. Controls expire in 24 hours or on restart.'
        }
      }
    ],
    components: item.closed ? [] : [controls(item)]
  };
}

function isVisible(copy: Copy) {
  return copy.status === 'kept' || copy.status === 'failed';
}

function copyKey(message: Message<true>): string {
  return (
    repeatFingerprint(message.content, staffTargets(message)) || repeatFingerprint(message.content)
  );
}

function addCopy(item: Incident, message: Message<true>, decision: Repeat, status: Status) {
  const previous = item.copies.get(message.id);
  if (previous && (!isVisible(previous) || previous.status === status)) return false;
  item.count = Math.max(item.count, decision.count);
  item.copies.set(message.id, {
    messageId: message.id,
    channelId: message.channelId,
    fingerprint: copyKey(message),
    at: message.createdTimestamp,
    status
  });
  if (item.copies.size > MAX_COPIES) {
    const entries = [...item.copies.values()];
    const evict = entries.find(copy => !isVisible(copy)) ?? entries[0];
    item.copies.delete(evict.messageId);
  }
  return true;
}

function eligible(message: Message, authorId: string, ref: RepeatReference) {
  return (
    message.id === ref.messageId &&
    message.channelId === ref.channelId &&
    message.author.id === authorId &&
    message.editedTimestamp === null &&
    !message.attachments.size &&
    !message.stickers.size &&
    !message.messageSnapshots.size &&
    !message.poll &&
    !message.pinned
  );
}

const fetchCandidate = Effect.fn('fetchCandidate')(function* (
  member: GuildMember,
  authorId: string,
  ref: RepeatReference
) {
  const channel = member.guild.channels.cache.get(ref.channelId);
  if (
    !channel?.isTextBased() ||
    !channel.permissionsFor(member)?.has(['ViewChannel', 'ReadMessageHistory', 'ManageMessages'])
  ) {
    return null;
  }
  const message = yield* discord('check duplicate', () =>
    channel.messages.fetch({ message: ref.messageId, force: true, cache: false })
  ).pipe(Effect.catch(() => Effect.succeed(null)));
  return message && eligible(message, authorId, ref) ? message : null;
});

const removeCopies = Effect.fn('removeCopies')(function* (member: GuildMember, item: Incident) {
  const original = yield* fetchCandidate(member, item.authorId, item.original);
  const expected = original && copyKey(original);
  if (!expected) return 'Original unavailable or changed. No messages removed.';

  let deleted = 0;
  for (const copy of item.copies.values()) {
    if (
      !isVisible(copy) ||
      copy.fingerprint !== expected ||
      copy.messageId === item.original.messageId
    ) {
      continue;
    }
    const message = yield* fetchCandidate(member, item.authorId, copy);
    if (!message || copyKey(message) !== expected) continue;
    const removed = yield* deleteIfPresent(message, 'remove verified duplicate');
    copy.status = removed ? 'removed' : 'missing';
    deleted += Number(removed);
  }
  return `Removed ${deleted} verified copies. Other messages were left alone.`;
});

const applyChoice = Effect.fn('applyChoice')(function* (
  action: Action,
  click: Click,
  item: Incident
) {
  if (action === 'keep') return 'Kept remaining messages.';
  if (action === 'remove') return yield* removeCopies(click.member, item);
  const target = yield* discord('fetch member for timeout', () =>
    click.guild.members.fetch({ user: item.authorId, force: true })
  );
  const outranks =
    click.guild.ownerId === click.user.id ||
    click.member.roles.highest.comparePositionTo(target.roles.highest) > 0;
  if (!outranks || !target.moderatable || target.isCommunicationDisabled()) {
    return 'Member already timed out or cannot be moderated. No change.';
  }
  yield* discord('timeout for repeated messages', () =>
    target.timeout(10 * 60 * 1000, `Repeated messages, requested by ${click.user.id}`)
  );
  return 'Applied a 10-minute timeout.';
});

function validClick(click: Click, item: Incident, revision: string, now: number) {
  return (
    !item.closed &&
    item.expires > now &&
    item.guildId === click.guildId &&
    item.authorId !== click.user.id &&
    item.report?.id === click.message.id &&
    item.report.channelId === click.channelId &&
    click.message.author.id === click.client.user.id &&
    item.published === item.revision &&
    String(item.revision) === revision
  );
}

function actionPermitted(click: Click, action: string): action is Action {
  if (action === 'timeout') return click.memberPermissions.has('ModerateMembers');
  return (
    (action === 'keep' || action === 'remove') && click.memberPermissions.has('ManageMessages')
  );
}

function incidentFor(
  cases: Map<string, Incident>,
  message: Message<true>,
  decision: Repeat,
  now: number
) {
  const id = decision.original.messageId;
  for (const [key, previous] of cases) {
    if (previous.expires <= now) cases.delete(key);
  }
  const previous = cases.get(id);
  if (previous) return previous;
  const oldest = cases.keys().next().value;
  if (cases.size >= MAX_CASES && oldest) cases.delete(oldest);
  const item: Incident = {
    guildId: message.guildId,
    authorId: message.author.id,
    original: decision.original,
    expires: now + DAY,
    count: decision.count,
    reason: decision.reason,
    copies: new Map(),
    revision: 0,
    published: 0
  };
  cases.set(id, item);
  return item;
}

export function createRepeatReports(editDelayMs = 2000) {
  const cases = new Map<string, Incident>();
  const record = Effect.fn('repeatReport.record')(
    function* (
      channel: GuildTextBasedChannel,
      message: Message<true>,
      decision: Repeat,
      status: Status
    ) {
      const now = yield* Clock.currentTimeMillis;
      const id = decision.original.messageId;
      if (channel.guildId !== message.guildId || message.id === id) return;
      const incident = incidentFor(cases, message, decision, now);
      if (
        incident.closed ||
        incident.authorId !== message.author.id ||
        !addCopy(incident, message, decision, status)
      ) {
        return;
      }

      // One writer per case. Never retry an ambiguous send, and never act on an
      // earlier revision whose moderator has not seen all current candidates.
      if (incident.revision++ !== incident.published) return;
      while (incident.published !== incident.revision) {
        if (incident.report) yield* Effect.sleep(editDelayMs);
        const version = incident.revision;
        const report = incident.report;
        const payload = reportBody(incident);
        incident.report = yield* discord('update repeat report', () =>
          report
            ? report.edit(payload)
            : channel.send({
                ...payload,
                flags: MessageFlags.SuppressNotifications,
                nonce: `rep:${id}`,
                enforceNonce: true
              })
        );
        incident.published = version;
      }
    },
    Effect.catchCause(cause => Effect.logError('Could not publish repeat report', cause))
  );

  const handle = Effect.fn('repeatReport.handle')(
    function* (click: ButtonInteraction) {
      if (!click.customId.startsWith('repeat:')) return;
      const [, id, revision, action, extra] = click.customId.split(':');
      const item = cases.get(id);
      const now = yield* Clock.currentTimeMillis;
      if (
        !click.inCachedGuild() ||
        extra !== undefined ||
        !item ||
        !validClick(click, item, revision, now) ||
        !actionPermitted(click, action)
      ) {
        yield* discord('decline button', () =>
          click.reply({
            content: 'Report changed, expired or unavailable to you.',
            flags: MessageFlags.Ephemeral
          })
        );
        return;
      }

      item.closed = 'In progress';
      yield* discord('acknowledge button', () =>
        click.deferReply({ flags: MessageFlags.Ephemeral })
      );
      const outcome = yield* applyChoice(action, click, item).pipe(
        Effect.catch(error =>
          Effect.logError('Repeat action failed', error).pipe(
            Effect.as('Action incomplete. Verify the result in Discord.')
          )
        )
      );
      item.closed = `${outcome} Moderator ${click.user.id}`;
      yield* discord('close repeat report', () => click.message.edit(reportBody(item))).pipe(
        Effect.catch(error => Effect.logWarning('Could not close report', error))
      );
      yield* discord('report action result', () => click.editReply({ content: outcome }));
    },
    Effect.catchCause(cause => Effect.logError('Could not handle repeat control', cause))
  );

  return { record, handle };
}
