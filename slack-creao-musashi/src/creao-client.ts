import type { CreaoRunInput, CreaoRunResult } from './types.js';

export interface CreaoClientOptions {
  apiBaseUrl: string;
  apiKey: string;
  appId: string;
  pollIntervalMs: number;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function extractRunId(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  return getString(payload.id) ||
    getString(payload.run_id) ||
    (isRecord(payload.run) ? getString(payload.run.id) || getString(payload.run.run_id) : undefined);
}

function extractStatusUrl(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  return getString(payload.status_url) ||
    getString(payload.statusUrl) ||
    (isRecord(payload.run) ? getString(payload.run.status_url) || getString(payload.run.statusUrl) : undefined);
}

function extractStatus(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  return getString(payload.status) ||
    (isRecord(payload.run) ? getString(payload.run.status) : undefined);
}

function extractOutputText(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  const candidates = [
    payload.output,
    payload.result,
    payload.text,
    payload.answer,
    payload.message,
    isRecord(payload.run) ? payload.run.output : undefined,
    isRecord(payload.run) ? payload.run.result : undefined,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    if (isRecord(candidate)) {
      const nested = getString(candidate.text) || getString(candidate.markdown) || getString(candidate.answer);
      if (nested) return nested;
    }
  }

  return undefined;
}

export class CreaoClient {
  private readonly apiBaseUrl: string;
  private readonly apiKey: string;
  private readonly appId: string;
  private readonly pollIntervalMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: CreaoClientOptions) {
    this.apiBaseUrl = options.apiBaseUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.appId = options.appId;
    this.pollIntervalMs = options.pollIntervalMs;
    this.timeoutMs = options.timeoutMs;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async run(input: CreaoRunInput, prompt: string): Promise<CreaoRunResult> {
    const createPayload = await this.createRun(input, prompt);
    const initialStatus = extractStatus(createPayload);
    if (initialStatus === 'completed') {
      return {
        status: 'completed',
        text: extractOutputText(createPayload) ?? 'CREAO completed, but returned no text output.',
        raw: createPayload,
      };
    }

    const statusUrl = extractStatusUrl(createPayload);
    const runId = extractRunId(createPayload);
    if (!statusUrl && !runId) {
      return {
        status: 'failed',
        text: 'CREAO run was created, but no run id or status URL was returned.',
        raw: createPayload,
      };
    }

    return this.pollRun(statusUrl, runId, createPayload);
  }

  private async createRun(input: CreaoRunInput, prompt: string): Promise<unknown> {
    const response = await this.fetchImpl(`${this.apiBaseUrl}/api/v1/runs`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        appId: this.appId,
        inputs: {
          ...input,
          prompt,
        },
        metadata: {
          source: 'slack-creao-musashi',
          mode: input.mode,
          responseType: input.responseType,
        },
      }),
    });

    const text = await response.text();
    const payload = text ? JSON.parse(text) as unknown : {};
    if (!response.ok) {
      throw new Error(`CREAO create run failed with HTTP ${response.status}: ${text.slice(0, 300)}`);
    }
    return payload;
  }

  private async pollRun(
    statusUrl: string | undefined,
    runId: string | undefined,
    createPayload: unknown,
  ): Promise<CreaoRunResult> {
    const start = Date.now();
    let lastPayload = createPayload;

    while (Date.now() - start < this.timeoutMs) {
      await sleep(this.pollIntervalMs);
      const url = statusUrl ?? `${this.apiBaseUrl}/api/v1/runs/${runId}`;
      const response = await this.fetchImpl(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });
      const text = await response.text();
      lastPayload = text ? JSON.parse(text) as unknown : {};
      if (!response.ok) {
        throw new Error(`CREAO poll failed with HTTP ${response.status}: ${text.slice(0, 300)}`);
      }

      const status = extractStatus(lastPayload);
      if (status === 'completed') {
        return {
          status: 'completed',
          text: extractOutputText(lastPayload) ?? 'CREAO completed, but returned no text output.',
          raw: lastPayload,
        };
      }
      if (status === 'failed' || status === 'error') {
        return {
          status: 'failed',
          text: extractOutputText(lastPayload) ?? 'CREAO run failed before returning a market answer.',
          raw: lastPayload,
        };
      }
      if (status === 'cancelled' || status === 'canceled') {
        return {
          status: 'cancelled',
          text: 'CREAO run was cancelled before returning a market answer.',
          raw: lastPayload,
        };
      }
    }

    return {
      status: 'timeout',
      text: 'CREAO did not finish before the timeout. No market data was inferred or invented.',
      raw: lastPayload,
    };
  }
}
