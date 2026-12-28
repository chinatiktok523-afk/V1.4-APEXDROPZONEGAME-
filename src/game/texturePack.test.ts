import test from 'node:test';
import assert from 'node:assert/strict';
import { createProceduralTextures, createCarbonFiberTexture, createAlloyRimTexture } from './textures.ts';

test('procedural PBR pack exposes new building, mansion and vehicle textures', () => {
  const set = createProceduralTextures(8, 'medium');
  assert.ok(set.brickFacade);
  assert.ok(set.mansionMarble);
  assert.ok(set.mansionGold);
  assert.ok(set.carbonFiber);
  assert.ok(set.alloyRim);
  set.dispose();
});

test('shared vehicle detail texture factories return reusable cached textures', () => {
  const c1 = createCarbonFiberTexture(4);
  const r1 = createAlloyRimTexture(4);
  assert.ok(c1.isTexture && r1.isTexture);
  assert.equal(c1.wrapS, 1000);
});
