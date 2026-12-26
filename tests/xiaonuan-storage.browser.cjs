async page => {
  const root = new URL(page.url())
  if (root.hostname !== "127.0.0.1") throw Error("只在临时本机预览中执行")
  const context = await page.context().browser().newContext({viewport:{width:390,height:844}})
  const tab = await context.newPage()
  tab.setDefaultTimeout(20000)
  const errors = []
  try {
    tab.on("pageerror",e => errors.push(e.message))
    const oldAssets=[], migrations=[], requests=[]
    let release
    await context.route("**/*",async route=>{
      const req=route.request(),url=new URL(req.url())
      if (url.origin!==root.origin) throw Error("意外的外部请求")
      if (/\/xiaonuan\/|pyodide|\.(?:wasm|whl|py)$/.test(url.pathname)) {
        oldAssets.push(url.pathname)
        return route.abort()
      }
      if (/legacyAgent/.test(url.pathname)) migrations.push(url.pathname)
      if (url.pathname==="/api/config") return route.fulfill({json:{models:[]}})
      if (url.pathname==="/v1/chat/completions") {
        requests.push(JSON.stringify(req.postDataJSON().messages))
        if (requests.length===1) await new Promise(resolve=>{release=resolve})
        return route.fulfill({json:{choices:[{message:{content:"模型回复"},finish_reason:"stop"}]}})
      }
      return route.continue()
    })
    const input=page=>page.getByLabel("输入消息",{exact:true})
    const btn=(page,name)=>page.getByRole("button",{name,exact:true})
    const submit=async (page,text)=>{
      await input(page).fill(text)
      await btn(page,"发送").click()
    }
    async function send(page,text) {
      const answers=page.locator(".message.assistant")
      const count=await answers.count()
      await submit(page,text)
      const answer=answers.nth(count).locator(".markdown")
      await answer.waitFor({timeout:3500})
      await btn(page,"发送").waitFor()
      return answer.innerText()
    }
    function check(ok,label){if (!ok) throw Error(label)}
    await tab.goto(root.href)
    await tab.evaluate(()=>{
      localStorage.setItem("workspace.v1.api",JSON.stringify({
        mode:"direct",base:location.origin+"/v1",models:"test",model:"test",instruction:"",stream:false
      }))
      const open=indexedDB.open.bind(indexedDB)
      indexedDB.open=(name,...args)=>{
        if (name==="ai-workspace-xiaonuan") throw Error("测试存储暂不可用")
        return open(name,...args)
      }
      window.restoreOpen=()=>{indexedDB.open=open}
    })
    const text="记住我喜欢蓝莓"
    await submit(tab,"/小暖 "+text)
    await tab.getByText("加载失败 · 重试",{exact:true}).waitFor()
    await btn(tab,"发送").waitFor()
    check(await input(tab).inputValue()===text && !await tab.locator(".message").count(),"读库失败时清空了正文")
    await tab.evaluate(()=>window.restoreOpen())
    await tab.getByText("加载失败 · 重试",{exact:true}).click()
    await btn(tab,"查看全部记忆").waitFor()
    await btn(tab,"关闭面板").click()
    check(!await tab.locator(".warm-state").count(),"重试成功后应收起错误提示")
    check((await send(tab,text)).includes("记住啦"),"失败后重试无效")
    const b=await context.newPage()
    b.setDefaultTimeout(10000)
    await b.goto(root.href)
    await submit(b,"/小暖 我喜欢哪种蓝莓")
    await btn(b,"停止生成").waitFor()
    try {
      const start=Date.now()
      while (!release && Date.now()-start<3500) await b.waitForTimeout(25)
      check(release && requests[0].includes("蓝莓") && requests[0].includes("你叫小暖"),"新标签没有收到记忆和人格")
      check((await send(tab,"忘记蓝莓")).includes("忘掉"),"遗忘失败")
    } finally {release?.()}
    await b.getByText(/其他页面更新/).first().waitFor()
    check((await send(b,"/memories")).includes("还没记下"),"迟到回复覆盖了遗忘操作")
    check((await send(b,"下一步做什么")).includes("模型回复") && !requests.at(-1).includes("蓝莓"),"冲突后旧消息回流")
    check(!migrations.length && !oldAssets.length,"新用户下载了旧版资源")
    await b.close()
    check(!errors.length,errors.join(" | "))
    return {conflict:true,lateReplyRejected:true,loadRecovery:true,native:true,errors}
  } finally {await context.close()}
}
