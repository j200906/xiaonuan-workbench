import test from "node:test"
import assert from "node:assert/strict"
import { importProject, parseBackup, projectBackup } from "../src/backup.ts"
import { revise, sourceDocuments, validateDocument } from "../src/artifacts.ts"

const project = {id:"p",name:"计划",instruction:"简明",createdAt:1,updated:1}
const question = {id:"q",role:"user",content:"问题",file:{name:"note.txt",text:"原文"}}
const answer = {id:"a",role:"assistant",content:"# 方案\n\n~~~python\nprint(1)\n~~~\n\n```json\n{\"x\":1}\n```"}
const chat = {id:"c",title:"会话",projectId:"p",messages:[question,answer],tags:["进度"],archived:true}
const [full,code,json] = sourceDocuments(answer,chat.title)
const first = revise(full,answer.id)
const second = revise({...full,content:"新正文"},answer.id,first)

test("完整回复与各个代码块可独立提取，未知语言按纯文本处理", () => {
  assert.equal(full.title,"方案")
  assert.equal(full.content,answer.content)
  assert.equal(code.format,"py")
  assert.equal(code.content,"print(1)")
  assert.equal(json.format,"json")
  assert.equal(validateDocument(json),"")
  assert.match(validateDocument({...json,content:"{"}),/JSON/)
  assert.equal(sourceDocuments({...answer,content:"~~~unknown\na\n~~~"},"a")[1].format,"txt")
})

test("工件历史版本独立保存，并随备份往返", () => {
  assert.equal(first.versions.length,1)
  assert.equal(second.id,first.id)
  assert.equal(second.versions[0].content,full.content)
  const data = parseBackup(JSON.stringify({version:2,chats:[{...chat,artifacts:[second]}],workspaces:[project]}))
  assert.deepEqual(data.chats[0].artifacts,[second])
  assert.equal(data.chats[0].messages[0].attachments[0].text,"原文")
  assert.equal(data.chats[0].messages[0].file,undefined)
})

test("项目文件只包含所选项目及其归档对话，连续导入不覆盖旧数据", () => {
  const copy = projectBackup([chat,{...chat,id:"foreign",projectId:"other"}],project)
  assert.equal(copy.chats.length,1)
  assert.deepEqual(copy.shortcuts,[])
  const data = parseBackup(JSON.stringify(copy))
  const a = importProject(data,[project])
  const b = importProject(data,[project,a.project])
  assert.equal(a.project.name,"计划（副本）")
  assert.equal(b.project.name,"计划（副本 2）")
  assert.notEqual(a.chats[0].id,b.chats[0].id)
  assert.equal(a.chats[0].projectId,a.project.id)
  assert.equal(a.project.instruction,"简明")
  assert.equal(a.chats[0].archived,true)
  assert.equal(a.chats[0].messages[0].attachments[0].text,"原文")
  assert.equal(chat.projectId,"p")
})

test("导入前拒绝混入其他项目、重复 ID、无效消息、错误工件和未知版本", () => {
  for (const bad of [
    {kind:"project",workspaces:[project],chats:[{...chat,projectId:"x"}]},
    {chats:[chat,chat]}, {chats:[{...chat,messages:[{role:"user",content:{}}]}]},
    {chats:[{...chat,artifacts:[{id:"x",messageId:"a",versions:[]}]}]},
    {chats:[{...chat,artifacts:[{...first,versions:[{...first.versions[0],format:"unknown"}]}]}]},
    {chats:[],version:100}, {chats:[],shortcuts:[null]}, {chats:[],kind:"project"}
  ]) assert.throws(() => parseBackup(JSON.stringify(bad)),/备份/)
})
