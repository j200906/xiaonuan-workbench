import { useMemo, useRef, useState, type Ref } from "react"
import { Archive, ArchiveRestore, ChevronDown, Download, Folder, FolderInput, History, Pencil, Pin, PinOff, Search, Trash2, X } from "lucide-react"
import { exportChat, type Chat, type Workspace } from "./data"
import { Panel } from "./Panels"
import { Sun } from "./Sun"
import { Confirm, More } from "./SidebarTools"

export type Filter = {query:string; project:string; warm?:boolean}
export const emptyFilter:Filter = {query:"", project:""}
type Props = {
  chats:Chat[]; workspaces:Workspace[]; archived:boolean; current?:string
  filter:Filter; update:(next:Filter)=>void; switchList:(next:Filter)=>void
  open:(id:string)=>void; change:(chats:Chat[])=>void; listRef:Ref<HTMLDivElement>
}

// Keep one short piece of evidence for matches outside the visible title.
function match(chat:Chat, key:string) {
  if (!key || chat.title.toLocaleLowerCase().includes(key)) return ""
  function excerpt(text:string) {
    const i = text.toLocaleLowerCase().indexOf(key)
    if (i < 0) return
    const start = Math.max(0,i-6)
    return (start ? "…" : "") + text.slice(start,i+key.length+32).replace(/\s+/g," ")
  }
  for (const tag of chat.tags || []) if (excerpt(tag)) return "#" + tag
  for (const asset of chat.artifacts || []) {
    const hit = excerpt(asset.versions.at(-1)?.title || "")
    if (hit) return "工件 · " + hit
  }
  for (let i=chat.messages.length-1; i>=0; --i) {
    const message = chat.messages[i]
    const hit = excerpt(message.content)
    if (hit) return hit
    for (const file of message.attachments || (message.file ? [message.file] : [])) {
      const name = excerpt(file.name)
      if (name) return "附件 · " + name
    }
  }
}

function tagList(value:string) {
  return [...new Set(value.split(/[,，、\s]+/).map(tag => tag.trim().slice(0,18)).filter(Boolean))].slice(0,6)
}

function groupName(chat:Chat, today:Date) {
  if (chat.pinned) return "置顶"
  if (chat.updated >= today.getTime()) return "今天"
  const day = (delta:number) => new Date(today.getFullYear(),today.getMonth(),today.getDate()-delta).getTime()
  return chat.updated >= day(1) ? "昨天" : chat.updated >= day(6) ? "近七天" : "更早"
}

