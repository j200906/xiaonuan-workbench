// Loaded only for a browser which already contains a v1 SQLite image.
// Read the known tables, never execute SQL supplied by a backup.
import loadSQLite from "sql.js/dist/sql-asm.js"
import { createLibrary, emotionNames } from "./xiaonuan.js"

export async function readLegacy(image) {
  const SQL=await loadSQLite()
  const db=new SQL.Database(new Uint8Array(image))
  const rows=query=>db.exec(query)[0]?.values || []
  try {
    const profile=Object.fromEntries(rows("SELECT key,value FROM profile").map(([k,v])=>[k,JSON.parse(v)]))
    if (!profile.workspace_id || !profile.window) throw Error("unknown format")
    const state=createLibrary(profile.window)
    state.library=profile.workspace_id
    state.reference=profile.reference ?? true
    state.remind=profile.remind ?? true
    state.focus=state.reference && Array.isArray(profile.focus) ? profile.focus.slice(0,5).filter(s=>typeof s==="string") : []
    state.name=profile.name || ""
    state.moods=(state.reference && Array.isArray(profile.emotions)?profile.emotions:[]).slice(-8)
      .filter(e=>e && Object.hasOwn(emotionNames,e.emo))
      .map(e=>({emotion:emotionNames[e.emo],source:e.src==="llm"?"旧版模型":"旧版规则",
        strength:Number.isFinite(e.i)?Math.max(0,Math.min(1,e.i)):undefined}))
    state.emotion=state.moods.at(-1)?.emotion || ""
    const [[turns,since]]=rows("SELECT turns,since FROM relation WHERE id=1")
    state.turns=turns
    state.since=since
    // Some early workspace images have only the minimal memory schema.
    const tables=new Set(rows("SELECT name FROM sqlite_master WHERE type='table'").flat())
    const columns=rows("PRAGMA table_info(relation)").map(row=>row[1])
    if (columns.includes("last_seen")) state.lastSeen=rows("SELECT last_seen FROM relation WHERE id=1")[0]?.[0] || null
    const item=([id,content,due])=>({id:String(id),content,due:due || undefined})
    if (tables.has("goals")) state.goals=rows("SELECT id,content FROM goals WHERE status='active' ORDER BY priority DESC,id DESC").map(item)
    if (tables.has("promises")) state.promises=rows("SELECT id,content,due_at FROM promises WHERE status='pending' ORDER BY due_at,id").map(item)
    if (tables.has("pending_followups")) state.followups=rows("SELECT id,topic,due_at FROM pending_followups WHERE status='pending' ORDER BY due_at,id").map(item)
    if (tables.has("persona_traits")) state.traits=rows("SELECT trait_type,content FROM persona_traits WHERE status='active' AND strength>=1 ORDER BY strength DESC,id")
      .map(([kind,content])=>({kind,content}))
    const ids=Object.fromEntries(rows("SELECT name,seq FROM sqlite_sequence"))
    state.memoryId=ids.memories || 0
    state.reminderId=ids.local_reminders || 0
    const origin=rows("PRAGMA table_info(memories)").some(row=>row[1]==="source") ? "m.source" : "NULL"
    state.memories=rows("SELECT m.id,m.content,m.created_at,s.kind,s.turn,"+origin+" FROM memories m LEFT JOIN workspace_sources s ON m.id=s.mid WHERE m.status='active' AND m.valid_to IS NULL ORDER BY m.id DESC")
      .map(([id,text,updated,source,turn,kind])=>({id:state.library+"."+id,text,updated,
        source:source || (kind==="implicit"?"自动整理":kind==="explicit"?"明确记住":"旧版记忆"),turn}))
    state.reminders=rows("SELECT id,content,due_at FROM local_reminders WHERE status='pending' ORDER BY due_at,id")
      .map(([id,content,due])=>({id,content,due}))
    state.reminderTurns=Object.fromEntries(rows("SELECT turn,rid FROM workspace_reminders"))
    state.seen=new Set(rows("SELECT id FROM workspace_turns").flat())
    return state
  } finally {db.close()}
}
