// Storage, immediate commands and compare-and-swap commits stay responsive
// while a second worker downloads and starts the Python runtime.
let runtime, database, status = "idle"
const pending = new Map()
const calls = new Map()
const initialWindow = crypto.randomUUID()
class UserError extends Error {}

// @instant

function start() {
  if (status === "loading" || status === "ready") return
  status = "loading"
  function stop() {
    status="failed"
    runtime?.terminate()
    for (const call of calls.values()) call.reject(new UserError("小暖运行库中断，请重试。"))
    calls.clear()
    self.postMessage({status})
  }
  try {
    runtime=new Worker("/xiaonuan/runtime.js")
    runtime.onerror=stop
    runtime.onmessage=({data})=>{
      if (data.ready === false) return stop()
      if (data.ready) {
        status="ready"
        self.postMessage({status})
        return
      }
      const call=calls.get(data.id)
      calls.delete(data.id)
      if (!call) return
      if (data.error) call.reject(new UserError(data.error))
      else call.resolve(data)
    }
  } catch {stop()}
}
function full(req,image,view) {
  const id=uid()
  return new Promise((resolve,reject)=>{
    calls.set(id,{resolve,reject})
    runtime.postMessage({id,req:{...req,initialWindow,includeMirror:true,changes:view?.dirty ? view : undefined},image})
  })
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("ai-workspace-xiaonuan", 1)
    req.onupgradeneeded = () => req.result.createObjectStore("library")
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
      value = {version:change.hydrate ? value.version : crypto.randomUUID(), image:change.image, view:change.view}
      store.put(value, "current")
    }
    tx.oncomplete = () => resolve(value)
    tx.onabort = () => reject(stale ? new UserError(conflict) : tx.error)
  })
}


async function dispatch(req) {
  if (req.op === "discard") { pending.delete(req.ticket); return {} }
  if (req.op === "commit") {
    const change = pending.get(req.ticket)
    pending.delete(req.ticket)
    if (!change) throw new UserError("本轮操作已过期，请重新发送。")
    await snapshot(change)
    return {}
  }
  if (req.retry || status==="idle") start()
  let {image,version,view}=await snapshot()
  if (req.op==="mutate" && req.version!==version) throw new UserError(conflict)
  let data
  let save=false
  if (status==="ready") {
    const answer=await full(req,image,view)
    data=answer.data
    if (data.problem) throw new UserError(data.problem)
    view=data.mirror
    delete data.mirror
    if (answer.next) { image=answer.next; save=true }
    // Cache the first read of an old database without invalidating a pending turn.
    if (req.op==="state" && image && !view?.dirty) {
      const current=await snapshot()
      if (current.version===version && !current.view)
        await snapshot({version,image,view,hydrate:true}).catch(()=>{})
    }
  } else if (image && !view) {
    // Libraries written by the first desktop build have no fast view. Never
    // replace one with an empty library or send a management command upstream.
    if (req.op!=="plan") throw new UserError("正在读取旧版小暖记忆，仍可聊天。稍后再打开面板。")
    const text=req.text.trim()
    if (!req.task && /记|忘|提醒|保存|我叫|我是谁|名字|^\//.test(text))
      throw new UserError("旧记忆尚未载入，本次操作未执行。请稍后重试。")
    data={...basicPlan(emptyView(initialWindow),req),epoch:initialWindow}
  } else {
    view ||= emptyView(initialWindow)
    view.changes ||= []
    if (req.op==="mutate") {
      if (req.action.type==="clear") {view=emptyView(uid());image=undefined}
      else editView(view,req.action)
    }
    if (req.op==="plan") data={...basicPlan(view,req),epoch:view.epoch}
    else {
      const {memories,reminders,focus,reference,remind,stage,emotion,turns}=view
      data={memories,reminders:reminders.map(r=>({...r,ready:r.due<=localStamp(new Date())})),focus,reference,remind,stage,emotion,turns}
    }
    save=req.op!=="state" && !req.preview && !data.requiresModel
    if (save) view.dirty=true
  }
  data.version=version
  data.runtime=status
  if (req.op==="mutate") {
    data.version=(await snapshot({version,image,view})).version
  } else if (save) {
    data.ticket=uid()
    pending.set(data.ticket,{version,image,view})
    if (pending.size>4) pending.delete(pending.keys().next().value)
  }
  return data
}

self.onmessage = async ({data:{id,req}}) => {
  try { self.postMessage({id, result:await dispatch(req)}) }
  catch (error) {
    if (!(error instanceof UserError)) {
      database = undefined
      console.error("小暖读写失败", error.name)
    }
    self.postMessage({id, error:error instanceof UserError ? error.message :
      "无法读写小暖的本机数据。请检查浏览器存储权限及剩余空间后重试。"})
  }
}
