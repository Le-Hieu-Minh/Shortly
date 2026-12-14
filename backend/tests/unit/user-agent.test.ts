import { describe, expect, it } from 'vitest';
import { parseUserAgent } from '../../src/infrastructure/user-agent/user-agent.js';

const ua = {
  chromeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  edgeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15',
  safariIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1',
  safariIpad:
    'Mozilla/5.0 (iPad; CPU OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  firefoxUbuntu: 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0',
  opera:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 OPR/106.0.0.0',
  samsungTv:
    'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/4.0 Chrome/76.0.3809.146 TV Safari/537.36',
};

describe('parseUserAgent', () => {
  it.each([
    [
      'Chrome on Windows',
      ua.chromeWindows,
      { browser: 'Chrome', os: 'Windows', deviceType: 'DESKTOP' },
    ],
    [
      'Edge (UA also contains Chrome)',
      ua.edgeWindows,
      { browser: 'Edge', os: 'Windows', deviceType: 'DESKTOP' },
    ],
    ['Safari on macOS', ua.safariMac, { browser: 'Safari', os: 'macOS', deviceType: 'DESKTOP' }],
    ['Safari on iPhone', ua.safariIphone, { browser: 'Safari', os: 'iOS', deviceType: 'MOBILE' }],
    ['Safari on iPad', ua.safariIpad, { browser: 'Safari', os: 'iOS', deviceType: 'TABLET' }],
    [
      'Chrome on Android',
      ua.chromeAndroid,
      { browser: 'Chrome', os: 'Android', deviceType: 'MOBILE' },
    ],
    [
      'Firefox on an Ubuntu distro',
      ua.firefoxUbuntu,
      { browser: 'Firefox', os: 'Linux', deviceType: 'DESKTOP' },
    ],
    [
      'Opera (outside the browser list)',
      ua.opera,
      { browser: 'Other', os: 'Windows', deviceType: 'DESKTOP' },
    ],
    ['a smart TV', ua.samsungTv, { browser: 'Other', os: 'Other', deviceType: 'OTHER' }],
  ])('normalizes %s', (_name, userAgent, expected) => {
    expect(parseUserAgent(userAgent)).toEqual(expected);
  });

  it('falls back to Other/Other/DESKTOP for a missing or empty User-Agent', () => {
    const expected = { browser: 'Other', os: 'Other', deviceType: 'DESKTOP' };
    expect(parseUserAgent(undefined)).toEqual(expected);
    expect(parseUserAgent('')).toEqual(expected);
  });

  it('marks a bot without a known device type as OTHER', () => {
    expect(parseUserAgent('curl/8.4.0', { isBot: true }).deviceType).toBe('OTHER');
    expect(parseUserAgent(ua.chromeAndroid, { isBot: true }).deviceType).toBe('MOBILE');
  });

  it('always returns values that fit the varchar(32) columns', () => {
    for (const value of Object.values(ua)) {
      const parsed = parseUserAgent(value);
      expect(parsed.browser.length).toBeLessThanOrEqual(32);
      expect(parsed.os.length).toBeLessThanOrEqual(32);
    }
  });
});
