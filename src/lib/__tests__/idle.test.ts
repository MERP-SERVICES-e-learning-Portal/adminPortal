import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeIdleState } from '../useIdleLogout.ts';

describe('Inactivity logout state calculation', () => {
  const timeoutMs = 15 * 60 * 1000;
  const warningMs = 60 * 1000;

  it('reports active before warning window', () => {
    const res = computeIdleState(1000, 1000 + 5 * 60 * 1000, timeoutMs, warningMs);
    assert.equal(res.expired, false);
    assert.equal(res.warning, false);
  });

  it('enters warning countdown in final 60 seconds', () => {
    const res = computeIdleState(0, timeoutMs - 25_000, timeoutMs, warningMs);
    assert.equal(res.expired, false);
    assert.equal(res.warning, true);
    assert.equal(res.secondsLeft, 25);
  });

  it('expires at timeout boundary', () => {
    const res = computeIdleState(0, timeoutMs, timeoutMs, warningMs);
    assert.equal(res.expired, true);
    assert.equal(res.warning, false);
  });
});
