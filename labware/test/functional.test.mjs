import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Script } from 'node:vm';
import { setTimeout as delay } from 'node:timers/promises';
import { createBroker } from '../server.mjs';
import { api, localAdmission, simulateOnce } from '../simulator.mjs';

async function fixture(t, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'chlaudo-'));
  const broker = createBroker({ scratchpad: join(dir, 'scratchpad.md'), ...options });
  const base = await broker.listen(0);
  t.after(async () => {
    await new Promise(resolve => { broker.server.close(resolve); broker.server.closeAllConnections(); });
    rmSync(dir, { recursive: true, force: true });
  });
  async function call(method, path, data, token, expected = 200) {
    const res = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      ...(data === undefined ? {} : { body: JSON.stringify(data) })
    });
    assert.equal(res.status, expected, method + ' ' + path);
    return res.json();
  }
  const admit = client => localAdmission(base, client);
  const target = { sessionId: 'demo-session', adapterId: 'simulated' };
  const logs = () => readFileSync(broker.logPath, 'utf8').trim().split('\n').map(JSON.parse);
  return { ...broker, base, call, admit, target, logs };
}

test('localhost startup, browser HTML and write-proof admission', async t => {
  let now = Date.now();
  const f = await fixture(t, { clock: () => now, challengeTtlMs: 1000 });
  assert.equal(f.server.address().address, '127.0.0.1');
  const page = await fetch(f.base);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Queue and history/);
  new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]); // syntax only
  await f.call('GET', '/messages', undefined, null, 401);
  const c = await f.call('POST', '/challenge', {});
  await f.call('POST', '/admit', { challengeId: c.challengeId, client: 'human' }, null, 403);
  appendFileSync(f.scratchpad, '\n' + c.line + '\n');
  const admitted = await f.call('POST', '/admit', { challengeId: c.challengeId, client: 'human' });
  assert.ok(admitted.token);
  await f.call('POST', '/admit', { challengeId: c.challengeId, client: 'human' }, null, 403);
  const expired = await f.call('POST', '/challenge', {});
  appendFileSync(f.scratchpad, '\n' + expired.line + '\n');
  now += 1001;
  await f.call('POST', '/admit', { challengeId: expired.challengeId, client: 'late' }, null, 403);
  assert.deepEqual(await f.call('GET', '/messages', undefined, admitted.token), []);
  assert.equal(f.logs().filter(e => e.event === 'admitted').length, 1);
  assert.ok(!JSON.stringify(f.logs()).includes(admitted.token));
});

test('one selected session, immediate human and agent submission, serialized claim', async t => {
  const f = await fixture(t);
  const human = await f.admit('human-browser'), agent = await f.admit('codex'), adapter = await f.admit('simulated-adapter');
  await f.call('POST', '/messages', { text: 'hello', sender: 'human' }, human.token, 409);
  await f.call('POST', '/adapter/attach', f.target, human.token);
  assert.equal((await f.call('GET', '/session', undefined, agent.token)).sessionId, f.target.sessionId);
  await f.call('POST', '/adapter/attach', { ...f.target, sessionId: 'other' }, human.token, 409);
  await f.call('POST', '/adapter/attach', { ...f.target, adapterId: 'other' }, human.token, 409);
  await f.call('POST', '/adapter/attach', f.target, adapter.token);
  await f.call('POST', '/adapter/take', { ...f.target, sessionId: 'other' }, adapter.token, 409);
  const a = await f.call('POST', '/messages', { text: 'human\nmultiline <literal>', sender: 'human' }, human.token, 201);
  const b = await f.call('POST', '/messages', { text: 'agent secret-free demo', sender: 'codex' }, agent.token, 201);
  const claims = await Promise.all([1, 2].map(() => f.call('POST', '/adapter/take', f.target, adapter.token)));
  assert.equal(claims.filter(Boolean).length, 1);
  const claim = claims.find(Boolean);
  assert.equal(claim.id, a.id);
  assert.equal(claim.text, a.text);
  await f.call('PATCH', '/messages/' + a.id, { text: 'late' }, human.token, 409);
  await f.call('DELETE', '/messages/' + a.id, undefined, human.token, 409);
  await f.call('POST', '/adapter/outcome', { ...f.target, messageId: a.id, attemptId: 'wrong', state: 'submitted', reason: 'test' }, adapter.token, 409);
  const result = await f.call('POST', '/adapter/outcome', { ...f.target, messageId: a.id, attemptId: claim.attemptId, state: 'submitted', reason: 'SIMULATED test' }, adapter.token);
  assert.equal(result.state, 'submitted');
  const printed = [];
  const second = await simulateOnce(f.base, adapter.token, f.target.sessionId, 'submitted', x => printed.push(x));
  assert.equal(second.id, b.id);
  assert.equal(second.state, 'submitted');
  assert.match(printed[0], /SIMULATED delivery \[codex\]/);
  const logs = f.logs();
  assert.ok(logs.some(e => e.event === 'queued' && e.admissionId === agent.admissionId && e.sender === 'codex'));
  assert.ok(logs.some(e => e.event === 'outcome' && e.actorAdmissionId === adapter.admissionId && e.attemptId === claim.attemptId));
  assert.ok(!JSON.stringify(logs).includes(b.text));
  assert.equal(await f.call('POST', '/adapter/take', f.target, adapter.token), null);
});

