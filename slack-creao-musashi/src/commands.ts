import type { ParsedMusashiCommand, SlackResponseType } from './types.js';

const MODES = new Set(['brief', 'arb', 'claim', 'health', 'explain', 'help']);
const CATEGORY_HINTS = new Set([
  'all',
  'crypto',
  'politics',
  'macro',
  'economics',
  'sports',
  'tech',
  'culture',
]);

function normalizeMode(value: string): ParsedMusashiCommand['mode'] | null {
  const normalized = value.toLowerCase();
  if (normalized === 'arbitrage') return 'arb';
  if (normalized === 'market') return 'brief';
  if (MODES.has(normalized)) return normalized as ParsedMusashiCommand['mode'];
  return null;
}


export function parseMusashiCommand(
  text: string,
  defaultResponseType: SlackResponseType = 'ephemeral',
): ParsedMusashiCommand {
  const rawText = text.trim();
  const tokens = rawText.split(/\s+/).filter(Boolean); 
  const publicIndex = tokens.findIndex(token => token === '--public');
  const responseType: SlackResponseType =
    publicIndex >= 0 ? 'in_channel' : defaultResponseType;

  if (publicIndex >= 0) {
    tokens.splice(publicIndex, 1);
  }

  if (tokens.length === 0) {
    return { mode: 'brief', query: '', responseType, rawText };
  }

  const maybeMode = normalizeMode(tokens[0]);
  if (!maybeMode) {
    return { mode: 'brief', query: tokens.join(' '), responseType, rawText };
  }

  const rest = tokens.slice(1);
  const query = rest.join(' ');
  const category = rest.length === 1 && CATEGORY_HINTS.has(rest[0].toLowerCase())
    ? rest[0].toLowerCase()
    : undefined;

  return {
    mode: maybeMode,
    query,
    category,
    responseType,
    rawText,
  };
}

export function buildHelpText(): string {
  return [
    '*Musashi Market Radar*',
    '',
    'Ask Musashi prediction-market questions from Slack.',
    '',
    '*Examples*',
    '`/musashi brief`',
    '`/musashi arb crypto`',
    '`/musashi claim Will the Fed cut rates before September?`',
    '`/musashi health`',
    '`/musashi explain BTC 100k market --public`',
    '',
    '*Modes*',
    '`brief` market movers and top context',
    '`arb` possible arbitrage watchlist',
    '`claim` market-implied probability for a claim',
    '`health` Musashi/API health status',
    '`explain` beginner-friendly explanation of a market',
    '',
    'Use `--public` to post the final answer in-channel. Otherwise results are ephemeral.',
  ].join('\n');
}

export function buildCreaoPrompt(command: ParsedMusashiCommand): string {
  const categoryLine = command.category ? `Category: ${command.category}` : 'Category: all or infer from query';
  const queryLine = command.query ? `User query: ${command.query}` : 'User query: general market brief';

  return [
    'Run the Musashi Market Radar workflow for Slack.',
    `Mode: ${command.mode}`,
    categoryLine,
    queryLine,
    '',
    'Return a concise Slack-ready answer with:',
    '- a direct market read',
    '- relevant Musashi data and stats',
    '- possible arbitrage only as a watchlist, never as guaranteed profit',
    '- caveats for liquidity, market-match confidence, stale data, and resolution-rule mismatch',
    '- no trade execution or personalized financial advice',
  ].join('\n');
}
