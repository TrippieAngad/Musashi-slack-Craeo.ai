# Slack CREAO Musashi Agent

This workflow exposes a Slack slash command, `/musashi`, that forwards user questions to the CREAO **Musashi Market Radar** agent. Slack is the user interface, CREAO is the workflow layer, and Musashi remains the prediction-market data/tool layer.

## Commands

```text
/musashi help
/musashi brief
/musashi arb crypto
/musashi claim Will the Fed cut rates before September?
/musashi health
/musashi explain BTC 100k market --public
```

By default, final responses are ephemeral. Add `--public` to post the final answer in-channel.

## Setup

```bash
npm install
cp .env.example .env
npm run check:config
npm run build
npm start
```

Required environment variables:

- `SLACK_SIGNING_SECRET`
- `CREAO_API_KEY`
- `CREAO_APP_ID` defaults to `d525b986-4337-4ccc-aad8-b1e344c83baa`
- `PORT`

Optional environment variables:

- `CREAO_API_BASE_URL=https://agent.creao.ai`
- `CREAO_POLL_INTERVAL_MS=2000`
- `CREAO_TIMEOUT_MS=120000`
- `DEFAULT_RESPONSE_TYPE=ephemeral`

## Slack App Configuration

1. Create a Slack app.
2. Add a slash command named `/musashi`.
3. Set the request URL to:

   ```text
   https://<your-railway-domain>/slack/commands
   ```

4. Copy the Slack signing secret into `SLACK_SIGNING_SECRET`.
5. Install the app to the workspace.

Slack slash commands must be acknowledged quickly, so this service immediately returns a "working on it" message, then posts the final CREAO result through Slack's `response_url`.

## Railway Deployment

1. Create a new Railway service from this folder.
2. Set the start command:

   ```bash
   npm start
   ```

3. Set the build command:

   ```bash
   npm install && npm run build
   ```

4. Add the required environment variables in Railway.
5. Use Railway's public HTTPS domain as the Slack slash-command request URL.

## CREAO Contract

The service creates CREAO API-triggered runs with:

```json
{
  "appId": "d525b986-4337-4ccc-aad8-b1e344c83baa",
  "inputs": {
    "mode": "brief | arb | claim | health | explain",
    "query": "User query text",
    "category": "optional category",
    "slackUser": "Slack user id",
    "slackChannel": "Slack channel id",
    "responseType": "ephemeral | in_channel",
    "prompt": "Slack-ready workflow prompt"
  }
}
```

It sends the request to `POST /api/v1/runs`, then polls `GET /api/v1/runs/:id` for `completed`, `failed`, `cancelled`, or timeout status. The client is intentionally tolerant of CREAO response shape differences such as `id`, `run_id`, `status_url`, `statusUrl`, `output`, `result`, or nested `run` objects.

## Safety Rules

- Do not execute trades.
- Say "possible arbitrage watchlist," not guaranteed profit.
- Include caveats for liquidity, stale data, match confidence, and resolution-rule mismatch.
- If Musashi or CREAO fails, return an explicit failure message instead of inventing data.
