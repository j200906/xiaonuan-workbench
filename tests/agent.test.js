import test, {after} from "node:test"
import assert from "node:assert/strict"
import {createLibrary,inspectLibrary,editLibrary,planTurn,UserError} from "../src/xiaonuan.js"
import {agentHistory} from "../src/agent.ts"
import {contextPlan} from "../src/api.js"
import {parseBackup} from "../src/backup.ts"

const RealDate=Date
function clock(minute) {
  const now=+new RealDate(2026,11,25,8,minute,0)
  globalThis.Date=class extends RealDate {
    constructor(...args){ super(...(args.length ? args : [now])) }
    static now(){ return now }
  }
}
after(()=>{globalThis.Date=RealDate})
function library() {
  let data=createLibrary()
  const state=()=>inspectLibrary(data)
  function plan(text,options={},save=true) {
    const draft=structuredClone(data)
    try {
      const response=planTurn(draft,{text,turn:crypto.randomUUID(),online:true,task:false,skill:"",...options})
      if (save && !options.preview && !response.requiresModel) data=draft
      return response
    } catch (e) { if (e instanceof UserError) return {problem:e.message}; throw e }
  }
  function mutate(action) {
    if (action.type==="clear") data=createLibrary()
    else editLibrary(data,action)
    return state()
  }
  return {plan,state,mutate}
}

test("同一轮提醒重复发送、编辑和分支都只有一条，旧版本编辑不会复活取消项",() => {
  clock(1)
  const {plan,state,mutate} = library()
  assert.match(plan("十分钟后提醒我带画笔",{turn:"a"}).local,/已设提醒/)
  assert.match(plan("十分钟后提醒我带画笔",{turn:"a",control:true}).problem,/已/)
  clock(3)
  assert.match(plan("十五分钟后提醒我带彩笔",{turn:"b",editOf:"a"}).local,/已更新/)
  assert.equal(state().reminders.length,1)
  assert.equal(state().reminders[0].due,"2026-12-25T08:18:00")
  assert.ok(plan("十分钟后提醒我带尺子",{editOf:"a"}).problem)
  const {id} = state().reminders[0]
  assert.equal(mutate({type:"cancel",id}).reminders.length,0)
  assert.ok(plan("十分钟后提醒我带纸",{editOf:"b"}).problem)
  assert.equal(state().reminders.length,0)
})

test("预览、暂停、任务、停止与失败不消耗提醒，成功后同一轮再生成不重复计数",() => {
  clock(0)
  const {plan,state,mutate} = library()
  plan("十分钟后提醒我带画笔")
  clock(15)
  assert.equal(state().reminders[0].ready,true)
  assert.match(plan("你好",{preview:true}).reminder,/画笔/)
  assert.equal(state().reminders.length,1)
  assert.ok(!plan("你好",{task:true,skill:"plan"}).reminder)
  mutate({type:"option",key:"remind",value:false})
  assert.ok(!plan("你好").reminder)
  mutate({type:"option",key:"remind",value:true})
  const count = state().turns
  for (const turn of ["stop","failure"]) assert.match(plan("你好",{turn},false).reminder,/画笔/)
  assert.equal(state().turns,count)
  const reply = plan("你好",{turn:"done"})
  assert.match(reply.reminder,/画笔/)
  assert.ok(!reply.instruction.includes("画笔"))
  assert.equal(state().reminders.length,0)
  assert.ok(!plan("你好",{turn:"done"}).reminder)
  assert.equal(state().turns,count+1)
})

test("翻译、附件和明确要求保密的正文不添加到记忆，预览不会提前保存",() => {
  const {plan,state} = library()
  plan("记住我喜欢橙子",{preview:true})
  assert.equal(state().memories.length,0)
  plan("记住我喜欢橙子")
  for (const skill of ["translate","write","","summary","custom"]) {
    const task = plan("记住我喜欢橙子蛋糕",{task:true,skill})
    assert.equal(task.refs.length,0)
    assert.ok(!task.instruction.includes("橙子"))
    assert.ok(plan("十分钟后提醒我吃蛋糕",{task:true,skill,online:false}).requiresModel)
  }
  assert.ok(plan("别记住我喜欢甜食").control)
  assert.deepEqual(state().focus,[])
  assert.equal(state().reminders.length,0)
  assert.deepEqual(state().memories.map(m=>m.text),["我喜欢橙子"])
})

