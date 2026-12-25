import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readNote } from './session.js';

test('an expired session is explained and leads back to the same page', () => {
  assert.deepEqual(readNote('{"reason":"expired","path":"/add?tab=bank"}'), {
    message: 'Your session expired. Sign in again.', path: '/add?tab=bank',
  });
});

test('a normal sign-in has no message and opens the dashboard', () => {
  assert.deepEqual(readNote(null), { message: '', path: '/dashboard' });
  assert.deepEqual(readNote('not json'), { message: '', path: '/dashboard' });
});

test('after a password change the way back is the dashboard', () => {
  const note = readNote('{"reason":"password","path":""}');
  assert.match(note.message, /Password changed/);
  assert.equal(note.path, '/dashboard');
});

test('never back to the sign-in page itself, nor to another site', () => {
  for (const path of ['/login', '/login?x=1', '/setup', '//evil.example', '/\\evil.example', 'https://evil.example']) {
    assert.equal(readNote(JSON.stringify({ reason: 'expired', path })).path, '/dashboard', path);
  }
});
