import { useState } from "react"
import { AudioLines, Bookmark, Compass, Flag, HeartHandshake, MessageCircle, Smile, Sparkles } from "lucide-react"
import { Dawn, Horizon } from "./Sun"
import { recentDialogue, type BrainPage, type AgentState, type AgentAction, type ReplyStyle } from "./agent"
import type { Message } from "./data"

const zones = [
  ["emotion","情绪感知","情绪",Smile,50,13],
  ["focus","最近关注","关注",Compass,20,29],
  ["memories","记忆管理","记忆",Bookmark,15,58],
  ["relation","我们的关系","关系",HeartHandshake,32,83],
  ["goals","目标与提醒","目标",Flag,68,83],
  ["self","小暖的自我","自我",Sparkles,85,58],
  ["language","对话与表达","对话",MessageCircle,80,29]
] as const

export function BrainMap({go}:{go:(page:BrainPage)=>void}) {
  return <nav className="brain-map" aria-label="小暖的七个脑区">
    <Horizon/>
    <svg className="brain-path" viewBox="0 0 400 270" preserveAspectRatio="none" aria-hidden="true">
      <ellipse cx="200" cy="131" rx="143" ry="98"/>
      <ellipse cx="200" cy="131" rx="124" ry="82" strokeDasharray="2 6"/>
      {zones.map(([key,,,,x,y])=><path key={key} d={"M200 131 L"+x*4+" "+y*2.7}/>)}
    </svg>
    <div className="brain-center"><Dawn small/></div>
    {zones.map(([key,name,short,Icon,x,y])=>
      <button key={key} title={name} aria-label={name} onClick={()=>go(key)} style={{left:x+"%",top:y+"%"}}>
        <Icon/>{short}
      </button>)}
  </nav>
}

const stamp=(t?:string|null)=>t?.slice(0,16).replace("T"," ")
const strength=(m:AgentState["moods"][number])=>m.strength==null ? "未记录强度" : Math.round(m.strength*100)+"%"
export function Perception({state}:{state:AgentState}) {
  const [picked,pick]=useState<number>()
  const moods=state.moods
  const selected=picked!=null && picked<moods.length ? picked : moods.length-1
  const current=moods[selected]
  if (!state.reference) return <p>已暂停参考记忆。恢复后，新的日常聊天会从头记录情绪线索。</p>
  if (!current) return <p>{state.emotion && "上次的线索是「"+state.emotion+"」。"}再聊几句，这里会显示最近八轮的情绪线索。</p>
  return <>
    <div className="brain-detail">
      <strong>{current.emotion}</strong>
      <p>{current.source}{current.cue ? "识别到「"+current.cue+"」" : current.strength===0 ? "没有识别到明显的情绪词" : ""}</p>
      <small>{stamp(current.at)}　{current.strength!=null ? "线索强度 "+strength(current) : "未记录强度"}</small>
    </div>
    <h3>最近 {moods.length} 轮</h3>
    <div className="mood-chart">
      {moods.map((m,i)=><button key={i} aria-label={"第"+(i+1)+"轮 "+m.emotion+" "+strength(m)}
        aria-pressed={i===selected} onClick={()=>pick(i)}>
        <span>{m.strength!=null?strength(m):"—"}</span>
        <i style={{height:Math.max(4,(m.strength || 0)*72)}}/>{m.emotion}
      </button>)}
    </div>
    <p className="warm-tip">最右侧是最近一轮。点选一轮可查看判断依据。强度按用词和语气估算，可能和你的感受有出入。</p>
  </>
}

export function Attention({state}:{state:AgentState}) {
  if (!state.reference) return <p>参考记忆已暂停，新的话题不会加入这里。</p>
  if (!state.focus.length) return <p>还没有近期话题。聊一件你最近在意的事吧。</p>
  return <>
    <div className="brain-detail"><small>最近聊到</small><strong>{state.focus[0]}</strong></div>
    {state.focus.length>1 && <><h3>之前的话题</h3>
      <ol className="topic-list">{state.focus.slice(1).map((text,i)=><li key={i}>{text}</li>)}</ol></>}
    <p className="warm-tip">保留最近五条至少六个字的日常消息的开头。技能、附件和记忆指令不会计入。</p>
  </>
}

export function Relation({state}:{state:AgentState}) {
  return <>
    <div className="brain-detail">
      <strong>{state.stage}</strong><p>熟悉度 {state.familiarity}%</p>
      <progress aria-label="熟悉度" max="100" value={state.familiarity}/>
    </div>
    <dl><dt>对你的称呼</dt><dd>{!state.reference?"已暂停参考":state.name || "还没约定"}</dd>
      <dt>初次聊天</dt><dd>{stamp(state.since) || "暂无记录"}</dd>
      <dt>认识时间</dt><dd>{!state.since?"暂无记录":state.days?state.days+" 天":"不到一天"}</dd>
      <dt>日常聊天</dt><dd>{state.turns} 轮</dd>
      <dt>上次聊天</dt><dd>{stamp(state.lastSeen) || "暂无记录"}</dd>
    </dl>
    <p className="warm-tip">熟悉度根据认识时长、日常聊天轮数和现有记忆数估算。告诉小暖“我叫小竹”就可以约定称呼。</p>
  </>
}

const modes = [
  ["auto","自然聊天","根据你说的话调整回应方式。"],
  ["listen","先听我说","少提建议，留出表达的空间。"],
  ["steps","一起想办法","梳理思路，找出能开始的一小步。"]
] as const

export function Expression({state,skill,messages,sending,busy,apply}:{
  state:AgentState; skill?:string; messages?:Message[]; sending:boolean; busy:boolean
  apply:(action:AgentAction,message:string)=>Promise<boolean>
}) {
  const recent=state.reference ? recentDialogue(messages || [],state.epoch,sending) : []
  function select(value:ReplyStyle) {
    if (value!==state.style) void apply({type:"style",value},"已更新日常聊天方式。")
  }
  return <>
    <div className="brain-detail"><small>{skill ? "当前技能" : "日常回应倾向"}</small>
      <strong>{skill?"/"+skill:state.intent}</strong>
      <p>{skill?"本次任务按技能要求回复。":"每次回复都会结合新消息调整。"}</p></div>
    <h3><AudioLines/>聊天方式</h3>
    <div className="reply-options">{modes.map(([key,title,description])=>
      <button key={key} disabled={busy} aria-pressed={state.style===key} onClick={()=>select(key)}>
        <span>{title}<small>{description}</small></span><i/>
      </button>)}</div>
    <h3>当前对话摘录</h3>
    {!recent.length && <p>{state.reference ? "这里显示当前小暖对话最近三轮已完成的日常聊天。" : "参考记忆已暂停，摘录已隐藏。"}</p>}
    {recent.map(row=><div key={row.turn} className="dialogue-pair">
      <p><b>你</b>{row.question}</p><p><b>小暖</b>{row.answer}</p>
    </div>)}
  </>
}
