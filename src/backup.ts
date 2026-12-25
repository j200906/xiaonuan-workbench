import { download, normalizeChats, normalizeWorkspaces } from "./data.ts"
import type { Attachment, Chat, Shortcut, Workspace } from "./data"
import { isArtifact } from "./artifacts.ts"

export type Backup = {
  kind:"project" | "workspace"
  chats:Chat[]
  workspaces:Workspace[]
  shortcuts:Shortcut[]
}

export function projectBackup(chats: Chat[], project: Workspace): Backup {
  return {kind:"project", workspaces:[project], chats:chats.filter(chat => chat.projectId === project.id), shortcuts:[]}
}

export function exportBackup(backup: Backup) {
  const title = backup.kind === "project" ? "项目-" + backup.workspaces[0].name : "ai-workspace-backup"
  const payload = JSON.stringify({version:2, exportedAt:Date.now(), ...backup}, null, 2)
  download(payload, title + "-" + new Date().toISOString().slice(0,10), "json")
}

function validShortcut(item: Shortcut) {
  return item && typeof item.id === "string" && typeof item.name === "string" && typeof item.prompt === "string"
}
function validFile(item: Attachment) {
  return item && typeof item.name === "string" && typeof item.text === "string"
}
function uniqueIds(items: {id?:string}[]) {
  return new Set(items.map(item => item.id)).size === items.length
}
function validChat(chat: Chat) {
  return chat && (chat.id == null || typeof chat.id === "string") &&
    (chat.agent == null || chat.agent === "xiaonuan") &&
    (chat.title == null || typeof chat.title === "string") &&
    (chat.projectId == null || typeof chat.projectId === "string") &&
    (chat.artifacts == null || (Array.isArray(chat.artifacts) && chat.artifacts.every(isArtifact) && uniqueIds(chat.artifacts))) &&
    Array.isArray(chat.messages) && chat.messages.every(m => m && ["user","assistant"].includes(m.role) &&
      (m.warm == null || (chat.agent === "xiaonuan" && typeof m.warm.epoch === "string" &&
        typeof m.warm.turn === "string" && (m.warm.refs == null || (Array.isArray(m.warm.refs) &&
        m.warm.refs.every((ref:string) => typeof ref === "string"))))) &&
      typeof m.content === "string" && (m.id == null || typeof m.id === "string") &&
      (m.model == null || typeof m.model === "string") && (!m.skill || validShortcut(m.skill)) &&
      (m.error == null || typeof m.error === "string") &&
      (m.usage?.totalTokens == null || Number.isFinite(m.usage.totalTokens)) &&
      (m.file == null || validFile(m.file)) &&
      (m.attachments == null || (Array.isArray(m.attachments) && m.attachments.every(validFile))))
}

export function parseBackup(text: string): Backup {
  const invalid = new Error("备份内容不完整或格式不正确，请检查所选文件。")
  let data
  try { data = JSON.parse(text) } catch { throw invalid }
  if (!data || !Array.isArray(data.chats) || !data.chats.every(validChat) ||
      (data.version != null && ![1,2].includes(data.version)) ||
      (data.kind != null && !["project","workspace"].includes(data.kind))) throw invalid
  const {kind = "workspace", workspaces = [], shortcuts = []} = data
  if (!Array.isArray(workspaces) || !workspaces.every(item => item && typeof item.id === "string" &&
      item.id && typeof item.name === "string" && item.name.trim()) ||
      !Array.isArray(shortcuts) || !shortcuts.every(validShortcut)) throw invalid
  const chats = normalizeChats(data.chats)
  if (!uniqueIds(chats) || !uniqueIds(workspaces) || !uniqueIds(shortcuts) ||
      chats.some(chat => !uniqueIds(chat.messages))) throw invalid
  if (kind === "project" && (workspaces.length !== 1 || shortcuts.length ||
      chats.some(chat => chat.projectId !== workspaces[0].id))) throw invalid
  const projects = new Set(workspaces.map(item => item.id))
  for (const chat of chats) {
    if (!projects.has(chat.projectId)) delete chat.projectId
    // Backups can include branches sharing IDs. Give every restored attachment its own record.
    for (const message of chat.messages) {
      message.attachments = message.attachments?.map(file => ({...file, id:crypto.randomUUID()}))
    }
  }
  return {kind, chats, workspaces:normalizeWorkspaces(workspaces), shortcuts}
}

export function importProject(backup: Backup, existing: Workspace[]) {
  const source = backup.workspaces[0]
  const names = new Set(existing.map(item => item.name.toLocaleLowerCase()))
  let name = source.name
  for (let i = 1; names.has(name.toLocaleLowerCase()); i++) {
    const suffix = i === 1 ? "（副本）" : "（副本 " + i + "）"
    name = source.name.slice(0,40 - suffix.length) + suffix
  }
  const project = {...source, name, id:crypto.randomUUID(), updated:Date.now()}
  const chats = backup.chats.map(chat => ({...chat,id:crypto.randomUUID(),projectId:project.id}))
  return {project,chats}
}
