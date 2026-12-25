import { endpoint, modelList } from "./api.js"
import type { Artifact } from "./artifacts"

export type Attachment = {
  id?: string
  name: string
  text: string
  excluded?: boolean
  mime?: string
  size?: number
}
export type Message = {
  // Store opaque provenance only. Recalled facts live in the separate agent library.
  warm?: {epoch:string; turn:string; refs?:string[]; control?:boolean; local?:boolean; modelLength?:number}
  id?: string
  createdAt?: number
  role: "user" | "assistant"
  content: string
  file?: Attachment
  attachments?: Attachment[]
  skill?: Shortcut
  model?: string
  error?: string
  stopped?: boolean
  context?: "pinned" | "excluded"
  latencyMs?: number
  usage?: {
    promptTokens?: number
    completionTokens?: number
    totalTokens?: number
  }
}
export type Chat = {
  agent?: "xiaonuan"
  id: string
  title: string
  messages: Message[]
  updated: number
  createdAt?: number
  projectId?: string
  pinned?: boolean
  archived?: boolean
  tags?: string[]
  artifacts?: Artifact[]
  summarize?: boolean
}
export type Workspace = {
  id: string
  name: string
  createdAt: number
  updated: number
  instruction?: string
}
export type Shortcut = { id: string; name: string; prompt: string }
export type Settings = {
  mode: "direct" | "site"
  base: string
  models: string
  model: string
  secret: string
  needsSecret?: boolean
  stream: boolean
  instruction: string
}
export type Scene = "mist" | "sea" | "sunset" | "night" | "plain"
const prefix = "workspace.v1."
export function read<T>(key: string, fallback: T, session = false): T {
  try {
    const item = (session ? sessionStorage : localStorage).getItem(prefix + key)
    return item === null ? fallback : JSON.parse(item) ?? fallback
  } catch { return fallback }
}
export function write(key: string, value: unknown, session = false) {
  try {
    const store = session ? sessionStorage : localStorage
    if (value == null) store.removeItem(prefix + key)
    else store.setItem(prefix + key, JSON.stringify(value))
    return true
  } catch { return false }
}

export function normalizeChats(items: Chat[]): Chat[] {
  return (Array.isArray(items) ? items : []).map(chat => ({
    ...chat,
    id: chat.id || crypto.randomUUID(),
    title: chat.title || "未命名对话",
    updated: Number(chat.updated) || Date.now(),
    createdAt: Number(chat.createdAt) || Number(chat.updated) || Date.now(),
    tags: Array.isArray(chat.tags) ? [...new Set(chat.tags.filter(tag => typeof tag === "string")
      .map(tag => tag.trim().slice(0, 18)).filter(Boolean))].slice(0, 6) : undefined,
    messages: (Array.isArray(chat.messages) ? chat.messages : []).map(({file, ...message}) => ({
      ...message,
      id: message.id || crypto.randomUUID(),
      createdAt: Number(message.createdAt) || Number(chat.updated) || Date.now(),
      attachments: message.attachments || (file ? [file] : undefined)
    }))
  }))
}

export function normalizeWorkspaces(items: Workspace[]): Workspace[] {
  return (Array.isArray(items) ? items : []).filter(item => item && item.id && item.name)
    .map(item => ({
      id: item.id,
      name: item.name.trim().slice(0, 40) || "未命名项目",
      createdAt: Number(item.createdAt) || Date.now(),
      updated: Number(item.updated) || Number(item.createdAt) || Date.now(),
      instruction: typeof item.instruction === "string" ? item.instruction.trim().slice(0, 4000) || undefined : undefined
    }))
}
export function getSettings(): Settings {
  const config = read<Omit<Settings, "secret">>("api", {
    mode: "direct", base: "", models: "", model: "", stream: true, instruction: ""
  })
  const session = read("session", { target: "", secret: "" }, true)
  return { ...config, secret: session.target === target(config) ? session.secret : "" }
}
function target(s: Omit<Settings, "secret">) {
  return s.mode === "site" ? "site" : s.base
}
export function storeSettings(settings: Settings) {
  const { secret, ...config } = settings
  const session = secret ? { target: target(settings), secret } : null
  const saved = write("session", session, true)
  return write("api", config) && saved
}
export function checkSettings(input: Settings, siteModels: string[]): Settings {
  const base = input.base.trim()
  const secret = input.secret.trim()
  const direct = input.mode === "direct"
  const ids = direct ? modelList(input.models) as string[] : siteModels
  if (direct) endpoint(base)
  if (!ids.length) throw new Error(direct ? "请至少输入一个模型 ID。" : "请先在 Cloudflare 配置站点服务。")
  if (!direct && !secret) throw new Error("请输入站点访问口令。")
  if (direct && secret && !/^[!-~]+$/.test(secret)) throw new Error("API Key 应为不含空格的英文字符、数字或符号。")
  const model = ids.includes(input.model) ? input.model : ids[0]
  return { ...input, base, secret, needsSecret: !!secret, model, models: (modelList(input.models) as string[]).join(", ") }
}
export function exportChat(chat: Chat) {
  const body = chat.messages.map(m => "## " + (m.role === "user" ? "我" : (chat.agent === "xiaonuan" ? "小暖 · " : "") + (m.model || "AI")) +
    "\n\n" + (m.skill ? "/" + m.skill.name + " " : "") + m.content +
    ((m.attachments || (m.file ? [m.file] : [])).length ? "\n\n附件 · " +
      (m.attachments || (m.file ? [m.file] : [])).map(file => file.name).join("、") : "")).join("\n\n")
  download("# " + chat.title + "\n\n" + body, chat.title, "md")
}

export function download(content: string, title: string, extension: string) {
  const type = extension === "md" ? "text/markdown" : extension === "json" ? "application/json" : "text/plain"
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([content], { type:type + ";charset=utf-8" }))
  const stem = title.replace(/[\\/:*?"<>|\p{Cc}]/gu, "_").trim().slice(0, 80) || "工作台"
  link.download = stem.toLowerCase().endsWith("." + extension) ? stem : stem + "." + extension
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
