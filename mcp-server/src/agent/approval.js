import { randomUUID, createHash } from 'node:crypto';

const pending = new Map();
const TTL = 120000;
const MAX_PENDING = 100;

function fingerprint(token) {
  return createHash('sha256')
    .update(token)
    .digest('hex');
}

function cleanup() {
  const now = Date.now();

  for (const [id, entry] of pending) {
    if (entry.expiresAt <= now) {
      pending.delete(id);
    }
  }
}

export function createApproval(context, args, purpose = 'pending') {
  cleanup();

  if (pending.size >= MAX_PENDING) {
    throw new Error('Too many pending approvals');
  }

  const id = randomUUID();

  const entry = {
    userId: context.user.id,
    companyId: context.user.company_id,
    session: fingerprint(context.token),
    purpose,
    args: structuredClone(args),
    expiresAt: Date.now() + TTL
  };

  pending.set(id, entry);

  return {
    approvalId: id,
    operation: structuredClone(entry.args),
    expiresAt: entry.expiresAt
  };
}

export function consumeApproval(context, id, purpose = 'pending') {
  cleanup();

  const entry = pending.get(id);

  if (
    !entry ||
    entry.purpose !== purpose ||
    entry.userId !== context.user.id ||
    entry.companyId !== context.user.company_id ||
    entry.session !== fingerprint(context.token)
  ) {
    throw new Error('Invalid or expired approval');
  }

  pending.delete(id);

  return structuredClone(entry.args);
}

export function cancelApproval(context, id) {
  consumeApproval(context, id);
  return { cancelled: true };
}
