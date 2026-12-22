# Discord Moderation Bot

The Ekubo bot runs on Bun, TypeScript and Effect 4. It handles repeat requests locally and uses Cloudflare Workers AI for scams and unsolicited promotion.

## What members see

- The first question stays visible. A staff mention appended to a question within 30 seconds can count as part of the same request.
- A second matching contact request or empty ping to the same staff member within 24 hours gets a brief reply pointing to #support. The bot suppresses notifications, sends no mentions and deletes its reply after 20 seconds. It attempts one reply per member per day, even across channels. Other short bursts, including greetings, get no reply until the third match.
- On the third match the bot checks that the original is still available and removes the second and subsequent short copies. It protects the first post in #support after a redirect. Repetition alone never triggers an automatic timeout or ban.
- `/help` shows a private menu. Use the optional `question` field to pick a suggestion or ask in your own words. Try `/help question:integrations`, `/help question:Rust SDK` or `/help question:How do I collect LP fees?`.
- Scam actions happen without public announcements or direct messages.

The bot finds text channels named `support`, `devs`, `rules` and `scam-report`, including names decorated with a prefix ending in `│`. Each name must be unique for routing. It recognizes the Team and Moderator roles as staff. Configured channel and role exclusions still apply.

## Private questions

The bot creates or updates its own server command in place at startup. Running it without a question returns the menu immediately. For a question (up to 500 characters), the bot first defers the response privately and then edits that same response. It never posts the question to a channel, sends it to moderators or counts it as a repeat.

