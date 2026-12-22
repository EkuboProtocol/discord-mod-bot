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
import { Effect } from 'effect';
import { Moderator } from './ai';
import { createCampaigns, type Campaigns } from './campaigns';
import { discord, deleteIfPresent } from './discord-io';
import { DiscordError } from './errors';
import {
  actionFor,
  parseButtonTarget,
  reportEmbed,
  type Action,
  type ModerationVerdict,
  type Outcome
} from './moderation';

type Flagged = Extract<ModerationVerdict, { _tag: 'Flagged' }>;
type Destination = ReturnType<Campaigns['observe']>;

function timeoutMember(
  member: GuildMember,
  minutes: number,
  reason: string
): Effect.Effect<Outcome, DiscordError> {
  return discord(`timeout ${member.user.tag}`, () =>
    member.timeout(minutes * 60 * 1000, reason)
  ).pipe(
    Effect.tap(() => Effect.logInfo(`Applied ${minutes} minute timeout to ${member.user.tag}`)),
    Effect.as<Outcome>({ _tag: 'TimedOut', minutes })
  );
}

export function applyAction(
  message: Message<true>,
  action: Action,
  reason: string
): Effect.Effect<Outcome> {
  const deletedOnly = Effect.succeed<Outcome>({ _tag: 'DeletedOnly' });

  const timeout = (minutes: number | null, why: string) =>
    minutes === null || message.member === null
      ? deletedOnly
      : timeoutMember(message.member, minutes, why).pipe(
          Effect.catch(error =>
            Effect.logError(`Failed to timeout user ${message.author.tag}`, error).pipe(
              Effect.andThen(deletedOnly)
            )
          )
        );

  switch (action._tag) {
    case 'BanThenTimeout':
      return discord(`ban ${message.author.tag}`, () =>
        message.guild.members.ban(message.author.id, { reason: `Automated ban: ${reason}` })
      ).pipe(
        Effect.tap(() =>
          Effect.logInfo(`Applied automatic ban to ${message.author.tag} - high severity spam/scam`)
        ),
        Effect.as<Outcome>({ _tag: 'Banned' }),
        Effect.catch(error =>
          Effect.logError(`Failed to ban user ${message.author.tag}`, error).pipe(
            Effect.andThen(
              timeout(
                action.fallbackTimeoutMinutes,
                `Automated timeout (fallback from ban): ${reason}`
              )
            )
          )
        )
      );

    case 'Timeout':
      return timeout(action.minutes, `Automated timeout: ${reason}`);

    case 'DeleteOnly':
      return Effect.logInfo(
        `Message deleted, no timeout applied for low-severity content from ${message.author.tag}`
      ).pipe(Effect.andThen(deletedOnly));
  }
}

