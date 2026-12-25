import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import {
  ArrowUp, Brain, BrainCircuit, Check, ChevronDown, EyeOff, FileText, Files, Folder, Layers,
  PanelLeft, Paperclip, Settings2, Slash, Sparkles, Square, SquarePen, X
} from "lucide-react"
import { complete, contextFor, modelList } from "./api.js"
import { download, getSettings, read, storeSettings, write } from "./data"
import { exportBackup, importProject } from "./backup"
import type { Backup } from "./backup"
import type { Attachment, Chat, Message, Scene, Settings, Shortcut, Workspace } from "./data"
import { Coast } from "./Coast"
import { Brand, Clock, Welcome } from "./Home"
import { SkillIcon, SkillMenu, type Option } from "./SkillMenu"
import { readComposer } from "./skills.js"
import { Sun } from "./Sun"
import { fetchAgent, changeAgent, prepareAgent, commit, discard, recentAgentChat, type AgentState, type AgentAction, type BrainPage } from "./agent"
import { ShortcutPanel } from "./Panels"
import { Sidebar, type SidePage } from "./Sidebar"
import { Thread } from "./Thread"
import { ArtifactPanel } from "./ArtifactPanel"
import { AttachmentPanel, ContextPanel, WarmContextPanel } from "./ContextPanel"
import { loadWorkspaceData, saveWorkspaceData } from "./storage"
import "./style.css"
import "./warm.css"
import "./sidebar.css"

const AgentPanel = lazy(() => import("./AgentPanel").then(m => ({default:m.AgentPanel})))
function newDraftKey(warm:boolean, project?:string) {
  return (warm ? "newWarm" : "new") + (project ? "." + project : "")
}