test('scheduled delivery, UTC normalization, queue edit/cancel and dispatch-now', async t => {
  let now = Date.now();
  const f = await fixture(t, { clock: () => now });
  const { token } = await f.admit('human');
  await f.call('POST', '/adapter/attach', f.target, token);
  const due = new Date(now + 10000).toISOString();
  const a = await f.call('POST', '/messages', { text: 'before', sender: 'human', dueAt: due }, token, 201);
  const b = await f.call('POST', '/messages', { text: 'cancel', sender: 'human', dueAt: due }, token, 201);
  await f.call('POST', '/messages', { text: 'bad date', sender: 'human', dueAt: 'tomorrow' }, token, 400);
  assert.equal(await f.call('POST', '/adapter/take', f.target, token), null);
  await f.call('PATCH', '/messages/' + a.id, { text: 'edited', dueAt: new Date(now + 20000).toISOString() }, token);
  assert.equal((await f.call('DELETE', '/messages/' + b.id, undefined, token)).state, 'cancelled');
  now += 10000;
  assert.equal(await f.call('POST', '/adapter/take', f.target, token), null);
  now += 10000;
  const delivered = await simulateOnce(f.base, token, f.target.sessionId, 'submitted', () => {});
  assert.equal(delivered.text, 'edited');
  const c = await f.call('POST', '/messages', { text: 'manual now', sender: 'human', dueAt: new Date(now + 10000).toISOString() }, token, 201);
  await f.call('PATCH', '/messages/' + c.id, { dueAt: null }, token);
  assert.equal((await simulateOnce(f.base, token, f.target.sessionId, 'submitted', () => {})).id, c.id);
  assert.ok(f.logs().some(e => e.event === 'edited' && e.messageId === a.id));
  assert.ok(f.logs().some(e => e.event === 'outcome' && e.messageId === b.id && e.state === 'cancelled'));
  assert.equal(await f.call('POST', '/adapter/take', f.target, token), null);
});

test('held, explicit uncertain and lost outcome are not replayed', async t => {
  let now = Date.now();
  const f = await fixture(t, { clock: () => now, deliveryTimeoutMs: 1000, sweepMs: 10 });
  const { token } = await f.admit('human');
  await f.call('POST', '/adapter/attach', f.target, token);
  for (const state of ['held', 'uncertain', 'lost']) {
    const m = await f.call('POST', '/messages', { text: state, sender: 'human' }, token, 201);
    const receipt = await simulateOnce(f.base, token, f.target.sessionId, state, () => {});
    assert.equal(receipt.id, m.id);
    if (state === 'lost') {
      assert.equal(receipt.state, 'dispatched');
      assert.equal(await f.call('POST', '/adapter/take', f.target, token), null);
      now += 1001;
      // Allow the background expiry sweep; GET does not cause dispatch or expiry.
      let rows;
      for (let i = 0; i < 50; i++) {
        rows = await f.call('GET', '/messages', undefined, token);
        if (rows.find(x => x.id === m.id).state === 'uncertain') break;
        await delay(10);
      }
      assert.equal(rows.find(x => x.id === m.id).state, 'uncertain');
      await f.call('POST', '/adapter/outcome', { ...f.target, messageId: m.id, attemptId: receipt.attemptId, state: 'submitted', reason: 'late' }, token, 409);
    } else assert.equal(receipt.state, state);
    assert.equal(await f.call('POST', '/adapter/take', f.target, token), null);
    await f.call('PATCH', '/messages/' + m.id, { dueAt: null }, token, 409);
    assert.equal(f.logs().filter(e => e.event === 'dispatched' && e.messageId === m.id).length, 1);
  }
});

test('real-clock not-before scheduling with polling simulator', async t => {
  const f = await fixture(t);
  const { token } = await f.admit('agent');
  await api(f.base, token, 'POST', '/adapter/attach', f.target);
  const due = Date.now() + 400;
  const m = await api(f.base, token, 'POST', '/messages', { text: 'timed', sender: 'agent', dueAt: new Date(due).toISOString() });
  let result = null;
  for (let i = 0; i < 50 && !result; i++) {
    result = await simulateOnce(f.base, token, f.target.sessionId, 'submitted', () => {});
    if (!result) await delay(30);
  }
  assert.equal(result?.id, m.id);
  assert.ok(Date.parse(result.dispatchedAt) >= due);
});
