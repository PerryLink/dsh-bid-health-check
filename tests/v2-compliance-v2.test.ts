import { describe, it, expect } from 'vitest';
import { runBidHealthCheckV2 } from '../src/v2-compliance-v2.js';

describe('dsh-bid-health-check v2 compliance', () => {
  it('flags missing official seal and warns on high-volatility staleness', () => {
    const res = runBidHealthCheckV2(
      { docId: 'BID-1', text: 'Bid response', fields: { hasOfficialSeal: false } },
      undefined,
      { asOfDate: '2026-08-01' },
    );
    expect(res.passedDeterministicGate).toBe(false);
    expect(res.freshnessWarnings.length).toBeGreaterThan(0);
  });
});
