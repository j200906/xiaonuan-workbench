import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Bookmark, CalendarCheck2, ChevronLeft, ChevronRight, History, MessageCircle, RefreshCw, Settings2, Sparkles, Trash2, X } from "lucide-react"
import type { AgentAction, AgentState, BrainPage } from "./agent"
import type { Message, Settings } from "./data"
import { AgentReview } from "./AgentReview"
import { BrainMap, Perception, Attention, Relation, Expression } from "./Brain"
import { Agenda, Pending, Self } from "./AgentAgenda"
import { MemoryList } from "./MemoryList"
import "./agent-panel.css"

type Page = BrainPage | "refs" | "options" | "review"
const titles:Record<Page,string> = {
  status:"小暖的大脑面板",memories:"记忆管理",emotion:"情绪感知",focus:"最近关注",relation:"我们的关系",
  goals:"目标与提醒",self:"小暖的自我",language:"对话与表达",refs:"本次参考的记忆",options:"行为设置",review:"用模型复盘"
}
type Props = {
  initial:BrainPage
  warm:boolean
  start:()=>void
  resume?:()=>void
  discuss?:(content:string)=>void
  messages?:Message[]
  settings?:Settings
  configure:()=>void
  sending:boolean
  state?:AgentState
  refs?:string[]
  model:string
  skill?:string
  error:string
  busy:boolean
  change:(action:AgentAction)=>Promise<void>
  reload:()=>void
  close:()=>void
}

function Toggle({label, detail, on, disabled, change}:{
  label:string; detail:string; on:boolean; disabled:boolean; change:()=>void
}) {
  return <button className="warm-toggle" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={change}>
    <span>{label}<small>{detail}</small></span><i aria-hidden="true"/>
  </button>
}

