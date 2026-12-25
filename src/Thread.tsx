import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { Copy, Check, RotateCw, FilePlus2, FileText, ArrowDown, GitBranch, Pencil, Pin, PinOff, Eye, EyeOff, Download } from "lucide-react"
import { memo, useEffect, useRef, useState } from "react"
import type { Attachment, Message } from "./data"
import { Sun } from "./Sun"
import { Brand } from "./Home"

export const Reply = memo(function Reply({text}:{text:string}) {
  return <div className="markdown">
    <Markdown remarkPlugins={[remarkGfm]} skipHtml components={{
      a: ({children, href}) => href && /^https?:\/\//i.test(href)
        ? <a href={href} target="_blank" rel="noreferrer noopener">{children}</a> : <span>{children}</span>,
      img: ({alt}) => <span>{alt}</span>,
      table: ({children}) => <div className="table-wrap"><table>{children}</table></div>
    }}>{text}</Markdown>
  </div>
})

function replyMeta(message: Message) {
  const values = []
  if (message.latencyMs !== undefined) values.push((message.latencyMs / 1000).toFixed(1) + " 秒")
  if (message.usage?.totalTokens !== undefined) values.push(message.usage.totalTokens + " tokens")
  return values.join(" · ")
}

function CopyButton({text}:{text:string}) {
  const [label, setLabel] = useState("")
  return <button title="复制" aria-label="复制" onClick={async () => {
    try { await navigator.clipboard.writeText(text); setLabel("已复制") }
    catch { setLabel("请手动选择并复制") }
    setTimeout(() => setLabel(""), 1800)
  }}>{label === "已复制" ? <Check/> : <Copy/>}{label}</button>
}

export function Thread({messages, sending, retry, settings, edit, branch, context, save, collect, preview, showAgent}: {
  showAgent:(refs?:string[])=>void
  messages:Message[]; sending:boolean; retry:()=>void; settings:()=>void;
  edit:(message:Message)=>void; branch:(index:number)=>void;
  context:(messageId:string, value:Message["context"])=>void; save:(message:Message)=>void
  collect:(message:Message)=>void
  preview:(file:Attachment, message:Message)=>void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [locked, setLocked] = useState(true)
  useEffect(() => { setLocked(true) }, [messages.length])
  useEffect(() => {
    const el = box.current
    if (el && locked) el.scrollTop = el.scrollHeight
  }, [messages, locked])
  useEffect(() => {
    const el = box.current
    if (!el || !locked) return
    // Opening the desktop sidebar can wrap the last reply onto more lines.
    const resize = new ResizeObserver(() => { el.scrollTop = el.scrollHeight })
    resize.observe(el)
    return () => resize.disconnect()
  }, [locked])
  return <>
    <div className="thread" ref={box} onScroll={e => {
      const el = e.currentTarget
      setLocked(el.scrollHeight - el.scrollTop - el.clientHeight < 65)
    }}>
      <section className="messages" aria-label="对话内容">
        {messages.map((m, i) => {
          const last = i === messages.length-1
          const waiting = last && sending
          const attachments = m.attachments || (m.file ? [m.file] : [])
          return <article key={m.id || i} className={"message " + m.role + (m.context === "excluded" ? " context-excluded" : "")}>
            {m.role === "user" ? <div className="bubble">
              {m.skill && <span className="used-skill">/{m.skill.name}</span>}
              {!!attachments.length && <div className="attached-list">{attachments.map(file =>
                <button className="attached" key={file.id || file.name} aria-label={`预览附件 ${file.name}`} onClick={() => preview(file,m)}>
                  {file.excluded ? <EyeOff/> : <FileText/>}<span>{file.name}</span>{file.excluded && <small>已排除</small>}
                </button>)}</div>}
              {m.content}
            </div> : <>
              <h3>{m.warm ? <button className="warm-name" aria-label="查看小暖状态" onClick={() => showAgent()}><Sun size={24}/>小暖</button> : <Brand/>}<small>{m.model || "AI"}</small>{replyMeta(m) && <em className="message-meta">{replyMeta(m)}</em>}</h3>
              {m.content && <Reply text={m.content}/>}
              {!waiting && !!m.warm?.refs?.length && !m.error && !m.stopped && <button className="warm-refs" aria-label={"参考了 "+m.warm.refs.length+" 条记忆"} onClick={() => showAgent(m.warm?.refs)}>参考了 {m.warm.refs.length} 条记忆</button>}
              {waiting && <div className="typing" role="status" aria-label="正在生成"><i/><i/><i/></div>}
              {m.error && <div className="notice" role="alert">{m.error}<button onClick={settings}>检查设置</button></div>}
              {m.stopped && <div className="hint">已停止生成</div>}
            </>}
            {!waiting && <div className="message-actions">
              {m.content && <CopyButton text={m.content}/>}
              {m.role === "assistant" && m.content && <>
                <button title="保存文档" aria-label="保存文档" onClick={() => save(m)}><Download/></button>
                <button onClick={() => collect(m)}><FilePlus2/>存为工件</button>
              </>}
              {m.role === "user" && <button disabled={sending} onClick={() => edit(m)}><Pencil/>编辑</button>}
              {m.id && !m.warm?.control && !m.warm?.local && <button title={m.context === "pinned" ? "取消固定上下文" : "固定上下文"}
                aria-label={m.context === "pinned" ? "取消固定上下文" : "固定上下文"}
                onClick={() => context(m.id!, m.context === "pinned" ? undefined : "pinned")}>
                {m.context === "pinned" ? <PinOff/> : <Pin/>}{m.context === "pinned" ? "取消固定" : "固定上下文"}
              </button>}
              {m.id && !m.warm?.control && !m.warm?.local && <button title={m.context === "excluded" ? "纳入上下文" : "排除本条消息"}
                aria-label={m.context === "excluded" ? "纳入上下文" : "排除本条消息"}
                onClick={() => context(m.id!, m.context === "excluded" ? undefined : "excluded")}>
                {m.context === "excluded" ? <Eye/> : <EyeOff/>}{m.context === "excluded" ? "纳入上下文" : "排除上下文"}
              </button>}
              <button disabled={sending} onClick={() => branch(i)}><GitBranch/>分支</button>
              {m.role === "assistant" && last && !m.warm?.control && !m.warm?.local &&
                <button onClick={retry}><RotateCw/>{m.error ? "重试" : "重新生成"}</button>}
            </div>}
          </article>
        })}
      </section>
    </div>
    {!locked && <button className="to-bottom icon" aria-label="回到底部" onClick={() => setLocked(true)}><ArrowDown/></button>}
  </>
}
