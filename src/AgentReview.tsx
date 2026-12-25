import { useEffect, useRef, useState } from "react"
import { Check, Sparkles, Square } from "lucide-react"
import { fetchAgent, recentDialogue, type AgentAction, type AgentState } from "./agent"
import { complete } from "./api.js"
import type { Message, Settings } from "./data"
import { parseInsight, reviewMessages } from "./agentInsight.js"

type Props = {
  state:AgentState
  messages?:Message[]
  settings?:Settings
  configure:()=>void
  warm:boolean
  start:()=>void
  busy:boolean
  sending:boolean
  apply:(action:AgentAction,message:string)=>Promise<boolean>
}
type Result = NonNullable<ReturnType<typeof parseInsight>>
type Rows = ReturnType<typeof recentDialogue>

export function AgentReview(props:Props) {
  const {state,messages,settings,configure,warm,start,busy,sending}=props
  if (!warm) return <div className="warm-page"><p className="warm-explain">打开一段小暖对话后，就能复盘其中的在线聊天。</p>
    <button className="warm-start" disabled={busy} onClick={start}>和小暖聊聊</button></div>
  if (!state.reference) return <p className="warm-page">记忆参考已暂停，复盘已关闭。</p>
  if (!settings) return <div className="warm-page">
    <p className="warm-explain">当前使用本机规则。连接模型后，可以复盘新的在线聊天。离线内容始终留在本机。</p>
    <button className="warm-start" onClick={configure} disabled={busy}>设置模型</button>
  </div>
  const rows=recentDialogue(messages || [],state.epoch,sending,true)
  if (sending || !rows.length) return <p className="warm-page">
    {sending?"请等这次回复结束再复盘。":"还没有可复盘的内容。先和小暖在线聊几句。离线聊天、命令、技能、附件和排除的消息不会参与。"}
  </p>
  // A changed selection, conversation or privacy window discards the old review.
  return <ReviewSession {...props} settings={settings} rows={rows} key={state.epoch+JSON.stringify(rows)}/>
}

