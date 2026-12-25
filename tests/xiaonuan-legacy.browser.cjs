async page => {
  const root=new URL(page.url())
  if (root.hostname!=="127.0.0.1") throw Error("限本机回归")
  const context=await page.context().browser().newContext()
  const tab=await context.newPage(), errors=[], migration=[]
  tab.setDefaultTimeout(8000)
  tab.on("pageerror",e=>errors.push(e.message))
  tab.on("request",req=>{
    if (req.url().includes("legacyAgent")) migration.push(req.url())
    if (/\/xiaonuan\/|pyodide|\.(?:wasm|whl|py)$/.test(req.url())) errors.push(req.url())
  })
  const check=(ok,name)=>{if (!ok) throw Error(name)}
  async function send(text) {
    const input=tab.getByLabel("输入消息",{exact:true})
    const answers=tab.locator(".message.assistant .markdown")
    const before=await answers.count()
    await input.fill(text)
    await input.press("Enter")
    await answers.nth(before).waitFor()
    return answers.last().innerText()
  }
  try {
    await tab.goto(root.href)
    check(!migration.length,"普通首页加载了迁移包")
    await tab.evaluate(async base64=>{
      const image=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
      await new Promise((resolve,reject)=>{
        const r=indexedDB.open("ai-workspace-xiaonuan",1)
        r.onupgradeneeded=()=>r.result.createObjectStore("library")
        r.onerror=()=>reject(r.error)
        r.onsuccess=()=>{
          const tx=r.result.transaction("library","readwrite")
          tx.objectStore("library").put({version:"demo",image},"current")
          tx.oncomplete=()=>{r.result.close();resolve()}
          tx.onabort=()=>reject(tx.error)
        }
      })
    },"__LEGACY_SQLITE__")
    const recall=await send("/小暖 /memories")
    check(recall.includes("青竹") && recall.includes("周末画画") && !recall.includes("旧版本测试"),"旧库恢复异常")
    check(migration.length===1,"按需迁移失败")
    const record=await tab.evaluate(async ()=>new Promise(resolve=>{
      const r=indexedDB.open("ai-workspace-xiaonuan")
      r.onsuccess=()=>{
        const read=r.result.transaction("library").objectStore("library").get("current")
        read.onsuccess=()=>{resolve(read.result); r.result.close()}
      }
    }))
    const v=record.library
    check(!record.image && v.epoch==="old-window" && !v.remind && v.turns===17 && v.name==="青竹" &&
      v.memories[0].id==="demo.3" && v.reminderId===2 && v.reminders.length===1,"旧状态转换不完整")
    await tab.reload()
    check((await send("/小暖 /reminders")).includes("带画笔"),"刷新丢失提醒")
    check((await send("你好")).includes("青竹"),"刷新丢失称呼")
    check(migration.length===1 && !errors.length,"迁移后又加载旧依赖 "+errors.join("|"))
    return {migrated:true,reload:true,deletedExcluded:true,errors}
  } catch(e) {
    throw Error(String(e)+" "+errors.join(" | ")+" "+(await tab.locator("body").innerText()).slice(-250))
  } finally {await context.close()}
}