type Modal = SidePage | "agent" | "shortcut" | "artifacts" | "attachment" | "context" | null
type Group = "all" | "skills" | "agents"
type DraftRecord = { content: string; skill?: Shortcut }
const fileTypes = ".txt,.md,.markdown,.json,.csv,.tsv,.log,.py,.js,.ts,.jsx,.tsx,.css,.html,.xml,.sql,.java,.go,.rs,.cpp,.yaml,.yml"
function App() {
  const [settings, setSettings] = useState(getSettings)
  const [scene, setScene] = useState<Scene>(() => read("scene", "mist"))
  const [siteModels, setSiteModels] = useState<string[]>([])
  const [custom, setCustom] = useState<Shortcut[]>(() => read("shortcuts", []))
  const [chats, setChats] = useState<Chat[]>([])
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [loaded, setLoaded] = useState(false)
  const [id, setId] = useState<string | null>(null)
  const [initialDrafts] = useState(() => read<Record<string,DraftRecord>>("drafts", {}))
  const [newWarm,setNewWarm] = useState(() => read("warmDraft",false) && !!initialDrafts.newWarm)
  const [agentState,setAgentState] = useState<AgentState>()
  const [agentError,setAgentError] = useState("")
  const [sources,setSources] = useState<string[]>()
  const [brainPage,setBrainPage] = useState<BrainPage>("status")
  const agentLoad = useRef(0)
  const [saving,setSaving] = useState(false)
  const [offline,setOffline] = useState(() => read("xiaonuanOffline",false))
  const initial = initialDrafts[newWarm ? "newWarm" : "new"]
  const drafts = useRef(initialDrafts)
  const [draft, setDraft] = useState(() => typeof initial?.content === "string" ? initial.content : "")
  const [files, setFiles] = useState<Attachment[]>([])
  const draftFiles = useRef(new Map<string,Attachment[]>())
  const [detailed, setDetailed] = useState(false)
  const [skill, setSkill] = useState<Shortcut | undefined>(() => initial?.skill)
  const [skillIndex, setSkillIndex] = useState(0)
  const [suggest, setSuggest] = useState(false)
  const [browse, setBrowse] = useState(false)
  const [group, setGroup] = useState<Group>("all")
  const parsed = readComposer(draft, custom)
  const options = (browse ? readComposer("/",custom) : parsed)?.options
  const candidates = suggest ? options?.filter(o => group === "all" || !!o.agent === (group === "agents")) : undefined
  const [sending, setSending] = useState(false)
  const [preparing,setPreparing] = useState(false)
  const [committing,setCommitting] = useState(false)
  const [modal, setModal] = useState<Modal>(null)
  const [artifactSource, setArtifactSource] = useState<Message>()
  const [preview, setPreview] = useState<{file:Attachment; message?:Message}>()
  const [editing, setEditing] = useState<Shortcut>()
  const [showModels, setShowModels] = useState(false)
  const [toast, setToast] = useState("")
  const [storageFull, setStorageFull] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const initialSnapshot = useRef<{chats:Chat[];workspaces:Workspace[]} | null>(null)
  const [editingMessage, setEditingMessage] = useState<{chatId:string; messageId:string} | null>(null)
  const [pendingProjectId, setPendingProjectId] = useState<string | undefined>()
  const input = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const composer = useRef<HTMLFormElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const active = useRef<AbortController | null>(null)
  const timer = useRef(0)
  const current = chats.find(chat => chat.id === id)
  const warm = current ? current.agent === "xiaonuan" : newWarm
  const projectScope=current?.projectId ?? pendingProjectId
  const recentId=useMemo(()=>current?.agent==="xiaonuan" ? undefined : recentAgentChat(chats,projectScope),
    [chats,projectScope,current?.agent])
  const resumeAgent=recentId ? ()=>switchChat(recentId) : undefined
  const commandTitle = ["技能与智能体（/）", warm && "小暖", skill && "/" + skill.name].filter(Boolean).join(" · ")
  const draftKey = id || newDraftKey(warm,pendingProjectId)
  const includedFiles = files.filter(file => !file.excluded)
  const hasQuestion = !!draft.trim() || !!includedFiles.length
  const ids: string[] = settings.mode === "site" ? siteModels : modelList(settings.models)
  const modelReady = !!settings.model && ids.includes(settings.model) && (!(settings.mode === "site" || settings.needsSecret) || !!settings.secret)
  const online = modelReady && (!warm || !offline)
  const model = warm && !online ? "本机离线" : settings.model
  function chooseOffline(value:boolean) {
    setOffline(value)
    if (!write("xiaonuanOffline",value)) notify("离线选择仅在当前页面有效。")
  }
  function reloadAgent() {
    const seq = ++agentLoad.current
    setAgentError("")
    void fetchAgent().then(data => {
      if (seq === agentLoad.current) setAgentState(data)
    },error => {
      if (seq === agentLoad.current) { setAgentState(undefined); setAgentError(error.message) }
    })
  }
  function showAgent(refs?:string[],page:BrainPage="status") {
    setBrainPage(page)
    setSources(refs)
    setSuggest(false)
    setShowModels(false)
    setModal("agent")
    if (warm || modal==="agent") reloadAgent()
  }
  async function updateAgent(action:AgentAction) {
    if (!agentState || active.current || saving) throw new Error("请等待当前操作完成。")
    setSaving(true)
    ++agentLoad.current
    try {
      setAgentState(await changeAgent(action,agentState.version))
      setAgentError("")
    } catch (error) {
      reloadAgent()
      throw error
    } finally { setSaving(false) }
  }
  const usingAgent=warm || modal==="agent"
  useEffect(() => {
    if (!usingAgent) return
    reloadAgent()
    const refresh = () => { if (!active.current) reloadAgent() }
    window.addEventListener("focus",refresh)
    return () => { window.removeEventListener("focus",refresh); ++agentLoad.current; setAgentState(undefined); setAgentError("") }
  }, [usingAgent])
  const close = () => {
    setModal(null)
    setArtifactSource(undefined)
    setPreview(undefined)
  }

  useEffect(() => {
    let cancelled = false
    loadWorkspaceData().then(snapshot => {
      if (cancelled) return
      initialSnapshot.current = snapshot
      setChats(snapshot.chats)
      setWorkspaces(snapshot.workspaces)
      setLoaded(true)
    }).catch(() => {
      if (!cancelled) setLoadFailed(true)
    })
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    const ctrl = new AbortController()
    fetch("/api/config", { signal: ctrl.signal })
      .then(r => r.json())
      .then(data => { if (Array.isArray(data.models)) setSiteModels(data.models) })
      .catch(() => {})
    return () => ctrl.abort()
  }, [])
  useEffect(() => {
    if (!loaded) return
    const initial = initialSnapshot.current
    initialSnapshot.current = null
    if (initial?.chats === chats && initial.workspaces === workspaces) return
    function persist() {
      window.removeEventListener("pagehide", persist)
      window.clearTimeout(timer)
      void saveWorkspaceData(chats, workspaces).then(saved => setStorageFull(!saved))
    }
    const timer = window.setTimeout(persist, sending ? 350 : 0)
    window.addEventListener("pagehide", persist)
    return () => { window.clearTimeout(timer); window.removeEventListener("pagehide", persist) }
  }, [chats, workspaces, loaded, sending])
  useEffect(() => {
    if (!loaded) return
    const persist = () => {
      saveDraft(draftKey, draft, skill)
      write("warmDraft", draftKey === "newWarm")
    }
    const timer = window.setTimeout(persist, 350)
    window.addEventListener("pagehide", persist)
    return () => { window.clearTimeout(timer); window.removeEventListener("pagehide", persist) }
  }, [draft, skill, draftKey, loaded])
  useEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = Math.min(el.scrollHeight, 210) + "px"
  }, [draft, id, files])
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!composer.current?.contains(e.target as Node)) setSuggest(false)
      if (!menu.current?.contains(e.target as Node)) setShowModels(false)
    }
    function escape(e: KeyboardEvent) { if (e.key === "Escape") { setShowModels(false); setSuggest(false) } }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", escape)
    }
  }, [])
  function notify(text: string) {
    setToast(text)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(""), 3200)
  }
  function focus() {
    requestAnimationFrame(() => {
      // A reply or file read can finish while the user is typing in the sidebar.
      if (!document.activeElement?.closest(".side-shell,.warm-panel")) input.current?.focus()
    })
  }
  function saveDraft(key: string, content: string, selectedSkill?: Shortcut) {
    const next = {...drafts.current}
    if (content.trim()) next[key] = {content, skill:selectedSkill}
    else delete next[key]
    drafts.current = next
    if (!write("drafts", next)) setStorageFull(true)
  }
  function clearRemovedDrafts(remaining: Chat[]) {
    const ids = new Set(remaining.map(chat => chat.id))
    const next = {...drafts.current}
    for (const chat of chats) if (!ids.has(chat.id)) {
      delete next[chat.id]
      draftFiles.current.delete(chat.id)
    }
    drafts.current = next
    if (!write("drafts", next)) setStorageFull(true)
  }
  function chooseAgent(body:string, selected?:Shortcut, typed = false) {
    if (!warm && active.current) { notify("请先停止当前回复，再切换到小暖。"); return }
    if (!warm && current) {
      saveDraft(current.id, typed ? "" : draft, skill)
      setPendingProjectId(current.projectId)
      setId(null)
      setEditingMessage(null)
      if (!typed) setFiles([])
      const saved = drafts.current[newDraftKey(true,current.projectId)]
      setDraft(body || saved?.content || "")
      setSkill(selected || (saved ? saved.skill : skill))
      notify("已打开独立的小暖对话，原对话留在历史里。")
    } else {
      const saved = !current && !warm && !body ? drafts.current[newDraftKey(true,pendingProjectId)] : undefined
      setDraft(body || saved?.content || "")
      if (selected || saved) setSkill(selected || saved?.skill)
      if (!current && !warm) saveDraft(draftKey, "")
    }
    setNewWarm(true)
    close()
  }
  function leaveAgent() {
    if (sending || saving) return
    const project = current?.projectId || pendingProjectId
    switchChat(null,project)
    // Keep an active skill when removing just the agent. An existing ordinary
    // draft keeps its own selection and never inherits the agent's text.
    if (skill && !drafts.current[newDraftKey(false,project)]) setSkill(skill)
    notify("已返回普通对话，小暖草稿已单独保留。")
  }
  function startAgent() {
    if (sending || saving) return
    // Entering from the panel always has its own draft, even on a blank home.
    switchChat(null,current?.projectId || pendingProjectId,true)
  }
  function discussGoal(content:string) {
    if (sending || saving || !warm || draft.trim() || skill || files.length || editingMessage) return
    close()
    setDraft("我的目标是「"+content+"」。帮我想想，第一步可以做什么？")
    focus()
  }
  function pick(selected:Option) {
    if (selected.agent) chooseAgent(browse && (!current || warm) ? draft : "", undefined, !browse)
    else {
      setSkill(selected)
      if (!browse) setDraft("")
    }
    setSuggest(false)
    setShowModels(false)
    focus()
  }
  function chooseGroup(next:Group) {
    setGroup(next)
    setSkillIndex(0)
    focus()
  }
  function openCommands() {
    setBrowse(true)
    setSuggest(true)
    chooseGroup("all")
    setShowModels(false)
  }
  function compose(text: string, composing = false) {
    const cmd = !composing ? readComposer(text, custom) : null
    if (cmd?.agent) chooseAgent(cmd.body,cmd.skill,true)
    else {
      if (cmd?.skill) setSkill(cmd.skill)
      setDraft(cmd?.body ?? text)
    }
    setBrowse(false)
    setGroup(cmd?.group || "all")
    setSkillIndex(0)
    setSuggest(!!cmd?.options && (!(warm || cmd.agent) || cmd.options.length > 0))
    setShowModels(false)
  }
  function switchChat(next: string | null, projectId?: string, asWarm = false) {
    saveDraft(draftKey, draft, skill)
    if (files.length && !editingMessage) draftFiles.current.set(draftKey,files)
    else draftFiles.current.delete(draftKey)
    if (!committing) active.current?.abort()
    close()
    setId(next)
    setNewWarm(asWarm)
    setPendingProjectId(next ? undefined : projectId)
    const nextKey=next || newDraftKey(asWarm,projectId)
    const saved = drafts.current[nextKey]
    const savedContent = typeof saved?.content === "string" ? saved.content : ""
    setSkill(saved?.skill || chats.find(c => c.id === next)?.messages.findLast(m => m.role === "user")?.skill)
    setSuggest(false)
    setDraft(savedContent)
    setFiles(draftFiles.current.get(nextKey) || [])
    draftFiles.current.delete(nextKey)
    setEditingMessage(null)
    setShowModels(false)
    focus()
  }
  function saveSettings(next: Settings, preferencesOnly = false) {
    const saved = storeSettings(next)
    setSettings(next)
    if (!preferencesOnly) chooseOffline(false)
    close()
    setShowModels(false)
    notify(saved ? (preferencesOnly ? "已保存回复偏好" : "已选择 " + next.model) : "设置仅在当前页面有效，浏览器存储不可用。")
    focus()
  }
  function shortcuts(next: Shortcut[]) {
    setCustom(next)
    if (skill && editing?.id === skill.id) setSkill(next.find(s => s.id === skill.id))
    if (!browse) setDraft("")
    setSuggest(false)
    focus()
    if (!write("shortcuts", next)) notify("浏览器存储已满，刷新后将丢失改动。")
    close()
  }
  async function attach(list?: FileList | File[]) {
    if (!list?.length) return
    const incoming = Array.from(list)
    const accepted: Attachment[] = []
    for (const f of incoming) {
      if (!fileTypes.split(",").some(ext => f.name.toLowerCase().endsWith(ext))) {
        notify("请上传 TXT、Markdown、CSV 或代码等纯文本文件。")
        continue
      }
      if (!f.size || f.size > 200 * 1024) {
        notify("请选择 200 KB 以内的非空文本文件。")
        continue
      }
      try {
        const text = new TextDecoder("utf-8", { fatal:true }).decode(await f.arrayBuffer())
        if (text.length > 55000) {
          notify("附件过长，请控制在 5.5 万字以内。")
          continue
        }
        if (!text.trim() || text.includes("\0")) {
          notify("请选择包含文字的纯文本文件。")
          continue
        }
        if (files.some(item => item.name === f.name) || accepted.some(item => item.name === f.name)) continue
        accepted.push({id:crypto.randomUUID(), name:f.name, text, mime:f.type, size:f.size})
      } catch { notify("无法读取文件，请使用 UTF-8 编码的文本。") }
    }
    if (accepted.length) {
      setFiles(old => [...old, ...accepted].slice(0, 5))
      focus()
    }
  }
  function editMessage(message: Message) {
    if (!current || message.role !== "user" || !message.id) return
    setEditingMessage({chatId:current.id, messageId:message.id})
    setDraft(message.content)
    setFiles(message.attachments || (message.file ? [message.file] : []))
    setSkill(message.skill)
    setSuggest(false)
    focus()
  }
  function branchMessage(index: number) {
    if (!current || sending) return
    saveDraft(current.id, draft, skill)
    const messages = current.messages.slice(0, index + 1)
    const sourceIds = new Set(messages.map(message => message.id))
    const branch: Chat = {
      ...current,
      id: crypto.randomUUID(),
      title: current.title + " · 分支",
      messages,
      artifacts:current.artifacts?.filter(item => sourceIds.has(item.messageId)),
      createdAt: Date.now(),
      updated: Date.now()
    }
    setChats(old => [branch, ...old])
    setId(branch.id)
    setEditingMessage(null)
    setDraft("")
    setFiles([])
    setSkill(branch.messages.findLast(m => m.role === "user")?.skill)
    setSuggest(false)
    focus()
    notify("已从这条消息创建分支")
  }
  function removeProject(projectId: string) {
    if (pendingProjectId === projectId && !current) {
      saveDraft(draftKey, "")
    }
    setWorkspaces(old => old.filter(item => item.id !== projectId))
    setChats(old => old.map(chat => chat.projectId === projectId ? {...chat, projectId:undefined} : chat))
    setPendingProjectId(old => old === projectId ? undefined : old)
  }
  function changeContext(messageId: string, value: Message["context"]) {
    if (!current) return
    setChats(old => old.map(chat => chat.id === current.id ? {
      ...chat,
      updated: Date.now(),
      messages: chat.messages.map(message => message.id === messageId ? {...message, context:value} : message)
    } : chat))
  }
  function previewFile(file:Attachment, message?:Message) {
    setPreview({file,message})
    setModal("attachment")
  }
  function toggleFile() {
    if (!preview) return
    const {file,message} = preview
    const updated = {...file, excluded:!file.excluded}
    const replace = (list:Attachment[]) => list.map(item => item === file ? updated : item)
    if (message && current) {
      setChats(old => old.map(chat => chat.id === current.id ? {...chat,
        messages:chat.messages.map(m => m.id === message.id ? {...m,attachments:replace(m.attachments || [])} : m)
      } : chat))
    }
    setFiles(replace)
    close()
  }
  function saveArtifact(message: Message) {
    if (!current || !message.content) return
    download(message.content, `${current.title}-${message.model || "AI"}`, "md")
    notify("已下载 Markdown 文档")
  }
  function prepareRequest(retry = false) {
    const selected = parsed?.skill || skill
    const questionContent = (parsed?.body || draft).trim() ||
      (selected ? "请按照当前技能处理附件。" : "请总结这份附件的要点。")
    const attachments = files.length ? files : undefined
    const question: Message = {role:"user", content:questionContent, attachments, skill:selected}
    let messages: Message[]
    if (retry) messages = current!.messages.slice(0,-1)
    else if (!hasQuestion) messages = current?.messages || []
    else if (editingMessage && current?.id === editingMessage.chatId) {
      const index = current.messages.findIndex(m => m.id === editingMessage.messageId)
      question.id = editingMessage.messageId
      messages = [...current.messages.slice(0,Math.max(0,index)), question]
    } else messages = [...current?.messages || [], question]
    const editOf = !retry && editingMessage && current?.id === editingMessage.chatId ?
      current.messages.find(m => m.id === editingMessage.messageId)?.warm?.turn : undefined
    const workspace = workspaces.find(item => item.id === (current?.projectId || pendingProjectId))
    const instruction = [settings.instruction, workspace?.instruction, (retry ? messages.at(-1)?.skill : selected)?.prompt].filter(Boolean).join("\n\n")
    return {messages, instruction, selected, question, editOf, detailed, summarize:current?.summarize === true, hasQuestion}
  }
  async function send(retry = false) {
    if (!loaded || saving) return
    if (active.current || (!hasQuestion && !retry)) { if (!sending) focus(); return }
    if (!retry && candidates?.length) { pick(candidates[skillIndex] || candidates[0]); return }
    if (!retry && parsed?.exact) { pick(parsed.exact); return }
    if (!warm && !retry && parsed?.agent) { chooseAgent(parsed.body,parsed.skill,true); focus(); return }
    if (!warm && !online) { setModal("settings"); return }
    const prepared = prepareRequest(retry)
    const {messages,question,selected,instruction,summarize} = prepared
    const latest = messages.at(-1)
    if (retry && (latest?.role !== "user" || latest.context === "excluded")) {
      notify("请先将最后一个问题纳入上下文，再重新生成。")
      return
    }
    if (retry && (latest?.warm?.control || latest?.warm?.local)) { showAgent(); return }
    if (!retry && editingMessage && current && warm) {
      const original = current.messages.find(m => m.id === editingMessage.messageId)
      if (original?.warm?.control && original.content === question.content && !question.skill && !question.attachments?.length) {
        setDraft(""); setEditingMessage(null); focus(); notify("内容未变化，本机操作没有重复执行。")
        return
      }
    }
    question.id ||= crypto.randomUUID()
    question.createdAt = Date.now()
    const chatId = current?.id || crypto.randomUUID()
    const title = current?.title || (includedFiles.length && !draft.trim() ? includedFiles[0].name : question.content).replace(/\s+/g, " ").slice(0, 30)
    const controller = new AbortController()
    const {signal} = controller
    active.current = controller
    setSending(true)
    setPreparing(warm)
    setShowModels(false)
    setSuggest(false)
    let content = ""
    let usage: Message["usage"]
    let answerMeta:Message["warm"]
    let answerModel = model
    let started = false
    let ticket:string | undefined
    let frame = 0
    let timeout = 0
    const startedAt = performance.now()
    const answerId = crypto.randomUUID()
    function render(flags: Partial<Message> = {}, initial = false) {
      const answer: Message = {id:answerId, createdAt:Date.now(), role:"assistant", model:answerModel, content,
        latencyMs:Math.round(performance.now() - startedAt), ...(answerMeta ? {warm:answerMeta} : {}),
        ...(usage ? {usage} : {}), ...flags}
      setChats(old => {
        const existing = old.find(chat => chat.id === chatId)
        if (!initial && existing?.messages.at(-1)?.id !== answerId) return old
        const chat: Chat = {
          ...(existing || {id:chatId, title, createdAt:answer.createdAt, projectId:pendingProjectId}),
          ...(warm ? {agent:"xiaonuan" as const} : {}),
          updated:answer.createdAt!,
          messages:[...(initial ? messages : existing!.messages.slice(0,-1)), answer]
        }
        return [chat, ...old.filter(c => c.id !== chatId)]
      })
    }
    function restartTimer() {
      clearTimeout(timeout)
      timeout = window.setTimeout(() => controller.abort("timeout"), 120000)
    }
    restartTimer()
    try {
      let payload
      let reminder:string | undefined
      let local:string | undefined
      if (warm) {
        const context = await prepareAgent({...prepared, hasQuestion:true, online},false,signal)
        const {plan} = context
        ticket = plan.ticket
        signal.throwIfAborted()
        if (plan.requiresModel) {
          if (modelReady) {
            setShowModels(true)
            notify("技能和附件需要使用模型。请选择一个模型，再发送保留的正文。")
          } else {
            notify("使用技能或附件需要选择模型。已保留正文。")
            setModal("settings")
          }
          return
        }
        if (retry && latest?.warm && latest.warm.epoch !== plan.epoch) {
          notify("记忆设置已变化。为保护旧内容，请重新输入问题。")
          return
        }
        local = plan.local
        reminder = plan.reminder
        if (local) answerModel = plan.control ? "本机处理" : "本机离线"
        else payload = contextFor(context.messages, context.instruction, detailed, summarize)
        messages[messages.length-1] = {...latest!,warm:context.warm}
        answerMeta = {...context.warm, refs:plan.refs}
      } else {
        payload = contextFor(messages.filter(m => !m.warm), instruction, detailed, summarize)
      }
      started = true
      setPreparing(false)
      setId(chatId)
      if (!retry) {
        saveDraft(draftKey, "")
        setDraft(""); setFiles([]); setSkill(selected); setEditingMessage(null)
      }
      if (pendingProjectId) setPendingProjectId(undefined)
      render({}, true)
      if (payload) {
        content = await complete(settings, payload, signal, (text:string) => {
          content = text
          restartTimer()
          if (!frame) frame = requestAnimationFrame(() => { render(); frame = 0 })
        }, (metadata: {usage?: Message["usage"]}) => { usage = metadata.usage })
      }
      signal.throwIfAborted()
      if (ticket) {
        setCommitting(true)
        clearTimeout(timeout)
        await commit(ticket)
        ticket = undefined
        reloadAgent()
      }
      if (local) content = local
      // A successful regeneration replaces the previous answer. Keep its local-only
      // reminder visible without consuming another reminder or sending it upstream.
      const previous = retry ? current?.messages.at(-1) : undefined
      if (!reminder && previous?.warm?.modelLength != null) {
        reminder = previous.content.slice(previous.warm.modelLength).trim()
      }
      if (reminder && answerMeta) {
        answerMeta = {...answerMeta, modelLength:content.length}
        content += "\n\n" + reminder
      }
      render()
    } catch (error) {
      const stopped = signal.aborted && signal.reason !== "timeout"
      const reason = signal.aborted ? "等待回复超时，请重试。" : (error as Error).message
      if (!started) { if (!stopped) notify(reason) }
      else if (stopped) render({stopped:true})
      else render({error:reason})
      if (warm && !stopped) reloadAgent()
    } finally {
      discard(ticket)
      clearTimeout(timeout)
      cancelAnimationFrame(frame)
      active.current = null
      setPreparing(false)
      setCommitting(false)
      setSending(false)
      focus()
    }
  }
  function restoreBackup(backup: Backup) {
    if (backup.kind === "project") {
      const incoming = importProject(backup, workspaces)
      setWorkspaces(old => [...old, incoming.project])
      setChats(old => [...incoming.chats, ...old])
      close()
      notify(`已导入“${incoming.project.name}”，共 ${incoming.chats.length} 个对话`)
      return
    }
    setChats(backup.chats)
    setWorkspaces(backup.workspaces)
    setCustom(backup.shortcuts)
    const saved = write("shortcuts", backup.shortcuts)
    switchChat(null)
    clearRemovedDrafts([])
    notify(saved ? `已恢复 ${backup.chats.length} 个对话` : "自定义技能仅在当前页面有效，浏览器存储不可用。")
  }

  const sidePage = modal === "settings" || modal === "history" || modal === "projects" || modal === "archive" ? modal : null
  const pendingProject = !current && pendingProjectId ? workspaces.find(item => item.id === pendingProjectId) : undefined
  const contextToggle = current ? () => setChats(old => old.map(chat => chat.id === current.id ? {...chat,summarize:!chat.summarize} : chat)) : undefined
  return <div className={`app ${scene} ${current ? "in-chat" : "home"}${modal === "agent" ? " agent-open" : ""}`}>
    <Coast scene={scene}/>
    <Sidebar page={sidePage} go={setModal} close={close} loaded={loaded} busy={sending || saving}
      warm={warm} inspecting={modal==="agent"} inspectAgent={()=>modal==="agent" ? close() : showAgent()}
      home={() => {if (current || pendingProject) switchChat(null); else {close(); focus()}}}
      initial={settings} siteModels={siteModels} save={saveSettings}
      scene={scene} setScene={next => {setScene(next); write("scene",next)}}
      chats={chats} current={current?.id} workspaces={workspaces} open={switchChat}
      workspacesChange={setWorkspaces} removeProject={removeProject}
      backup={() => exportBackup({kind:"workspace", chats, workspaces, shortcuts:custom})}
      restore={backup => {
        if (active.current) { notify("请等待本次回复完成后再导入。"); close(); return }
        restoreBackup(backup)
      }}
      create={projectId => switchChat(null, projectId)} change={items => {
        if (active.current) { if (!committing) active.current.abort(); notify(committing ? "正在保存本次回复，请稍后再修改。" : "生成已停止，请再次确认修改。"); close(); return }
        setChats(items)
        if (id && !items.some(c => c.id === id)) switchChat(null)
        if (items.length < chats.length) clearRemovedDrafts(items)
      }}/>
    <header className="topbar">
      <button className="open-sidebar nav-icon" aria-label="打开侧边栏" title="打开侧边栏" aria-expanded={!!sidePage}
        onClick={() => setModal(loaded ? "history" : "settings")}><PanelLeft/></button>
      <button className="brand" onClick={() => pendingProject ? switchChat(null) : focus()} aria-label="回到工作台" title="回到工作台"><Brand/></button>
      {current && <h1>{current.title}</h1>}
      <nav>
        {!current && <Clock/>}
        {current && <button className="brain-open" title="小暖的大脑面板" aria-label="打开小暖大脑面板"
          aria-expanded={modal==="agent"} onClick={()=>modal==="agent" ? close() : showAgent()}>
          {warm ? <BrainCircuit/> : <Sun/>}<span>{warm?"大脑面板":"小暖"}</span></button>}
        {!!current?.artifacts?.length && <button className="nav-icon" title="对话工件" aria-label="对话工件"
          onClick={() => {setArtifactSource(undefined); setModal("artifacts")}}><Files/></button>}
        {current && <button className="nav-icon mobile-new" title="新对话" aria-label="新对话" onClick={() => switchChat(null)}><SquarePen/></button>}
      </nav>
    </header>

    <main>
      {current ? <Thread key={current.id} messages={current.messages} sending={sending && !preparing} showAgent={showAgent}
        settings={() => setModal("settings")} retry={() => send(true)} edit={editMessage} branch={branchMessage} context={changeContext} save={saveArtifact}
        collect={message => { setArtifactSource(message); setModal("artifacts") }} preview={previewFile}/> :
        warm && <Welcome state={agentState} disabled={!loaded || saving || sending}
          resume={resumeAgent} inspect={page=>showAgent(undefined,page)}/>} 
      <div className="workspace">
        {pendingProject && <div className="project-indicator"><Folder/><span>{pendingProject.name}</span>
          <button className="icon" aria-label="退出当前项目" onClick={() => switchChat(null,undefined,warm)}><X/></button>
        </div>}
        <form ref={composer} className="composer" onSubmit={e => { e.preventDefault(); void send() }}
          onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void attach(e.dataTransfer.files) }}>
          {candidates && <SkillMenu options={candidates} index={skillIndex} pick={pick} group={group} changeGroup={chooseGroup}
            edit={item => {setEditing(item); setModal("shortcut"); setSuggest(false)}}/>}
          {editingMessage && <div className="editing-bar"><span>正在编辑消息</span><button type="button" className="icon" aria-label="取消编辑" onClick={() => {
            setEditingMessage(null); setDraft(""); setFiles([]); setSkill(undefined); focus()
          }}><X/></button></div>}
          {(warm || skill) && <div className="composer-modes">
          {warm && <span className="warm-tag">
            <button type="button" aria-label="小暖" aria-expanded={modal === "agent"} title="查看小暖状态和记忆"
              onClick={() => modal === "agent" ? close() : showAgent()}>小暖<ChevronDown size={14}/></button>
            <button type="button" aria-label="退出小暖" title="退出小暖，保留本次草稿" disabled={saving || sending} onClick={leaveAgent}><X size={14}/></button>
          </span>}
          {skill && <span className="skill-tag">/{skill.name}<button type="button" aria-label="移除技能"
            onClick={() => { setSkill(undefined); focus() }}><X/></button></span>}
          {warm && <span role="status" className="warm-state">{agentError ? <button type="button" onClick={() => showAgent()}>加载失败 · 重试</button> : committing ? "正在保存…" : preparing ? "正在处理…" : !agentState ? "读取记忆中…" : !agentState.reference ? "记忆已暂停" : online ? skill && skill.id !== "plan" ? "任务模式" : "可参考本机记忆" : "本机运行"}</span>}
          </div>}
          {!!files.length && <div className="files" aria-label="待发送附件">{files.map(item => <div className="file" key={item.id || item.name}>
            <button type="button" className="file-open" aria-label={`预览附件 ${item.name}`} onClick={() => previewFile(item)}>
              {item.excluded ? <EyeOff/> : <FileText/>}<span>{item.name}</span>{item.excluded && <small>已排除</small>}
            </button><button type="button" className="icon" onClick={() => setFiles(old => old.filter(file => file !== item))} title="移除附件" aria-label={`移除${item.name}`}><X/></button>
          </div>)}</div>}
          <textarea ref={input} value={draft} rows={1} aria-label="输入消息" maxLength={60000} disabled={!loaded} readOnly={preparing}
            placeholder={loadFailed ? "本机数据读取失败，请刷新重试。" : !loaded ? "正在载入本机数据…" : skill ? "请输入内容或添加文本附件…" : warm ? online ? "和小暖聊聊，或输入 / 选择技能" : "试试“记住我每天能复习 20 分钟”" : current ? "继续提问，输入 / 选择技能或智能体" : "普通对话，输入 / 选择技能或智能体"}
            aria-controls={candidates ? "skills" : undefined} aria-autocomplete="list"
            aria-activedescendant={candidates?.length ? "skill-"+skillIndex : undefined}
            onCompositionEnd={e => compose(e.currentTarget.value)}
            onChange={e => compose(e.target.value, (e.nativeEvent as InputEvent).isComposing)}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              if (candidates && !e.shiftKey) {
                if (e.key === "Escape") { e.preventDefault(); setSuggest(false); return }
                if (candidates.length && ["ArrowDown","ArrowUp"].includes(e.key)) {
                  e.preventDefault()
                  setSkillIndex((skillIndex + (e.key === "ArrowUp" ? -1 : 1) + candidates.length) % candidates.length)
                  return
                }
                if (candidates.length && ["Enter","Tab"].includes(e.key)) {
                  e.preventDefault()
                  pick(candidates[skillIndex] || candidates[0])
                  return
                }
              }
              if (e.key === "Backspace" && !draft && skill) {setSkill(undefined); return}
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                if (!sending) void send()
              }
            }}
             onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); void attach(e.clipboardData.files) } }}/>
          <div className="tools">
            <button type="button" className="icon command-open" aria-label="技能与智能体" title={commandTitle}
              data-mode={warm ? "agent" : skill ? "skill" : "slash"} aria-haspopup="listbox"
              aria-expanded={!!candidates} aria-controls={candidates ? "skills" : undefined}
              onClick={() => candidates ? setSuggest(false) : openCommands()}>
              {warm ? <Sun size={22}/> : skill ? <SkillIcon id={skill.id}/> : <Slash aria-hidden="true"/>}
            </button>
            <div className="models" ref={menu}>
              <button className="pill model" type="button" aria-expanded={showModels}
                onClick={() => {setSuggest(false); ids.length ? setShowModels(v => !v) : setModal("settings")}}>
                <Sparkles/><span>{model || "选择模型"}</span><ChevronDown/>
              </button>
              {showModels && <div className="menu">
                {warm && <button type="button" onClick={() => {chooseOffline(true);setShowModels(false);focus()}}>本机离线{!online && <Check/>}</button>}
                {ids.map(name => <button key={name} type="button" onClick={() => modelReady ? saveSettings({...settings, model:name}) : setModal("settings")}>
                  <span>{name}</span>{name === model && <Check/>}</button>)}
                <button type="button" onClick={() => {setShowModels(false); setModal("settings")}}><Settings2/>模型设置</button>
              </div>}
            </div>
            <button className="pill think" type="button" aria-label="深入分析" disabled={warm && !online} aria-pressed={detailed} title="通过提示词让模型补充依据和步骤" onClick={() => setDetailed(v => !v)}><Brain/><span>深入分析</span></button>
            {draft.length > 0 && <span className="context-count">{draft.length} 字</span>}
            {(current || files.length > 0 || warm) && <button type="button" className="icon context-open" aria-label="上下文预览" title="查看将发送的内容"
              disabled={sending} onClick={() => setModal("context")}><Layers/><span>上下文</span></button>}
             <input type="file" hidden ref={picker} accept={fileTypes} multiple onChange={e => {void attach(e.target.files || undefined); e.target.value = ""}}/>
            <button type="button" title="添加文本附件（TXT、Markdown、CSV、代码）" aria-label="添加附件" className="icon clip" onClick={() => picker.current?.click()}><Paperclip/></button>
            {sending ? <button className="send" type="button" key="stop" title="停止生成" aria-label="停止生成" disabled={committing} onClick={() => active.current?.abort()}><Square size={16} fill="currentColor"/></button> :
               <button className="send" key="submit" title="发送（Enter），Shift + Enter 换行" aria-label="发送" disabled={!hasQuestion || saving}><ArrowUp strokeWidth={2.5}/></button>}
          </div>
        </form>
        {current && <p className="disclaimer">内容由 AI 生成，请核对重要信息</p>}
      </div>
    </main>
    {modal === "attachment" && preview && <AttachmentPanel {...preview} close={close} toggle={toggleFile}/>}
    {modal === "agent" && <Suspense fallback={<div className="toast" role="status">正在打开小暖面板…</div>}>
      <AgentPanel key={sources?.join("/") || brainPage} initial={brainPage} state={agentState} error={agentError} refs={sources}
        model={modelReady && !offline ? settings.model : "本机离线"} skill={warm?skill?.name:undefined}
        warm={warm} start={startAgent} resume={resumeAgent} messages={warm?current?.messages:undefined}
        settings={modelReady && !offline ? settings : undefined} configure={()=>setModal("settings")}
        discuss={warm && !draft.trim() && !skill && !files.length && !editingMessage ? discussGoal : undefined}
        busy={saving || sending} sending={sending} change={updateAgent} reload={reloadAgent} close={close}/>
    </Suspense>}
    {modal === "context" && (warm ? <WarmContextPanel {...prepareRequest()} online={online} close={close} toggle={contextToggle}/> :
      <ContextPanel {...prepareRequest()} close={close} toggle={contextToggle}/>)}
    {modal === "artifacts" && current && <ArtifactPanel chat={current} source={artifactSource} close={close}
      change={artifacts => setChats(old => old.map(chat => chat.id === current.id ? {...chat, artifacts, updated:Date.now()} : chat))}/>}
    {modal === "shortcut" && <ShortcutPanel custom={custom} close={close} value={editing}
      save={value => shortcuts(editing ? custom.map(t => t.id === value.id ? value : t) : [...custom, value])}
      remove={() => shortcuts(custom.filter(t => t.id !== editing?.id))}/>}
    {(toast || storageFull) && <div className="toast" role="status">{toast || "浏览器存储已满，请导出并清理旧对话。新消息暂未保存。"}</div>}
  </div>
}
createRoot(document.getElementById("root")!).render(<App/>)
