#!/usr/bin/env node
/**
 * `pnpm api:generate`
 * 1. Runs orval against the backend OpenAPI contract → src/api/generated/
 * 2. Copies ../spillit-backend/contracts/socket-events.ts → src/api/generated/socket-events.ts
 *
 * Missing contract files are skipped with a warning (the backend may not have
 * produced them yet), so this never fails just because the sibling repo is absent.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const backendContracts = resolve(root, '../spillit-backend/contracts');
const generatedDir = resolve(root, 'src/api/generated');

for (const file of ['.env', '.env.local']) {
  const path = resolve(root, file);
  if (existsSync(path)) process.loadEnvFile(path);
}

mkdirSync(generatedDir, { recursive: true });

// 1. OpenAPI → orval
const specUrl = process.env.API_SPEC_URL;
const localSpec = resolve(backendContracts, 'openapi.json');

if (specUrl || existsSync(localSpec)) {
  console.log(`[api:generate] orval ← ${specUrl || localSpec}`);
  const orvalBin = resolve(root, 'node_modules/orval/dist/bin/orval.mjs');
  const result = spawnSync(process.execPath, [orvalBin, '--config', 'orval.config.ts'], {
    cwd: root,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    console.error('[api:generate] orval failed');
    process.exit(result.status ?? 1);
  }
} else {
  console.warn(`[api:generate] skipped orval: ${localSpec} not found and API_SPEC_URL is not set`);
}

// 2. Socket.IO event types
const socketEvents = resolve(backendContracts, 'socket-events.ts');
if (existsSync(socketEvents)) {
  copyFileSync(socketEvents, resolve(generatedDir, 'socket-events.ts'));
  console.log('[api:generate] copied socket-events.ts');
} else {
  console.warn(`[api:generate] skipped socket events: ${socketEvents} not found`);
}
