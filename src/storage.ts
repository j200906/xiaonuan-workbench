import { normalizeChats, normalizeWorkspaces, read, write } from "./data"
import type { Attachment, Chat, Message, Workspace } from "./data"

const databaseName = "ai-workspace"
const databaseVersion = 1
const stores = ["chats", "workspaces", "attachments"] as const
type PersistenceSource = "indexeddb" | "localstorage"

type AttachmentRef = Pick<Attachment, "id" | "name" | "mime" | "size" | "excluded">
type StoredMessage = Omit<Message, "attachments" | "file"> & { attachments?: AttachmentRef[] }
type StoredChat = Omit<Chat, "messages"> & { messages: StoredMessage[] }
type StoredAttachment = Attachment & { id: string; chatId: string; messageId: string }

export type WorkspaceSnapshot = {
  chats: Chat[]
  workspaces: Workspace[]
  source: PersistenceSource
}

let source: PersistenceSource = "indexeddb"
let database: Promise<IDBDatabase> | undefined
type LocalSnapshot = Omit<WorkspaceSnapshot,"source"> & {coversDatabase:boolean}
let coversDatabase = false

function canUseIndexedDb() {
  try { return typeof indexedDB !== "undefined" } catch { return false }
}

function openDatabase(): Promise<IDBDatabase> {
  if (!canUseIndexedDb()) return Promise.reject(new Error("IndexedDB unavailable"))
  if (database) return database
  const opened = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const name of stores) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error("无法打开本机数据库"))
    request.onblocked = () => reject(new Error("本机数据库正被其他页面占用"))
  })
  database = opened.catch(error => {
    database = undefined
    throw error
  })
  return database
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error("本机数据库请求失败"))
  })
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error || new Error("本机数据库写入失败"))
    transaction.onabort = () => reject(transaction.error || new Error("本机数据库写入已取消"))
  })
}

async function readStores() {
  const db = await openDatabase()
  const transaction = db.transaction(stores, "readonly")
  return Promise.all([
    requestResult<StoredChat[]>(transaction.objectStore("chats").getAll()),
    requestResult<Workspace[]>(transaction.objectStore("workspaces").getAll()),
    requestResult<StoredAttachment[]>(transaction.objectStore("attachments").getAll())
  ])
}

function stripChats(chats: Chat[]) {
  const attachments: StoredAttachment[] = []
  const storedChats: StoredChat[] = chats.map(chat => {
    const messages: StoredMessage[] = chat.messages.map(message => {
      const messageId = message.id || crypto.randomUUID()
      const files = message.attachments || (message.file ? [message.file] : [])
      const refs = files.map(file => {
        const id = file.id || crypto.randomUUID()
        attachments.push({ ...file, id, chatId: chat.id, messageId })
        return { id, name: file.name, mime: file.mime, size: file.size, excluded:file.excluded }
      })
      const { attachments: _attachments, file: _file, ...rest } = message
      return { ...rest, id: messageId, attachments: refs.length ? refs : undefined }
    })
    return { ...chat, messages }
  })
  return { chats: storedChats, attachments }
}

function hydrateChats(records: StoredChat[], recordsOfAttachments: StoredAttachment[]) {
  const attachments = new Map(recordsOfAttachments.map(item => [item.id, item]))
  return normalizeChats(records as unknown as Chat[]).map(chat => ({
    ...chat,
    messages: chat.messages.map(message => ({
      ...message,
      attachments: (message.attachments || []).map(file => {
        const stored = file.id ? attachments.get(file.id) : undefined
        return {
          id: file.id,
          name: file.name,
          excluded: file.excluded,
          text: stored?.text || "",
          mime: stored?.mime || file.mime,
          size: stored?.size || file.size
        }
      })
    }))
  }))
}

async function replaceIndexedDb(chats: Chat[], workspaces: Workspace[]) {
  const db = await openDatabase()
  const prepared = stripChats(chats)
  const transaction = db.transaction(stores, "readwrite")
  const chatStore = transaction.objectStore("chats")
  const workspaceStore = transaction.objectStore("workspaces")
  const attachmentStore = transaction.objectStore("attachments")
  try {
    chatStore.clear()
    workspaceStore.clear()
    attachmentStore.clear()
    for (const chat of prepared.chats) chatStore.put(chat)
    for (const workspace of workspaces) workspaceStore.put(workspace)
    for (const attachment of prepared.attachments) attachmentStore.put(attachment)
  } catch (error) {
    transaction.abort()
    throw error
  }
  await transactionDone(transaction)
}

function mergeRecords<T extends {id:string}>(stored:T[], local:T[]) {
  const merged = new Map(stored.map(item => [item.id,item]))
  for (const item of local) merged.set(item.id,item)
  return Array.from(merged.values())
}

export async function loadWorkspaceData(): Promise<WorkspaceSnapshot> {
  const fallback = read<LocalSnapshot | null>("fallback", null)
  let chats = normalizeChats(fallback?.chats ?? read<Chat[]>("chats", []))
  let workspaces = normalizeWorkspaces(fallback?.workspaces ?? read<Workspace[]>("workspaces", []))
  coversDatabase = fallback?.coversDatabase === true
  source = "localstorage"
  if (!canUseIndexedDb()) return {chats,workspaces,source}
  try {
    const [chatRecords, workspaceRecords, attachmentRecords] = await readStores()
    const migrating = fallback || chats.length || workspaces.length
    // A fallback written after a successful read is the complete, newer state, including deletions.
    // If the database was unavailable at startup, preserve records that the user could not see.
    if (!coversDatabase) {
      const previous = hydrateChats(chatRecords, attachmentRecords)
      const projects = normalizeWorkspaces(workspaceRecords)
      chats = fallback ? mergeRecords(previous,chats) : mergeRecords(chats,previous)
      workspaces = fallback ? mergeRecords(projects,workspaces) : mergeRecords(workspaces,projects)
    }
    coversDatabase = true
    if (migrating) {
      await replaceIndexedDb(chats, workspaces)
      write("chats", null)
      write("workspaces", null)
      write("fallback", null)
    }
    source = "indexeddb"
  } catch {
    source = "localstorage"
  }
  return { chats, workspaces, source }
}

export async function saveWorkspaceData(chats: Chat[], workspaces: Workspace[]) {
  if (source === "indexeddb" && canUseIndexedDb()) {
    try {
      await replaceIndexedDb(chats, workspaces)
      return true
    } catch {
      source = "localstorage"
    }
  }
  // Keep project membership and the conversations in one atomic localStorage write.
  return write("fallback", {chats, workspaces, coversDatabase})
}
