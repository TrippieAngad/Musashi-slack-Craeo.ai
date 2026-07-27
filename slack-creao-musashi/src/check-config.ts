import { loadConfig } from './config.js';

function mask(value: string): string {
  if (value.length <= 8) return 'set';
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

const config = loadConfig();

console.log(JSON.stringify({
  status: 'ok',
  service: 'slack-creao-musashi',
  port: config.port,
  creaoAppId: config.creaoAppId,
  creaoApiBaseUrl: config.creaoApiBaseUrl,
  creaoPollIntervalMs: config.creaoPollIntervalMs,
  creaoTimeoutMs: config.creaoTimeoutMs,
  defaultResponseType: config.defaultResponseType,
  slackSigningSecret: mask(config.slackSigningSecret),
  creaoApiKey: mask(config.creaoApiKey),
}, null, 2));
