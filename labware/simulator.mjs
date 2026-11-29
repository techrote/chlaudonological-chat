import { appendFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function api(base, token, method, path, body) {
  const res = await fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const value = await res.json();
  if (!res.ok) throw new Error(method + ' ' + path + ': ' + res.status + ' ' + value.error);
  return value;
}
export async function localAdmission(base, client) {
  const challenge = await api(base, null, 'POST', '/challenge', {});
  appendFileSync(challenge.scratchpad, '\n' + challenge.line + '\n', 'utf8');
  return api(base, null, 'POST', '/admit', { challengeId: challenge.challengeId, client });
}
// This process is the only supplied adapter; all results are simulated.
export async function simulateOnce(base, token, sessionId, state = 'submitted', print = console.log) {
  const target = { sessionId, adapterId: 'simulated' };
  const envelope = await api(base, token, 'POST', '/adapter/take', target);
  if (!envelope) return null;
  print('SIMULATED delivery [' + envelope.sender + ']: ' + envelope.text);
  if (state === 'lost') return envelope; // deliberately omit receipt; broker marks uncertain
  return api(base, token, 'POST', '/adapter/outcome', {
    ...target, messageId: envelope.id, attemptId: envelope.attemptId, state,
    reason: 'SIMULATED ' + state + '; no Desktop submission performed.'
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [sessionId, state = 'submitted'] = process.argv.slice(2);
  if (!sessionId || !['submitted', 'held', 'uncertain', 'lost'].includes(state)) {
    console.error('Usage: node simulator.mjs SESSION_ID [submitted|held|uncertain|lost]');
    process.exit(2);
  }
  const base = 'http://127.0.0.1:8787';
  const { token } = await localAdmission(base, 'simulated-adapter');
  const selection = await api(base, token, 'GET', '/session');
  if (!selection || selection.sessionId !== sessionId || selection.adapterId !== 'simulated')
    throw new Error('Select the matching simulated session in the queue manager first.');
  console.log('SIMULATION ONLY. Polling selected session:', sessionId);
  while (true) {
    // Any ambiguous HTTP failure stops this process rather than replaying a claim.
    await simulateOnce(base, token, sessionId, state);
    await delay(500);
  }
}
