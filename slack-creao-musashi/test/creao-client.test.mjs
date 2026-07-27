import assert from 'node:assert/strict';
import test from 'node:test';
import { CreaoClient } from '../dist/creao-client.js';

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const input = {
  mode: 'brief',
  query: '',
  responseType: 'ephemeral',
};

test('returns completed run text from create response', async () => {
  const client = new CreaoClient({
    apiBaseUrl: 'https://example.test',
    apiKey: 'key',
    appId: 'app',
    pollIntervalMs: 1,
    timeoutMs: 10,
    fetchImpl: async () => jsonResponse({ status: 'completed', output: 'done' }),
  });

  const result = await client.run(input, 'prompt');
  assert.equal(result.status, 'completed');
  assert.equal(result.text, 'done');
});

test('polls pending run until completed', async () => {
  const calls = [];
  const client = new CreaoClient({
    apiBaseUrl: 'https://example.test',
    apiKey: 'key',
    appId: 'app',
    pollIntervalMs: 1,
    timeoutMs: 50,
    fetchImpl: async url => {
      calls.push(String(url));
      if (calls.length === 1) return jsonResponse({ run_id: 'run-1', status: 'queued' });
      return jsonResponse({ status: 'completed', result: { text: 'market read' } });
    },
  });

  const result = await client.run(input, 'prompt');
  assert.equal(result.status, 'completed');
  assert.equal(result.text, 'market read');
  assert.equal(calls.length, 2);
});

test('reports timeout without inventing data', async () => {
  const client = new CreaoClient({
    apiBaseUrl: 'https://example.test',
    apiKey: 'key',
    appId: 'app',
    pollIntervalMs: 1,
    timeoutMs: 3,
    fetchImpl: async () => jsonResponse({ run_id: 'run-1', status: 'queued' }),
  });

  const result = await client.run(input, 'prompt');
  assert.equal(result.status, 'timeout');
  assert.match(result.text, /No market data was inferred or invented/);
});
