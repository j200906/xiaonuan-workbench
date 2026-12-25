async page => {
  const root = new URL(page.url())
  if (root.hostname !== "127.0.0.1") throw Error("请在本机预览页运行测试")
  const context = await page.context().browser().newContext({viewport:{width:390,height:810}})
  const tab = await context.newPage()
  tab.setDefaultTimeout(5000)
  const errors = []
  tab.on("pageerror",error => errors.push(error.message))
  const button = name => tab.getByRole("button",{name,exact:true})
  const check = (condition,msg) => {if (!condition) throw Error(msg)}
  const read = () => tab.evaluate(() => JSON.parse(localStorage.getItem("workspace.v1.fallback")))
  const reload = async () => {
    await tab.reload()
    await button("打开侧边栏").click()
  }
  try {
    await tab.addInitScript(() => {
      if (!sessionStorage.seeded) {
        sessionStorage.seeded = "yes"
        localStorage.setItem("workspace.v1.chats",JSON.stringify([{id:"a",title:"保留对话",projectId:"p",
          messages:[{role:"user",content:"文稿",file:{name:"a.md",text:"正文内容"}}]}]))
        localStorage.setItem("workspace.v1.workspaces",JSON.stringify([{id:"p",name:"原项目"}]))
      }
      if (sessionStorage.disableOnce) {
        sessionStorage.removeItem("disableOnce")
        Object.defineProperty(window,"indexedDB",{value:undefined})
      }
    })
    await tab.goto(root.href)
    await button("打开侧边栏").click()
    await button("保留对话").waitFor()
    await tab.evaluate(() => {
      // Fail after scheduling clears to verify synchronous exceptions abort the whole transaction.
      IDBObjectStore.prototype.put = function() {throw new DOMException("模拟写入失败","QuotaExceededError")}
    })
    await button("项目管理").click()
    await button("管理项目 原项目").click()
    await button("删除项目").click()
    await button("删除").click()
    await tab.waitForFunction(() => !!localStorage.getItem("workspace.v1.fallback"))
    const fallback = await read()
    check(fallback.coversDatabase && !fallback.workspaces.length && !fallback.chats[0].projectId, "回退快照不完整")
    const oldCount = await tab.evaluate(async () => {
      const read = request => new Promise(ok => { request.onsuccess = () => ok(request.result) })
      const db = await read(indexedDB.open("ai-workspace"))
      const count = await read(db.transaction("chats").objectStore("chats").count())
      db.close()
      return count
    })
    check(oldCount === 1, "写入异常时旧事务未回滚")
    await reload()
    await button("保留对话").waitFor()
    await button("项目管理").click()
    check(await button("管理项目 原项目").count() === 0 && !await read(), "恢复后旧记录覆盖新数据")
    await tab.evaluate(() => {sessionStorage.disableOnce = "yes"})
    await reload()
    await button("项目管理").click()
    await button("新建项目").click()
    await tab.getByPlaceholder("项目名称").fill("新增项目")
    await button("创建项目").click()
    await tab.waitForFunction(() => !!localStorage.getItem("workspace.v1.fallback"))
    check(!(await read()).coversDatabase,"离线数据被误认为完整快照")
    await reload()
    await button("项目管理").click()
    await button("管理项目 新增项目").waitFor()
    await button("历史对话").click()
    await button("保留对话").click()
    await button("预览附件 a.md").click()
    await tab.getByText("正文内容",{exact:true}).waitFor()
    await button("关闭").click()
    await tab.getByLabel("输入消息").fill("临时草稿")
    await tab.waitForFunction(() => JSON.parse(localStorage.getItem("workspace.v1.drafts") || "{}").a)
    await button("打开侧边栏").click()
    await button("个人设置").click()
    await button("数据管理").click()
    await button("清空历史记录").click()
    await button("确定清空").click()
    await tab.waitForFunction(async () => {
      const read = request => new Promise(ok => { request.onsuccess = () => ok(request.result) })
      const db = await read(indexedDB.open("ai-workspace"))
      const count = await read(db.transaction("attachments").objectStore("attachments").count())
      db.close()
      return count === 0
    })
    check(!await tab.evaluate(() => JSON.parse(localStorage.getItem("workspace.v1.drafts") || "{}").a), "清空对话后草稿仍残留")
    check(!errors.length,errors.join())
    return {rollback:true, fallbackRecovered:true, merge:true, attachmentsCleaned:true, errors}
  } finally {await context.close()}
}
