import test from "node:test"
import assert from "node:assert/strict"
import { endpoint, modelList, complete, readReply, contextFor, contextPlan } from "../src/api.js"

const messages = [{role:"user", content:"你好"}]
function eventResponse(body) {
  const bytes = new TextEncoder().encode(body)
  return new Response(new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 2) controller.enqueue(bytes.slice(i,i+2))
      controller.close()
    }
  }), {headers:{"Content-Type":"text/event-stream; charset=utf-8"}})
}
test("接受常用基址、完整地址和本机地址", () => {
  assert.equal(endpoint("https://example.org/v1/"),"https://example.org/v1/chat/completions")
  assert.equal(endpoint("https://example.org/chat/completions/"),"https://example.org/chat/completions")
  assert.equal(endpoint("http://127.0.0.1:1234"),"http://127.0.0.1:1234/chat/completions")
  assert.equal(endpoint("http://localhost:11434/v1"),"http://localhost:11434/v1/chat/completions")
  assert.deepEqual(modelList(" a，b ,a、c"),["a","b","c"])
})
test("拒绝非本机明文地址和带凭据的 URL", () => {
  for (const s of ["http://example.org", "https://example.org?a=b", "https://foo:bar@example.org/", "bad"]) {
    assert.throws(() => endpoint(s))
  }
})
test("UTF-8 跨块、心跳、空增量和没有结尾换行的 DONE", async () => {
  const events = [
    ":ping", "", 'data: {"choices":[{"delta":{"role":"assistant"}}]}', "",
    'data: {"choices":[{"delta":{"content":"你好"}}]}', "",
    'data: {"choices":[{"delta":{"content":"🌊"},"finish_reason":"stop"}],"usage":{"prompt_tokens":3,"completion_tokens":2,"total_tokens":5}}', "", "data: [DONE]"
  ]
  const seen = []
  let metadata
  assert.equal(await readReply(eventResponse(events.join("\r\n")), t => seen.push(t), value => { metadata = value }), "你好🌊")
  assert.deepEqual(seen, ["你好","你好🌊"])
  assert.deepEqual(metadata.usage,{promptTokens:3, completionTokens:2, totalTokens:5})
})
test("没有 DONE 但有结束标记的服务可以正常结束", async () => {
  const data = 'data: {"choices":[{"delta":{"content":"OK"},"finish_reason":"stop"}]}\n\n'
  assert.equal(await readReply(eventResponse(data), () => {}), "OK")
})
test("异常中断及空回复能给出提示", async () => {
  await assert.rejects(readReply(eventResponse('data: {"choices":[{"delta":{"content":"半句"}}]}\n\n'),()=>{}), /中断/)
  await assert.rejects(readReply(eventResponse("data: [DONE]"),()=>{}), /有效回复/)
  await assert.rejects(readReply(eventResponse("data: error"),()=>{}), /格式/)
  await assert.rejects(readReply(Response.json({}),()=>{}), /有效回复/)
})
test("只向个人服务发密钥，站点服务另用口令，支持 JSON 非流式回复", async t => {
  const requests = []
  t.mock.method(globalThis, "fetch", async (url, init) => {
    requests.push([url,init])
    return Response.json({choices:[{message:{content:"完整回复"}}], usage:{prompt_tokens:12, completion_tokens:8, total_tokens:20}})
  })
  let metadata
  for (const mode of ["direct","site"]) {
    assert.equal(await complete({mode,base:"https://local.example/v1",model:"demo",secret:"test",stream:false},messages,
      new AbortController().signal,()=>{}, value => { metadata = value }),"完整回复")
  }
  assert.deepEqual(metadata.usage,{promptTokens:12, completionTokens:8, totalTokens:20})
  const [[url,direct],[route,site]] = requests
  assert.equal(url, "https://local.example/v1/chat/completions")
  assert.equal(direct.redirect,"error")
  assert.equal(direct.headers.Authorization, "Bearer test")
  assert.equal(direct.headers["X-Workspace-Access"],undefined)
  assert.equal(route,"/api/chat")
  assert.equal(site.headers.Authorization,undefined)
  assert.equal(site.headers["X-Workspace-Access"],"test")
  assert.equal(JSON.parse(site.body).stream,false)
})
test("提示词、历史记录、文件合并和长度限制", () => {
  const input = contextFor([...messages,{role:"assistant",content:"ok",model:"m"},
    {role:"user", content:"看附件",file:{name:"题目.txt",text:"原文"}}],"简明",true)
  assert.equal(input.length,4)
  assert.match(input[0].content,/简明/)
  assert.match(input.at(-1).content,/原文/)
  assert.deepEqual(input[2],{role:"assistant",content:"ok"})
  assert.throws(() => contextFor([{role:"user",content:"长".repeat(60001)}],"",false),/过长/)
  assert.equal(contextFor(Array(90).fill(messages[0]),"",false).length,61)
})
test("多个附件会按顺序合并进当前消息上下文", () => {
  const input = contextFor([{
    role:"user", content:"请整理", attachments:[
      {name:"a.md",text:"第一份"}, {name:"b.txt",text:"第二份"}
    ]
  }], "", false)
  assert.match(input[0].content, /--- 附件 a\.md ---[\s\S]*第一份[\s\S]*--- 附件 b\.txt ---[\s\S]*第二份/)
})
test("固定消息会保留，排除消息不会进入上下文", () => {
  const input = contextFor([
    {role:"user", content:"早期结论", context:"pinned"},
    {role:"assistant", content:"不需要这条", context:"excluded"},
    {role:"user", content:"当前问题"}
  ], "", false)
  assert.deepEqual(input.map(item => item.content), ["早期结论", "当前问题"])
})
test("固定和字符预算同时生效，始终给最新问题留出位置", () => {
  const pins = Array.from({length:65},(_,i) => ({role:"user", context:"pinned", content:"固定"+i}))
  const latest = {role:"user",content:"这一轮"}
  const crowded = contextPlan([...pins,latest],"",false,true)
  assert.equal(crowded.pinned,60)
  assert.equal(crowded.input.at(-1).content,"这一轮")
  assert.equal(crowded.summary,"")
  const plan = contextPlan([pins[1],{role:"user",content:"甲".repeat(50000)},
    {role:"user",content:"乙".repeat(50000)},latest],"规则",false)
  assert.deepEqual(plan.input.map(m => m.content.slice(0,3)),["规则","固定1","乙乙乙","这一轮"])
  assert.equal(plan.characters,50008)
})

