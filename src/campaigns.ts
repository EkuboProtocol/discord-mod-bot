import { findInvites } from './moderation';

const DAY_MS = 86_400_000;
const MAX_CODES = 512;

interface Campaign {
  readonly firstSeen: number;
  readonly accounts: Set<string>;
  firstReport?: string;
  blockedUntil?: number;
}

// Use only locally extracted case-sensitive invite codes, never AI-supplied
// identifiers, common hosting domains, or the domain of a link someone reports.
export function createCampaigns() {
  const codes = new Map<string, Campaign>();

  function get(code: string, now: number) {
    const entry = codes.get(code);
    if (!entry) return undefined;
    if (entry.firstSeen + 30 * DAY_MS > now || (entry.blockedUntil ?? 0) > now) return entry;
    codes.delete(code);
    return undefined;
  }

  function track(code: string, user: string, now: number) {
    let entry = get(code, now);
    if (!entry) {
      if (codes.size >= MAX_CODES) {
        const expired = [...codes].find(([, item]) => (item.blockedUntil ?? 0) <= now);
        if (!expired) return undefined;
        codes.delete(expired[0]);
      }
      entry = { firstSeen: now, accounts: new Set() };
      codes.set(code, entry);
    }
    if (entry.accounts.size < 100) entry.accounts.add(user);
    return entry;
  }

  function isBlocked(code: string, now: number) {
    return (get(code, now)?.blockedUntil ?? 0) > now;
  }

  return {
    observe(content: string, user: string, now: number) {
      const [code] = findInvites(content);
      if (!code) return undefined;
      const campaign = track(code, user, now);
      if (!campaign) return undefined;
      return {
        code,
        count: campaign.accounts.size,
        firstReport: campaign.firstReport,
        blocked: isBlocked(code, now),
        saveReport(url: string) {
          campaign.firstReport ??= url;
        }
      };
    },
    blocked(content: string, now: number) {
      return findInvites(content).find(code => isBlocked(code, now));
    },
    setBlock(code: string, blocked: boolean, now: number) {
      const item = get(code, now);
      if (!item || isBlocked(code, now) === blocked) return false;
      item.blockedUntil = blocked ? now + DAY_MS : undefined;
      return true;
    }
  };
}

export type Campaigns = ReturnType<typeof createCampaigns>;
