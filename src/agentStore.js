import { createLibrary, inspectLibrary, editLibrary, planTurn, UserError } from "./xiaonuan.js"

let database
const pending = new Map()
const initialWindow = crypto.randomUUID()

function openDatabase() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("ai-workspace-xiaonuan", 2)
    req.onupgradeneeded = event => { if (!event.oldVersion) req.result.createObjectStore("library") }
    req.onblocked = () => reject(new UserError("请关闭其他旧版工作台标签页后重试。"))
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => { db.close(); database = undefined }
      resolve(db)
    }
  })
}

const conflict = "小暖的状态已在其他页面更新，请刷新后重试。"
async function snapshot(change) {
  const db = await (database ||= openDatabase())
  return new Promise((resolve, reject) => {
    const tx = db.transaction("library", change ? "readwrite" : "readonly")
    const store = tx.objectStore("library")
    const req = store.get("current")
    let value, stale = false
    req.onsuccess = () => {
      value = req.result || {version:""}
      if (!change) return
      if (value.version !== change.version) {
        stale = true
        tx.abort()
        return
      }
      value = {version:crypto.randomUUID(), library:change.library}
      store.put(value, "current")
    }
    tx.oncomplete = () => resolve(value)
    tx.onabort = () => reject(stale ? new UserError(conflict) : tx.error)
  })
}


async function dispatch(req,signal) {
  if (req.op === "discard") { pending.delete(req.ticket); return {} }
  if (req.op === "commit") {
    const change = pending.get(req.ticket)
    pending.delete(req.ticket)
    if (!change) throw new UserError("本轮操作已过期，请重新发送。")
    await snapshot(change)
    return {}
  }
  const current=await snapshot()
  const {version}=current
  if (req.op==="mutate" && req.version!==version) throw new UserError(conflict)
  // IDB returns a private clone. Previews, cancellations and failed requests
  // never publish that clone. A legacy database is converted only on this path.
  let library=current.library
  if (!library && current.image) {
    try {
      const {readLegacy}=await import("./legacyAgent.js")
      library=await readLegacy(current.image)
    } catch {
      throw new UserError("未能读取旧版记忆。原数据已保留，请检查网络并刷新重试。")
    }
  }
  library ||= createLibrary(initialWindow)
  signal?.throwIfAborted()
  if (req.op==="mutate") {
    if (req.action.type==="clear") library=createLibrary()
    else editLibrary(library,req.action)
    const next=await snapshot({version,library})
    return {...inspectLibrary(library),version:next.version}
  }
  if (req.op==="state") return {...inspectLibrary(library),version}
  const data=planTurn(library,req)
  if (!req.preview && !data.requiresModel) {
    data.ticket=crypto.randomUUID()
    pending.set(data.ticket,{version,library})
    if (pending.size>4) pending.delete(pending.keys().next().value)
  }
  return data
}

export async function agentRequest(req,signal) {
  signal?.throwIfAborted()
  try {
    return await dispatch(req,signal)
  } catch (error) {
    if (error instanceof UserError || signal?.aborted) throw error
    database=undefined
    throw new Error("无法读写小暖的本机数据。请检查浏览器存储权限及剩余空间后重试。")
  }
}
