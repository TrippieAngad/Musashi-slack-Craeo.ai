import express, { type Request, type Response } from 'express';
import type { AppConfig } from './config.js';
import { buildCreaoPrompt, buildHelpText, parseMusashiCommand } from './commands.js';
import { CreaoClient } from './creao-client.js';
import { buildSlackResponse, postToSlackResponseUrl, verifySlackSignature } from './slack.js';
import type { CreaoRunInput, SlackCommandPayload } from './types.js';

interface RawBodyRequest extends Request {
  rawBody?: string;
}

export function createApp(config: AppConfig): express.Application {
  const app = express();
  const creao = new CreaoClient({
    apiBaseUrl: config.creaoApiBaseUrl,
    apiKey: config.creaoApiKey,
    appId: config.creaoAppId,
    pollIntervalMs: config.creaoPollIntervalMs,
    timeoutMs: config.creaoTimeoutMs,
  });

  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      service: 'slack-creao-musashi',
      creaoAppId: config.creaoAppId,
      timestamp: new Date().toISOString(),
    });
  });

  app.post(
    '/slack/commands',
    express.urlencoded({
      extended: false,
      verify: (req: RawBodyRequest, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    }),
    (req: RawBodyRequest, res: Response) => {
      const isValid = verifySlackSignature({
        signingSecret: config.slackSigningSecret,
        timestamp: req.header('x-slack-request-timestamp'),
        signature: req.header('x-slack-signature'),
        rawBody: req.rawBody ?? '',
      });

      if (!isValid) {
        res.status(401).json(buildSlackResponse('Invalid Slack signature.'));
        return;
      }

      const payload = req.body as SlackCommandPayload;
      const command = parseMusashiCommand(payload.text ?? '', config.defaultResponseType);

      if (command.mode === 'help') {
        res.status(200).json(buildSlackResponse(buildHelpText(), command.responseType));
        return;
      }

      res.status(200).json(
        buildSlackResponse(
          `Working on your Musashi ${command.mode} request. I will post the market read here when CREAO finishes.`,
          'ephemeral',
        ),
      );

      void dispatchCreaoRun({
        creao,
        payload,
        command,
      });
    },
  );

  return app;
}

async function dispatchCreaoRun(options: {
  creao: CreaoClient;
  payload: SlackCommandPayload;
  command: ReturnType<typeof parseMusashiCommand>;
}): Promise<void> {
  const { creao, payload, command } = options;
  if (command.mode === 'help') {
    return;
  }

  if (!payload.response_url) {
    console.error('[Slack] Missing response_url; cannot post final response.');
    return;
  }

  const input: CreaoRunInput = {
    mode: command.mode,
    query: command.query,
    category: command.category,
    slackUser: payload.user_id ?? payload.user_name,
    slackChannel: payload.channel_id ?? payload.channel_name,
    responseType: command.responseType,
  };

  try {
    const result = await creao.run(input, buildCreaoPrompt(command));
    const prefix = result.status === 'completed' ? '*Musashi Market Radar*' : '*Musashi Market Radar unavailable*';
    await postToSlackResponseUrl(
      payload.response_url,
      `${prefix}\n\n${result.text}`,
      command.responseType,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[CREAO] Dispatch failed:', message);
    await postToSlackResponseUrl(
      payload.response_url,
      `*Musashi Market Radar unavailable*\n\n${message}\n\nNo market data was inferred or invented.`,
      'ephemeral',
    ).catch(postError => {
      console.error('[Slack] Failed to post error response:', postError);
    });
  }
}
