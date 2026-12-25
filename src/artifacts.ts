import { fromMarkdown } from "mdast-util-from-markdown"
import type { Nodes } from "mdast"
import type { Message } from "./data"

export const formats = {
  md:"Markdown", txt:"纯文本", json:"JSON", csv:"CSV", js:"JavaScript", ts:"TypeScript",
  jsx:"JSX", tsx:"TSX", py:"Python", html:"HTML", css:"CSS", sql:"SQL", yaml:"YAML",
  xml:"XML", java:"Java", go:"Go", rs:"Rust", cpp:"C++", c:"C", sh:"Shell"
}
export type Format = keyof typeof formats
export type DocumentBody = {title:string; format:Format; content:string}
type Revision = DocumentBody & {createdAt:number}
export type Artifact = {id:string; messageId:string; versions:Revision[]}

const aliases = new Map<string,Format>([
  ["javascript","js"],["typescript","ts"],["python","py"],["markdown","md"],["yml","yaml"],
  ["rust","rs"],["c++","cpp"],["bash","sh"],["shell","sh"],["golang","go"]
])
function formatOf(lang?: string | null): Format {
  const key = lang?.toLowerCase() || ""
  return Object.hasOwn(formats,key) ? key as Format : aliases.get(key) || "txt"
}

export function sourceDocuments(message: Message, chatTitle: string) {
  const title = (message.content.match(/^#{1,3}\s+(.+)$/m)?.[1]?.trim() || chatTitle).slice(0,72)
  const results: (DocumentBody & {label:string})[] = [
    {title, format:"md", content:message.content, label:"完整回复 · Markdown"}
  ]
  function visit(node: Nodes) {
    if (node.type === "code" && node.value.trim()) {
      const format = formatOf(node.lang)
      results.push({title:title + "-" + results.length, format, content:node.value,
        label:"代码块 " + results.length + " · " + formats[format]})
    }
    if ("children" in node) node.children.forEach(visit)
  }
  visit(fromMarkdown(message.content))
  return results
}

export function validateDocument(doc: DocumentBody) {
  if (!doc.title.trim()) return "请填写文件名称。"
  if (!doc.content.trim()) return "请填写文件内容。"
  if (doc.format === "json") {
    try { JSON.parse(doc.content) }
    catch { return "JSON 格式有误，请检查引号、逗号和括号。" }
  }
  return ""
}

export function revise(doc: DocumentBody, messageId: string, previous?: Artifact): Artifact {
  const {title,format,content} = doc
  const next = {title:title.trim(),format,content,createdAt:Date.now()}
  return {id:previous?.id || crypto.randomUUID(),messageId,versions:[...previous?.versions || [],next]}
}

export function isArtifact(item: Artifact) {
  return item && typeof item.id === "string" && item.id && typeof item.messageId === "string" &&
    Array.isArray(item.versions) && item.versions.length > 0 && item.versions.every(v =>
      v && typeof v.title === "string" && typeof v.content === "string" &&
      typeof v.format === "string" && Object.hasOwn(formats,v.format) && Number.isFinite(v.createdAt))
}
