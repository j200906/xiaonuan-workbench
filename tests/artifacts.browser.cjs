async page => {
  const root = new URL(page.url())
  if (root.hostname !== "127.0.0.1") throw Error("请在本机预览页运行测试")
  const context = await page.context().browser().newContext({viewport:{width:1320,height:820}})
  const tab = await context.newPage()
  const errors = []
  tab.on("pageerror", error => errors.push(error.message))
  tab.setDefaultTimeout(5000)
  const button = name => tab.getByRole("button",{name,exact:true})
  const check = (condition,msg) => { if (!condition) throw Error(msg) }
  const download = async name => {
    const [file] = await Promise.all([tab.waitForEvent("download"),button(name).click()])
    const stream = await file.createReadStream()
    const decoder = new TextDecoder()
    let body = ""
    for await (const chunk of stream) body += decoder.decode(chunk,{stream:true})
    body += decoder.decode()
    return {file,body,name:file.suggestedFilename()}
  }
  const fit = async () => {
    const overflow = await tab.evaluate(() => [...document.querySelectorAll("dialog, .panel, .asset-fields, .asset-switch, .topbar, .history, .projects, .row-tools, .message-actions")].filter(e => e.scrollWidth > e.clientWidth+1).map(e => e.className))
    check(!overflow.length,"横向溢出 " + overflow.join())
  }
  try {
    await tab.addInitScript(() => {
      if (sessionStorage.getItem("seeded")) return
      sessionStorage.setItem("seeded","1")
      const legacy = (key,value) => localStorage.setItem("workspace.v1." + key,JSON.stringify(value))
      legacy("workspaces",[{id:"p",name:"文稿",instruction:"保持简短"}])
      legacy("shortcuts",[{id:"s",name:"技能甲",prompt:"保留技能"}])
      legacy("chats",[{id:"c",projectId:"p",title:"方案讨论",messages:[
        {role:"user",content:"请输出 JSON",attachments:[{name:"note.txt",text:"原文"}]},
        {role:"assistant",content:"# 进度报告\n\n本周进展\n\n```json\n{\"count\":1}\n```\n\n~~~python\nprint(1)\n~~~"}
      ]},{id:"b",projectId:"p",title:"已完成",archived:true,messages:[]},
        {id:"z",title:"另一对话",messages:[]}])
    })
    await tab.goto(root.href)
    await button("历史对话").click()
    await button("方案讨论").click()
    const md = await download("保存文档")
    check(md.name.endsWith(".md") && md.body.includes("# 进度报告"),"Markdown 下载")
    await button("存为工件").click()
    await tab.getByLabel("提取内容").selectOption("1")
    await tab.getByLabel("文件名称").fill("周报")
    await button("保存工件").click()
    await tab.getByText("已保存版本 1").waitFor()
    await button("编辑内容").click()
    await tab.getByLabel("工件内容").fill("{")
    check(await button("下载").isDisabled() && await button("保存新版本").isDisabled(),"无效 JSON")
    await tab.getByLabel("工件内容").fill('{"count":2}')
    await button("保存新版本").click()
    await tab.getByText("已保存版本 2").waitFor()
    await fit()
    await tab.screenshot({path:"output/playwright/artifact-desktop.png"})
    await tab.getByLabel("历史版本").selectOption("0")
    const old = await download("下载")
    check(old.body === '{"count":1}' && old.name === "周报.json","历史版本下载")
    await button("保存新版本").click()
    await tab.getByText("已保存版本 3").waitFor()
    await button("关闭").click()
    await tab.setViewportSize({width:360,height:740})
    await tab.reload()
    await button("打开侧边栏").click()
    await button("项目管理").click()
    await fit()
    await button("管理项目 文稿").click()
    const project = await download("导出项目 文稿")
    const projectData = JSON.parse(project.body)
    check(projectData.chats.length === 2 && !projectData.shortcuts.length &&
      projectData.chats.find(chat => chat.id === "c").artifacts[0].versions.length === 3,
      "项目应包含工件与归档记录且不携带技能库")
    const upload = async file => tab.locator("dialog input[type=file]").setInputFiles(await file.path())
    await upload(project.file)
    await button("确认导入").click()
    await button("打开侧边栏").click()
    await button("项目管理").click()
    await upload(project.file)
    await button("确认导入").click()
    await button("打开侧边栏").click()
    await button("个人设置").click()
    await button("数据管理").click()
    const full = await download("导出备份")
    const restored = JSON.parse(full.body)
    check(restored.workspaces.length === 3 && restored.chats.length === 7 &&
      restored.shortcuts[0].prompt === "保留技能", "重复导入覆盖本机记录")
    await upload(full.file)
    await button("取消").click()
    await upload(full.file)
    await button("确认替换").click()
    await button("打开侧边栏").click()
    await button("项目管理").click()
    await button("管理项目 文稿（副本 2）").waitFor()
    await tab.getByRole("button",{name:/^文稿（副本 2）/}).click()
    await fit()
    await button("方案讨论").click()
    await button("对话工件").click()
    await tab.getByLabel("历史版本").selectOption("1")
    await fit()
    await tab.screenshot({path:"output/playwright/artifact-phone.png"})
    check((await download("下载")).body === '{"count":2}',"恢复后版本内容错误")
    await button("删除工件").click()
    await button("确认删除").click()
    await button("对话工件").waitFor({state:"detached"})
    await button("打开侧边栏").click()
    await button("个人设置").click()
    await button("数据管理").click()
    const after = JSON.parse((await download("导出备份")).body)
    check(after.chats.find(c => c.id === "c").artifacts[0].versions.length === 3,"副本修改影响原件")
    check(!errors.length,errors.join())
    return {versions:3, formats:["md","json"], projects:restored.workspaces.map(p => p.name), chats:restored.chats.length,errors}
  } finally { await context.close() }
}
