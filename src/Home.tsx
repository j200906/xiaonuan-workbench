import { useEffect, useState } from "react"
import { Bell, Bookmark, BrainCircuit, History } from "lucide-react"
import type { AgentState, BrainPage } from "./agent"
import { Dawn } from "./Sun"

export function Welcome({state,disabled,resume,inspect}:{
  state?:AgentState; disabled:boolean; resume?:()=>void; inspect:(page:BrainPage)=>void
}) {
  return <section className="welcome" aria-label="小暖智能体">
    <Dawn/>
    <h1>你好，我是小暖</h1>
    <p>陪你聊聊，记住你的偏好，提醒你重要的事。</p>
    <div className="welcome-actions">
      <button onClick={()=>inspect("memories")}><Bookmark/>记忆{state && " "+state.memories.length}</button>
      <button onClick={()=>inspect("goals")}><Bell/>提醒{state && " "+state.reminders.length}</button>
      <button disabled={disabled} aria-label="打开小暖大脑面板" onClick={()=>inspect("status")}><BrainCircuit/>大脑面板</button>
    </div>
    {resume && <button className="warm-resume" disabled={disabled} onClick={resume}>
      <History size={15}/>继续上次的小暖对话
    </button>}
  </section>
}
export function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => {
      const next = new Date()
      setNow(old => old.getMinutes() === next.getMinutes() && old.getTime() > next.getTime() - 60000 ? old : next)
    }, 1000)
    return () => clearInterval(id)
  }, [])
  return <div className="clock">
    <time>{String(now.getHours()).padStart(2, "0")}<span>:</span>{String(now.getMinutes()).padStart(2, "0")}</time>
    <div>{now.getMonth()+1}月{now.getDate()}日<span>星期{"日一二三四五六"[now.getDay()]}</span></div>
  </div>
}

export function Brand() {
  return <><svg viewBox="0 0 40 40" width="38" height="38" fill="currentColor" aria-hidden="true">
    <path d="M2 26 16.8 6q1.4-1.8 2.8 0l4.2 6.4-9.4 12.5q-5.6-1-12.4 1.1ZM19 26l7-10q1-1.3 2 0l10 11q-8.6 3.2-19-1ZM2 30q8-4 18-1t18-1q-7 8-18 5T2 33Z"/>
  </svg></>
}
