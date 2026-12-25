import {readFileSync,readdirSync} from "node:fs"
import {relative,join} from "node:path"
import {createHash} from "node:crypto"
const root = new URL(process.argv[2] || "https://ai-workspace-dg7.pages.dev/")
if (!/^https:\/\/(?:[0-9a-f]{8}\.)?ai-workspace-dg7\.pages\.dev\/$/.test(root.href)) throw Error("Unexpected target")
const hash = b=>createHash("sha256").update(b).digest("hex")
const paths = readdirSync('dist',{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>relative('dist',join(e.parentPath,e.name)).replaceAll("\\","/")).filter(p=>!p.startsWith("_"))
let ok = 0
const errors = []
async function verify(p){
 const target = new URL(p==="index.html"?"":p,root)
 const bytes = readFileSync("dist/"+p)
 for(let i=0;i<3;i++){
  try{
    const r=await fetch(target,{redirect:"error",signal:AbortSignal.timeout(45000),headers:{"Cache-Control":"no-cache"}})
    const result=Buffer.from(await r.arrayBuffer())
    if (!r.ok || hash(bytes)!==hash(result)) throw Error("status="+r.status+" size="+result.length+" expected="+bytes.length)
    if (p==="index.html" && !r.headers.get("content-security-policy")?.includes("script-src 'self'")) throw Error("missing CSP")
    ++ok;return
  }catch(err){if(i===2)errors.push([p,err.message]);else await new Promise(r=>setTimeout(r,1200))}
 }
}
const response = await fetch(new URL("api/config",root),{redirect:"error",signal:AbortSignal.timeout(30000)})
const config = await response.json()
if (!response.ok || !Array.isArray(config.models)) throw Error("工作台模型配置接口响应异常")
for(let i=0;i<paths.length;i+=6)await Promise.all(paths.slice(i,i+6).map(verify))
console.log(JSON.stringify({origin:root.origin,match:ok,total:paths.length,publicModels:config.models?.length,errors}))
if (errors.length)process.exitCode=1
