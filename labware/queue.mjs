import { randomUUID } from 'node:crypto';

export class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const reject = (status, message) => { throw new RequestError(status, message); };
function nonempty(value, field) {
  if (typeof value !== 'string' || !value.trim()) reject(400, field + ' must be nonempty text');
  return value;
}
function dueTime(value, now) {
  if (value === undefined || value === null) return new Date(now).toISOString();
  if (typeof value !== 'string' || !/T.*(?:Z|[+-]\d\d:\d\d)$/i.test(value) ||
      !Number.isFinite(Date.parse(value))) reject(400, 'dueAt must be ISO 8601 with timezone');
  return new Date(value).toISOString();
}

export function messageQueue({ clock, record, deliveryTimeoutMs }) {
  let selected = null;
  const messages = new Map();
  const now = () => new Date(clock()).toISOString();
  const event = (kind, m, actor, extra = {}) => record(kind, {
    messageId: m.id, sender: m.sender, sessionId: m.sessionId, adapterId: m.adapterId,
    createdAt: m.createdAt, dueAt: m.dueAt, admissionId: m.admissionId,
    actorAdmissionId: actor?.admissionId ?? null, actorClient: actor?.client ?? null,
    attemptId: m.attemptId ?? null, ...extra
  });
  const find = id => {
    const m = messages.get(id);
    if (!m) reject(404, 'unknown message');
    return m;
  };
  const queued = id => {
    const m = find(id);
    if (m.state !== 'queued') reject(409, 'only queued messages can change');
    return m;
  };
  const checkSession = ({ sessionId, adapterId }) => {
    if (!selected || sessionId !== selected.sessionId || adapterId !== selected.adapterId)
      reject(409, 'adapter does not match the selected session');
  };
  const finish = (m, state, reason, actor) => {
    const updated = { ...m, state, outcome: { state, reason, at: now() } };
    event('outcome', updated, actor, { state, reason });
    messages.set(m.id, updated);
    return updated;
  };
  function sweep() {
    for (const m of messages.values())
      if (m.state === 'dispatched' && clock() - Date.parse(m.dispatchedAt) >= deliveryTimeoutMs)
        finish(m, 'uncertain', 'No outcome received before attempt deadline; inspect manually.', null);
  }
  return {
    session: () => selected,
    list: () => Array.from(messages.values()),
    attach(body, actor) {
      const sessionId = nonempty(body.sessionId, 'sessionId');
      const adapterId = nonempty(body.adapterId, 'adapterId');
      if (selected) { checkSession(body); return selected; }
      const next = { sessionId, adapterId, selectedAt: now() };
      record('session-selected', { ...next, ...actor });
      selected = next;
      return selected;
    },
    submit(body, actor) {
      if (!selected) reject(409, 'select a target session first');
      const m = {
        id: randomUUID(), text: nonempty(body.text, 'text'),
        sender: nonempty(body.sender, 'sender'), admissionId: actor.admissionId,
        client: actor.client, sessionId: selected.sessionId, adapterId: selected.adapterId,
        createdAt: now(), dueAt: dueTime(body.dueAt, clock()), state: 'queued', outcome: null
      };
      event('queued', m, actor, { state: m.state });
      messages.set(m.id, m);
      return m;
    },
    edit(id, body, actor) {
      const m = queued(id), next = { ...m, editedAt: now() };
      if ('text' in body) next.text = nonempty(body.text, 'text');
      if ('sender' in body) next.sender = nonempty(body.sender, 'sender');
      if ('dueAt' in body) next.dueAt = dueTime(body.dueAt, clock());
      event('edited', next, actor, { state: next.state });
      messages.set(id, next);
      return next;
    },
    cancel(id, actor) {
      const m = queued(id);
      return finish(m, 'cancelled', 'Cancelled before dispatch.', actor);
    },
    take(body, actor) {
      checkSession(body);
      sweep();
      if ([...messages.values()].some(m => m.state === 'dispatched')) return null;
      const m = [...messages.values()].filter(m => m.state === 'queued' && Date.parse(m.dueAt) <= clock())
        .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))[0];
      if (!m) return null;
      const next = { ...m, state: 'dispatched', attemptId: randomUUID(), dispatchedAt: now() };
      event('dispatched', next, actor, { state: next.state });
      messages.set(m.id, next);
      return next;
    },
    outcome(body, actor) {
      checkSession(body);
      sweep();
      const m = find(body.messageId);
      if (m.state !== 'dispatched' || m.attemptId !== body.attemptId)
        reject(409, 'attempt is not outstanding; inspect instead of retrying');
      if (!['submitted', 'held', 'uncertain'].includes(body.state))
        reject(400, 'outcome must be submitted, held or uncertain');
      const reason = nonempty(body.reason, 'reason');
      return finish(m, body.state, reason, actor);
    },
    sweep
  };
}
