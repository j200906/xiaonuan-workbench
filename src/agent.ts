import { agentRequest } from "./agentStore.js"
import type { Chat, Message } from "./data"

// The home shortcut follows the project currently open, independent of pins.
// Only its ID is needed here. A title can contain a private first message.
export function recentAgentChat(chats:Chat[], projectId?:string) {
  let latest:Chat | undefined
  for (const chat of chats) {
    if (chat.agent!=="xiaonuan" || chat.archived || chat.projectId!==projectId || !chat.messages.length) continue
    if (!latest || chat.updated>latest.updated) latest=chat
  }
  return latest?.id
}

export type AgentItem = {id:string;content:string;due?:string}
export type ReplyStyle = "auto" | "listen" | "steps"
export type BrainPage = "status" | "memories" | "emotion" | "focus" | "relation" | "goals" | "self" | "language"
export type AgentState = {
  version:string
  epoch:string
  name:string
  since:string|null
  lastSeen:string|null
  days:number
  familiarity:number
  moods:{emotion:string;cue?:string;strength?:number;source:string;at?:string}[]
  goals:AgentItem[]
  promises:AgentItem[]
  followups:AgentItem[]
  traits:{kind:string;content:string}[]
  style:ReplyStyle
  intent:string
  memories:{id:string; text:string; updated:string; source?:string}[]
  reminders:{id:number; content:string; due:string; ready:boolean}[]
  focus:string[]
  reference:boolean
  remind:boolean
  stage:string
  emotion:string
  turns:number
}
export type AgentAction = {type:"add";text:string} | {type:"edit";id:string;text:string}
  | {type:"forget";id:string} | {type:"cancel";id:number}
  | {type:"style";value:ReplyStyle}
  | {type:"track";list:"goals"|"promises";text:string}
  | {type:"accept";text:string}
  | {type:"finish";list:"goals"|"promises"|"followups";id:string}
  | {type:"schedule";text:string;due:string}
  | {type:"option";key:"reference"|"remind";value:boolean} | {type:"clear"}

type Plan = {
  epoch:string; refs:string[]; instruction?:string; local?:string; reminder?:string
  ticket?:string; control?:boolean; requiresModel?:boolean
}
function request<T>(req:object,signal?:AbortSignal):Promise<T> {
  return agentRequest(req,signal) as Promise<T>
}

export const fetchAgent = () => request<AgentState>({op:"state"})
export const changeAgent = (action:AgentAction, version:string) =>
  request<AgentState>({op:"mutate",action,version})
export const commit = (ticket:string) => request<void>({op:"commit",ticket})
export function discard(ticket?:string) {
  if (ticket) void request({op:"discard",ticket}).catch(() => {})
}

// A privacy boundary applies before pinning, attachments and automatic excerpts.
// Local control commands and answers are never part of a model request.
export function agentHistory(messages:Message[], epoch:string) {
  const unfinished = new Set(messages.filter(m => m.error || m.stopped).map(m => m.warm?.turn))
  return messages.filter(m => m.warm?.epoch === epoch && !m.warm.local && !m.warm.control && !unfinished.has(m.warm.turn))
    .map(m => m.warm?.modelLength == null ? m : {...m,content:m.content.slice(0,m.warm.modelLength)})
}

// Read completed pairs from the current chat. No transcript is copied to the
// library, and a task, a control command or a local reminder is never quoted.
export function recentDialogue(messages:Message[], epoch:string, sending:boolean, onlineOnly=false) {
  const rows:{turn:string;question:string;answer:string}[]=[]
  for (let i=messages.length-1; i>0 && rows.length<3; i--) {
    const a=messages[i], q=messages[i-1]
    if ((sending && i===messages.length-1) || a.role!=="assistant" || q.role!=="user" || !a.content ||
        a.stopped || a.error || q.context==="excluded" || a.context==="excluded" ||
        q.skill || q.file || q.attachments?.length || q.warm?.control || a.warm?.control ||
        (onlineOnly && (q.warm?.local || a.warm?.local)) ||
        q.warm?.epoch!==epoch || a.warm?.epoch!==epoch || !q.warm.turn || q.warm.turn!==a.warm.turn) continue
    const short=(s:string)=>s.length>180 ? s.slice(0,180)+"…" : s
    rows.unshift({turn:q.warm.turn,question:short(q.content),answer:short(a.content.slice(0,a.warm.modelLength))})
  }
  return rows
}

export type WarmInput = {
  messages:Message[]
  instruction:string
  hasQuestion:boolean
  online:boolean
  editOf?:string
}
export async function prepareAgent(input:WarmInput, preview:boolean, signal:AbortSignal) {
  const {messages,instruction,hasQuestion,online} = input
  const question = hasQuestion ? messages.at(-1) : undefined
  const turn = question?.warm?.turn || crypto.randomUUID()
  const plan = await request<Plan>({
    op:"plan",preview,online,turn,editOf:input.editOf,control:question?.warm?.control,
    text:question?.content || "", skill:question?.skill?.id || "",
    task:!!(question?.skill || question?.file || question?.attachments?.length)
  },signal)
  const history = hasQuestion ? messages.slice(0,-1) : messages
  const eligible = agentHistory(history, plan.epoch)
  const warm = {epoch:plan.epoch,turn,control:!!plan.control,local:!!plan.local}
  return {plan, warm, protectedCount:history.length - eligible.length,
    instruction:[plan.instruction, instruction].filter(Boolean).join("\n\n"),
    messages:question ? [...eligible, {...question,warm}] : eligible}
}