export function AgentPanel({initial,warm,start,resume,discuss,messages,settings,configure,sending,state,refs,model,skill,error,busy,change,reload,close}:Props) {
  const [page,setPage] = useState<Page>(refs ? "refs" : initial)
  const [confirm,setConfirm] = useState<string>()
  const [status,setStatus] = useState("")
  const [failure,setFailure] = useState("")
  const dialog = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const [narrow,setNarrow] = useState(() => matchMedia("(max-width: 1079px)").matches)
  useLayoutEffect(() => {
    const size = matchMedia("(max-width: 1079px)")
    const resize = () => setNarrow(size.matches)
    size.addEventListener("change",resize)
    return () => size.removeEventListener("change",resize)
  },[])
  useLayoutEffect(() => {
    const el = dialog.current!
    const previous = document.activeElement as HTMLElement | null
    if (narrow) el.showModal()
    else el.show()
    return () => {
      el.close()
      if (previous?.isConnected && (el.contains(document.activeElement) || document.activeElement === document.body))
        previous?.focus({preventScroll:true})
    }
  },[narrow])
  useEffect(() => {
    body.current?.scrollTo(0,0)
    dialog.current?.querySelector<HTMLButtonElement>(page==="status"?"header button:last-child":"header button")?.focus({preventScroll:true})
  },[page])
  useEffect(() => {
    if (narrow) return
    const escape = (event:KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing) close()
    }
    document.addEventListener("keydown",escape)
    return () => document.removeEventListener("keydown",escape)
  },[narrow,close])

  function reset() { setConfirm(undefined); setStatus(""); setFailure("") }
  function go(next:Page) { reset(); setPage(next) }
  function ask(key:string) { reset(); setConfirm(key) }
  async function apply(action:AgentAction, message:string) {
    if (busy) return false
    setFailure("")
    try {
      await change(action)
      reset()
      setStatus(message)
      return true
    } catch (err) {
      setFailure((err as Error).message)
      return false
    }
  }
  const controls={busy,apply}
  return <dialog ref={dialog} aria-label="小暖的面板" className="warm-panel"
    onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === dialog.current) close() }}>
    <div className="warm-inner">
      <header>
        {page !== "status" && <button className="icon" aria-label="返回智能体状态" onClick={() => go("status")}><ChevronLeft/></button>}
        <h2>{titles[page]}</h2>
        {page==="status" && <button className="icon" aria-label="刷新小暖状态" title="刷新小暖状态" disabled={busy} onClick={reload}><RefreshCw/></button>}
        <button className="icon" aria-label="关闭面板" onClick={close}><X/></button>
      </header>
      <div ref={body} className="warm-scroll">
        {error ? <div className="warm-page"><p role="alert">{error}</p><button className="warm-new" onClick={reload}>重新加载</button></div> :
        !state ? <div className="warm-page" role="status">正在读取本机记忆…</div> :
        page === "status" ? <>
          <BrainMap go={go}/>
          <div className="warm-page warm-overview">
            <div className="warm-snapshot">
              <button onClick={()=>go("relation")}>
                <strong>{state.stage}</strong><small>{state.turns} 轮聊天</small>
              </button>
              <button onClick={()=>go("emotion")}>
                <strong>{state.reference?state.emotion || "暂无":"已暂停"}</strong><small>情绪线索</small>
              </button>
              <button onClick={()=>go("language")}>
                <strong>{skill?"技能任务":state.intent}</strong><small>回应方式</small>
              </button>
            </div>
            {state.reference && !!state.focus.length && <button className="focus-snippet" onClick={()=>go("focus")}>
              最近关注<span>{state.focus[0]}</span><ChevronRight size={15}/></button>}
            {resume && <button className="review-link" disabled={busy} onClick={resume}>
              <History/><span>继续上次对话<small>回到最近一次与小暖的聊天</small></span><ChevronRight/>
            </button>}
            {warm && <button className="review-link" onClick={()=>go("review")}>
              <Sparkles/><span>用模型复盘<small>选择在线摘录，确认后再发给模型</small></span><ChevronRight/>
            </button>}
            <section>
              <button className="warm-link" aria-label="查看全部记忆" onClick={() => go("memories")}>
                <Bookmark/>长期记忆 <small>{state.memories.length}</small><span>查看全部<ChevronRight/></span></button>
              {!state.reference ? <p>已暂停参考。仍可查看和管理记忆。</p> :
                state.memories.length ? <ul>{state.memories.slice(0,2).map(m => <li key={m.id}>{m.text}</li>)}</ul> :
                <p>试着说“记住我每天能复习 20 分钟”。</p>}
            </section>
            <section>
              <button className="warm-link" aria-label="管理目标与提醒" onClick={()=>go("goals")}>
                <CalendarCheck2/>目标与提醒 <small>{state.remind ? state.reminders.length+" 条提醒" : "提醒已暂停"}</small>
                <span>管理<ChevronRight/></span>
              </button>
              <Pending {...controls} state={state} list="reminders" compact/>
              {!!state.goals.length && <p>进行中的目标有 {state.goals.length} 个</p>}
            </section>
            <dl><dt>{warm?"当前模型":"小暖模型"}</dt><dd>{model}</dd>
              {warm && <><dt>当前技能</dt><dd>{skill ? "/" + skill : "未使用"}</dd></>}</dl>
          </div>
        </> :
        page==="review" ? <AgentReview state={state} messages={messages} settings={settings} configure={configure}
          warm={warm} start={start} sending={sending} {...controls}/> :
        page === "options" ? <div className="warm-page">
          <Toggle label="参考已有记忆" detail="开启后，相关记忆会随日常问题或计划任务发给所选模型。切换后，旧消息不再自动带入。"
            on={state.reference} disabled={busy} change={() => apply({type:"option",key:"reference",value:!state.reference},"已更新记忆设置。")}/>
          <Toggle label="聊天时提醒" detail="暂停后保留待办。关闭网页期间不会发送通知。"
            on={state.remind} disabled={busy} change={() => apply({type:"option",key:"remind",value:!state.remind},"已更新提醒设置。")}/>
          <p className="warm-explain">小暖在此浏览器中运行。不同项目和模型共用这份记忆。技能正文和附件不会写入个人记忆。日常聊天会更新最近关注和相处进度。</p>
          <p className="warm-explain">历史对话和导出的备份可能含记忆原文。工作台备份不含独立的小暖数据库。</p>
          {confirm === "clear" ? <div className="warm-confirm"><p>清除本浏览器中小暖的记忆、情绪、话题、关系、目标、提醒、承诺和设置？这会重置整个记忆库，无法恢复。工作台对话、工件与已导出的文件仍会保留。</p>
            <div className="warm-actions"><button onClick={reset}>取消</button><button disabled={busy} className="danger"
              onClick={() => apply({type:"clear"},"已清除小暖数据，工作台历史仍保留。")}>确认清除</button></div></div> :
            <button className="warm-new danger" disabled={busy} onClick={() => ask("clear")}><Trash2/>清除小暖数据</button>}
        </div> : page==="memories" || page==="refs" ?
        <MemoryList key={page} state={state} refs={page==="refs"?refs:undefined} {...controls}
          manage={()=>go("memories")} scroll={()=>body.current?.scrollTo(0,0)}/> :
        <div className="warm-page warm-overview brain-page">
          {page==="emotion" && <Perception key={state.version} state={state}/>}
          {page==="focus" && <Attention state={state}/>}
          {page==="relation" && <Relation state={state}/>}
          {page==="goals" && <Agenda {...controls} state={state} discuss={discuss}/>}
          {page==="self" && <Self {...controls} state={state}/>}
          {page==="language" && <Expression {...controls} state={state} skill={skill} messages={messages} sending={sending}/>}
        </div>}
      </div>
      {(failure || status) && <p className="warm-feedback" role={failure ? "alert" : "status"}>{failure || status}</p>}
      {page==="status" && state && <footer>
        <button className="warm-link" onClick={()=>go("options")}><Settings2/>行为设置<span><ChevronRight/></span></button>
        {!warm && <button className="warm-start" aria-label="开始小暖对话" onClick={start} disabled={busy}><MessageCircle size={17}/>和小暖聊聊</button>}
      </footer>}
    </div>
  </dialog>
}
