import test from 'node:test';
import assert from 'node:assert/strict';
import { FpsGovernor, resolveGovernedPixelRatio } from './fpsGovernor';

test('FpsGovernor stays at full scale when running at/above the 90 FPS target', () => {
  const gov = new FpsGovernor({ targetFps: 90 });
  for (let i = 0; i < 120; i++) {
    gov.sample(1 / 100);
  }
  const snap = gov.current();
  assert.equal(snap.scale, 1);
  assert.equal(snap.tier, 0);
  assert.equal(snap.skipPostProcessing, false);
  assert.equal(snap.drawDistanceMul, 1);
});

test('FpsGovernor aggressively reduces render scale when frame time slips to ~7 FPS', () => {
  const gov = new FpsGovernor({ targetFps: 90 });
  for (let i = 0; i < 200; i++) {
    gov.sample(1 / 7);
  }
  const snap = gov.current();
  assert.ok(snap.scale < 0.6, `expected heavy downgrade, got ${snap.scale}`);
  assert.ok(snap.scale >= 0.45, 'never drops below configured minScale');
  assert.equal(snap.tier, 2);
  assert.equal(snap.skipPostProcessing, true);
  assert.ok(snap.shadowStrideMul >= 3);
  assert.ok(snap.drawDistanceMul < 1);
});

test('FpsGovernor recovers render scale after sustained high FPS', () => {
  const gov = new FpsGovernor({ targetFps: 90 });
  for (let i = 0; i < 120; i++) gov.sample(1 / 6);
  const reduced = gov.current().scale;
  assert.ok(reduced < 1);
  for (let i = 0; i < 600; i++) gov.sample(1 / 95);
  assert.ok(gov.current().scale > reduced, 'scale should climb back once FPS recovers');
});

test('FpsGovernor ignores non-finite or zero deltas and clamps huge hitch spikes', () => {
  const gov = new FpsGovernor({ targetFps: 90 });
  gov.sample(0);
  gov.sample(Number.NaN);
  gov.sample(-1);
  assert.equal(gov.current().scale, 1);
  gov.sample(10); // simulated tab-switch hitch (clamped to 0.25s internally)
  assert.ok(gov.current().scale >= 0.45);
});

test('resolveGovernedPixelRatio multiplies base ratio by scale and clamps safely', () => {
  assert.equal(resolveGovernedPixelRatio(2, 1), 2);
  assert.equal(resolveGovernedPixelRatio(2, 0.5), 1);
  assert.equal(resolveGovernedPixelRatio(2, 0.45), 0.9);
  assert.equal(resolveGovernedPixelRatio(1.85, 0.25), 0.5, 'never smaller than the 0.5 floor');
  assert.equal(resolveGovernedPixelRatio(Number.NaN, 1), 1);
  assert.equal(resolveGovernedPixelRatio(1.5, 0), 0.5, 'zero scale clamps to 0.25 then to the 0.5 floor');
});
