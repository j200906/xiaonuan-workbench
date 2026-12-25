async page => {
  // Run via playwright-cli run-code --filename=tests/history.browser.cjs on a local preview.
  const root = new URL(page.url())
  if (root.hostname !== "127.0.0.1") throw Error("请在本机预览页运行测试")
  const context = await page.context().browser().newContext({viewport:{width:375,height:812}})
  const tab = await context.newPage()
  tab.setDefaultTimeout(4000)
  const errors = []
  tab.on("pageerror", e => errors.push(e.message))
  const check = (ok, detail) => { if (!ok) throw Error(detail) }
  const button = name => tab.getByRole("button", {name, exact:true})
  const input = tab.getByLabel("输入消息")
  try {
    await tab.addInitScript(() => {
      if (sessionStorage.getItem("seeded")) return
      sessionStorage.setItem("seeded", "1")
      localStorage.setItem("workspace.v1.workspaces", JSON.stringify([{id:"p",name:"Atlas",instruction:"写中文"}]))
      localStorage.setItem("workspace.v1.chats", JSON.stringify([{id:"c",title:"旧对话",projectId:"p",tags:["旧标签"],
        messages:[{role:"user",content:"原问题",file:{name:"memo.md",text:"附件原文"}},
          {role:"assistant",content:"# 报告\n\n正文"}]}]))
      localStorage.setItem("workspace.v1.drafts",JSON.stringify({new:{content:"待发送"}}))
    })
    await tab.goto(root.href)
    await tab.locator('textarea[aria-label="输入消息"]:enabled').waitFor()
    const draft = await input.inputValue()
    await button("打开侧边栏").click()
    await button("项目管理").click()
    await button("新建项目").click()
    await tab.getByPlaceholder("项目名称").fill(" atlas ")
    await button("创建项目").click()
    await tab.getByText("已经有同名项目了。").waitFor()
    await tab.getByPlaceholder("项目名称").fill("Beta")
    await button("创建项目").click()
    const staleError = await tab.getByText("已经有同名项目了。").isVisible()
    await button("项目管理").click()
    await button("管理项目 Beta").click()
    await button("编辑名称和规则").click()
    await tab.getByLabel("项目名称", {exact:true}).fill("ATLAS")
    await button("保存项目").click()
    await tab.getByText("已经有同名项目了。").waitFor()
    await button("取消").click()
    await button("管理项目 Atlas").click()
    await button("删除项目").click()
    await button("取消").click()
    await button("管理项目 Atlas").click()
    await button("删除项目").click()
    await button("删除").click()
    await button("历史对话").click()
    await tab.getByLabel("筛选项目").selectOption("unfiled")
    await button("旧对话").click()
    await tab.getByText("原问题",{exact:false}).waitFor()
    await tab.waitForTimeout(550)
    await tab.reload()
    await tab.locator('textarea[aria-label="输入消息"]:enabled').waitFor()
    await button("打开侧边栏").click()
    await tab.getByLabel("筛选项目").selectOption("unfiled")
    await button("旧对话").waitFor()
    await button("更多操作 旧对话").click()
    await button("移动到项目").click()
    check(await tab.getByLabel("归入项目").inputValue() === "", "删除项目后对话归属错误")
    await button("取消").click()
    await button("项目管理").click()
    check(await button("管理项目 Atlas").count() === 0, "项目仍在")
    const dbState = await tab.evaluate(async () => {
      const read = request => new Promise((ok, fail) => {
        request.onsuccess = () => ok(request.result)
        request.onerror = () => fail(request.error)
      })
      const db = await read(indexedDB.open("ai-workspace"))
      const chats = await read(db.transaction("chats").objectStore("chats").getAll())
      const files = await read(db.transaction("attachments").objectStore("attachments").getAll())
      db.close()
      return {migrated: !localStorage.getItem("workspace.v1.chats"),chatCount:chats.length,
        separate: !chats[0].messages[0].attachments[0].text && files[0].text === "附件原文"}
    })
    check(dbState.migrated && dbState.separate && dbState.chatCount === 1, "旧附件迁移失败")
    check(!errors.length, errors.join("; "))
    check(draft === "待发送" && !staleError, "草稿丢失或重名错误未清除")
    return {dbState, draft, staleError, projectDelete:"ok"}
  } finally { await context.close() }
}
