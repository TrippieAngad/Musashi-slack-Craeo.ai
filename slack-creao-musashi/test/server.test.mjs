import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../dist/server.js';

function sign(secret, timestamp, rawBody) {
  return `v0=${crypto
    .createHmac('sha256', secret)
    .update(`v0:${timestamp}:${rawBody}`)
    .digest('hex')}`;
}

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function close(server) {
  return new Promise(resolve => server.close(resolve));
}

function request(url, options = {}, body = '') {
  return new Promise((resolve, reject) => {
    const req = http.request(url, options, res => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => {
        data += chunk;
      });
      res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

test('Slack command route acknowledges immediately and posts final CREAO result', async t => {
  let slackPostBody = '';
  let resolveSlackPost;
  const slackPostPromise = new Promise(resolve => {
    resolveSlackPost = resolve;
  });

  const fakeCreaoAndSlackServer = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api/v1/runs') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'completed', output: 'Market read complete.' }));
      return;
    }

    if (req.method === 'POST' && req.url === '/slack-response') {
      req.setEncoding('utf8');
      req.on('data', chunk => {
        slackPostBody += chunk;
      });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('ok');
        resolveSlackPost();
      });
      return;
    }

    res.writeHead(404);
    res.end();
  });

  let fakePort;
  try {
    fakePort = await listen(fakeCreaoAndSlackServer);
  } catch (error) {
    if (error?.code === 'EPERM') {
      t.skip('local HTTP listen is blocked in this sandbox');
      return;
    }
    throw error;
  }
  const app = createApp({
    port: 0,
    slackSigningSecret: 'slack-secret',
    creaoApiKey: 'creao-key',
    creaoAppId: 'app',
    creaoApiBaseUrl: `http://127.0.0.1:${fakePort}`,
    creaoPollIntervalMs: 1,
    creaoTimeoutMs: 50,
    defaultResponseType: 'ephemeral',
  });
  const appServer = http.createServer(app);
  const appPort = await listen(appServer);

  try {
    const rawBody = new URLSearchParams({
      command: '/musashi',
      text: 'brief',
      response_url: `http://127.0.0.1:${fakePort}/slack-response`,
      user_id: 'U123',
      channel_id: 'C123',
    }).toString();
    const timestamp = '1000';

    const ack = await request(
      `http://127.0.0.1:${appPort}/slack/commands`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(rawBody),
          'x-slack-request-timestamp': timestamp,
          'x-slack-signature': sign('slack-secret', timestamp, rawBody),
        },
      },
      rawBody,
    );

    assert.equal(ack.statusCode, 200);
    assert.match(ack.body, /Working on your Musashi brief request/);

    await slackPostPromise;
    assert.match(slackPostBody, /Market read complete/);
    assert.match(slackPostBody, /ephemeral/);
  } finally {
    await close(appServer);
    await close(fakeCreaoAndSlackServer);
  }
});
