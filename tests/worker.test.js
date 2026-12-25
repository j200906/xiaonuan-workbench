import test from "node:test"
import assert from "node:assert/strict"
import worker from "../public/_worker.js"

const env = {
  AI_BASE_URL:"https://model.example/v1/",
  AI_MODELS:"one,two",
  AI_API_KEY:"test-upstream-only",
  ACCESS_PASSWORD:"测试口令"
}
const body = {model:"one",stream:true,messages:[{role:"user",content:"你好"}]}
function call(data = body, headers = {}, settings = env) {
  return worker.fetch(new Request("https://workspace.example/api/chat", {
    method:"POST", headers:{
      "Content-Type":"application/json", "X-Workspace-Access":encodeURIComponent(env.ACCESS_PASSWORD), ...headers
    }, body:JSON.stringify(data)
  }), settings)
}
test("未配置口令或站点密钥时代理默认关闭", async () => {
  for (const item of [{}, {...env,ACCESS_PASSWORD:""}, {...env, AI_API_KEY:""}, {...env,AI_BASE_URL:"http://example.org"}]) {
    const info = await worker.fetch(new Request("https://workspace.example/api/config"),item)
    assert.deepEqual(await info.json(), {models:[]})
    assert.equal((await call(body,{},item)).status,503)
  }
})
test("公开配置只包含模型列表", async () => {
  const response = await worker.fetch(new Request("https://workspace.example/api/config"),env)
  assert.deepEqual(await response.json(),{models:["one","two"]})
  assert.equal(response.headers.get("cache-control"),"no-store")
})
test("口令、站点、请求体和模型验证",async t => {
  const upstream=t.mock.method(globalThis,"fetch",async()=> { throw new Error("unexpected call") })
  assert.equal((await call(body,{"X-Workspace-Access":""})).status,401)
  assert.equal((await call(body,{origin:"https://elsewhere.example"})).status,403)
  assert.equal((await call(body,{"Content-Type":"text/plain"})).status,415)
  assert.equal((await call({...body,model:"unknown"})).status,400)
  assert.equal((await call({...body,messages:[]})).status,400)
  assert.equal((await call({...body,messages:[{role:"assistant",content:"?"}]})).status,400)
  assert.equal((await call({...body,other:"a".repeat(525000)})).status,413)
  assert.equal(upstream.mock.callCount(),0)
})
test("转发到受控上游，过滤额外字段与响应头，保留流式输出",async t => {
  let request
  t.mock.method(globalThis,"fetch",async (url,init) => {
    request = {url:String(url),init}
    return new Response("data: [DONE]\n\n",{headers:{"Content-Type":"text/event-stream","X-Private":"test"}})
  })
  const output = await call({...body,base:"https://extra.example",messages:[{...body.messages[0],extra:1}]})
  assert.equal(output.status,200)
  assert.equal(request.url,"https://model.example/v1/chat/completions")
  assert.deepEqual(JSON.parse(request.init.body),body)
  assert.equal(request.init.headers.Authorization,"Bearer "+env.AI_API_KEY)
  assert.equal(request.init.headers["X-Workspace-Access"],undefined)
  assert.equal(request.init.redirect,"manual")
  assert.equal(output.headers.get("X-Private"),null)
  assert.equal(await output.text(),"data: [DONE]\n\n")
})
test("接口异常不回传上游原始报文",async t => {
  t.mock.method(globalThis,"fetch",async()=>new Response("test-upstream-only",{status:401}))
  const output = await call()
  assert.equal(output.status,502)
  assert.doesNotMatch(await output.text(),/test-upstream-only/)
})
test("静态请求回落到 Pages 资源", async () => {
  const result = await worker.fetch(new Request("https://workspace.example/"), {ASSETS:{fetch:()=>new Response("ok")}})
  assert.equal(await result.text(),"ok")
})
