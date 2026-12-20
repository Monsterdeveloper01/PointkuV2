import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkRateLimit,
  clearRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";

describe("rate limiter", () => {
  it("blocks requests after exceeding limit and resets on clear", () => {
    const key = "test:login:127.0.0.1";
    clearRateLimit(key);

    assert.equal(checkRateLimit(key, 3).allowed, true);
    recordRateLimitHit(key, 60_000);
    recordRateLimitHit(key, 60_000);
    assert.equal(checkRateLimit(key, 3).allowed, true);

    recordRateLimitHit(key, 60_000);
    const blocked = checkRateLimit(key, 3);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);

    clearRateLimit(key);
    assert.equal(checkRateLimit(key, 3).allowed, true);
  });

  it("formats wait time cleanly in Indonesian", () => {
    assert.equal(formatWaitTime(30), "30 detik");
    assert.equal(formatWaitTime(61), "2 menit");
  });
});
