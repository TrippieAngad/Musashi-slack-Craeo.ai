import crypto from 'crypto';
import type { SlackResponseType } from './types.js';

const FIVE_MINUTES_SECONDS = 60 * 5;

export interface VerifySlackSignatureOptions {
  signingSecret: string;
  timestamp: string | undefined;
  signature: string | undefined;
  rawBody: string;
  nowSeconds?: number;
}

export function verifySlackSignature(options: VerifySlackSignatureOptions): boolean {
  const { signingSecret, timestamp, signature, rawBody } = options;
  if (!signingSecret || !timestamp || !signature || !rawBody) {
    return false;
  }

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) {
    return false;
  }

  const nowSeconds = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestampSeconds) > FIVE_MINUTES_SECONDS) {
    return false;
  }

  const base = `v0:${timestamp}:${rawBody}`;
  const expected = `v0=${crypto
    .createHmac('sha256', signingSecret)
    .update(base)
    .digest('hex')}`;

  const expectedBuffer = Buffer.from(expected);
  const signatureBuffer = Buffer.from(signature);
  return (
    expectedBuffer.length === signatureBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, signatureBuffer)
  );
}

export function slackMarkdownToPlainText(value: string): string {
  return value
    .replace(/<([^|>]+)\|([^>]+)>/g, '$2')
    .replace(/<([^>]+)>/g, '$1')
    .trim();
}

export function buildSlackResponse(text: string, responseType: SlackResponseType = 'ephemeral') {
  return {
    response_type: responseType,
    text,
    mrkdwn: true,
  };
}

export async function postToSlackResponseUrl(
  responseUrl: string,
  text: string,
  responseType: SlackResponseType,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const response = await fetchImpl(responseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildSlackResponse(text, responseType)),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Slack response_url post failed with HTTP ${response.status}: ${body.slice(0, 200)}`);
  }
}
