// Keep synchronous imports and WebAssembly compilation off the message/IDB worker.
const root = new URL("./", self.location.href).href
async function bootstrap() {
  importScripts(root + "pyodide.js")
  const py = await loadPyodide({indexURL: root, packageBaseUrl:root, packages:["sqlite3", "ssl"]})
  for (const name of ["xiaonuan_v6.py", "workspace.py"]) {
    const response = await fetch(root + name, {redirect:"error", credentials:"omit"})
    if (!response.ok) throw new Error("missing engine")
    py.FS.writeFile(name, new Uint8Array(await response.arrayBuffer()))
  }
  return py.runPython("from workspace import handle\nhandle")
}


bootstrap().then(handle => {
  self.onmessage = ({data:{id,req,image}}) => {
    try {
      const tuple = handle(JSON.stringify(req), image || null)
      try {
        const [raw, bytes] = tuple.toJs({create_proxies:false})
        const next = bytes?.slice()
        self.postMessage({id,data:JSON.parse(raw),next},next ? [next.buffer] : [])
      } finally { tuple.destroy() }
    } catch {
      self.postMessage({id,error:"小暖未能读取本机数据，本次操作没有保存。"})
    }
  }
  self.postMessage({ready:true})
},() => self.postMessage({ready:false}))
