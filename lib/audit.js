// Tamper-evident audit chain. Each row commits to the previous row's hash.

const crypto = require('node:crypto');

function hashEntry(prevHash, ts, actor, action, target, meta) {
  return crypto
    .createHash('sha256')
    .update([prevHash || 'GENESIS', ts, actor, action, target, JSON.stringify(meta || {})].join('|'))
    .digest('hex');
}

function appendAudit(db, entry) {
  const last = db.prepare('SELECT hash FROM audit ORDER BY id DESC LIMIT 1').get();
  const prevHash = last ? last.hash : 'GENESIS';
  const ts = entry.ts || new Date().toISOString();
  const actor = entry.actor || 'system';
  const action = entry.action || 'unknown';
  const target = entry.target || '—';
  const meta = entry.meta || {};
  const hash = hashEntry(prevHash, ts, actor, action, target, meta);
  db.prepare('INSERT INTO audit(ts,actor,action,target,meta,hash,prev_hash) VALUES (?,?,?,?,?,?,?)').run(
    ts,
    actor,
    action,
    target,
    JSON.stringify(meta),
    hash,
    prevHash
  );
  return { ts, actor, action, target, meta, hash, prevHash };
}

function verifyChain(db) {
  const rows = db.prepare('SELECT * FROM audit ORDER BY id ASC').all();
  let prev = 'GENESIS';
  const broken = [];
  for (const row of rows) {
    const meta = safeJson(row.meta, {});
    const expected = hashEntry(prev, row.ts, row.actor, row.action, row.target, meta);
    if (expected !== row.hash || row.prev_hash !== prev) {
      broken.push({ id: row.id, ts: row.ts, action: row.action, expected });
    }
    prev = row.hash;
  }
  return { ok: broken.length === 0, checked: rows.length, broken };
}

function safeJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch (e) {
    return fallback;
  }
}

module.exports = { hashEntry, appendAudit, verifyChain };
