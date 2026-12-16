import { describe, expect, it } from "vitest";
import { platformOf } from "@/lib/platform";

describe("platformOf", () => {
  it.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15", "apple"],
    ["Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)", "apple"],
    ["Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 Chrome/131.0 Mobile", "google"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0", null],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15", null],
    [null, null],
  ])("%s → %s", (userAgent, platform) => {
    expect(platformOf(userAgent)).toBe(platform);
  });
});
