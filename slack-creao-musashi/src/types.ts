export type MusashiCommandMode = 'brief' | 'arb' | 'claim' | 'health' | 'explain' | 'help';

export type SlackResponseType = 'ephemeral' | 'in_channel';

export interface SlackCommandPayload {
  command: string;
  text: string;
  response_url: string;
  user_id?: string;
  user_name?: string;
  channel_id?: string;
  channel_name?: string;
  team_id?: string;
  trigger_id?: string;
}

export interface ParsedMusashiCommand {
  mode: MusashiCommandMode;
  query: string;
  category?: string;
  responseType: SlackResponseType;
  rawText: string;
}

export interface CreaoRunInput {
  mode: Exclude<MusashiCommandMode, 'help'>;
  query: string;
  category?: string;
  slackUser?: string;
  slackChannel?: string;
  responseType: SlackResponseType;
}

export interface CreaoRunResult {
  status: 'completed' | 'failed' | 'cancelled' | 'timeout';
  text: string;
  raw?: unknown;
}
