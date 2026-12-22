import type { Message } from 'discord.js';
import { Effect } from 'effect';
import { DiscordError, isUnknownMessageError } from './errors';

export function discord<A>(op: string, thunk: () => Promise<A>): Effect.Effect<A, DiscordError> {
  return Effect.tryPromise({ try: thunk, catch: cause => new DiscordError({ op, cause }) });
}

export function deleteIfPresent(
  message: Message,
  context: string
): Effect.Effect<boolean, DiscordError> {
  return discord(context, () => message.delete()).pipe(
    Effect.as(true),
    Effect.catchIf(
      error => isUnknownMessageError(error.cause),
      () => Effect.logInfo(`${context}: message was already deleted`).pipe(Effect.as(false))
    )
  );
}