As you type, the bot searches a local list of questions, titles and shortcuts. Suggestions come from the catalog and only appear in the command picker. A selection or a recognized phrase goes directly to its written answer, even when Workers AI is offline. The [integration overview](https://ekubo.org/docs/integration-guides/) links to narrower guides for quotes, the Yul Router, SDKs, widgets, contracts and Starknet.

Keep secrets and confidential details out of the question. The bot handles common secret and vulnerability keywords locally and removes common links, mentions, email addresses and long identifiers. These filters cannot detect every secret. Only submitted questions that still need classification go to Cloudflare Workers AI, without the member's identity or channel history. The bot does not log questions or autocomplete input.

Clef 2 chooses among the same topics. The bot shows a written answer only when the request and topic scores both meet their thresholds. An unclear match, invalid response, provider failure or four-second timeout returns the menu. Asking for help has no moderation effects.

To add a guide, edit the relevant catalog in `src/help/`. Include a short answer, its page path relative to [Ekubo Docs](https://ekubo.org/docs/) with an optional section ID, at least two example questions and common search terms. Check the link against the live page. Run `bun test test/help.test.ts` to check that each example fits Discord's limits and resolves to the intended answer.

## Repeat detection and private review

The bot compares normalized messages across channels for each member. It counts exact copies and consecutive low-information nudges within two minutes. Contact requests and explicit staff pings have the longer window above. Short means at most 120 normalized characters. Longer duplicates go to review. The automatic cleanup skips edits, pins, attachments, ordinary replies, code, numbers, links and mentions of other members. Different details do not count just because they arrived quickly. Ignored phrases skip model scoring but can still form a flood.

Set `NOTIFICATION_CHANNEL_ID` to a moderator-only channel. The bot disables private reports if the channel is visible to @everyone. It updates one silent report per repeat incident. Moderators can keep remaining messages, remove verified copies or apply a 10-minute timeout with the required Discord permissions. Copy removal rechecks the original, author, content and moderator access.

A single private list shows up to five oldest unclaimed questions from #support and #devs after two hours. The bot checks every ten minutes, drops questions after seven days and clears them on staff replies, mentions, claims, resolution or deletion. It posts no public acknowledgement.

All tracking lives in bounded memory on one worker. Restarts clear repeat history, reminder cooldowns, unclaimed questions and temporary invite blocks. Repeat controls expire after 24 hours or at restart. A restart before a reminder's deletion timer fires or a Discord API failure can leave the reply visible.

## Requirements

- [Bun](https://bun.sh) 1.2 or higher
- Discord Bot Token (with appropriate permissions)
- Cloudflare account ID and an API token allowed to run Workers AI models
- Ubuntu server only for the optional systemd setup

## Installation

1. Clone this repository:

   ```bash
   git clone https://github.com/EkuboProtocol/discord-mod-bot.git
   cd discord-mod-bot
   ```

2. Install dependencies:

   ```bash
   bun install
   ```

3. Create a `.env` file based on the example:

   ```bash
   cp .env.example .env
   nano .env  # Edit with your actual credentials
   ```

4. Configure your environment variables in the `.env` file:
   ```
   DISCORD_TOKEN=your_discord_bot_token
   DISCORD_SERVER_ID=your_server_id
   CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id
   CLOUDFLARE_API_TOKEN=your_workers_ai_token
   # Add more configuration as needed
   ```

## Usage

### Running Manually

Start the bot directly with Bun:

```bash
bun run src/index.ts
```

TypeScript is executed as-is; there is no build step. To run the checks the
way CI does:

```bash
bun run format:check
bun run lint
bun run typecheck
bun test
```

### Startup validation

Before connecting to Discord, the bot asks Clef 2 about one benign synthetic message
using the configured account and token and the normal request. Startup requires a
response that decodes within 30 seconds and scores the message as clean
(`p(spam) < 0.5`). An API error, timeout, `success: false`, a response that does not
decode, or a benign message scored as spam fails startup with exit code 1. This
check never posts a Discord message or takes a moderation action. It incurs one
normal API request per startup. Errors processing real messages still fail open.

After Discord emits `clientReady`, startup fetches the server's roles, channels,
active threads, and the bot member to check effective permissions (including channel
overwrites). It verifies bans, timeouts when enabled, message history, moderation access,
replies in monitored channels and report embeds in the notification channel.
Invalid configured channels or missing permissions fail startup with an actionable
error before moderation handlers are enabled. This check is read-only.

Role hierarchy limitations are logged for non-excluded roles at or above the bot.
The server owner and administrators retain Discord's moderation protections; startup
cannot guarantee actions against every member. Channel/role changes after startup
and threads inaccessible to the bot still require operational attention.

### Command Line Arguments

The bot supports the following command line arguments:

```
Options:
  -t, --token                Discord bot token                      [string]
  -s, --server               Discord server ID                      [string]
  -c, --channels             Comma-separated list of moderated channel IDs
                             (default: all)                         [string]
  -e, --excluded-roles       Comma-separated list of role IDs to exclude from
                             moderation                             [string]
  -x, --excluded-channels    Comma-separated list of channel IDs to exclude from
                             moderation                             [string]
  -w, --welcome-channel      Channel ID of the welcome channel to exclude from
                             moderation                             [string]
  -n, --notification-channel Channel ID to send notifications to    [string]
  --context-messages         Number of previous messages for context
                                                     [string] [default: "5"]
  -l, --log-level            Log level (error, warn, info, debug)
                                                    [string] [default: "info"]
  --cloudflare-account-id    Cloudflare account ID that runs the Workers AI
                             moderation models                      [string]
  --cloudflare-api-token     Cloudflare API token allowed to run Workers AI
                             models                                 [string]
  -h, --help                 Show help                             [boolean]
```

Example:

```bash
bun run src/index.ts --token=your_token --server=your_server_id --channels=channel1,channel2 --excluded-roles=role1,role2
```

### Setting Up as a Systemd Service

1. Copy the service file to systemd:

   ```bash
   sudo cp discord-mod-bot.service /etc/systemd/system/
   ```

2. Edit the service file to match your environment:

   ```bash
   sudo nano /etc/systemd/system/discord-mod-bot.service
   ```

3. Reload systemd, enable and start the service:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable discord-mod-bot
   sudo systemctl start discord-mod-bot
   ```

4. Check the status:
   ```bash
   sudo systemctl status discord-mod-bot
   ```

## Deploying to DigitalOcean App Platform

The repository includes a ready-to-use App Platform spec at `.do/app.yaml` that deploys the bot as a worker service.

1. Install and authenticate [`doctl`](https://docs.digitalocean.com/reference/doctl/how-to/install/):
   ```bash
   doctl auth init
   ```
2. Review `.do/app.yaml` and update the GitHub repo/branch or worker sizing if needed.
3. Create the app:
   ```bash
   doctl apps create --spec .do/app.yaml
   ```

> **The live spec is the source of truth, not this file.** `deploy_on_push` only
> rebuilds the source; it does not re-read `.do/app.yaml`. Changing the build or
> run command here has no effect until you run `doctl apps update` (below), so
> the two can silently drift apart. To edit the live spec safely, start from
> `doctl apps spec get <APP_ID>` — it round-trips the encrypted secret values,
> whereas applying this file as-is would clear them.

4. After the app is created, add the required environment variables (Discord token, server ID, Cloudflare account ID and token, etc.) under **Settings → Environment Variables** or by updating the spec and running:
   ```bash
   doctl apps update <APP_ID> --spec .do/app.yaml
   ```

### Environment Variables for App Platform

The spec lists the variables the worker expects:

- `DISCORD_TOKEN` _(secret)_ – Discord bot token
- `DISCORD_SERVER_ID` – ID of the Discord server to moderate
- `CLOUDFLARE_ACCOUNT_ID` – Cloudflare account that runs the Workers AI models
- `CLOUDFLARE_API_TOKEN` _(secret)_ – Cloudflare API token allowed to run Workers AI models
- `LOG_LEVEL` – Logging verbosity (`error`, `warn`, `info`, `debug`)
- `CONTEXT_MESSAGE_COUNT` – Number of prior messages to send for context
- `TIMEOUT_DURATION` – Timeout duration in minutes (set `0` to disable)
- `MODERATED_CHANNELS`, `EXCLUDED_CHANNELS`, `EXCLUDED_ROLES`, `WELCOME_CHANNEL_ID`, `NOTIFICATION_CHANNEL_ID`, `IGNORED_PHRASES` – Optional fine-tuning values; leave blank to use defaults

Remember to keep secret values (Discord and Cloudflare tokens) stored as **Secret** scope variables in App Platform so they are not committed to the repository.

## Configuration

The bot can be configured using environment variables or command line arguments. A command line argument takes precedence over the matching environment variable, which in turn takes precedence over the built-in default. Every setting has exactly one environment variable name and, where useful, one flag that sets the same thing; `--help` lists both.

> Note: `LOG_LEVEL` and `CONTEXT_MESSAGE_COUNT` previously had no effect, because the corresponding flags always carried a default value and so always won. They are honoured now.

If a required setting is missing, the bot names it at startup along with both ways to supply it, rather than reporting a bare stack trace.

### Environment Variables

- `DISCORD_TOKEN`: Your Discord bot token
- `DISCORD_SERVER_ID`: The ID of your Discord server
- `MODERATED_CHANNELS`: Comma-separated list of channel IDs to moderate (leave empty to moderate all)
- `EXCLUDED_CHANNELS`: Comma-separated list of channel IDs to exclude from moderation
- `WELCOME_CHANNEL_ID`: Channel ID of the welcome channel to exclude from moderation (automated messages)
- `EXCLUDED_ROLES`: Comma-separated list of role IDs to exclude from moderation
- `TIMEOUT_DURATION`: Automatic timeout in minutes for medium-severity spam and failed bans (default 5, set to 0 to disable)
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare account that runs the Workers AI models
- `CLOUDFLARE_API_TOKEN`: Cloudflare API token allowed to run Workers AI models
- `IGNORED_PHRASES`: Comma-separated list of phrases to ignore (never sent to the moderation model)
- `NOTIFICATION_CHANNEL_ID`: Channel ID to send detailed moderation notifications
- `CONTEXT_MESSAGE_COUNT`: Number of previous messages to include for context (default: 5)
- `LOG_LEVEL`: Logging level (error, warn, info, debug)

## Logging

Logs are stored in the `logs` directory:

- `logs/combined.log`: Contains all log messages
- `logs/error.log`: Contains only error messages

## How scam detection works

Ordinary messages and content edits go through scam detection. Simple attention
requests without links or media, ignored phrases and moderator-blocked invites
take local paths. For model scoring the bot sends the message and up to the previous `CONTEXT_MESSAGE_COUNT` messages for
context to [Clef 2](https://developers.cloudflare.com/workers-ai/models/clef-2/)
with two questions: the probability that it is spam or a scam, and its severity
(`high`, `medium`, `low` or `none`). The thresholds are constants in
`src/moderation.ts`, changed by a release:

- `p(spam) < 0.8`: no action.
- `high` with `p(high) ≥ 0.6`: ban (timeout if the ban fails). `high` below that
  degrades to `medium`.
- `medium`: delete and time out for `TIMEOUT_DURATION`.
- `low`, or `none` despite `p(spam) ≥ 0.8`: delete only.

After removal and enforcement, the bot can enrich the private report with
[Clairic](https://developers.cloudflare.com/workers-ai/models/clairic/), which
extracts typed evidence: Discord invites, links, off-platform handles, promised
amounts, profit cuts, impersonated parties and requests to DM. A field is used
only when Clairic returns a value and its confidence clears a floor; invites and
links are also found by deterministic checks that undo common obfuscation.

The private report includes the evidence, model scores and the action taken.
A failed or invalid Clef 2 response leaves the message clean for scam detection.
If Clairic fails, the report still includes locally recoverable evidence.
Asking for help or a partnership contact, repeating a question and reporting a
scam are separate from phishing, fake support and unsolicited advertising.

Reports link repeated invite codes across accounts for up to 30 days. Moderators
with ban permissions can block a reported code for 24 hours or lift the block
early. The block only removes messages containing that code and exempts the
scam-report channel from this shortcut. The model still checks scam reports.

## Troubleshooting

- **Bot not starting**: Check the logs for error messages
- **Bot not detecting messages**: Make sure the bot has the required permissions in Discord
- **Workers AI errors**: Verify the account ID and that the token can run Workers AI models
- **Bot not running after system restart**: Make sure the systemd service is enabled
- **Context not being considered**: Ensure the bot has permissions to read message history

## License

MIT
