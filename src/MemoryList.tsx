import { useState } from "react"
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react"
import type { AgentAction, AgentState } from "./agent"

const pageSize=6
const sourceOf=(item:AgentState["memories"][number])=>
  item.source?.startsWith("对话")?"对话":item.source?.startsWith("手动")?"手动":item.source || "旧版记忆"

export function MemoryList({state,refs,busy,apply,manage,scroll}:{
  state:AgentState; refs?:string[]; busy:boolean
  apply:(action:AgentAction,message:string)=>Promise<boolean>
  manage:()=>void; scroll:()=>void
}) {
  const [editor,setEditor] = useState<{id?:string; text:string}>()
  const [confirm,setConfirm] = useState<string>()
  const [query,setQuery] = useState("")
  const [source,setSource] = useState("")
  const [index,setIndex] = useState(0)
  const all=state.memories
  const sources=[...new Set(all.map(sourceOf))]
  const key=query.trim().toLowerCase()
  const filtered=refs ? all.filter(m=>refs.includes(m.id)) :
    all.filter(m=>(!source || sourceOf(m)===source) && m.text.toLowerCase().includes(key))
  const pages=Math.max(1,Math.ceil(filtered.length/pageSize))
  const current=Math.min(index,pages-1)
  const shown=refs?filtered:filtered.slice(current*pageSize,(current+1)*pageSize)
  function reset() {setEditor(undefined);setConfirm(undefined)}
  function move(next:number) { reset();setIndex(next);scroll() }
  function ask(id:string) { reset();setConfirm(id) }
  async function save(action:AgentAction,message:string) {
    if (!await apply(action,message)) return
    reset()
    if (action.type==="add" || action.type==="edit") {setQuery("");setSource("");move(0)}
  }
  const form = editor && <form className="warm-editor" onSubmit={e => {
    e.preventDefault()
    const text = editor.text.trim()
    if (text) void save(editor.id ? {type:"edit",id:editor.id,text} : {type:"add",text},
      editor.id ? "已更正记忆，后续对话会使用新内容。" : "已添加记忆。")
  }}>
    <textarea autoFocus aria-label="记忆内容" rows={3} placeholder="写下希望小暖记住的事" maxLength={500}
      value={editor.text} onChange={e => setEditor({...editor,text:e.target.value})} disabled={busy}/>
    <div className="warm-actions"><small>{editor.text.length} / 500</small>
      <button type="button" onClick={reset}>取消</button>
      <button className="warm-save" disabled={busy || !editor.text.trim()}>保存</button></div>
  </form>
  return <div className="warm-page">
    <p className="warm-explain">{refs ? "只显示这次回复参考过且仍有效的记忆。更正或忘记不会改写原回复。" :
      "所有小暖对话共用本机记忆。更正或忘记后，后续请求不再自动附带之前的聊天记录。"}</p>
    {refs && refs.length>shown.length && <p className="warm-explain">{refs.length-shown.length} 条记忆已更正、移除或在其他设备上。</p>}
    {!refs && <>
      <div className="memory-filters">
        <input aria-label="搜索记忆" className="warm-search" type="search" value={query} placeholder="搜索记忆"
          onChange={e=>{reset();setQuery(e.target.value);setIndex(0)}}/>
        <select aria-label="记忆来源" value={source} onChange={e=>{reset();setSource(e.target.value);setIndex(0)}}>
          <option value="">全部来源</option>
          {[...new Set([...sources,...(source?[source]:[])])].map(s=><option key={s}>{s}</option>)}
        </select>
      </div>
      {editor && !editor.id ? form : <button className="warm-new" disabled={busy} onClick={()=>{reset();setEditor({text:""})}}><Plus/>添加记忆</button>}
      <small className="warm-explain" role="status">{filtered.length ? "共 "+filtered.length+" 条记忆" :
        key || source ? "未找到相关记忆。" : "还没有保存的记忆。"}</small>
    </>}
    {shown.map((m,i) => <div key={m.id} className="warm-memory">
      {editor?.id === m.id ? form : <><p>{m.text}</p>
        {confirm === m.id ? <div className="warm-confirm"><p>忘记这条记忆？小暖将不再引用它，原对话、旧版本和备份仍可能保留原文。</p>
          <div className="warm-actions"><button onClick={reset}>取消</button>
            <button className="danger" disabled={busy} onClick={() => save({type:"forget",id:m.id},"已忘记这条记忆。")}>确认忘记</button></div></div> :
          <div className="warm-actions"><small>{m.source || "旧版记忆"} · {m.updated.slice(0,10)}</small>
            <button className="icon" aria-label={"编辑第"+(i+1)+"条记忆"} title="编辑" disabled={busy}
              onClick={() => {reset(); setEditor({id:m.id,text:m.text})}}><Pencil/></button>
            <button className="icon" aria-label={"忘记第"+(i+1)+"条记忆"} title="忘记" disabled={busy}
              onClick={() => ask(m.id)}><Trash2/></button></div>}</>}
    </div>)}
    {refs && <button className="warm-new" onClick={manage}>管理全部记忆<ChevronRight/></button>}
    {!refs && pages>1 && <nav className="memory-pages" aria-label="记忆分页">
      <button disabled={!current || busy} onClick={()=>move(current-1)}><ChevronLeft/>上一页</button>
      <span>{current+1} / {pages}</span>
      <button disabled={current===pages-1 || busy} onClick={()=>move(current+1)}>下一页<ChevronRight/></button>
    </nav>}
  </div>
}
