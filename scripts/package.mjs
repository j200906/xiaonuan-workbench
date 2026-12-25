import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs"
import { join, relative } from "node:path"
import { zipSync, unzipSync } from "fflate"
import assert from "node:assert/strict"

function collect(base, roots) {
  const files = {}
  function add(path) {
    const name = relative(base, path).replaceAll("\\", "/")
    if (/(^|\/)(?:\.env.*|\.dev\.vars(?!\.example$).*|\.wrangler|node_modules|__pycache__|\.git|output)(?:\/|$)/.test(name) || /\.(?:db|sqlite\d*|pyc|log)$/i.test(name)) {
      throw new Error("压缩包不能包含 " + name)
    }
    files[name] = new Uint8Array(readFileSync(path))
  }
  for (const root of roots) {
    if (!root.endsWith("/")) add(join(base,root))
    else for (const entry of readdirSync(join(base,root), {recursive:true,withFileTypes:true})) {
      if (entry.isFile() && !entry.parentPath.includes("__pycache__")) add(join(entry.parentPath,entry.name))
    }
  }
  return files
}

function archive(filename,files) {
  const output = join("output", filename)
  writeFileSync(output, zipSync(files, {level:9}))
  const unpacked = unzipSync(readFileSync(output))
  assert.deepEqual(Object.keys(unpacked).sort(),Object.keys(files).sort())
  for (const name of Object.keys(files)) assert.deepEqual(unpacked[name],files[name])
  console.log(output + " · " + Object.keys(files).length + " 个文件，已解压校验")
}
mkdirSync("output", { recursive: true })
const site = collect("dist", ["index.html","_headers","_routes.json","_worker.js","island.svg","assets/","sql-js-license.txt"])
const html = new TextDecoder().decode(site["index.html"])
for (const [,path] of html.matchAll(/(?:href|src)="\/([^"]+)"/g)) assert.ok(site[path],path + " 未打包")
for (const path of Object.keys(site)) assert.doesNotMatch(path,/pyodide|\.py$|\.whl$|\.wasm$/i)
for (const path of Object.keys(site)) assert.ok(site[path].length < 25 * 1024 * 1024,path)
archive("cloudflare-pages.zip",site)
const source = collect(".",["public/","src/","tests/","scripts/","agent/xiaonuan_v6.py","agent/workspace.py",
  "agent/instant.js","agent/runtime.js","agent/worker.js","agent/licenses/","vite.config.mjs","LICENSES.md",
  "XIAONUAN.md","index.html","package.json","package-lock.json","tsconfig.json",".gitignore",".dev.vars.example","README.md","HANDOFF.md"])
archive("ai-workspace-source.zip",source)