test("排除附件和消息时，正文、文件名和本机摘录均不泄漏被排除内容", () => {
  const history = Array.from({length:75},(_,i) => ({role:"user",content:"问题"+i+"。第二句"}))
  history[8].context = "excluded"
  history[9].attachments = [{name:"旧文件",text:"不应摘录"}]
  const files = [{name:"A.txt",text:"可见"},{name:"保密.txt",text:"隐私",excluded:true}]
  const input = [...history,{role:"user",content:"当前问题",attachments:files}]
  const plan = contextPlan(input,"系统",false,true)
  assert.equal(plan.input.length,62)
  assert.equal(plan.input[0].role,"system")
  assert.equal(plan.input[1].role,"user")
  assert.match(plan.summary,/问题9。/)
  assert.doesNotMatch(plan.summary,/第二句|问题8。|旧文件|不应摘录/)
  assert.deepEqual(plan.files,["A.txt"])
  assert.doesNotMatch(JSON.stringify(plan.input),/隐私|保密/)
  assert.equal(contextPlan(input,"",false).summary,"")
  assert.deepEqual(contextFor(input,"系统",false,true),plan.input)
})

test("固定的助手回复在较长对话中保留原问题和顺序", () => {
  const plan = contextPlan([{role:"user",content:"背景"},{role:"assistant",content:"结论",context:"pinned"},
    ...Array.from({length:80},(_,i) => ({role:"user",content:String(i)}))],"",false)
  assert.deepEqual(plan.input.slice(0,2).map(m => m.content),["背景","结论"])
  assert.equal(plan.input.at(-1).content,"79")
})
