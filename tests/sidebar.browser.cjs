async page => {
  const root = new URL(page.url())
  if (root.hostname !== "127.0.0.1") throw Error("请在本机预览页运行测试")
  const ctx = await page.context().browser().newContext({viewport:{width:1366,height:768},locale:"zh-CN"})
  const tab = await ctx.newPage()
  tab.setDefaultTimeout(4000)
  const errors = [], layout = []
  tab.on("pageerror",error => errors.push(error.message))
  const check = (ok,msg) => { if (!ok) throw Error(msg) }
  const button = name => tab.getByRole("button",{name,exact:true})
  const hit = name => button(name).click()
  const focused = locator => locator.evaluate(el => el === document.activeElement)
  const search = tab.getByLabel("搜索对话")
  const scope = tab.getByLabel("筛选项目")
  const screen = name => tab.screenshot({path:"output/playwright/sidebar-"+name+".png",animations:"disabled"})
  const resize = async (width,height) => {
    await tab.setViewportSize({width,height})
    await tab.waitForFunction(() => document.querySelector(".side-shell").matches(":modal") === (innerWidth <= 1079))
  }
  const fit = async name => {
    const issues = await tab.evaluate(() => {
      const bad = []
      for (const el of document.querySelectorAll("html, .side-shell, .side-body, .side-scroll, .side-rail, .side-row, .side-filters, .scope-row, .settings-tabs, .personal form, .personal footer, .side-heading, .project-actions, .tools, .topbar, .project-link, .panel")) {
        if (el.scrollWidth > el.clientWidth + 1) bad.push([el.className || el.tagName,el.scrollWidth,el.clientWidth])
      }
      if (document.querySelector(".side-shell input[type=file]")?.offsetWidth) bad.push("file")
      if (innerWidth >= 1080 && document.querySelector(".side-shell").getBoundingClientRect().right > document.querySelector(".composer").getBoundingClientRect().left) bad.push("overlap")
      return bad
    })
    check(!issues.length, name + JSON.stringify(issues))
  }
  try {
    await tab.addInitScript(() => {
      if (sessionStorage.seeded) return
      sessionStorage.seeded = "yes"
      const projects = ["生物备课","网站改版","阅读笔记"].map((name,i) => ({name,id:"p"+i}))
      const titles = ["植物激素对生长的影响","首页导航的调整方案","整理第三章读书笔记","课堂实验设计与材料清单","移动端的菜单布局","十二月阅读计划","设计课堂提问","整理配色和字号","整理引用段落","细胞呼吸思维导图","对话页面设计","旧的阅读清单"]
      const chats = titles.map((title,i) => ({id:"c"+i,title,pinned:i === 0,archived:i === 11,projectId:"p"+(i%3),
        tags:i%2 ? ["设计","待确认"] : ["笔记","第二版"],updated:Date.now()-i*600000-(i<5?0:i<8?1:4)*86400000,
        messages:[{role:"user",content:i===11 ? "藏在归档中的句子" : i===4 ? "竖屏模式下的操作方式" : "讨论"+i}]}))
      localStorage.setItem("workspace.v1.chats",JSON.stringify(chats))
      localStorage.setItem("workspace.v1.workspaces",JSON.stringify(projects))
    })
    await tab.goto(root.href)
    await button("历史对话").waitFor()
    await screen("home")
    await hit("历史对话")
    await tab.locator(".open-chat").first().waitFor()
    check(await search.evaluate(el => el === document.activeElement),"打开历史时未聚焦搜索")
    check(await tab.locator(".open-chat").count() === 11,"默认归档筛选错误")
    check(await tab.locator(".side-row").first().getByRole("button").count() === 2,"历史行应只有打开和更多按钮")
    const more = button("更多操作 植物激素对生长的影响")
    await more.click()
    await tab.keyboard.press("Escape")
    check(await more.evaluate(el => el === document.activeElement),"关闭更多操作后键盘焦点丢失")
    await tab.locator(".history").evaluate(el => el.scrollTop = 64)
    await tab.waitForFunction(() => document.querySelector(".history").scrollTop === 64)
    await tab.keyboard.press("Escape")
    check(await button("历史对话").evaluate(el => el === document.activeElement),"侧栏关闭后键盘焦点丢失")
    await hit("历史对话")
    check(await tab.locator(".history").evaluate(el => el.scrollTop === 64),"列表滚动位置没有恢复")
    await tab.locator(".history").evaluate(el => el.scrollTop = 0)
    const sizes = [[1366,768],[1440,900],[1080,740],[1079,740],[768,1024],[760,780],[390,844],[375,812],[360,640],[320,568],[740,360]]
    for (const [w,h] of sizes) {
      await resize(w,h)
      await fit("历史"+w)
      const stats = await tab.evaluate(() => {
        const list = document.querySelector(".history").getBoundingClientRect()
        const full = [...document.querySelectorAll(".side-row")].filter(el => {
          const rect = el.getBoundingClientRect()
          return rect.top >= list.top - .1 && rect.bottom <= list.bottom + .1
        })
        return [innerWidth,innerHeight,Math.round(list.height),full.length]
      })
      layout.push(stats)
      check(stats[3] >= (h<420 ? 2 : h<700 ? 5 : 8),"首屏过少 "+stats)
      if (w === 1366 || w === 375) await screen(w===1366?"desktop":"phone")
    }
    await resize(375,812)
    await search.fill("竖屏")
    await tab.getByText("竖屏模式下的操作方式").waitFor()
    await search.fill("藏在归档")
    await tab.getByText("没有匹配的对话").waitFor()
    await tab.getByRole("button",{name:/已归档中还有 1 条/}).click()
    check(await tab.locator(".open-chat").count() === 1 && await search.inputValue()==="藏在归档","跨分区搜索")
    await hit("清除搜索")
    await hit("更多操作 旧的阅读清单")
    await hit("取消归档")
    check(await tab.locator(".open-chat").count() === 0,"取消归档后仍留在归档列表")
    check(await focused(search),"最后一条移出后应能继续搜索")
    await hit("历史对话")
    await hit("清除搜索")
    await scope.selectOption({label:"网站改版"})
    check(await tab.locator(".open-chat").count()===4,"历史项目数量错误")
    await hit("更多操作 首页导航的调整方案")
    await screen("actions")
    await tab.keyboard.press("Escape")
    await resize(1366,768)
    await hit("更多操作 首页导航的调整方案")
    await hit("重命名和编辑标签")
    check(await focused(tab.getByLabel("新标题")),"标题输入框未聚焦")
    await tab.getByLabel("新标题").fill("调整工作台侧栏")
    await tab.setViewportSize({width:375,height:812})
    await tab.getByLabel("新标题").click({trial:true})
    await tab.getByLabel("对话标签").fill("响应式，历史,历史")
    await hit("保存")
    await resize(375,812)
    await tab.getByText(/#响应式 +#历史/).waitFor()
    await hit("更多操作 调整工作台侧栏")
    await hit("移动到项目")
    await tab.getByLabel("归入项目").selectOption("")
    await hit("保存")
    await scope.selectOption("unfiled")
    await hit("调整工作台侧栏")
    await hit("打开侧边栏")
    check(await scope.inputValue() === "unfiled","关闭后项目筛选丢失")
    await hit("更多操作 调整工作台侧栏")
    await hit("置顶对话")
    await tab.getByRole("region",{name:"置顶"}).getByText("调整工作台侧栏").waitFor()
    check(await focused(button("更多操作 调整工作台侧栏")),"置顶后对话操作焦点丢失")
    await hit("更多操作 调整工作台侧栏")
    await hit("归档对话")
    await tab.getByText("暂无对话").waitFor()
    await hit("项目管理")
    await fit("项目")
    await screen("projects")
    await hit("新建项目")
    check(await focused(tab.getByLabel("项目名称",{exact:true})),"新建项目未聚焦名称")
    await tab.keyboard.press("Escape")
    check(await focused(button("新建项目")),"取消项目编辑后焦点丢失")
    await hit("个人设置")
    for (const [w,h] of [[1366,768],[375,812],[320,568],[740,360]]) {
      await resize(w,h)
      for (const name of ["模型设置","回复偏好","切换壁纸","数据管理"]) {
        await hit(name)
        await fit("设置"+name+w)
        if ((name==="模型设置" || name==="回复偏好") && h>=420) {
          const box = await button("保存设置").boundingBox()
          check(box && box.y + box.height <= h,"保存按钮应在屏幕内")
        }
        if ((w===1366 || w===375) && name==="模型设置") await screen("settings-"+w)
      }
    }
    await resize(375,812)
    await tab.locator(".side-body input[type=file]").setInputFiles({name:"project.json",mimeType:"application/json",
      buffer:Buffer.from(JSON.stringify({kind:"project",workspaces:[{id:"p",name:"示例"}],chats:[]}))})
    await tab.getByText(/这是单个项目/).waitFor()
    await hit("清空历史记录")
    await hit("取消")
    await hit("切换壁纸")
    await hit("静谧深蓝")
    await tab.locator(".app.night").waitFor()
    await hit("回复偏好")
    await tab.getByLabel("自定义系统提示词").fill("用中文作答")
    await resize(1366,768)
    check(await focused(tab.getByLabel("自定义系统提示词")),"切换宽屏后设置输入框焦点丢失")
    await resize(375,812)
    await tab.getByLabel("流式回复").uncheck()
    await hit("保存设置")
    await tab.reload()
    await hit("打开侧边栏")
    await hit("个人设置")
    await hit("回复偏好")
    check(await tab.getByLabel("自定义系统提示词").inputValue()==="用中文作答" && !await tab.getByLabel("流式回复").isChecked(),"无模型时回复偏好未保留")
    await hit("历史对话")
    await tab.locator(".open-chat").first().waitFor()
    check(await tab.locator(".open-chat").count()===11,"取消清空后对话丢失")
    await tab.keyboard.press("Escape")
    await tab.locator(".side-shell").waitFor({state:"detached"})
    check(!errors.length,errors.join())
    return {layout, archive:true, project:true, edit:true, settings:true, errors}
  } finally {await ctx.close()}
}
