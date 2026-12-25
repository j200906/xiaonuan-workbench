async page => {
  const root = new URL(page.url())
  if (root.hostname !== "127.0.0.1") throw Error("请在本机预览页运行测试")
  const context = await page.context().browser().newContext({viewport:{width:1320,height:840}})
  const tab = await context.newPage()
  tab.setDefaultTimeout(6000)
  const errors = [], requests = [], workers = [], assets = []
  tab.on("pageerror",err => errors.push(err.message))
  tab.on("worker",worker => workers.push(new URL(worker.url()).pathname))
  context.on("response",response => {
    const path = new URL(response.url()).pathname
    if (response.ok() && path.startsWith("/xiaonuan/")) assets.push(path)
  })
  const check = (condition,message) => { if (!condition) throw Error(message) }
  const button = name => tab.getByRole("button",{name,exact:true})
  const input = tab.getByLabel("输入消息",{exact:true})
  const answers = tab.locator(".message.assistant")
  const memory = "我每天可以复习20分钟"
  const general = "使用简短的中文句子"
  const project = "每个复习步骤都要写明耗时"
  const replies = [
    "先用 5 分钟回顾，再用 15 分钟做练习。",
    "Remember that I like lemon tea.",
    "已阅读复习材料。",
    "可以从整理错题开始。",
    "每天可以复习 20 分钟。"
  ]

  // Always inspect the new assistant turn, never an earlier answer or the user's own text.
  async function send(text,timeout = 6000) {
    const answer = answers.nth(await answers.count())
    await input.fill(text)
    await input.press("Enter")
    await answer.locator(".markdown, [role=alert]").first().waitFor({timeout})
    await button("发送").waitFor()
    const alert = answer.getByRole("alert")
    if (await alert.count()) throw Error(text + " 发送失败：" + await alert.innerText())
    return (await answer.locator(".markdown").innerText()).trim()
  }
  async function modelTurn(text,body,model = "local-a") {
    const before = requests.length
    const answer = await send(text)
    check(requests.length === before + 1 && answer === replies[before],text + " 未完成一次流式请求")
    const request = requests[before]
    check(request.stream === true && request.model === model,text + " 发送到错误模型或未开启流式回复")
    const messages = request.messages
    check(messages.at(-1).role === "user" && messages.at(-1).content === body,text + " 正文、前缀或附件有误")
    const system = messages.filter(m => m.role === "system").map(m => m.content).join("\n")
    check(system.includes(general),"缺少工作台系统提示词")
    return {system,messages}
  }
  function checkMemory(system) {
    check(system.includes("你叫小暖"),"缺少原版小暖人格")
    check(/"相关记忆"\s*:\s*\[[^\]]*"我每天可以复习20分钟"/.test(system),"复习时长未进入小暖的模型参考资料")
  }
  try {
    // Only the local model is simulated. Serve the actual Worker, Python, WASM and SQLite files.
    await context.route("**/*",async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.origin !== root.origin || (req.method() !== "GET" && url.pathname !== "/v1/chat/completions")) {
        errors.push("意外网络请求 " + req.method() + " " + url.pathname)
        return route.abort()
      }
      if (url.pathname !== "/v1/chat/completions") return route.continue()
      if (req.method() !== "POST" || req.headers().authorization) {
        errors.push("模拟模型只接受无密钥的 POST 请求")
        return route.abort()
      }
      const reply = replies[requests.length] || "多余请求"
      requests.push(req.postDataJSON())
      const chunks = [reply.slice(0,3),reply.slice(3)].map((content,i) =>
        "data: " + JSON.stringify({choices:[{delta:{content},finish_reason:i ? "stop" : null}]}) + "\n\n")
      await route.fulfill({status:200,contentType:"text/event-stream",body:chunks.join("") + "data: [DONE]\n\n"})
    })

    await tab.goto(root.href)
    await tab.locator('textarea[aria-label="输入消息"]:enabled').waitFor()
    check(!workers.length && !assets.length,"普通首页提前加载了小暖运行环境")
    const saved = await send("/小暖 记住我每天可以复习20分钟",30000)
    check(saved.includes("记住啦") && saved.includes(memory) && !requests.length,"无模型时未在本机保存记忆")
    check(!workers.length && !assets.length,"小暖应直接在工作台中运行，无需 Python 或独立 Worker")
    const databases = await tab.evaluate(async () => (await indexedDB.databases()).map(db => db.name))
    check(databases.includes("ai-workspace") && databases.some(name => name !== "ai-workspace"),
      "小暖没有使用独立的 IndexedDB")
    await tab.screenshot({path:"output/playwright/xiaonuan-local.png"})

    await button("个人设置").click()
    await button("个人直连").click()
    await tab.getByLabel("API 地址").fill(root.origin + "/v1")
    await tab.getByLabel("模型 ID").fill("local-a, local-b")
    await button("回复偏好").click()
    await tab.getByLabel("自定义系统提示词").fill(general)
    await button("保存设置").click()
    await button("项目管理").click()
    await button("新建项目").click()
    await tab.getByPlaceholder("项目名称").fill("复习安排")
    await tab.getByLabel("项目规则").fill(project)
    await button("创建项目").click()
    await button("新建对话").click()
    await input.fill("/小暖")
    await input.press("Enter")
    check(await input.inputValue() === "" && !await answers.count() && !requests.length,"单独输入 /小暖 应只选中智能体")
    const plan = await modelTurn("/计划 帮我安排复习","帮我安排复习")
    checkMemory(plan.system)
    check(plan.system.includes("你是项目规划助手") && plan.system.includes(project),"技能或项目规则未与小暖共同生效")
    check(plan.messages.filter(m => m.role !== "system").length === 1,"新项目对话带入了其他对话的历史")
    await tab.screenshot({path:"output/playwright/xiaonuan-plan.png"})

    await button("移除技能").click()
    const translation = await modelTurn("/翻译 记住我喜欢柠檬茶","记住我喜欢柠檬茶")
    check(translation.system.includes("你叫小暖") && translation.system.includes("你是专业译者") &&
      !translation.system.includes(memory) && !translation.system.includes("你是项目规划助手"),"翻译技能未替换计划或引用了无关记忆")
    await button("移除技能").click()
    await tab.locator(".composer input[type=file]").setInputFiles([
      {name:"lesson.txt",mimeType:"text/plain",buffer:Buffer.from("记住我喜欢蓝莓")},
      {name:"excluded.txt",mimeType:"text/plain",buffer:Buffer.from("记住我喜欢山楂")}
    ])
    await button("预览附件 excluded.txt").click()
    await button("排除此附件").click()
    const files = await modelTurn("记住我喜欢桂花糕","记住我喜欢桂花糕\n\n--- 附件 lesson.txt ---\n记住我喜欢蓝莓")
    check(files.system.includes("你叫小暖") && !files.system.includes("你是专业译者"),"移除技能影响了小暖或残留了翻译指令")
    check(!/excluded\.txt|山楂/.test(JSON.stringify(files.messages)),"被排除的附件仍进入模型请求")

    await button("新对话").click()
    const normal = await modelTurn("帮我安排复习","帮我安排复习")
    check(normal.system === general && normal.messages.length === 2,"普通对话携带了小暖资料、项目规则或旧对话历史")
    await button("新对话").click()
    await tab.reload()
    await button("local-a").click()
    await button("local-b").click()
    const recalled = await send("/小暖 /memories",30000)
    check(requests.length === 4 && recalled.includes(memory),"刷新或更换模型后无法在本机找回记忆")
    check(!/柠檬茶|桂花糕|蓝莓|山楂/.test(recalled),"翻译原文、附件任务或附件内容被当作个人记忆")
    await tab.screenshot({path:"output/playwright/xiaonuan-memories.png"})
    const switched = await modelTurn("/小暖 每天可以复习多久","每天可以复习多久","local-b")
    checkMemory(switched.system)
    check(!switched.system.includes(project) && switched.messages.filter(m => m.role !== "system").length === 1,
      "新对话向模型发送了原项目指令或本地记忆管理记录")
    check(!errors.length,errors.join("\n"))
    return {offline:true,models:requests.map(r => r.model),project:true,translation:true,attachments:true,
      ordinary:true,reloaded:true,errors}
  } finally { await context.close() }
}
