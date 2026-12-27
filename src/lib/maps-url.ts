/** Google Maps directions to an address. Opens the Maps app on a phone. Safe to call on the server. */
export function navigateUrl(address: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}
