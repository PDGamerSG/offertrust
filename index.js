// Copyright 2020 Google LLC
// Licensed under the Apache License, Version 2.0 (the "License").
// See LICENSE for the full text.

import express from 'express';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { createApp } from './src/server-app.js';
import Anthropic from '@anthropic-ai/sdk';
import { createAdvisor } from './src/advisor.js';
import { createNegotiator } from './src/negotiate.js';
import { createAssistant } from './src/assistant.js';
import { createBlobStore, createFirestoreStore, createStore } from './src/store.js';

const require = createRequire(import.meta.url);
const directory = process.env.DATA_DIR || 'data';
const cloud = Boolean(process.env.K_SERVICE);
const vercel = Boolean(process.env.VERCEL);
const render = process.env.RENDER === 'true';
const hosted = cloud || vercel || render;
const firestore = process.env.OFFERTRUST_STORE === 'firestore';

function localSecret() {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = join(directory, '.signing-key');
  try {
    writeFileSync(file, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return readFileSync(file, 'utf8').trim();
}

if (cloud && !firestore) throw new Error('Configure OFFERTRUST_STORE=firestore for persistent Cloud Run data.');
if ((hosted || firestore) && !process.env.APP_SECRET) throw new Error('Set APP_SECRET before using hosted storage.');

let store;
if (vercel) {
  store = createBlobStore(require('@vercel/blob'));
} else if (firestore) {
  store = createFirestoreStore(new (require('@google-cloud/firestore')).Firestore({
    ...(process.env.FIRESTORE_DATABASE && { databaseId: process.env.FIRESTORE_DATABASE }),
  }));
} else {
  store = createStore({ directory });
}

const anthropic = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 45_000, maxRetries: 1 })
  : null;

const app = createApp({
  app: express(), store, secret: process.env.APP_SECRET || localSecret(),
  demoEnabled: process.env.DEMO_ENABLED === 'true' || (!hosted && process.env.DEMO_ENABLED !== 'false'),
  adminEmail: process.env.ADMIN_EMAIL, adminPassword: process.env.ADMIN_PASSWORD, secure: hosted,
  advisor: anthropic && createAdvisor({ client: anthropic }),
  negotiator: anthropic && createNegotiator({ client: anthropic }),
  assistant: anthropic && createAssistant({ client: anthropic }),
});
const port = Number(process.env.PORT) || 8080;
if (!vercel) app.listen(port, '0.0.0.0', () => console.log('OfferTrust listening on port ' + port));

export default app;
