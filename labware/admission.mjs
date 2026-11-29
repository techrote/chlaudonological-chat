import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

export function admission(scratchpad, clock, ttlMs, record) {
  const challenges = new Map(), tokens = new Map();
  return {
    challenge() {
      for (const [id, entry] of challenges)
        if (entry.expires <= clock()) challenges.delete(id);
      const id = randomUUID(), line = 'chlaudo-proof ' + randomUUID();
      const expires = clock() + ttlMs;
      challenges.set(id, { line, expires });
      return { challengeId: id, line, scratchpad, expiresAt: new Date(expires).toISOString() };
    },
    admit({ challengeId, client }) {
      const entry = challenges.get(challengeId);
      if (!entry || entry.expires <= clock()) {
        challenges.delete(challengeId);
        return null;
      }
      if (typeof client !== 'string' || !client.trim()) return null;
      const lines = readFileSync(scratchpad, 'utf8').split(/\r?\n/);
      if (!lines.includes(entry.line)) return null;
      const token = randomUUID(), identity = { admissionId: randomUUID(), client };
      record('admitted', identity);
      challenges.delete(challengeId);
      tokens.set(token, identity);
      return { token, ...identity };
    },
    identify(header) {
      return typeof header === 'string' && header.startsWith('Bearer ')
        ? tokens.get(header.slice(7)) : undefined;
    }
  };
}