function ReviewSession({settings,rows,busy,state,apply}:Props & {settings:Settings;rows:Rows}) {
  const [working,setWorking]=useState(false)
  const [error,setError]=useState("")
  const [result,setResult]=useState<Result>()
  const [saved,setSaved]=useState<number[]>([])
  const [editing,setEditing]=useState<{index:number;text:string}>()
  const [selected,setSelected]=useState<Set<string>>(() => new Set(rows.map(row=>row.turn)))
  const active=useRef<AbortController | null>(null)
  useEffect(()=>()=>{active.current?.abort();active.current=null},[])
  const selectedRows=rows.filter(row=>selected.has(row.turn))
  function toggle(turn:string) {
    setSelected(previous => {
      const next=new Set(previous)
      if (next.has(turn)) next.delete(turn)
      else next.add(turn)
      return next
    })
  }
  function chooseAll(value:boolean) {
    setSelected(value ? new Set(rows.map(row=>row.turn)) : new Set())
  }
  async function run() {
    if (active.current || busy || !selectedRows.length) return
    const ctrl=new AbortController()
    active.current=ctrl
    setError("")
    setWorking(true)
    const timeout=window.setTimeout(()=>ctrl.abort("timeout"),60000)
    const check=async ()=>{
      const latest=await fetchAgent()
      ctrl.signal.throwIfAborted()
      if (latest.version!==state.version) throw new Error("小暖状态已更新，请重新打开面板。")
    }
    try {
      await check()
      const raw=await complete(settings,reviewMessages(selectedRows),ctrl.signal,()=>{})
      await check()
      const data=parseInsight(raw,selectedRows)
      if (!data) throw new Error("模型返回的复盘格式不完整。可重试或更换模型，本机记录未修改。")
      if (active.current===ctrl) setResult(data)
    } catch (err) {
      if (active.current===ctrl) setError(ctrl.signal.aborted ? ctrl.signal.reason==="timeout" ?
        "复盘超时，请稍后重试。" : "已停止复盘。" : (err as Error).message)
    } finally {
      clearTimeout(timeout)
      if (active.current===ctrl) {active.current=null;setWorking(false)}
    }
  }
  return <div className="warm-page warm-overview brain-page review-page">
    {!result ? <>
      <h3>将发送给 {settings.model}</h3>
      <p className="warm-tip">先选择要复盘的在线对话。已选 {selectedRows.length} / {rows.length} 轮，每条最多取前 180 字。可能包含回复中提到的个人内容，单次调用可能计费。</p>
      <div className="review-pick-actions">
        <strong>发送哪些轮次</strong>
        <span><button type="button" onClick={()=>chooseAll(true)} disabled={working || selectedRows.length===rows.length}>全选</button>
          <button type="button" onClick={()=>chooseAll(false)} disabled={working || !selectedRows.length}>清空</button></span>
      </div>
      {rows.map((row,index)=><label key={row.turn} className={"review-turn"+(selected.has(row.turn)?" selected":"")}>
        <input type="checkbox" checked={selected.has(row.turn)} disabled={working}
          onChange={()=>toggle(row.turn)} aria-label={"选择第"+(index+1)+"轮"}/>
        <span className="dialogue-pair">
          <p><b>你</b>{row.question}</p><p><b>小暖</b>{row.answer}</p>
        </span>
      </label>)}
      <details><summary>查看复盘要求</summary><p>{reviewMessages(rows)[0].content}</p></details>
      {working ? <button className="warm-start" onClick={()=>active.current?.abort()}><Square size={14}/>停止复盘</button> :
        <button className="warm-start" disabled={busy || !selectedRows.length} onClick={run}><Sparkles size={16}/>发送并复盘</button>}
      {error && <p role="alert">{error}</p>}
    </> : <>
      <div className="brain-detail"><small>{settings.model} 的复盘</small>
        <strong>{result.topic || "最近的对话"}</strong>
        <p>{result.recap}</p></div>
      <h3>模型对最后一轮的理解</h3>
      <p>{result.intent}，可能的情绪是{result.emotion}。{result.cue && "依据是「"+result.cue+"」。"}</p>
      <p className="warm-tip">本机判断保持不变。离开复盘页后，未保存的建议会消失。</p>
      {!result.suggestions.length && <p>没有需要保存的新建议。</p>}
      {result.suggestions.map((item,i)=>{
        const label=item.kind==="memory"?"记忆":item.kind==="goal"?"目标":"承诺"
        return <section key={i}>
          <h3>{label}建议</h3>
          <small>{item.kind==="promise"?"小暖":"你"}说过「{item.quote}」</small>
          {saved.includes(i)?<p><Check size={16}/>已保存为{label}</p>:
            editing?.index===i?<form className="warm-editor" onSubmit={async e=>{
              e.preventDefault()
              const text=editing.text.trim()
              const action:AgentAction=item.kind==="memory"?{type:"accept",text}:
                {type:"track",list:item.kind==="goal"?"goals":"promises",text}
              if (await apply(action,"已保存为"+label+"。")) {setSaved(prev=>[...prev,i]);setEditing(undefined)}
            }}>
              <textarea autoFocus aria-label={"建议的"+label} rows={3} maxLength={200} value={editing.text}
                onChange={e=>setEditing({index:i,text:e.target.value})} disabled={busy}/>
              {item.kind==="memory" && <small>保存后，相关记忆可能随以后的问题提供给模型。</small>}
              <div className="warm-actions"><button type="button" disabled={busy} onClick={()=>setEditing(undefined)}>取消</button>
                <button className="warm-save" disabled={busy || !editing.text.trim()}>确认保存{label}</button></div>
            </form>:<>
              <p>{item.text}</p>
              <button className="goal-draft" disabled={busy || !!editing} onClick={()=>setEditing({index:i,text:item.text})}>核对{label}</button>
            </>}
        </section>
      })}
    </>}
  </div>
}
