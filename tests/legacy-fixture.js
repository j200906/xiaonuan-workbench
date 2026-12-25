// Minimal v1 schema containing only synthetic records for the browser migration test.
import loadSQLite from "sql.js"

export async function legacyFixture(extended=false) {
  const SQL=await loadSQLite()
  const db=new SQL.Database()
  try {
    db.run(`
      CREATE TABLE profile(key TEXT PRIMARY KEY,value TEXT);
      INSERT INTO profile VALUES ('workspace_id','"demo"'),('window','"old-window"'),('name','"青竹"'),
        ('remind','false'),('reference','true'),('focus','["画画"]'),('emotions','[{"emo":"joy"}]');
      CREATE TABLE relation(id INTEGER PRIMARY KEY,turns INTEGER,since TEXT);
      INSERT INTO relation VALUES (1,17,'2026-01-23T11:01:00');
      CREATE TABLE memories(id INTEGER PRIMARY KEY AUTOINCREMENT,content TEXT,created_at TEXT,status TEXT,valid_to TEXT);
      INSERT INTO memories VALUES (1,'我叫青竹','2026-01-23T11:01:00','active',NULL),
        (2,'旧版本测试内容','2026-01-24T11:01:00','deleted','2026-01-24'),
        (3,'周末画画','2026-01-25T11:01:00','active',NULL);
      CREATE TABLE workspace_sources(mid INTEGER PRIMARY KEY,kind TEXT,turn TEXT);
      INSERT INTO workspace_sources VALUES (1,'对话中添加','a'),(3,'对话中添加','b');
      CREATE TABLE local_reminders(id INTEGER PRIMARY KEY AUTOINCREMENT,content TEXT,due_at TEXT,status TEXT);
      INSERT INTO local_reminders VALUES (1,'带画笔','2099-12-31T19:00:00','pending'),(2,'旧提醒','2026-01-23T13:01:00','cancelled');
      CREATE TABLE workspace_reminders(turn TEXT PRIMARY KEY,rid INTEGER);
      INSERT INTO workspace_reminders VALUES ('c',1);
      CREATE TABLE workspace_turns(id TEXT PRIMARY KEY);
      INSERT INTO workspace_turns VALUES ('a'),('b'),('c');`)
    if (extended) db.run(`
      ALTER TABLE relation ADD COLUMN last_seen TEXT;
      UPDATE relation SET last_seen='2026-01-24T12:30:00';
      ALTER TABLE memories ADD COLUMN source TEXT;
      UPDATE memories SET source='implicit' WHERE id=3;
      DELETE FROM workspace_sources WHERE mid=3;
      CREATE TABLE goals(id INTEGER,content TEXT,status TEXT,priority INTEGER);
      INSERT INTO goals VALUES(1,'练字','active',4),(2,'旧目标','done',5);
      CREATE TABLE promises(id INTEGER,content TEXT,due_at TEXT,status TEXT);
      INSERT INTO promises VALUES(1,'一起看作品',NULL,'pending'),(2,'旧承诺',NULL,'done');
      CREATE TABLE pending_followups(id INTEGER,topic TEXT,due_at TEXT,status TEXT);
      INSERT INTO pending_followups VALUES(1,'进度',NULL,'pending');
      CREATE TABLE persona_traits(id INTEGER,trait_type TEXT,content TEXT,status TEXT,strength INTEGER);
      INSERT INTO persona_traits VALUES(1,'preference','喜欢水彩','active',2);`)
    return Buffer.from(db.export()).toString("base64")
  } finally {db.close()}
}
