import { describe, expect, test } from 'bun:test';
import { createCampaigns } from '../src/campaigns';

const DAY = 86_400_000;
const link = 'discord.gg/Case-X';

describe('invite campaigns', () => {
  test('counts distinct accounts and links the first private report for the same code', () => {
    const c = createCampaigns();
    expect(c.observe('https://example.org/Case-X', 'a', 0)).toBeUndefined();
    const first = c.observe(link, 'a', 0);
    expect(first).toMatchObject({ count: 1, blocked: false });
    first?.saveReport('first');
    const again = c.observe('disco\n> rd。gg\\Case-X', 'a', 1);
    expect(again?.count).toBe(1);
    again?.saveReport('later');
    expect(c.observe('discord.com/invite/Case-X', 'b', 2)).toMatchObject({
      count: 2,
      firstReport: 'first',
      code: 'Case-X'
    });
    expect(c.observe('discord.gg/case-X', 'c', 3)?.count).toBe(1);
    expect(c.observe(link, 'b', DAY * 30)?.count).toBe(1);
  });

  test('only a known code can be temporarily blocked, undone or re-enabled', () => {
    const c = createCampaigns();
    expect(c.setBlock('Case-X', true, 0)).toBe(false);
    c.observe(link, 'a', 1);
    expect(c.setBlock('Case-X', true, 2)).toBe(true);
    expect(c.setBlock('Case-X', true, 3)).toBe(false);
    expect(c.blocked('discord.gg/unrelated ' + link, 4)).toBe('Case-X');
    expect(c.blocked('discord.gg/case-x', 4)).toBeUndefined();
    expect(c.setBlock('Case-X', false, 5)).toBe(true);
    expect(c.blocked(link, 6)).toBeUndefined();
    expect(c.setBlock('Case-X', true, 7)).toBe(true);
    expect(c.blocked(link, DAY + 7)).toBeUndefined();
    expect(c.setBlock('Case-X', true, DAY * 31)).toBe(false);
  });

  test('active blocks survive eviction pressure and expire even across a campaign boundary', () => {
    const c = createCampaigns();
    c.observe(link, 'a', 0);
    const now = DAY * 30 - 1;
    expect(c.setBlock('Case-X', true, now)).toBe(true);
    for (let i = 0; i < 520; i++) c.observe(`discord.gg/other${i}`, 'user', now);
    expect(c.blocked(link, now + 5)).toBe('Case-X');
    expect(c.blocked(link, now + DAY)).toBeUndefined();
  });
});
