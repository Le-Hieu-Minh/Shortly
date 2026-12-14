import UAParser from 'ua-parser-js';
import { DeviceType } from '../../generated/prisma/enums.js';

export interface ParsedUserAgent {
  browser: string;
  os: string;
  deviceType: DeviceType;
}

// Tên distro Linux mà ua-parser trả thay cho "Linux".
const linuxDistros = new Set([
  'linux',
  'ubuntu',
  'debian',
  'fedora',
  'mint',
  'arch',
  'centos',
  'red hat',
  'suse',
  'gentoo',
  'kubuntu',
  'xubuntu',
  'manjaro',
]);

/** Browser: Chrome | Safari | Firefox | Edge | Other (docs/ANALYTICS-SPECIFICATION.md §5). */
function normalizeBrowser(name: string | undefined): string {
  const value = name?.toLowerCase() ?? '';
  // Kiểm tra Edge trước Chrome: UA của Edge cũng chứa "Chrome".
  if (value.includes('edge')) return 'Edge';
  if (value.includes('chrome') || value === 'chromium') return 'Chrome';
  if (value.includes('firefox')) return 'Firefox';
  if (value.includes('safari')) return 'Safari';
  return 'Other';
}

/** OS: Windows | macOS | Linux | Android | iOS | Other. */
function normalizeOs(name: string | undefined): string {
  const value = name?.toLowerCase() ?? '';
  if (value === 'windows') return 'Windows';
  if (value === 'mac os' || value === 'macos') return 'macOS';
  if (value === 'ios') return 'iOS';
  if (value === 'android') return 'Android';
  if (linuxDistros.has(value)) return 'Linux';
  return 'Other';
}

/**
 * ua-parser chỉ trả device type cho thiết bị nhận ra được; không có → DESKTOP, hoặc OTHER nếu là bot.
 * Các loại khác (smarttv, console, wearable, embedded) → OTHER.
 */
function normalizeDevice(type: string | undefined, isBot: boolean): DeviceType {
  if (type === 'mobile') return DeviceType.MOBILE;
  if (type === 'tablet') return DeviceType.TABLET;
  if (type === undefined) return isBot ? DeviceType.OTHER : DeviceType.DESKTOP;
  return DeviceType.OTHER;
}

/**
 * Chuẩn hóa User-Agent cho `sessions` và `click_events` (varchar(32) + enum device_type).
 * Không lưu UA thô (docs/SECURITY.md). `isBot` do nơi gọi xác định (Phase 6 dùng `isbot`).
 */
export function parseUserAgent(
  userAgent: string | undefined,
  options: { isBot?: boolean } = {},
): ParsedUserAgent {
  const result = new UAParser(userAgent ?? '').getResult();
  return {
    browser: normalizeBrowser(result.browser.name),
    os: normalizeOs(result.os.name),
    deviceType: normalizeDevice(result.device.type, options.isBot ?? false),
  };
}
