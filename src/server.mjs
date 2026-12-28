#!/usr/bin/env node
import readline from 'node:readline';
import { handleMcpJsonRpc } from './audit-core.mjs';

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  const s = String(line || '').trim();
  if (!s) return;
  try {
    process.stdout.write(JSON.stringify(handleMcpJsonRpc(JSON.parse(s))) + '\n');
  } catch (err) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: String(err?.message || err) } }) + '\n');
  }
});
