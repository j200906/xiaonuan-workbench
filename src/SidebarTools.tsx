import { useLayoutEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { Ellipsis, Upload } from "lucide-react"
import { Panel, showDialog } from "./Panels"
import { parseBackup, type Backup } from "./backup"

export function More({label, children}: {label:string; children:ReactNode}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => {
    if (!open) return
    const el = dialog.current!
    const button = trigger.current!
    function position() {
      const box = button.getBoundingClientRect()
      el.style.left = Math.max(8, Math.min(box.right - el.offsetWidth, innerWidth - el.offsetWidth - 8)) + "px"
      const top = box.bottom + el.offsetHeight + 12 < innerHeight ? box.bottom + 4 : box.top - el.offsetHeight - 4
      el.style.top = Math.max(8, Math.min(top,innerHeight - el.offsetHeight - 8)) + "px"
    }
    const dismiss = showDialog(el,button)
    position()
    window.addEventListener("resize", position)
    return () => {
      window.removeEventListener("resize", position)
      dismiss()
      if (button.isConnected) button.focus({preventScroll:true})
    }
  },[open])
  return <>
    <button ref={trigger} className="icon side-more" aria-haspopup="dialog" aria-label={label}
      aria-expanded={open} title="更多操作" onClick={() => setOpen(true)}><Ellipsis/></button>
    {open && <dialog ref={dialog} className="side-options" aria-label={label}
      onCancel={e => {e.preventDefault(); e.stopPropagation(); setOpen(false)}}
      onClick={e => {
        if (e.target === e.currentTarget || (e.target as Element).closest("button")) setOpen(false)
      }}>
      <div>{children}</div>
    </dialog>}
  </>
}

export function ImportButton({kind,restore,disabled}:{
  kind:Backup["kind"]; restore:(value:Backup)=>void; disabled:boolean
}) {
  const file = useRef<HTMLInputElement>(null)
  const [incoming,setIncoming] = useState<Backup>()
  const [error,setError] = useState("")
  const [reading,setReading] = useState(false)
  const project = kind === "project"
  const label = project ? "导入项目" : "恢复备份"
  return <>
    <button className={project ? "quiet" : "data-action"} disabled={disabled || reading}
      onClick={() => file.current?.click()}><Upload/>{reading ? "正在读取…" : label}</button>
    <input hidden type="file" ref={file} aria-label={label + "文件"} accept=".json,application/json" onChange={async e => {
      const chosen = e.target.files?.[0]
      e.target.value = ""
      if (!chosen) return
      setReading(true)
      setError("")
      try {
        const result = parseBackup(await chosen.text())
        if (result.kind !== kind) {
          setError(project ? "这是完整备份，请到个人设置的数据管理中恢复。" : "这是单个项目，请到项目管理中导入。")
        } else setIncoming(result)
      } catch {
        setError("无法读取这份备份，请检查 JSON 文件是否正确、完整。")
      } finally { setReading(false) }
    }}/>
    {error && <p role="alert" className="feedback">{error}</p>}
    {incoming && <Panel title={project ? label : "恢复本机备份"} close={() => setIncoming(undefined)}>
      <p className="import-note">{project
        ? `将新增项目“${incoming.workspaces[0].name}”和 ${incoming.chats.length} 个对话。同名项目会自动添加副本标记。`
        : `将用备份里的 ${incoming.workspaces.length} 个项目、${incoming.chats.length} 个对话和 ${incoming.shortcuts.length} 个自定义技能，替换本机现有记录及其工件。`}</p>
      <p className="hint">{project ? "现有对话和自定义技能都会保留。" : "此操作无法撤销。建议先导出本机备份。小暖的独立记忆库不受影响。"}</p>
      <footer>
        <button className="quiet" onClick={() => setIncoming(undefined)}>取消</button>
        <button className="primary" disabled={disabled} onClick={() => restore(incoming)}>{project ? "确认导入" : "确认替换"}</button>
      </footer>
    </Panel>}
  </>
}

export function Confirm({title, accept, children, cancel, submit}:{
  title:string; accept:string; children:ReactNode; cancel:()=>void; submit:()=>void
}) {
  return <Panel title={title} close={cancel}>
    <p className="import-note">{children}</p>
    <footer>
      <button className="quiet" onClick={cancel}>取消</button>
      <button className="side-delete" onClick={() => {cancel(); submit()}}>{accept}</button>
    </footer>
  </Panel>
}
