import { useMemo, useState } from "react"
import { Download, FileCode2, FileText, Trash2 } from "lucide-react"
import { formats, revise, sourceDocuments, validateDocument } from "./artifacts"
import type { Artifact, DocumentBody, Format } from "./artifacts"
import { download } from "./data"
import type { Chat, Message } from "./data"
import { Panel } from "./Panels"
import { Reply } from "./Thread"
import "./artifacts.css"

export function ArtifactPanel({chat, source, close, change}: {
  chat:Chat; source?:Message; close:()=>void; change:(items:Artifact[])=>void
}) {
  const items = chat.artifacts || []
  const options = useMemo(() => source ? sourceDocuments(source,chat.title) : [], [source,chat.title])
  const [selected, setSelected] = useState(source ? "" : items[0]?.id)
  const item = items.find(a => a.id === selected)
  const [part, setPart] = useState(0)
  const [version, setVersion] = useState((item?.versions.length || 1) - 1)
  const original = item ? item.versions[version] : options[part]
  const [draft, setDraft] = useState<DocumentBody>(original)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [saved, setSaved] = useState(false)
  const dirty = draft.title !== original.title || draft.content !== original.content || draft.format !== original.format
  const past = item && version < item.versions.length - 1
  const error = validateDocument(draft)
  const canLeave = () => !dirty || window.confirm("放弃本次未保存的修改？")
  function update(value:Partial<DocumentBody>) {
    setSaved(false)
    setDraft({...draft, ...value})
  }
  function select(next:Artifact, index = next.versions.length - 1) {
    setSelected(next.id)
    setVersion(index)
    setDraft(next.versions[index])
    setSaved(false)
    setEditing(false)
    setDeleting(false)
  }
  function save() {
    const next = revise(draft, item?.messageId || source!.id!, item)
    change([next, ...items.filter(entry => entry.id !== next.id)])
    select(next)
    setSaved(true)
  }
  function remove() {
    const rest = items.filter(entry => entry.id !== selected)
    change(rest)
    if (rest.length) select(rest[0])
    else close()
  }

  return <Panel title={item ? "对话工件" : "存为工件"} close={() => { if (canLeave()) close() }} drawer className="artifact-panel">
    {!item && options.length > 1 && <label className="asset-source">提取内容
      <select aria-label="提取内容" value={part} onChange={e => {
        if (!canLeave()) return
        const index = Number(e.target.value)
        setPart(index)
        setDraft(options[index])
      }}>
        {options.map((option,i) => <option key={i} value={i}>{option.label}</option>)}
      </select>
    </label>}
    {item && <div className="asset-picker">
      {draft.format === "md" ? <FileText/> : <FileCode2/>}
      <select value={selected} aria-label="选择工件" onChange={e => {
        if (canLeave()) select(items.find(a => a.id === e.target.value)!)
      }}>
        {items.map((a,i) => {
          const last = a.versions.at(-1)!
          return <option key={a.id} value={a.id}>{i + 1}. {last.title} · {formats[last.format]}</option>
        })}
      </select>
    </div>}
    <div className="asset-fields">
      <label>文件名称<input value={draft.title} maxLength={80} onChange={e => update({title:e.target.value})}/></label>
      <label>格式<select value={draft.format} onChange={e => update({format:e.target.value as Format})}>
        {Object.entries(formats).map(([key,name]) => <option value={key} key={key}>{name}</option>)}
      </select></label>
    </div>
    <div className="asset-switch">
      <div className="segmented">
        <button aria-pressed={!editing} onClick={() => setEditing(false)}>预览</button>
        <button aria-pressed={editing} onClick={() => setEditing(true)}>编辑内容</button>
      </div>
      {item && <select aria-label="历史版本" value={version} onChange={e => {
        if (canLeave()) select(item,Number(e.target.value))
      }}>
        {item.versions.map((v,i) => <option value={i} key={i}>
          版本 {i+1}{i === item.versions.length - 1 ? "（最新）" : ""} · {new Date(v.createdAt).toLocaleString("zh-CN")}
        </option>).reverse()}
      </select>}
    </div>
    {editing
      ? <textarea className="asset-editor" spellCheck={false} aria-label="工件内容" value={draft.content}
          onChange={e => update({content:e.target.value})} autoFocus/>
      : <section key={selected + "-" + version + "-" + part} aria-label="工件预览" className="asset-preview" tabIndex={0}>
          {draft.format === "md" ? <Reply text={draft.content}/> : <pre>{draft.content}</pre>}
        </section>}
    <p className={error ? "feedback" : "hint"} role="status">{error || (saved ? "已保存版本 " + (version+1) :
      past ? "正在查看历史版本，保存后将生成新版本。" :
      dirty ? "有尚未保存的修改。" : "工件仅保存在当前对话中。")}</p>
    {deleting ? <footer className="confirm">删除全部版本？
      <button onClick={() => setDeleting(false)}>取消</button>
      <button className="danger" onClick={remove}>确认删除</button>
    </footer> : <footer>
      {item && <button className="icon danger" title="删除工件" aria-label="删除工件" onClick={() => setDeleting(true)}><Trash2/></button>}
      <button className="quiet" disabled={!!error} onClick={() => download(draft.content,draft.title,draft.format)}><Download/>下载</button>
      <button className="primary" disabled={!!error || (!!item && !dirty && !past)} onClick={save}>
        {item ? "保存新版本" : "保存工件"}
      </button>
    </footer>}
  </Panel>
}
