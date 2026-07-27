# Musashi Slack CREAO Workflows

This repository contains workflow services that turn Musashi prediction-market intelligence into user-facing products.

## Current Project

`slack-creao-musashi/` is a Slack-to-CREAO bridge for the **Musashi Market Radar** agent.

The product lets users ask prediction-market questions from Slack:

```text
/musashi brief
/musashi arb crypto
/musashi claim Will the Fed cut rates before September?
/musashi health
```

The bridge verifies Slack requests, sends the user intent to CREAO, lets CREAO act as the agent/workflow layer, and posts the final market answer back into Slack.

## Product Scope

The goal is to abstract Musashi's MCP/API interface behind a simple Slack command.

```text
Slack user
  -> Slack slash command
  -> Slack CREAO bridge
  -> CREAO agent
  -> Musashi API/MCP
  -> Slack response
```

Musashi remains the prediction-market data/tool layer. CREAO is the reasoning and workflow layer. Slack is the user interface.

## What This Solves

- Makes Musashi accessible to users who do not know MCP or APIs.
- Lets teams query prediction-market movers, possible arbitrage, health, and claim probabilities from Slack.
- Provides a reusable partnership demo for Musashi and CREAO.
- Keeps trade execution out of scope; arbitrage is presented as a watchlist, not guaranteed profit or financial advice.

## Repository Layout

```text
slack-creao-musashi/
  src/                      TypeScript service source
  test/                     Node test runner tests
  CREAO_AGENT_INSTRUCTIONS.md
  README.md
  railway.toml
```

## Validation

From `slack-creao-musashi/`:

```bash
npm install
npm test
```

The local suite checks command parsing, Slack signature verification, CREAO polling behavior, and the Slack route smoke test where local port binding is available.
