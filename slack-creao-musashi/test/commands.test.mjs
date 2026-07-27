import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMusashiCommand } from '../dist/commands.js';

test('parses default empty command as brief', () => {
  assert.deepEqual(parseMusashiCommand(''), {
    mode: 'brief',
    query: '',
    responseType: 'ephemeral',
    rawText: '',
  });
});

test('parses arbitrage alias and category', () => {
  assert.deepEqual(parseMusashiCommand('arbitrage crypto'), {
    mode: 'arb',
    query: 'crypto',
    category: 'crypto',
    responseType: 'ephemeral',
    rawText: 'arbitrage crypto',
  });
});

test('parses claim query', () => {
  const parsed = parseMusashiCommand('claim Will the Fed cut before September?');
  assert.equal(parsed.mode, 'claim');
  assert.equal(parsed.query, 'Will the Fed cut before September?');
  assert.equal(parsed.category, undefined);
});

test('parses public flag', () => {
  const parsed = parseMusashiCommand('explain BTC 100k market --public');
  assert.equal(parsed.mode, 'explain');
  assert.equal(parsed.query, 'BTC 100k market');
  assert.equal(parsed.responseType, 'in_channel');
});

test('unknown leading text becomes brief query', () => {
  const parsed = parseMusashiCommand('what moved today?');
  assert.equal(parsed.mode, 'brief');
  assert.equal(parsed.query, 'what moved today?');
});
