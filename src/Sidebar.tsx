import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { Archive, Folder, History, PanelLeftClose, Settings, SquarePen, X } from "lucide-react"
import { Brand } from "./Home"
import { Sun } from "./Sun"
import { ConversationList, emptyFilter, type Filter } from "./ConversationList"
import { Projects } from "./Projects"
import { PersonalSettings, type PersonalProps } from "./PersonalSettings"
import type { Chat, Workspace } from "./data"

const pages = {
  history:{label:"历史对话",short:"历史",icon:History},
  projects:{label:"项目管理",short:"项目",icon:Folder},
  archive:{label:"已归档",short:"归档",icon:Archive},
  settings:{label:"个人设置",short:"设置",icon:Settings}
}
export type SidePage = keyof typeof pages
type Props = PersonalProps & {
  page:SidePage | null; go:(value:SidePage)=>void; close:()=>void; home:()=>void
  inspectAgent:()=>void; inspecting:boolean; warm:boolean
  current?:string; chats:Chat[]; workspaces:Workspace[]; open:(id:string)=>void
  change:(items:Chat[])=>void; create:(projectId?:string)=>void
  workspacesChange:(items:Workspace[])=>void; removeProject:(id:string)=>void
}

export function Sidebar({page,go,close,home,inspectAgent,inspecting,warm,current,chats,workspaces,open,change,create,workspacesChange,removeProject,...settings}:Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const focused = useRef<HTMLElement | null>(null)
  const lastPage = useRef<SidePage | null>(null)
  const offsets = useRef({history:0,archive:0})
  const [history,setHistory] = useState<Filter>(emptyFilter)
  const [archive,setArchive] = useState<Filter>(emptyFilter)
  const [overlay,setOverlay] = useState(() => matchMedia("(max-width: 1079px)").matches)
  const expanded = !!page
  const filter = page === "archive" ? archive : history
  // Capture before detaching the list, even if its last scroll event hasn't fired.
  const trackList = useCallback((list:HTMLDivElement | null) => {
    if (!list || (page !== "history" && page !== "archive")) return
    return () => { offsets.current[page] = list.scrollTop }
  },[page,overlay])
  function setFilter(list:"history"|"archive",next:Filter) {
    offsets.current[list] = 0
    if (list === "history") setHistory(next)
    else setArchive(next)
  }
  function resetLists() {
    setFilter("history",emptyFilter)
    setFilter("archive",emptyFilter)
  }
  useEffect(() => {
    const mq = matchMedia("(max-width: 1079px)")
    let child:HTMLDialogElement | null = null
    function resize() {
      // Reopening the parent as a modal would cover an active editor or menu.
      child?.removeEventListener("close",resize)
      child = dialog.current?.querySelector<HTMLDialogElement>("dialog[open]") ?? null
      if (child) child.addEventListener("close",resize,{once:true})
      else setOverlay(mq.matches)
    }
    mq.addEventListener("change",resize)
    return () => {
      mq.removeEventListener("change",resize)
      child?.removeEventListener("close",resize)
    }
  },[])
  useLayoutEffect(() => {
    const node = dialog.current
    if (!node || !expanded) return
    if (overlay) node.showModal()
    else node.show()
    return () => {
      focused.current = node.querySelector<HTMLElement>(":focus")
      node.close()
    }
  },[expanded,overlay])
  useLayoutEffect(() => {
    const previous = lastPage.current
    lastPage.current = page
    if (!page) {
      if (previous && document.activeElement === document.body) {
        const selector = matchMedia("(max-width:760px)").matches ? ".open-sidebar" : ".side-collapsed .rail-"+previous
        document.querySelector<HTMLButtonElement>(selector)?.focus({preventScroll:true})
      }
      return
    }
    const node = dialog.current!
    if (page === previous && focused.current?.isConnected) {
      focused.current.focus({preventScroll:true})
      return
    }
    const search = node.querySelector<HTMLInputElement>(".side-search input")
    if (search && matchMedia("(pointer:fine)").matches) search.focus({preventScroll:true})
    else node.querySelector<HTMLButtonElement>(".side-close")?.focus({preventScroll:true})
  },[page,overlay])
  useLayoutEffect(() => {
    // The list only has a scrollable area after the parent dialog is shown.
    const list = dialog.current?.querySelector(".history")
    if (list && (page === "history" || page === "archive")) list.scrollTop = offsets.current[page]
  },[page,filter,overlay])
  useEffect(() => {
    if (!page || overlay) return
    function escape(event:KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing && !document.querySelector("dialog:modal")) close()
    }
    document.addEventListener("keydown",escape)
    return () => document.removeEventListener("keydown",escape)
  },[page,overlay,close])

  const project = filter.project.startsWith("p:") ? workspaces.find(p => p.id === filter.project.slice(2)) : undefined
  const selected = page === "history" ? project : undefined
  const rail = <nav className="side-rail" aria-label="工作台导航">
    <button className="rail-brand" aria-label="回到工作台" title="回到工作台" onClick={home}><Brand/></button>
    <button className="rail-agent" aria-label="小暖智能体" title="小暖的大脑面板" aria-expanded={inspecting}
      data-active={warm} disabled={!settings.loaded} onClick={inspectAgent}><Sun/><span>智能体</span></button>
    <button className="rail-new" disabled={!settings.loaded} aria-label={selected ? "新建对话" : "新对话"}
      title={selected ? "在“"+selected.name+"”中新建对话" : "新对话"} onClick={() => create(selected?.id)}><SquarePen/><span>新对话</span></button>
    {(Object.keys(pages) as SidePage[]).map(key => {
      const {label,short,icon:Icon} = pages[key]
      return <button key={key} className={"rail-"+key} disabled={key !== "settings" && !settings.loaded} aria-label={label}
        title={label} aria-expanded={page === key} aria-controls={page === key ? "side-content" : undefined}
        onClick={() => page === key ? close() : go(key)}>
        <Icon/><span>{short}</span>
      </button>
    })}
  </nav>
  if (!page) return <aside className="side-collapsed">{rail}</aside>
  return <dialog className="side-shell" ref={dialog} aria-label={pages[page].label}
    onCancel={e => {if (e.target === e.currentTarget) {e.preventDefault(); close()}}}
    onClick={e => {if (e.target === e.currentTarget) close()}}>
    {rail}
    <section className="side-body" id="side-content">
      <header className="side-heading"><h2>{pages[page].label}</h2>
        <button className="icon side-close" aria-label="关闭" title="收起侧边栏" onClick={close}>{overlay ? <X/> : <PanelLeftClose/>}</button>
      </header>
      {page === "settings" ? <PersonalSettings {...settings} count={chats.length} projects={workspaces.length}
        clear={() => {resetLists(); change([])}}
        restore={data => {resetLists(); settings.restore(data)}}/> :
       page === "projects" ? <Projects workspaces={workspaces} chats={chats} create={create} busy={settings.busy}
        restore={settings.restore} workspacesChange={workspacesChange} removeProject={id => {
          removeProject(id)
          if (history.project === "p:"+id) setFilter("history",emptyFilter)
          if (archive.project === "p:"+id) setFilter("archive",emptyFilter)
        }} browse={id => {setFilter("history",{...emptyFilter,project:"p:"+id}); go("history")}}/> :
       <ConversationList key={page} current={current} chats={chats} workspaces={workspaces} archived={page === "archive"}
         filter={filter} update={next => setFilter(page,next)} open={open} change={change}
         listRef={trackList}
         switchList={next => {
           const target = page === "archive" ? "history" : "archive"
           setFilter(target,next)
           go(target)
         }}/>}
    </section>
  </dialog>
}