function buttons(
  userId: string,
  guildId: string,
  banned: boolean,
  invite?: Pick<NonNullable<Destination>, 'code' | 'blocked'>
) {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${banned ? 'unban' : 'ban'}:${userId}:${guildId}`)
      .setLabel(banned ? 'Unban user' : 'Ban user')
      .setStyle(banned ? ButtonStyle.Success : ButtonStyle.Danger)
  );
  if (invite) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`invite:${invite.blocked ? 'allow' : 'block'}:${invite.code}`)
        .setLabel(invite.blocked ? 'Unblock invite' : 'Block invite for 24h')
        .setStyle(ButtonStyle.Secondary)
    );
  }
  return row;
}

const reportScam = Effect.fn('reportScam')(function* (
  channel: GuildTextBasedChannel,
  message: Message<true>,
  content: string,
  outcome: Outcome,
  verdict: Flagged,
  invite: Destination
) {
  const at = new Date();
  const moderator = yield* Moderator;
  const enriched = yield* moderator.enrich(content, verdict);
  const embed = reportEmbed({
    authorId: message.author.id,
    authorTag: message.author.tag,
    channelId: message.channelId,
    verdict: enriched,
    content,
    outcome,
    at
  });
  if (invite) {
    const first = invite.firstReport ? ` · [First report](${invite.firstReport})` : '';
    embed.fields.push({
      name: 'Invite campaign',
      value: `${invite.code} · ${invite.count}${invite.count === 100 ? '+' : ''} account(s)${first}`
    });
  }
  const report = yield* discord('send moderation report', () =>
    channel.send({
      embeds: [embed],
      components: [buttons(message.author.id, message.guildId, outcome._tag === 'Banned', invite)],
      allowedMentions: { parse: [] },
      flags: MessageFlags.SuppressNotifications
    })
  );
  invite?.saveReport(report.url);
});

function controlIds(click: ButtonInteraction) {
  const row = click.message.components[0];
  if (!row || !('components' in row)) return [];
  return row.components.map(button => ('customId' in button ? (button.customId ?? '') : ''));
}

function inviteControl(click: ButtonInteraction) {
  for (const id of controlIds(click)) {
    const match = /^invite:(allow|block):([a-zA-Z0-9-]{2,32})$/.exec(id);
    if (match) return { code: match[2], blocked: match[1] === 'allow' };
  }
  return undefined;
}

const changeUser = Effect.fn('changeUser')(function* (click: ButtonInteraction<'cached'>) {
  const target = parseButtonTarget(click.customId);
  if (
    !target ||
    target.guildId !== click.guildId ||
    target.userId === click.user.id ||
    !controlIds(click).includes(click.customId)
  )
    return 'Unavailable control.';
  const reason = `Moderation report action by ${click.user.id}`;
  const banned = target.action === 'ban';
  if (banned) {
    yield* discord('ban via button', () => click.guild.members.ban(target.userId, { reason }));
  } else {
    yield* discord('unban via button', () => click.guild.members.unban(target.userId, reason));
  }
  const original = click.message.embeds[0];
  const result = `${banned ? 'Banned' : 'Unbanned'} by ${click.user.id}`;
  yield* discord('update ban controls', () =>
    click.message.edit({
      embeds: [{ ...original.data, title: `Moderation action · ${result}` }],
      components: [buttons(target.userId, click.guildId, banned, inviteControl(click))],
      allowedMentions: { parse: [] }
    })
  );
  return result;
});

function changeInvite(click: ButtonInteraction<'cached'>, campaigns: Campaigns) {
  const target = parseButtonTarget(controlIds(click)[0] ?? '');
  if (!target || target.guildId !== click.guildId) return Effect.succeed('Unavailable report.');
  const invite = inviteControl(click);
  if (!invite || click.customId !== `invite:${invite.blocked ? 'allow' : 'block'}:${invite.code}`) {
    return Effect.succeed('This invite control is unavailable.');
  }
  const blocked = !invite.blocked;
  if (!campaigns.setBlock(invite.code, blocked, Date.now())) {
    return Effect.succeed('This report has expired or another moderator already made this change.');
  }
  const result = blocked
    ? 'Invite blocked for 24 hours or until restart.'
    : 'Temporary invite block removed.';
  return discord('update invite control', () =>
    click.message.edit({
      components: [
        buttons(target.userId, click.guildId, target.action === 'unban', { ...invite, blocked })
      ],
      allowedMentions: { parse: [] }
    })
  ).pipe(Effect.as(result));
}

export function createScamModeration() {
  const campaigns = createCampaigns();
  const sanctions = new Map<string, number>();
  const handle = Effect.fn('handleScamControl')(function* (click: ButtonInteraction) {
    if (!click.inCachedGuild() || !click.memberPermissions.has('BanMembers')) {
      return yield* discord('decline moderation button', () =>
        click.reply({
          content: 'You cannot use this control.',
          flags: MessageFlags.Ephemeral
        })
      ).pipe(Effect.asVoid);
    }
    yield* discord('acknowledge moderation button', () =>
      click.deferReply({ flags: MessageFlags.Ephemeral })
    );
    const run = click.customId.startsWith('invite:')
      ? changeInvite(click, campaigns)
      : changeUser(click);
    const content = yield* run.pipe(
      Effect.catch(error =>
        Effect.logError('Report action failed', error).pipe(
          Effect.as('Could not confirm the action. Check the audit log before retrying.')
        )
      )
    );
    yield* discord('send action result', () => click.editReply({ content }));
  });

  const flagged = Effect.fn('applyScamVerdict')(function* (
    message: Message<true>,
    content: string,
    verdict: Flagged,
    timeoutDuration: number,
    channel: GuildTextBasedChannel | undefined
  ) {
    if (message.content !== content) return;
    if (!(yield* deleteIfPresent(message, 'delete flagged message'))) return;
    const now = Date.now();
    const destination = campaigns.observe(content, message.author.id, now);
    // Removing each message is independent of sanctioning the account once.
    const key = `${message.guildId}:${message.author.id}:${verdict.severity}`;
    if ((sanctions.get(key) ?? 0) > now) {
      return yield* Effect.logInfo(
        `Removed concurrent flagged post ${message.id} without a duplicate sanction`
      );
    }
    if (sanctions.size >= 2048) sanctions.delete(sanctions.keys().next().value!);
    sanctions.set(key, now + 60_000);
    const outcome = yield* applyAction(
      message,
      actionFor(verdict.severity, timeoutDuration),
      verdict.reason
    );
    if (outcome._tag === 'DeletedOnly') sanctions.delete(key);
    if (channel) yield* reportScam(channel, message, content, outcome, verdict, destination);
  });

  const removeBlocked = Effect.fn('removeBlockedInvite')(function* (message: Message<true>) {
    const code = campaigns.blocked(message.content, Date.now());
    if (!code) return false;
    const removed = yield* deleteIfPresent(message, 'remove moderator-blocked invite');
    if (removed)
      yield* Effect.logInfo(
        `Removed blocked invite in ${message.channelId} from ${message.author.id}`
      );
    return true;
  });

  return { flagged, handle, removeBlocked };
}