export function ConversationList({chats,workspaces,archived,current,filter,update,switchList,open,change,listRef}:Props) {
  const [action,setAction] = useState<{id:string; mode:"edit"|"move"|"delete"}>()
  const search = useRef<HTMLInputElement>(null)
  const projectNames = useMemo(() => new Map(workspaces.map(p => [p.id,p.name])),[workspaces])
  const {query, project} = filter
  const key = query.trim().toLocaleLowerCase()
  const selected = chats.find(item => item.id === action?.id)
  const {rows,other} = useMemo(() => {
    const rows:{chat:Chat; detail:string}[] = []
    let other = 0
    for (const chat of chats) {
      if (filter.warm && chat.agent!=="xiaonuan") continue
      if (project && (project === "unfiled" ? !!chat.projectId : "p:" + chat.projectId !== project || !chat.projectId)) continue
      if (!!chat.archived !== archived && !key && !project && !filter.warm) continue
      const detail = match(chat,key)
      if (detail == null) continue
      if (!!chat.archived === archived) rows.push({chat,detail})
      else other++
    }
    rows.sort((a,b) => Number(!!b.chat.pinned)-Number(!!a.chat.pinned) || b.chat.updated-a.chat.updated)
    return {rows,other}
  },[chats,project,key,archived,filter.warm])
  const today = new Date()
  today.setHours(0,0,0,0)
  const groups = new Map<string,typeof rows>()
  for (const row of rows) {
    const group = groupName(row.chat,today)
    if (!groups.has(group)) groups.set(group,[])
    groups.get(group)!.push(row)
  }
  function modify(item:Chat, patch:Partial<Chat>) {
    change(chats.map(c => c.id === item.id ? {...c,...patch} : c))
  }
  function cancel() { setAction(undefined) }
  return <>
    <div className="side-filters">
      <div className="side-search">
        <Search/>
        <input type="search" aria-label="搜索对话" placeholder="搜索对话、标签或文件" ref={search} value={query}
          onChange={e => update({...filter, query:e.target.value})}
          onKeyDown={e => {
            if (e.key === "Escape" && query && !e.nativeEvent.isComposing) {e.preventDefault(); e.stopPropagation(); update({...filter,query:""})}
          }}/>
        {query && <button aria-label="清除搜索" onClick={() => {update({...filter,query:""}); search.current?.focus()}}><X/></button>}
      </div>
      <div className="scope-row">
        <div className="side-scope"><Folder/><span>{project === "unfiled" ? "未归类" : projectNames.get(project.slice(2)) || "全部项目"}</span><ChevronDown/>
          <select value={project} aria-label="筛选项目" onChange={e => update({...filter,project:e.target.value})}>
            <option value="">全部项目</option><option value="unfiled">未归类</option>
            {workspaces.map(p => <option key={p.id} value={"p:"+p.id}>{p.name}</option>)}
          </select>
        </div>
        {(filter.warm || chats.some(chat => chat.agent === "xiaonuan")) &&
          <button className="only-warm" aria-pressed={!!filter.warm} aria-label="只看小暖对话" title="只看小暖对话"
            onClick={()=>update({...filter,warm:!filter.warm})}><Sun size={16}/>小暖</button>}
        <span role="status">{rows.length} 条</span>
      </div>
    </div>
    <div className="history side-scroll" ref={listRef}>
      {!rows.length && <div className="side-empty">
        {archived ? <Archive/> : <History/>}
        <strong>{key ? "没有匹配的对话" : archived ? "暂无归档对话" : "暂无对话"}</strong>
        {key || project || filter.warm ? <button onClick={() => update(emptyFilter)}>清除筛选</button>
          : <p>{archived ? "归档的对话会移到这里" : "发送第一条消息后，对话会保存在本机"}</p>}
      </div>}
      {[...groups].map(([group,items]) => <section key={group} aria-label={group}>
        <h3>{group}</h3>
        {items.map(({chat,detail}) => {
          const title = (chat.agent ? "小暖 · " : "") + chat.title
          const date = new Date(chat.updated)
          const meta = detail || [!project && projectNames.get(chat.projectId || ""),...(chat.tags || []).map(t => "#"+t)].filter(Boolean).join("  ")
          return <article key={chat.id} className="side-row" data-id={chat.id} data-current={chat.id === current}>
            <button className="open-chat" aria-current={chat.id === current ? "true" : undefined}
              aria-label={title} title={title} onClick={() => open(chat.id)}>
              <span className="side-mainline">
                {chat.agent && <Sun size={17}/>}
                <span>{title}</span>
                <time title={date.toLocaleString("zh-CN")}>{date >= today ? date.toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"}) : (date.getMonth()+1)+"/"+date.getDate()}</time>
              </span>
              {meta && <small>{meta}</small>}
            </button>
            <More label={"更多操作 "+title}>
              <button onClick={() => modify(chat,{pinned:!chat.pinned})}>{chat.pinned ? <PinOff/> : <Pin/>}{chat.pinned ? "取消置顶" : "置顶对话"}</button>
              <button onClick={() => setAction({id:chat.id,mode:"edit"})}><Pencil/>重命名和编辑标签</button>
              <button onClick={() => setAction({id:chat.id,mode:"move"})}><FolderInput/>移动到项目</button>
              <button onClick={() => modify(chat,{archived:!chat.archived})}>{archived ? <ArchiveRestore/> : <Archive/>}{archived ? "取消归档" : "归档对话"}</button>
              <button onClick={() => exportChat(chat)}><Download/>导出 Markdown</button>
              <button className="danger" onClick={() => setAction({id:chat.id,mode:"delete"})}><Trash2/>删除对话</button>
            </More>
          </article>
        })}
      </section>)}
      {other > 0 && <button className="other-matches" onClick={() => switchList(filter)}>
        {archived ? "历史对话" : "已归档"}中还有 {other} 条，点击查看
      </button>}
    </div>
    {selected && action && (action.mode === "delete"
      ? <Confirm title="删除对话" accept="删除" cancel={cancel} submit={() => change(chats.filter(c => c.id !== selected.id))}>
          删除“{selected.title}”{selected.artifacts?.length ? "及其全部工件" : ""}？{selected.agent && "小暖的记忆和约定会保留。"}
        </Confirm>
      : <Panel title={action.mode === "edit" ? "编辑对话" : "移动到项目"} close={cancel}>
          <form onSubmit={e => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            if (action.mode === "edit") {
              const title = String(form.get("title") || "").trim()
              if (!title) return
              const tags = tagList(String(form.get("tags") || ""))
              modify(selected,{title,tags:tags.length ? tags : undefined})
            } else modify(selected,{projectId:String(form.get("projectId") || "") || undefined})
            cancel()
          }}>
            {action.mode === "edit" ? <>
              <label>对话标题<input name="title" data-autofocus required pattern=".*\S.*" aria-label="新标题" maxLength={64} defaultValue={selected.title}/></label>
              <label>对话标签<input name="tags" placeholder="标签，用逗号分隔" maxLength={120} defaultValue={selected.tags?.join(", ")}/></label>
              <p className="hint">最多 6 个标签，每个最多 18 字。</p>
            </> : <label>归入项目<select name="projectId" data-autofocus defaultValue={selected.projectId || ""}>
              <option value="">未归类</option>{workspaces.map(w => <option value={w.id} key={w.id}>{w.name}</option>)}
            </select></label>}
            <footer><button type="button" className="quiet" onClick={cancel}>取消</button><button className="primary">保存</button></footer>
          </form>
        </Panel>)}
  </>
}
