import { describe, expect, it } from "vitest";
// @ts-expect-error — the server policy is plain JavaScript and is tested through its runtime module.
import { isAllowedOrigin } from "../../server/origin-policy.js";

describe("origin policy without fixed domain names", () => {
  it("accepts the current HTTPS host whatever its domain name", () => {
    expect(isAllowedOrigin("https://new-mutuelle-host.example", { headers: { host: "new-mutuelle-host.example" } })).toBe(true);
  });
  it("uses the forwarded host when the app is behind a proxy", () => {
    expect(isAllowedOrigin("https://preview-host.example", { headers: { host: "internal-vercel-host", "x-forwarded-host": "preview-host.example" } })).toBe(true);
  });
  it("rejects a different HTTPS origin", () => {
    expect(isAllowedOrigin("https://attacker.example", { headers: { host: "new-mutuelle-host.example" } })).toBe(false);
  });
  it("rejects insecure remote origins", () => {
    expect(isAllowedOrigin("http://new-mutuelle-host.example", { headers: { host: "new-mutuelle-host.example" } })).toBe(false);
  });
});
