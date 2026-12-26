async page => {
  // The live runner opens a blank page. All data belongs to a disposable context.
  const live = page.url() === "about:blank"
  const root = new URL(live ? "https://ai-workspace-dg7.pages.dev/" : page.url())
  if (!live && root.hostname !== "127.0.0.1") throw Error("仅验证本机或正式站点")
  const ctx = await page.context().browser().newContext({
    viewport:{width:1654,height:886},deviceScaleFactor:1.5,locale:"zh-CN",timezoneId:"Asia/Shanghai",serviceWorkers:"block"
  })
  const tab = await ctx.newPage()
  tab.setDefaultTimeout(live ? 30000 : 5000)
  const errors = []
  const check = (ok,msg) => { if (!ok) throw Error(msg) }
  const button = name => tab.getByRole("button",{name,exact:true})
  const input = tab.getByLabel("输入消息",{exact:true})
  const prefix = "output/playwright/" + (live ? "live-" : "") + "home-"
  const shot = (name,scale="css") => tab.screenshot({path:prefix+name+".png",scale,animations:"disabled"})
  const sizes = [[1440,900],[1080,720],[1024,768],[928,889],[768,1024],[760,800],[390,844],[375,667],[320,568],[844,390],[568,320]]
  const specific = ".rail-agent,.warm-tag,.warm-panel,.warm-state,.welcome,.brain-open,.warm-resume"
  async function home() {
    await tab.locator("main > .clock").waitFor()
    check(!await tab.locator(specific).count(),"普通首页混入了小暖界面")
    check(!await tab.locator(".topbar .clock").count(),"顶栏仍有时钟")
    check(await tab.locator(".command-open[data-mode=slash]").count()===1,"未恢复斜杠入口")
    const geometry = await tab.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect()
      const center = r => r.left + r.width/2
      const time = box(".clock time"), date = box(".clock div"), form = box(".composer")
      const now = new Date()
      const today = (now.getMonth()+1)+"月"+now.getDate()+"日星期"+"日一二三四五六"[now.getDay()]
      return {
        width:innerWidth,height:innerHeight,
        date:document.querySelector(".clock div").textContent === today,
        time:/^\d\d:\d\d$/.test(document.querySelector(".clock time").textContent),
        centered:[time,date].every(r => Math.abs(center(r)-center(form)) < 1),
        stacked:time.top>=0 && time.height>=44 && time.bottom<=date.top && date.bottom<form.top,
        fits:form.bottom<=innerHeight+1 && document.documentElement.scrollWidth<=innerWidth
      }
    })
    check(geometry.date && geometry.time && geometry.centered && geometry.stacked && geometry.fits,
      "时钟、日期或输入框位置异常 "+JSON.stringify(geometry))
  }
  async function choose() {
    await input.fill("/")
    await button("智能体").click()
    check(!await tab.locator(specific).count(),"浏览命令时提前选中了小暖")
    await tab.getByRole("option",{name:/\/小暖/}).click()
    await tab.locator(".warm-tag").waitFor()
    check(!await tab.locator(".welcome-actions").count(),"欢迎区仍保留了重复的快捷按钮")
    check(!await tab.locator(".warm-state").count(),"输入框上方仍保留了多余的运行状态")
    check(!await tab.locator(".welcome").count(),"没有续接对话时仍显示了多余欢迎区")
    check(!await tab.locator(".clock").count(),"小暖首页保留了时钟")
    check(await tab.locator(".composer").evaluate(form=>form.getBoundingClientRect().bottom<=innerHeight+1 && document.documentElement.scrollWidth<=innerWidth),"小暖输入框未在首屏内")
    check(!/你好，我是小暖|陪你聊聊|小暖在听/.test(await tab.locator("body").innerText()),"小暖出现冗长欢迎语")
  }
  async function checkRail(width,height) {
    // On phones the rail lives inside the drawer. Hidden label text still has innerText.
    const drawer = width <= 760
    if (drawer) await button("打开侧边栏").click()
    const entry = button("小暖智能体")
    await entry.waitFor()
    const icon = entry.locator(".sun"), name = entry.getByText("小暖",{exact:true})
    check(await icon.isVisible() && await name.isVisible(),
      `${width}×${height} 左侧智能体图标和名称应同时可见`)
    if (width===844 || width===568) await shot("rail-"+width)
    if (width===928 || width===390) {
      await entry.click()
      const panel = tab.getByRole("dialog",{name:"小暖的面板"})
      await panel.getByRole("button",{name:"查看全部记忆"}).waitFor()
      check(await panel.locator(".brain-map button").count()===7,"小暖面板脑区缺失")
      if (width===928) await shot("panel-"+width)
      await button("查看全部记忆").click()
      await panel.getByRole("heading",{name:"记忆管理"}).waitFor()
      await button("返回智能体状态").click()
      await button("管理目标与提醒").click()
      await panel.getByRole("heading",{name:"目标与提醒"}).waitFor()
      await button("关闭面板").click()
      await panel.waitFor({state:"hidden"})
      check(await tab.locator(".warm-tag").isVisible(),"关闭面板后意外退出小暖")
    } else if (drawer) await button("关闭").click()
  }
  try {
    tab.on("pageerror",error=>errors.push(error.message))
    await ctx.route("**/*",route=>{
      const req=route.request()
      if (new URL(req.url()).origin!==root.origin || req.method()!=="GET") {
        errors.push("意外请求 "+req.method())
        return route.abort()
      }
      return route.continue()
    })
    await tab.goto(root.href)
    await tab.locator("textarea:enabled").waitFor()
    await home()
    await shot("desktop")
    await button("个人设置").click()
    await button("切换壁纸").click()
    await tab.locator(".wallpapers .sample.mist").waitFor()
    await home()
    check(await tab.evaluate(()=>{
      const panel=document.querySelector(".side-shell").getBoundingClientRect()
      const form=document.querySelector(".composer").getBoundingClientRect()
      return Math.abs(form.left+form.right-panel.right-innerWidth)<2 && panel.right<form.left
    }),"展开壁纸设置后未在剩余区域居中")
    await shot("wallpaper","device")
    await button("关闭").click()
    await input.fill("/小暖")
    await input.press("Escape")
    await input.fill("")
    await home()
    await button("历史对话").click()
    await tab.locator(".side-shell[open]").waitFor()
    check(!await tab.locator(".only-warm").count(),"空历史中出现了小暖筛选")
    await home()
    await button("关闭").click()
    check(!await tab.evaluate(async ()=>(await indexedDB.databases()).some(db=>db.name==="ai-workspace-xiaonuan")),
      "普通首页提前打开了小暖数据库")
    for (const [width,height] of sizes) {
      await tab.setViewportSize({width,height})
      await home()
      if (width===390) await shot("mobile")
      await choose()
      if (width===1440 || width===928 || width===390) await shot("selected-"+width)
      await checkRail(width,height)
      await button("退出小暖").click()
      await home()
      if (width===1440) await shot("exit")
    }
    // Simulate a browser that still has the old auto-activate flag and both drafts.
    await tab.setViewportSize({width:1440,height:900})
    await choose()
    await input.fill("未发送的小暖草稿")
    await tab.evaluate(()=>localStorage.setItem("workspace.v1.warmDraft","true"))
    await tab.reload()
    await tab.locator("textarea:enabled").waitFor()
    await home()
    check(!await input.inputValue(),"刷新后泄露了小暖草稿")
    await input.fill("普通首页草稿")
    await button("技能与智能体").click()
    await tab.getByRole("option",{name:/\/小暖/}).click()
    check(await input.inputValue()==="未发送的小暖草稿","重新选择没有恢复小暖草稿")
    await button("回到工作台").click()
    await home()
    check(await input.inputValue()==="普通首页草稿","返回工作台后普通草稿丢失")
    check(!errors.length,errors.join(" | "))
    return {site:root.origin,viewports:sizes.length+1,wallpaper:true,centered:true,explicitSelection:true,rail:true,panel:true,exit:true,oldDraft:true,errors}
  } catch(error) {
    await shot("diagnostic")
    throw Error(String(error)+" "+errors.join(" | "))
  } finally { await ctx.close() }
}
