import { useEffect, useState } from "react"
import { prepareAgent } from "./agent"
import { Eye, EyeOff } from "lucide-react"
import { Panel } from "./Panels"
import type { Attachment, Message } from "./data"
import { contextPlan } from "./api.js"

export function AttachmentPanel({file, message, close, toggle}: {
  file:Attachment; message?:Message; close:()=>void; toggle:()=>void
}) {
  return <Panel title="附件预览" close={close} drawer className="context-panel">
    <h3>{file.name}</h3>
    <p className="hint">{file.text.length.toLocaleString()} 字符 · {file.excluded
      ? "后续请求不带上此附件" : "随所属消息发送"}</p>
    <pre tabIndex={0} className="file-preview">{file.text}</pre>
    <p className="hint">{message?.context === "excluded" ? "所属消息已排除。需先纳入该消息，附件才会随它发送。" :
      "排除后仍保留本机原文，历史回复里已引用的内容不会自动删除。"}</p>
    <footer><button className="primary" onClick={toggle}>
      {file.excluded ? <><Eye/>纳入附件</> : <><EyeOff/>排除此附件</>}
    </button></footer>
  </Panel>
}

type PreviewProps = {
  messages:Message[]; instruction:string; detailed:boolean; summarize:boolean; toggle?:()=>void
  hasQuestion:boolean; close:()=>void
  note?:string
}

export function WarmContextPanel(props:PreviewProps & {online:boolean}) {
  const [preview,setPreview] = useState<Awaited<ReturnType<typeof prepareAgent>>>()
  const [error,setError] = useState("")
  // The only editable request setting while the dialog is open is summarization.
  // Summaries are drawn from the same filtered history without running a new plan.
  const [request] = useState(props)
  useEffect(() => {
    const controller = new AbortController()
    void prepareAgent(request,true,controller.signal).then(setPreview,err => {
      if (!controller.signal.aborted) setError(err.message)
    })
    return () => controller.abort()
  },[request])
  if (!preview || preview.plan.local || preview.plan.requiresModel || !props.online) {
    return <Panel title="上下文预览" drawer close={props.close} className="context-panel">
      {error ? <p role="alert">{error}</p> : !preview ? <p role="status">正在检查本次请求…</p> :
        <><h3>{preview.plan.requiresModel ? "需要选择模型" : "本机处理"}</h3>
          <p className="hint">{preview.plan.requiresModel ? "技能或附件需要模型。请先选择模型再预览。" :
            "不会向模型发送消息。预览不会保存记忆、修改约定或消耗到期提醒。"}</p></>}
    </Panel>
  }
  const {messages,instruction,plan,protectedCount} = preview
  const info = [props.hasQuestion ? "将向所选模型提供 " + plan.refs.length + " 条相关记忆。" : "",
    protectedCount ? "已跳过 " + protectedCount + " 条本机或旧记录，固定和摘录也不会带入。" : ""].join("")
  return <ContextPanel {...props} messages={messages} instruction={instruction} note={info}/>
}

export function ContextPanel({messages, instruction, detailed, summarize, toggle, hasQuestion, close, note}:PreviewProps) {
  let plan
  let error = ""
  try { plan = contextPlan(messages,instruction,detailed,summarize) }
  catch (err) { error = (err as Error).message }
  const excluded = messages.filter(m => m.context === "excluded").length
  const pins = messages.filter(m => m.context === "pinned").length
  return <Panel title="上下文预览" drawer close={close} className="context-panel">
    {note && <p className="warm-preview-note">{note}</p>}
    {plan ? <>
      <h3>{plan.characters.toLocaleString()} / 100,000 字符</h3>
      <progress max={100000} value={plan.characters} aria-label="上下文字符用量"/>
      <p className="hint">{hasQuestion ? "包含待发送的问题" : "尚未输入新问题，仅预览历史内容"}。共 {plan.count} 条消息，含 {plan.pinned} 条固定消息和 {plan.files.length} 个附件。</p>
      {(excluded > 0 || plan.omitted > 0) && <p className="hint">手动排除 {excluded} 条，另有 {plan.omitted} 条未完整带入。</p>}
      {plan.pinned < pins && <p className="feedback">有 {pins-plan.pinned} 条固定消息无法带入，请检查长度及开头的用户消息。</p>}
    </> : <p role="alert" className="feedback">{error}</p>}
    {toggle && <label className="switch">自动摘录较早消息<input type="checkbox" checked={summarize} onChange={toggle}/></label>}
    {toggle && <p className="hint">超出限制时，在本机摘录最多 10 条未入选消息的开头。不摘录附件或已排除的消息，不额外调用模型。</p>}
    <section className="request-preview" aria-label="请求内容">
      {plan?.input.map((entry:{role:string;content:string}, index:number) => <details key={index}>
        <summary>{entry.role === "system" ? "系统提示词" : plan.summary && entry.content === plan.summary ? "历史摘录" : entry.role === "user" ? "我" : "助手"} · {entry.content.length.toLocaleString()} 字符</summary>
        <pre>{entry.content}</pre>
      </details>)}
    </section>
  </Panel>
}
