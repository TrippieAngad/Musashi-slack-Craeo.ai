import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface AppConfig {
  port: number;
  slackSigningSecret: string;
  creaoApiKey: string;
  creaoAppId: string;
  creaoApiBaseUrl: string;
  creaoPollIntervalMs: number;
  creaoTimeoutMs: number;
  defaultResponseType: 'ephemeral' | 'in_channel';
}

const DEFAULT_CREAO_APP_ID = 'd525b986-4337-4ccc-aad8-b1e344c83baa';
let dotEnvLoaded = false;

function loadDotEnvFile(): void {
  if (dotEnvLoaded) return;
  dotEnvLoaded = true;

  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) return;

  const contents = readFileSync(envPath, 'utf8');
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex <= 0) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function getEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function getRequiredEnv(name: string): string {
  const value = getEnv(name);
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getNumberEnv(name: string, fallback: number): number {
  const value = getEnv(name);
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive number`);
  }
  return parsed;
}

export function loadConfig(): AppConfig {
  loadDotEnvFile();

  const defaultResponseType = getEnv('DEFAULT_RESPONSE_TYPE') ?? 'ephemeral';
  if (defaultResponseType !== 'ephemeral' && defaultResponseType !== 'in_channel') {
    throw new Error('DEFAULT_RESPONSE_TYPE must be ephemeral or in_channel');
  }

  return {
    port: getNumberEnv('PORT', 3000),
    slackSigningSecret: getRequiredEnv('SLACK_SIGNING_SECRET'),
    creaoApiKey: getRequiredEnv('CREAO_API_KEY'),
    creaoAppId: getEnv('CREAO_APP_ID') ?? DEFAULT_CREAO_APP_ID,
    creaoApiBaseUrl: (getEnv('CREAO_API_BASE_URL') ?? 'https://agent.creao.ai').replace(/\/+$/, ''),
    creaoPollIntervalMs: getNumberEnv('CREAO_POLL_INTERVAL_MS', 2000),
    creaoTimeoutMs: getNumberEnv('CREAO_TIMEOUT_MS', 120000),
    defaultResponseType,
  };
}
