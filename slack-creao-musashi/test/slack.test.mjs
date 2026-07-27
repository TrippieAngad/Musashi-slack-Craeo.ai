import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { verifySlackSignature } from '../dist/slack.js';

function sign(secret, timestamp, rawBody) {
  return `v0=${crypto
    .createHmac('sha256', secret)
    .update(`v0:${timestamp}:${rawBody}`)
    .digest('hex')}`;
}

test('accepts valid Slack signature', () => {
  const secret = 'test-secret';
  const timestamp = '1000';
  const rawBody = 'command=%2Fmusashi&text=brief';
  const signature = sign(secret, timestamp, rawBody);

  assert.equal(
    verifySlackSignature({
      signingSecret: secret,
      timestamp,
      signature,
      rawBody,
      nowSeconds: 1000,
    }),
    true,
  );
});

test('rejects invalid Slack signature', () => {
  assert.equal(
    verifySlackSignature({
      signingSecret: 'test-secret',
      timestamp: '1000',
      signature: 'v0=bad',
      rawBody: 'command=%2Fmusashi&text=brief',
      nowSeconds: 1000,
    }),
    false,
  );
});

test('rejects stale Slack timestamp', () => {
  const secret = 'test-secret';
  const timestamp = '1000';
  const rawBody = 'command=%2Fmusashi&text=brief';

  assert.equal(
    verifySlackSignature({
      signingSecret: secret,
      timestamp,
      signature: sign(secret, timestamp, rawBody),
      rawBody,
      nowSeconds: 2000,
    }),
    false,
  );
});
