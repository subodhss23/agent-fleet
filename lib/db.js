const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

let _db = null;

function getDb() {
  if (_db) return _db;
  const dir = path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  _db = new DatabaseSync(path.join(dir, 'fleet.db'));
  _db.exec('PRAGMA journal_mode = WAL;');
  _db.exec('PRAGMA synchronous = NORMAL;');
  initSchema(_db);
  seed(_db);
  return _db;
}

function initSchema(db) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS agents(
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tags TEXT NOT NULL DEFAULT '[]',
    model TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    elapsed REAL NOT NULL DEFAULT 0,
    est REAL NOT NULL DEFAULT 600,
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    speed REAL NOT NULL DEFAULT 40,
    health INTEGER NOT NULL DEFAULT 97,
    proj TEXT NOT NULL DEFAULT 'Internal R&D',
    calls INTEGER NOT NULL DEFAULT 0,
    errs TEXT NOT NULL DEFAULT '{}',
    last_error TEXT,
    requester TEXT NOT NULL DEFAULT '',
    est_cost REAL NOT NULL DEFAULT 0,
    est_tok TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS events(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    agent_id TEXT NOT NULL,
    ts TEXT NOT NULL,
    type TEXT NOT NULL,
    data TEXT NOT NULL DEFAULT '{}'
  );
  CREATE TABLE IF NOT EXISTS audit(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT NOT NULL
  );
  `);
}

const SEED_AGENTS = [
  ['a1','Checkout-Tester-01','["tester","python"]','muse-spark-1.2','running',263,720,41000,8410,42,92,'Acme Corp',50,'{"playwright":2,"read_file":1}','playwright: timeout at checkout.spec.ts:42'],
  ['a2','Pricing-Researcher','["researcher"]','hy3-free','running',512,480,88000,6240,27,96,'Internal R&D',63,'{"http_fetch":1}',null],
  ['a3','Docs-Sync-04','["docs"]','muse-spark-1.2','success',300,300,52000,21400,35,100,'Acme Corp',41,'{}',null],
  ['a4','Auth-Coder-Next','["nextjs","coder"]','muse-spark-1.2','running',344,900,61000,9300,31,78,'Platform',37,'{"playwright":3}','playwright: timeout at auth.spec.ts:42'],
  ['a5','Scraper-Stealth-11','["scraper","python"]','hy3-free','running',388,600,64000,11200,55,61,'Globex Ltd',74,'{"http_fetch":5,"bash":2}','http_fetch: 403 waf_signal on target host'],
  ['a6','Security-Audit-02','["security"]','muse-spark-1.2','running',201,540,33000,5100,29,88,'Internal R&D',26,'{"bash":1}',null],
  ['a7','Nightly-Regress-0825','["tester"]','muse-spark-1.2','failed',210,210,28000,7300,24,44,'Acme Corp',22,'{"playwright":4}','playwright: timeout at regress/auth.spec.ts:11'],
  ['a8','Data-Digest-Mon','["analyst"]','gpt-4o','running',180,420,27000,6900,33,93,'Platform',30,'{"sql":1}',null]
];

function seed(db) {
  const n = db.prepare('SELECT COUNT(*) AS c FROM agents').get().c;
  if (n > 0) return;
  const ins = db.prepare(`INSERT INTO agents(id,name,tags,model,status,elapsed,est,tokens_in,tokens_out,speed,health,proj,calls,errs,last_error,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const now = new Date().toISOString();
  SEED_AGENTS.forEach(function(r){ ins.run(r[0],r[1],r[2],r[3],r[4],r[5],r[6],r[7],r[8],r[9],r[10],r[11],r[12],r[13],r[14],now); });
  const au = db.prepare('INSERT INTO audit(ts,actor,action,target) VALUES (?,?,?,?)');
  au.push = null;
  au.run('08:22','Subodh B.','settings.update','session cap → $25.00');
  au.run('07:58','Renee Park','approval.grant','SEO-Audit-Sweep');
  au.run('07:31','Renee Park','approval.grant','Churn-Prediction-Run');
  au.run('06:47','Subodh B.','approval.deny','Mass-Scrape-v9');
}

module.exports = { getDb };
