import { execFile } from "node:child_process"
import { readFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { promisify } from "node:util"
import { preview } from "vite"

const run = promisify(execFile)
const live = process.argv[2] === "--live"
const session = "workspace-" + process.pid
const output = "output/playwright"
mkdirSync(output, {recursive:true})

function chromiumPath() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  if (process.platform !== "win32" || !process.env.LOCALAPPDATA) return
  const root = join(process.env.LOCALAPPDATA,"ms-playwright")
  if (!existsSync(root)) return
  for (const name of readdirSync(root).filter(n => /^chromium-\d+$/.test(n)).sort().reverse()) {
    for (const dir of ["chrome-win64","chrome-win"]) {
      const file = join(root,name,dir,"chrome.exe")
      if (existsSync(file)) return file
    }
  }
}

async function cli(...args) {
  const result = await run(process.execPath,[process.env.npm_execpath,"exec","--yes","--package","@playwright/cli",
    "--","playwright-cli","-s="+session,...args],{timeout:live ? 210000 : 90000,windowsHide:true})
    .catch(error => {throw Error(error.stdout || error.stderr || error.message)})
  if (result.stdout.includes("### Error")) throw Error(result.stdout)
  return result.stdout
}

const security = readFileSync("dist/_headers","utf8").split(/\r?\n\//)[0].split(/\r?\n/).slice(1)
const headers = Object.fromEntries(security.filter(s => s.includes(": ")).map(line => {
  const pos = line.indexOf(": ")
  return [line.slice(0,pos).trim(),line.slice(pos+2)]
}))
const server = live ? null : await preview({preview:{host:"127.0.0.1",port:0,open:false,headers}})
try {
  const executablePath = chromiumPath()
  const args = []
  if (executablePath) {
    const config = output + "/browser.json"
    writeFileSync(config, JSON.stringify({browser:{browserName:"chromium", launchOptions:{executablePath,headless:true}}}))
    args.push("--config="+config)
  }
  await cli("open",live ? "about:blank" : "http://127.0.0.1:"+server.httpServer.address().port+"/",...args)
  const files = live ? ["home.browser.cjs","xiaonuan.live.cjs"] :
    readdirSync("tests").filter(file => file.endsWith(".browser.cjs") && file.includes(process.argv[2] || ""))
  if (!files.length) throw Error("没有匹配的浏览器测试")
  for (const file of files) {
    let path="tests/"+file
    if (file==="xiaonuan-legacy.browser.cjs") {
      const {legacyFixture}=await import("../tests/legacy-fixture.js")
      const script=readFileSync(path,"utf8").replace("__LEGACY_SQLITE__",await legacyFixture())
      path=output+"/legacy-fixture.cjs"
      writeFileSync(path,script)
    }
    const result = await cli("run-code","--filename="+path)
    if (!result.includes("### Result")) throw Error(file + "\n" + result)
    console.log(file,result.split("### Result")[1].split("###")[0].trim())
  }
} finally {
  await cli("close").catch(error => console.warn(error.message))
  await server?.close()
}
