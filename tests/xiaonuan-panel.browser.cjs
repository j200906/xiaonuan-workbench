async page => {
  const root = new URL(page.url())
  if (root.hostname !== "127.0.0.1") throw Error("限本机回归")
  const context = await page.context().browser().newContext({viewport:{width:1440,height:920},timezoneId:"Asia/Shanghai"})
  const tab = await context.newPage()
  tab.setDefaultTimeout(8000)
  const errors = [], requests = []
  const btn = name => tab.getByRole("button",{name,exact:true})
  const composer = tab.getByLabel("输入消息",{exact:true})
  const panel = tab.getByRole("dialog",{name:"小暖的面板"})
  const answer = tab.locator(".message.assistant")
  const facts = tab.locator(".warm-memory")
  const check = (condition,info) => {if (!condition) throw Error(info)}
  const shot = name => tab.screenshot({path:"output/playwright/xiaonuan-"+name+".png",animations:"disabled"})
  const resize = async (width,height) => {
    await tab.setViewportSize({width,height})
    await tab.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  }
  const layout = async name => {
    const bad = await tab.evaluate(() => {
      const problem = []
      const all = document.querySelectorAll(".composer,.tools,.tools button,.skill-menu,.skill-menu header,.warm-panel[open],.warm-link,.warm-panel footer,.warm-tag,.skill-tag,.warm-state")
      for (const el of all) {
        const b = el.getBoundingClientRect()
        if (b.width && (b.x < -1 || b.right > innerWidth+1 || (el.matches(".skill-menu,.warm-panel") && (b.top < -1 || b.bottom > innerHeight+1)))) {
          problem.push([el.className,b.x,b.y,b.right,b.bottom])
        }
      }
      if (document.documentElement.scrollWidth > innerWidth) problem.push("page width")
      if (document.querySelector(".skill-menu") && document.querySelector("#skills").clientHeight < 30) problem.push("menu hidden")
      const m = document.querySelector(".model span")
      if (m.clientWidth < 25) problem.push("model hidden")
      return problem
    })
    check(!bad.length,name + JSON.stringify(bad))
  }
  const talk = async text => {
    const count = await answer.count()
    await composer.fill(text)
    await composer.press("Enter")
    const reply = answer.nth(count)
    await reply.locator(".markdown").waitFor({timeout:25000})
    await btn("发送").waitFor()
    return reply.locator(".markdown").innerText()
  }
  const model = "试验模型"
  tab.on("pageerror",e => errors.push(e.message))
  tab.on("console",m => { if (m.type() === "error") errors.push(m.text().slice(0,120)) })
  try {
    await context.route("**/*",async route => {
      const req = route.request(), url = new URL(req.url())
      if (url.origin !== root.origin) { errors.push("外部请求 " + url.hostname);return route.abort() }
      if (url.pathname === "/v1/chat/completions") {
        const body = req.postDataJSON()
        requests.push(body.messages)
        const text = JSON.stringify(body.messages).includes("复习20分钟") ?
          "今天留出 20 分钟，先回顾错题，再做一道练习。":"今天可以先从错题入手。"
        return route.fulfill({json:{choices:[{message:{content:text},finish_reason:"stop"}]}})
      }
      if (url.pathname === "/api/config") return route.fulfill({json:{models:[]}})
      return route.continue()
    })
    await tab.goto(root.href)
    await tab.evaluate(name => localStorage.setItem("workspace.v1.api",JSON.stringify({
      mode:"direct",base:location.origin+"/v1",models:name,model:name,instruction:"回答简明",stream:false})),model)
    await tab.reload()
    await composer.fill("/")
    await tab.getByRole("option").first().waitFor()
    await shot("menu")
    const sizes = [[1440,920],[1280,720],[1080,740],[1024,768],[768,1024],[640,720],
      [430,932],[393,852],[375,667],[360,740],[320,568],[844,390],[568,320]]
    for (const [w,h] of sizes) {await resize(w,h);await layout("斜杠 "+w)}
    await resize(393,852)
    await btn("智能体").waitFor()
    await tab.getByRole("navigation",{name:"命令分类"}).getByText("智能体").click()
    await shot("phone-menu")
    check(await tab.getByRole("option").count() === 1,"智能体分类错误")
    await tab.getByRole("option").first().click()
    await btn("小暖").click()
    await btn("查看全部记忆").waitFor({timeout:25000})
    await btn("查看全部记忆").click()
    await btn("添加记忆").click()
    await tab.getByLabel("记忆内容").fill("我喜欢喝红茶")
    await btn("保存").click()
    await facts.getByText("我喜欢喝红茶").waitFor()
    await btn("关闭面板").click()
    const clock = await talk("现在几点了")
    const localTime = await tab.evaluate(() => String(new Date().getHours()).padStart(2,"0"))
    check(clock.includes(" "+localTime+":"),"本机时间不一致 "+clock+" / "+localTime)
    await talk("记住我每天可以复习20分钟")
    await talk("明天上午九点提醒我带画笔")
    await composer.fill("/计划 帮我安排复习")
    await btn("上下文预览").click()
    await tab.getByText("将向所选模型提供", {exact:false}).waitFor()
    const preview = await tab.locator(".request-preview pre").allTextContents()
    check(!requests.length && preview[0].includes("复习20分钟") && !preview.join("").includes("带画笔"),"预览内容不正确")
    await btn("关闭").click()
    await composer.press("Enter")
    await btn("参考了 1 条记忆").last().waitFor()
    check(JSON.stringify(preview) === JSON.stringify(requests[0].map(m => m.content)),"预览与发送内容不一致")
    await shot("phone-chat")
    await btn("小暖").click()
    await panel.getByText("带画笔",{exact:false}).first().waitFor()
    await shot("phone-panel")
    for (const [w,h] of sizes) {
      await resize(w,h)
      await layout("面板 "+w)
      const geo = await tab.evaluate(() => {
        const p = document.querySelector(".warm-panel"), rect = p.getBoundingClientRect()
        return {x:rect.left,b:rect.bottom,modal:p.matches(":modal"),main:document.querySelector("main").getBoundingClientRect().right}
      })
      check(geo.modal === (w < 1080) && (w<1080 || geo.main <= geo.x+1) && Math.abs(geo.b-h)<1,"面板遮挡 "+w+" "+JSON.stringify(geo))
    }
    await resize(1420,920)
    await shot("desktop")
    await btn("关闭面板").click()
    await btn("参考了 1 条记忆").last().click()
    await panel.getByText("本次参考的记忆").waitFor()
    check(await facts.count() === 1 && (await facts.first().innerText()).includes("20分钟"),"关联错误")
    await btn("编辑第1条记忆").click()
    await tab.getByLabel("记忆内容").fill("我每天可以复习30分钟")
    await btn("保存").click()
    await panel.getByText(/已更正记忆/).waitFor()
    await btn("管理全部记忆").click()
    await facts.getByText("我每天可以复习30分钟").waitFor()
    await shot("memory-manager")
    await btn("关闭面板").click()
    await talk("继续复习")
    const after = JSON.stringify(requests.at(-1))
    check(after.includes("复习30分钟") && !after.includes("20分钟") && !after.includes("20 分钟"),"更正后旧消息回流")
    await btn("小暖").click()
    await btn("行为设置").click()
    const toggle = tab.getByRole("switch",{name:"参考已有记忆"})
    await toggle.click()
    await panel.locator('[role=switch][aria-checked=false]').waitFor()
    await btn("关闭面板").click()
    await talk("继续安排复习")
    check(!JSON.stringify(requests.at(-1)).includes("复习30分钟"),"暂停无效")
    await btn("小暖").click()
    await btn("行为设置").click()
    await toggle.click()
    await panel.getByText("已更新记忆设置。").waitFor()
    await btn("返回智能体状态").click()
    await btn("取消提醒 带画笔").click()
    await btn("确认取消").click()
    await panel.getByText("已取消提醒。").waitFor()
    await btn("查看全部记忆").click()
    await btn("忘记第1条记忆").click()
    await btn("确认忘记").click()
    await panel.getByText("已忘记这条记忆。").waitFor()
    check(await facts.count() === 1 && (await facts.first().innerText()).includes("喝红茶"),"遗忘误伤无关记录")
    await btn("关闭面板").click()
    await composer.fill("这是小暖专用草稿")
    await btn("退出小暖").click()
    check(!await composer.inputValue(),"退出后普通草稿被覆盖")
    await btn("历史对话").click()
    await tab.locator(".open-chat").first().click()
    check(await composer.inputValue() === "这是小暖专用草稿","历史小暖草稿丢失")
    await tab.reload()
    await btn("历史对话").click()
    await tab.locator(".open-chat").first().click()
    await talk("帮我安排复习")
    check(!/20分钟|30分钟|20 分钟/.test(JSON.stringify(requests.at(-1))),"重启旧对话后遗忘失效")
    await btn("小暖").click()
    await btn("行为设置").click()
    await btn("清除小暖数据").click()
    await btn("确认清除").click()
    await panel.getByText(/已清除小暖数据/).waitFor()
    await btn("关闭面板").click()
    await btn("移除技能").click()
    check((await talk("/memories")).includes("还没记下") && await answer.count() > 5,"清除破坏了历史或未生效")
    check(!errors.length,errors.join(" | "))
    return {viewports:sizes.length,preview:true,clock:true,refs:true,edited:true,paused:true,forgotten:true,draft:true,cleared:true,errors}
  } catch (e) {
    await shot("panel-diagnostic")
    throw Error(String(e)+" "+errors.join(" | ")+" "+(await tab.locator("body").innerText()).slice(-450))
  } finally {await context.close()}
}
