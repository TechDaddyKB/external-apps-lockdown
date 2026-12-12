import { test } from 'node:test';
import assert from 'node:assert/strict';
import { USE_EXTERNAL_APPS, ADMINISTRATOR, has, add, remove } from '../src/permissions.js';

test('bit values match the Discord documentation', () => {
  assert.equal(USE_EXTERNAL_APPS, 1125899906842624n); // 1 << 50
  assert.equal(ADMINISTRATOR, 8n);
});

test('add/remove/has keep other bits intact', () => {
  const p = (USE_EXTERNAL_APPS | 2048n).toString();
  assert.equal(has(p, USE_EXTERNAL_APPS), true);
  assert.equal(remove(p, USE_EXTERNAL_APPS), '2048');
  assert.equal(add('2048', USE_EXTERNAL_APPS), p);
  assert.equal(remove('2048', USE_EXTERNAL_APPS), '2048');
  assert.equal(has(undefined, USE_EXTERNAL_APPS), false);
});