test("更正、忘记、暂停与清空隔离旧窗口，保留无关记忆，离线称呼不会泄露",() => {
  const {plan,state,mutate} = library()
  plan("记住我每天可以复习20分钟",{turn:"note"})
  plan("我叫小竹")
  assert.match(plan("我是谁").local,/小竹/)
  const before = plan("帮我安排复习",{task:true,skill:"plan"})
  assert.match(before.instruction,/复习20分钟/)
  assert.match(plan("记住我每天可以复习30分钟",{editOf:"note"}).local,/改好了/)
  const after = plan("帮我安排复习",{task:true,skill:"plan"})
  assert.notEqual(before.epoch,after.epoch)
  assert.match(after.instruction,/30分钟/)
  assert.doesNotMatch(after.instruction,/20分钟/)
  assert.equal(state().memories.length,2)
  mutate({type:"option",key:"reference",value:false})
  assert.doesNotMatch(plan("你好",{online:false}).local,/小竹/)
  const off = plan("帮我安排复习")
  assert.notEqual(off.epoch,after.epoch)
  assert.equal(off.refs.length,0)
  assert.doesNotMatch(off.instruction,/30分钟|小竹/)
  mutate({type:"option",key:"reference",value:true})
  assert.match(plan("你好",{online:false}).local,/小竹/)
  assert.match(plan("忘记复习").local,/忘掉/)
  assert.deepEqual(state().memories.map(m=>m.text),["我叫小竹"])
  assert.doesNotMatch(plan("复习安排").instruction,/30分钟|20分钟/)
  const {epoch} = plan("你好")
  assert.equal(mutate({type:"clear"}).memories.length,0)
  assert.notEqual(plan("你好").epoch,epoch)
  assert.doesNotMatch(plan("你好").instruction,/小竹/)
})

test("本机操作、过期窗口、提醒后缀和排除内容不能从固定、分支或自动摘录进入模型",() => {
  const turn = crypto.randomUUID(), warm = {epoch:"new",turn}
  const question = {role:"user",content:"安排今天的任务",warm}
  const messages = [
    {...question,content:"旧消息",context:"pinned",warm:{...warm,epoch:"old"}},
    {...question,content:"本机控制",context:"pinned",warm:{...warm,control:true}},
    {...question,content:"离线消息",warm:{...warm,local:true}},
    {...question,content:"停止问题",warm:{...warm,turn:"stop"}},
    {...question,content:"停止回复",role:"assistant",stopped:true,warm:{...warm,turn:"stop"}},
    ...Array.from({length:66},(_,i)=>({...question,content:"进度 "+i})),
    {...question,role:"assistant",content:"已完成\n\n隐私提醒",warm:{...warm,modelLength:3}},
    {...question,content:"排除正文",context:"excluded",attachments:[{name:"隐私.txt",text:"隐私数据"}]},
    question]
  const plan = contextPlan(agentHistory(messages,"new"),"工作台",false,true)
  assert.ok(plan.summary)
  assert.doesNotMatch(JSON.stringify(plan.input),/旧消息|本机控制|离线消息|排除正文|隐私|停止问题|停止回复/)
  assert.equal(plan.input.at(-2).content,"已完成")
  assert.ok(messages.at(-3).content.includes("隐私提醒"))
})

test("备份保留小暖会话标识，但普通对话不能携带小暖来源字段",() => {
  const chat = {id:"a",agent:"xiaonuan",messages:[{role:"user",content:"你好",warm:{epoch:"a",turn:"b"}}]}
  assert.equal(parseBackup(JSON.stringify({chats:[chat]})).chats[0].agent,"xiaonuan")
  assert.throws(()=>parseBackup(JSON.stringify({chats:[{...chat,agent:undefined}]})))
})
