/**
 * Trusted devices: this computer, or a phone on the same home Wi-Fi (private
 * network addresses). Anything else, such as a device reaching this computer
 * from the internet, is refused.
 */
export function isTrustedDevice(address: string | null | undefined) {
  const ip = (address ?? "").split(",")[0].trim().replace(/^::ffff:/i, "");
  if (ip === "::1" || ip.startsWith("127.")) return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.")) return true;
  const m = ip.match(/^172\.(\d+)\./);
  return !!m && Number(m[1]) >= 16 && Number(m[1]) <= 31;
}
