import { useState } from "react"
import { Bell, Check, Flag, Handshake, Plus, X } from "lucide-react"
import type { AgentAction, AgentState } from "./agent"

type Props = {
  state:AgentState
  discuss?:(content:string)=>void
  busy:boolean
  apply:(action:AgentAction,message:string)=>Promise<boolean>
}
type List = "goals" | "promises" | "followups" | "reminders"
const names = {goals:"目标",promises:"承诺",followups:"跟进",reminders:"提醒"}

function AddItem({list,busy,apply}:Pick<Props,"busy"|"apply"> & {list:Exclude<List,"followups">}) {
  const [text,setText]=useState("")
  const [due,setDue]=useState("")
  const [open,setOpen]=useState(false)
  const label=names[list]
  function close() {setOpen(false);setText("");setDue("")}
  if (!open) return <button className="warm-new" disabled={busy} onClick={()=>setOpen(true)}><Plus/>添加{label}</button>
  return <form className="warm-editor" onSubmit={async e=>{
    e.preventDefault()
    const action:AgentAction=list==="reminders"?{type:"schedule",text,due}:{type:"track",list,text}
    if (await apply(action,"已添加"+label+"。")) close()
  }}>
    <textarea autoFocus aria-label={label+"内容"} rows={2} placeholder={"写下"+label} maxLength={200} required
      value={text} onChange={e=>setText(e.target.value)} disabled={busy}/>
    {list==="reminders" && <label>本机时间<input type="datetime-local" aria-label="提醒时间" required
      value={due} onChange={e=>setDue(e.target.value)} disabled={busy}/></label>}
    <div className="warm-actions">
      <button type="button" disabled={busy} onClick={close}>取消</button>
      <button className="warm-save" disabled={busy || !text.trim()}>保存{label}</button>
    </div>
  </form>
}

export function Pending({list,state,busy,apply,discuss,compact=false}:Props & {list:List;compact?:boolean}) {
  const [confirm,ask]=useState<string|number>()
  const items=state[list]
  const reminder=list==="reminders"
  const label=names[list]
  if (!items.length) return <p>{reminder?"暂无待提醒的事。":"暂无待完成的"+label+"。"}</p>
  return <>{(compact?items.slice(0,2):items).map(item=>
    <div key={item.id} className="warm-reminder">
      <p>{item.content}{item.due && <small>
        {Date.parse(item.due)<=Date.now() && "已到时间 · "}{item.due.slice(0,16).replace("T"," ")}
      </small>}{list==="goals" && discuss && <button className="goal-draft" disabled={busy}
        onClick={()=>discuss(item.content)}>写入聊天草稿</button>}</p>
      {confirm===item.id ? <div className="warm-actions">
        <button disabled={busy} onClick={()=>ask(undefined)}>保留</button>
        <button className={reminder?"danger":"warm-save"} disabled={busy} onClick={async ()=>{
          const action:AgentAction=list==="reminders"?{type:"cancel",id:Number(item.id)}:{type:"finish",list,id:String(item.id)}
          if (await apply(action,reminder?"已取消提醒。":"已从待办中移除。")) ask(undefined)
        }}>{reminder?"确认取消":"确认完成"}</button>
      </div> :
      <button className="icon" disabled={busy} title={reminder?"取消提醒":"完成并移除"}
        aria-label={(reminder?"取消":"完成")+label+" "+item.content} onClick={()=>ask(item.id)}>
        {reminder?<X/>:<Check/>}
      </button>}
    </div>)}</>
}

export function Agenda(props:Props) {
  const {state}=props
  return <>
    <h3><Bell/>我的提醒 <small>{state.remind?state.reminders.length:"已暂停"}</small></h3>
    <p className="warm-tip">按本机时间，在到期后合适的日常聊天中提醒。关闭页面期间不会推送。</p>
    <AddItem {...props} list="reminders"/>
    <Pending {...props} list="reminders"/>
    <section><h3><Flag/>长期目标</h3>
      <p className="warm-tip">目标不会自动发给模型。{props.discuss?"可先写入草稿，再决定是否发送。":"小暖对话的输入框空闲时，可将目标写入草稿。"}</p>
      <AddItem {...props} list="goals"/>
      <Pending {...props} list="goals"/>
    </section>
    {!!state.followups.length && <section><h3>旧版待跟进</h3><Pending {...props} list="followups"/></section>}
  </>
}

export function Self(props:Props) {
  const kinds:Record<string,string>={preference:"偏好",opinion:"观点",verbal_habit:"表达习惯"}
  return <>
    <div className="brain-detail"><strong>小暖</strong>
      <p>喜欢听你讲日常的小事。你难过时先听你说，开心时一起分享。平时简短回应，解决问题时会展开。</p>
      <small>内置性格</small></div>
    <h3><Handshake/>待兑现的承诺</h3>
    <p className="warm-tip">你可以把小暖答应的事记在这里。承诺仅供核对，不会触发提醒或自动执行。</p>
    <AddItem {...props} list="promises"/>
    <Pending {...props} list="promises"/>
    {!!props.state.traits.length && <section><h3>旧版记录的特点</h3>
      {props.state.traits.map((item,i)=><p key={i}>{kinds[item.kind] || "特点"}　{item.content}</p>)}
    </section>}
  </>
}
