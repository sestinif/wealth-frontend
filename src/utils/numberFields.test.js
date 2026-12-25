import { test } from 'node:test';
import assert from 'node:assert/strict';
import { releaseOnWheel } from './numberFields.js';

const field = (type) => ({ type, blurred: 0, blur() { this.blurred += 1; } });

test('the wheel over the number field being edited lets go of it', () => {
  const f = field('number');
  releaseOnWheel({ target: f }, f);
  assert.equal(f.blurred, 1);
});

test('the wheel anywhere else, or over a text field, changes nothing', () => {
  const f = field('number'), t = field('text');
  releaseOnWheel({ target: {} }, f);
  releaseOnWheel({ target: t }, t);
  releaseOnWheel({ target: f }, null);
  assert.equal(f.blurred + t.blurred, 0);
});
