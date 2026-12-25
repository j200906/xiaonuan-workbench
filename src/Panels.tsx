import { useLayoutEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { X } from "lucide-react"
import { validName } from "./skills.js"
import type { Shortcut } from "./data"

// The browser normally restores focus to the opener. A pin can recreate its
// row in another group, and moving or deleting can remove the row entirely.
export function showDialog(dialog:HTMLDialogElement, opener = document.activeElement) {
  const row = opener?.closest<HTMLElement>(".side-row")
  const list = row?.closest<HTMLElement>(".side-scroll")
  const index = list && row ? Array.from(list.querySelectorAll(".side-row")).indexOf(row) : -1
  dialog.showModal()
  dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus()
  return () => {
    dialog.close()
    if (!list || !row) return
    queueMicrotask(() => {
      if (!list.isConnected || document.activeElement !== document.body) return
      const rows = Array.from(list.querySelectorAll<HTMLElement>(".side-row"))
      const target = rows.find(item => item.dataset.id === row.dataset.id) ?? rows[Math.min(index,rows.length-1)]
      const button = target?.querySelector<HTMLElement>(".side-more") ??
        list.parentElement?.querySelector<HTMLElement>(".side-search input, .project-actions .primary")
      button?.focus()
    })
  }
}

export function Panel({title, children, close, drawer = false, className = ""}: {
  title: string; children: ReactNode; close: () => void; drawer?: boolean; className?:string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => showDialog(ref.current!), [])
  return <dialog ref={ref} className={(drawer ? "drawer " : "") + className} aria-label={title}
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === ref.current) close() }}>
    <div className="panel">
      <header><h2>{title}</h2><button className="icon" onClick={close} aria-label="关闭"><X/></button></header>
      {children}
    </div>
  </dialog>
}

export function ShortcutPanel({value, save, remove, close, custom}: {
  custom: Shortcut[];
  value?: Shortcut; save:(item:Shortcut)=>void; remove:()=>void; close:()=>void
}) {
  const [name, setName] = useState(value?.name || "")
  const [prompt, setPrompt] = useState(value?.prompt || "")
  const error = validName(name.trim(), custom, value?.id)
  return <Panel title={value ? "编辑自定义技能" : "添加自定义技能"} close={close}>
    <form onSubmit={e => {
      e.preventDefault()
      if (!error && name.trim() && prompt.trim()) save({ id: value?.id || crypto.randomUUID(), name: name.trim(), prompt })
    }}>
      <label>名称<input placeholder="例如 会议纪要" value={name} maxLength={8} onChange={e => setName(e.target.value)}/></label>
      {error && <p className="feedback">{error}</p>}
      <label>系统提示词<textarea placeholder="例如 将以下文字整理成会议纪要，提取负责人和截止时间。" value={prompt} rows={5} maxLength={3000} onChange={e => setPrompt(e.target.value)} /></label>
      <p className="hint">在输入框键入 / 调用。技能会作为系统提示词生效，随时可移除。</p>
      <footer>{value && <button className="quiet danger" type="button" onClick={remove}>删除技能</button>}
        <button className="primary" disabled={!!error || !name.trim() || !prompt.trim()}>保存技能</button></footer>
    </form>
  </Panel>
}
