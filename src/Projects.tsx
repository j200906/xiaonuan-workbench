import { useMemo, useState } from "react"
import { Download, Folder, Pencil, Plus, SquarePen, Trash2 } from "lucide-react"
import { exportBackup, projectBackup, type Backup } from "./backup"
import type { Chat, Workspace } from "./data"
import { Confirm, ImportButton, More } from "./SidebarTools"
import { Panel } from "./Panels"

type Props = {
  workspaces:Workspace[]; chats:Chat[]
  workspacesChange:(items:Workspace[])=>void; removeProject:(id:string)=>void
  browse:(id:string)=>void; create:(id:string)=>void
  restore:(value:Backup)=>void; busy:boolean
}

export function Projects({workspaces,chats,workspacesChange,removeProject,browse,create,restore,busy}:Props) {
  const [editing,setEditing] = useState<Workspace | "new">()
  const [deleting,setDeleting] = useState<Workspace>()
  const [error,setError] = useState("")
  const counts = useMemo(() => {
    const counts = new Map<string,{active:number; archived:number}>()
    for (const chat of chats) {
      if (!chat.projectId) continue
      const count = counts.get(chat.projectId) || {active:0,archived:0}
      count[chat.archived ? "archived" : "active"]++
      counts.set(chat.projectId,count)
    }
    return counts
  },[chats])
  function cancel() { setEditing(undefined); setError("") }
  const original = editing === "new" ? undefined : editing
  const count = deleting && counts.get(deleting.id)
  return <>
    <div className="project-actions">
      <button className="primary" onClick={() => setEditing("new")}><Plus/>新建项目</button>
      <ImportButton kind="project" restore={restore} disabled={busy}/>
    </div>
    <div className="side-scroll projects">
      {!workspaces.length && <div className="side-empty"><Folder/><strong>暂无项目</strong>
        <p>把同一主题的对话放进项目，统一设置回复规则。</p></div>}
      {workspaces.map(item => {
        const stats = counts.get(item.id)
        return <article className="side-row" key={item.id} data-id={item.id}>
          <button className="project-link" title={item.name} onClick={() => browse(item.id)}>
            <Folder/><span><span>{item.name}</span><small>{stats?.active || 0} 条对话{!!stats?.archived && "，另有 "+stats.archived+" 条归档"}</small></span>
          </button>
          <More label={"管理项目 "+item.name}>
            <button onClick={() => create(item.id)}><SquarePen/>在项目中新建对话</button>
            <button onClick={() => setEditing(item)}><Pencil/>编辑名称和规则</button>
            <button aria-label={"导出项目 "+item.name} onClick={() => exportBackup(projectBackup(chats,item))}><Download/>导出项目</button>
            <button className="danger" onClick={() => setDeleting(item)}><Trash2/>删除项目</button>
          </More>
        </article>
      })}
    </div>
    {editing && <Panel title={original ? "编辑项目" : "新建项目"} close={cancel}>
      <form onSubmit={e => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const name = String(data.get("name") || "").trim()
        const instruction = String(data.get("instruction") || "").trim() || undefined
        if (!name) {setError("请输入项目名称。"); return}
        if (workspaces.some(w => w.id !== original?.id && w.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
          setError("已经有同名项目了。")
          return
        }
        const now = Date.now()
        const item = {...(original || {id:crypto.randomUUID(),createdAt:now}),name,instruction,updated:now}
        workspacesChange(original ? workspaces.map(w => w.id === original.id ? item : w) : [...workspaces,item])
        cancel()
        if (!original) browse(item.id)
      }}>
        <label>项目名称<input data-autofocus name="name" required maxLength={40} defaultValue={original?.name} placeholder="项目名称" onChange={() => setError("")}/></label>
        {error && <p role="alert" className="feedback">{error}</p>}
        <label>项目规则<textarea name="instruction" rows={5} maxLength={4000} defaultValue={original?.instruction} placeholder="可选，适用于此项目内的对话"/></label>
        <footer><button type="button" className="quiet" onClick={cancel}>取消</button>
          <button className="primary">{original ? "保存项目" : "创建项目"}</button></footer>
      </form>
    </Panel>}
    {deleting && <Confirm title="删除项目" accept="删除" cancel={() => setDeleting(undefined)} submit={() => removeProject(deleting.id)}>
      删除“{deleting.name}”？{(count?.active || 0)+(count?.archived || 0)} 条对话将移到未归类，已归档的对话仍会保留归档状态。
    </Confirm>}
  </>
}
