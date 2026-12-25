import test from "node:test"
import assert from "node:assert/strict"
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare"
import { resolve } from "node:path"

test("使用 Cloudflare 运行时请求模拟上游，拒绝跟随重定向", async t => {
  let calls = 0
  const bindings = {
    AI_BASE_URL:"https://models.example/v1",
    AI_MODELS:"test-model",
    AI_API_KEY: crypto.randomUUID(),
    ACCESS_PASSWORD: crypto.randomUUID()
  }
  const mf = new Miniflare(convertV4MiniflareOptions({ workers: [{
    name:"api-test", modules:true, scriptPath:resolve("public/_worker.js"),
    compatibilityDate:"2026-06-01", bindings,
    outboundService: async req => {
      calls++
      assert.equal(req.url,"https://models.example/v1/chat/completions")
      assert.equal(req.headers.get("Authorization"), "Bearer " + bindings.AI_API_KEY)
      if (calls > 1) return new Response(null,{status:307, headers:{Location:"https://other.example/"}})
      return Response.json({choices:[{message:{content:"收到"}}]})
    }
  }]}))
  t.after(() => mf.dispose())
  function post() {
    return mf.dispatchFetch("https://site.example/api/chat",{
      method:"POST",
      headers:{"Content-Type":"application/json", "X-Workspace-Access":bindings.ACCESS_PASSWORD},
      body:JSON.stringify({model:"test-model",messages:[{role:"user",content:"你好"}]})
    })
  }
  const ok=await post()
  assert.equal(ok.status,200)
  assert.equal((await ok.json()).choices[0].message.content,"收到")
  const blocked=await post()
  assert.equal(blocked.status,502)
  assert.match((await blocked.json()).error,/重定向/)
  assert.equal(calls,2)
})
