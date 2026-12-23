import { describe, expect, test } from "vitest";
import { isTrustedDevice } from "./trusted-device";

describe("test sign-in: trusted devices only", () => {
  test("this computer and home Wi-Fi devices are trusted", () => {
    for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1", "10.0.0.42", "192.168.1.20", "172.20.3.4", "::ffff:10.0.0.42"])
      expect(isTrustedDevice(ip)).toBe(true);
  });
  test("anything else is refused", () => {
    for (const ip of ["8.8.8.8", "100.101.102.103", "172.32.0.1", "", null, undefined])
      expect(isTrustedDevice(ip)).toBe(false);
  });
});
