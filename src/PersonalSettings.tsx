import { useEffect, useRef, useState } from "react"
import { Check, CircleAlert, Download, Eye, EyeOff, LoaderCircle, Trash2 } from "lucide-react"
import { complete } from "./api.js"
import { checkSettings, type Scene, type Settings } from "./data"
import type { Backup } from "./backup"
import { Confirm, ImportButton } from "./SidebarTools"

const tabs = [
  ["model","模型","模型设置"], ["reply","回复","回复偏好"], ["scene","壁纸","切换壁纸"], ["data","数据","数据管理"]
] as const
const scenes = { mist:"远山", sea:"晴日海岸", sunset:"落日余晖", night:"静谧深蓝", plain:"极简纯色" }

export type PersonalProps = {
  initial:Settings; siteModels:string[]; save:(settings:Settings,preferencesOnly?:boolean)=>void
  scene:Scene; setScene:(scene:Scene)=>void; backup:()=>void; restore:(value:Backup)=>void
  busy:boolean; loaded:boolean
}

export function PersonalSettings({initial,siteModels,save,scene,setScene,backup,restore,busy,loaded,clear,count,projects}:PersonalProps & {
  clear:()=>void; count:number; projects:number
}) {
  const [tab,setTab] = useState<typeof tabs[number][0]>("model")
  const [confirm,setConfirm] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const [connectionChanged,setConnectionChanged] = useState(false)
  const [form, setForm] = useState<Settings>(() =>
    siteModels.length && !initial.base && !initial.model ? { ...initial, mode: "site" } : initial)
  const [show, setShow] = useState(false)
  const [testing, setTesting] = useState(false)
  const [feedback, setFeedback] = useState({ text: "", ok: false })
  const probe = useRef<AbortController | null>(null)
  useEffect(() => () => probe.current?.abort(), [])
  const direct = form.mode === "direct"
  function edit(patch: Partial<Settings>) {
    probe.current?.abort()
    setTesting(false)
    setFeedback({ text:"", ok:false })
    if (tab === 'model') setConnectionChanged(true)
    setForm({ ...form, ...patch })
  }
  function changeMode(mode: Settings["mode"]) {
    if (mode === form.mode) return
    setShow(false)
    edit({ mode, secret: "", model: "" })
  }
  async function test() {
    const controller = new AbortController()
    probe.current = controller
    setTesting(true)
    setFeedback({ text:"", ok:false })
    const timer = setTimeout(() => controller.abort("timeout"), 30000)
    try {
      const config = checkSettings(form, siteModels)
      await complete(config, [{ role: "user", content: "只回复 OK" }], controller.signal, () => {})
      if (!controller.signal.aborted) setFeedback({ text: config.model + " 连接成功", ok: true })
    } catch (error) {
      if (!controller.signal.aborted || controller.signal.reason === "timeout") {
        setFeedback({ text: controller.signal.aborted ? "测试超时，请检查网络和接口地址。" : (error as Error).message, ok: false })
      }
    } finally {
      clearTimeout(timer)
      if (probe.current === controller) setTesting(false)
    }
  }

  return <>
    <nav className="settings-tabs" aria-label="设置分类">
      {tabs.map(([key,name,label]) => <button key={key} aria-pressed={tab === key} aria-label={label} title={label}
        onClick={() => {
          if (key === tab) return
          setTab(key)
          setShow(false)
          setFeedback({text:"",ok:false})
          probe.current?.abort()
          setTesting(false)
          if (scroller.current) scroller.current.scrollTop = 0
        }}>{name}</button>)}
    </nav>
    <div className="side-scroll personal panel" ref={scroller}>
      {tab === "scene" ? <>
        <h3>工作台壁纸</h3>
        <div className="wallpapers">{Object.entries(scenes).map(([id,name]) =>
          <button key={id} onClick={() => setScene(id as Scene)} aria-pressed={scene === id}>
            <span className={"sample " + id}>{id !== "plain" && <svg viewBox="0 0 160 80" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 41 22 33 44 42 61 39 93 51 128 39 160 29V80H0Z" fill="currentColor" opacity=".25"/>
              <path d="M0 52 22 48 59 58 87 59 109 54 132 58 160 45V80H0Z" fill="currentColor" opacity=".48"/>
              <path d="M0 56Q44 72 89 68T160 59V80H0Z" fill="currentColor" opacity=".68"/>
            </svg>}</span>
            <span>{name}{scene === id && <Check size={16}/>}</span>
          </button>
        )}</div>
      </> : tab === "data" ? <>
        <h3>本机数据</h3>
        <p className="hint">{loaded ? `${projects} 个项目，${count} 条对话，含已归档内容。` : "正在读取本机数据…"}</p>
        <div className="data-actions">
          <button className="data-action" disabled={!loaded} onClick={backup}><Download/>导出备份</button>
          <ImportButton kind="workspace" restore={restore} disabled={!loaded || busy}/>
        </div>
        <p className="hint">备份包含对话、附件、工件、项目和自定义技能。文件含原文，请妥善保管。密钥和小暖的独立记忆库不会导出。</p>
        <section className="clear-history">
          <h3>清理对话</h3>
          <p className="hint">清空后仍保留项目、技能以及小暖的记忆和约定。</p>
          <button className="data-action danger" disabled={!count || busy} onClick={() => setConfirm(true)}><Trash2/>清空历史记录</button>
        </section>
        {confirm && <Confirm title="清空历史记录" accept="确定清空" cancel={() => setConfirm(false)} submit={clear}>
          将删除本机全部 {count} 条对话，包括已归档的对话、附件和工件。小暖的记忆和约定会保留。此操作无法撤销。
        </Confirm>}
      </> : <form onSubmit={e => {
        e.preventDefault()
        if (tab === "reply" && !connectionChanged) {
          save({...initial,stream:form.stream,instruction:form.instruction},true)
          return
        }
        try { save(checkSettings(form, siteModels)) }
        catch (error) { setTab("model"); setFeedback({ text:(error as Error).message, ok:false }) }
      }}>
        <div className="settings-fields" key={tab}>
        {tab === "model" ? <>
          <h3>模型连接</h3>
          <div className="segmented">
            <button type="button" aria-pressed={direct} onClick={() => changeMode("direct")}>个人直连</button>
            <button type="button" aria-pressed={!direct} onClick={() => changeMode("site")}>站点代理</button>
          </div>
          {direct ? <>
            <label>API 地址<input value={form.base} spellCheck={false} autoComplete="off" inputMode="url"
              placeholder="https://api.openai.com/v1" onChange={e => edit({base: e.target.value, secret: ""})} /></label>
            <p className="hint">填写兼容 OpenAI 的基础地址或完整的 /chat/completions 地址。</p>
            <label>模型 ID<input autoComplete="off" value={form.models} placeholder="多个模型用逗号分隔"
              spellCheck={false} onChange={e => edit({models: e.target.value})}/></label>
          </> : siteModels.length ? <label>可用模型<select value={siteModels.includes(form.model) ? form.model : siteModels[0]}
            onChange={e => edit({model:e.target.value})}>
            {siteModels.map(m => <option key={m}>{m}</option>)}</select></label>
            : <div className="notice"><CircleAlert/><div>站点代理尚未启用。请在 Cloudflare Pages 设置 AI_BASE_URL、AI_MODELS、AI_API_KEY 和 ACCESS_PASSWORD 后重新部署，或切换到个人直连。</div></div>}
          <label>{direct ? "API Key" : "访问口令"}
            <span className="secret">
              <input aria-label={direct ? "API Key" : "访问口令"} value={form.secret} type={show ? "text" : "password"} autoComplete="new-password" spellCheck={false}
                placeholder={direct ? "无需鉴权的接口可留空" : "输入站点管理员设置的口令"}
                onChange={e => edit({secret: e.target.value})}/>
              <button type="button" className="icon" aria-label={show ? "隐藏" : "显示"} onClick={() => setShow(!show)}>{show ? <EyeOff/> : <Eye/>}</button>
            </span>
          </label>
          <p className="hint">{direct ? "仅发送给填写的服务。" : "API Key 由服务端保管。"}{direct ? "密钥" : "口令"}仅在当前标签页保留。</p>
        </> : <>
          <h3>回复偏好</h3>
          <label className="switch">流式回复<input type="checkbox" checked={form.stream} onChange={e => edit({stream:e.target.checked})}/></label>
          <p className="hint">生成时逐段显示模型的回答。</p>
          <label>自定义系统提示词<textarea rows={6} maxLength={4000} value={form.instruction} placeholder="例如，请用简体中文回复，先给结论，再给步骤。"
            onChange={e => edit({instruction:e.target.value})}/></label>
          <p className="hint">适用于所有模型对话，会与项目规则和技能要求一起发送。</p>
        </>}
        </div>
        {feedback.text && <div role="status" className={"feedback " + (feedback.ok ? "ok" : "")}>{feedback.text}</div>}
        <footer>
          {tab === "model" && <button type="button" className="quiet" disabled={testing || (!direct && !siteModels.length)}
            title="会向当前模型发送一条简短的测试消息" onClick={test}>
            {testing ? <><LoaderCircle className="spin"/>测试中</> : "测试连接"}</button>}
          <button className="primary" disabled={tab === "model" && !direct && !siteModels.length}>保存设置</button>
        </footer>
      </form>}
    </div>
  </>
}
