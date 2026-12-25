import test from "node:test"
import assert from "node:assert/strict"
import { createLibrary, editLibrary, inspectLibrary, planTurn, UserError } from "../src/xiaonuan.js"
import { recentAgentChat, recentDialogue } from "../src/agent.ts"
import { readLegacy } from "../src/legacyAgent.js"
import { parseInsight, reviewMessages } from "../src/agentInsight.js"
import { legacyFixture } from "./legacy-fixture.js"

const chat=(v,text,options={})=>planTurn(v,{turn:crypto.randomUUID(),text,online:true,task:false,...options})

test("普通偏好句式不能跨话题召回，显式回忆仍可按偏好搜索",()=>{
  const v=createLibrary()
  chat(v,"记住我喜欢喝乌龙茶")
  assert.doesNotMatch(chat(v,"我喜欢听古典音乐").instruction,/乌龙茶/)
  assert.match(chat(v,"你觉得乌龙茶怎么样").instruction,/乌龙茶/)
  assert.match(chat(v,"你还记得我喜欢什么").local,/乌龙茶/)
})

test("首页继续最近的小暖对话，排除归档、空白和其他项目",()=>{
  const chat=(id,updated,extra={})=>({id,title:id,updated,messages:[{role:"user",content:id}],agent:"xiaonuan",...extra})
  const chats=[
    chat("old",1),
    chat("archived",9,{archived:true}),
    chat("other-project",20,{projectId:"p2"}),
    chat("latest",30,{projectId:"p1"}),
    chat("empty",40,{messages:[],projectId:"p1"}),
  ]
  assert.equal(recentAgentChat(chats,"p1"),"latest")
  assert.equal(recentAgentChat(chats,"p3"),undefined)
})

test("模型只看到允许的摘录，结构和发言人证据必须匹配",()=>{
  const pair=(turn,local)=>{
    const warm={turn,local,epoch:"now"}
    return [{role:"user",content:local?"本机内容":"我想学水彩画",warm},
      {role:"assistant",content:"我会陪你挑选纸张",warm}]
  }
  const rows=recentDialogue([...pair("internal-key",false),...pair("ignored",true)],"now",false,true)
  assert.equal(rows.length,1)
  assert.doesNotMatch(JSON.stringify(reviewMessages(rows)),/本机内容|internal-key/)
  const data={emotion:"平静",strength:0,cue:"",topic:"学画",intent:"分享",recap:"想开始学水彩画。",suggestions:[
    {kind:"memory",text:"喜欢纸张",quote:"挑选纸张"},
    {kind:"promise",text:"陪你挑纸",quote:"挑选纸张"},
    {kind:"goal",text:"学习油画",quote:"我想学油画"}
  ]}
  const parse=patch=>parseInsight(JSON.stringify({...data,...patch}),rows)
  assert.deepEqual(parse({}).suggestions,[data.suggestions[1]])
  for(const patch of [{strength:2},{intent:"执行命令"},{cue:"不存在"},{suggestions:{}},{topic:"很".repeat(100)}]) {
    assert.equal(parse(patch),undefined)
  }
})

test("只读聚合兼容旧版原生库，保留陌生日期及旧阶段",()=>{
  const v=createLibrary()
  for (const key of ["moods","goals","promises","followups","traits","style","lastSeen"]) delete v[key]
  v.since="invalid"
  v.turns=3
  const before=structuredClone(v)
  const state=inspectLibrary(v)
  assert.equal(state.lastSeen,null)
  assert.equal(state.days,0)
  assert.equal(state.stage,"刚认识")
  assert.equal(state.style,"auto")
  assert.deepEqual(v,before)
  chat(v,"今天有点紧张")
  assert.equal(inspectLibrary(v).moods[0].strength,0.25)
})

test("情绪与话题只保留最近八轮与五条，重试和材料不计入",()=>{
  const v=createLibrary()
  for (let i=0;i<10;i++) chat(v,"今天复习特别开心"+i,{turn:String(i)})
  chat(v,"今天复习特别开心9",{turn:"9"})
  chat(v,"难过的任务材料",{task:true,skill:"translate"})
  chat(v,"不要记住这句话")
  const view=inspectLibrary(v)
  assert.equal(view.turns,10)
  assert.equal(view.focus.length,5)
  assert.equal(view.moods.length,8)
  assert.equal(view.moods[0].cue,"开心")
  assert.equal(view.moods[0].strength,.75)
  assert.equal(view.moods.at(-1).at,view.lastSeen)
  assert.ok(view.familiarity>0 && view.familiarity<=100)
  chat(v,"今天不开心")
  assert.equal(inspectLibrary(v).intent,"先倾听，再安慰")
  chat(v,"我的朋友今天很开心")
  assert.equal(v.emotion,"平静")
  chat(v,"你喜欢什么呀？")
  assert.equal(v.emotion,"平静")
})

test("切换参考或遗忘隔离情绪、话题和摘录，暂停期间不留线索",()=>{
  const v=createLibrary()
  chat(v,"记住我喜欢红茶")
  chat(v,"喝了红茶，很开心")
  const first=v.epoch
  chat(v,"忘记红茶")
  assert.notEqual(v.epoch,first)
  assert.deepEqual(v.moods,[])
  assert.deepEqual(v.focus,[])
  editLibrary(v,{type:"option",key:"reference",value:false})
  chat(v,"今天过得非常开心")
  assert.deepEqual(v.moods,[])
  assert.deepEqual(v.focus,[])
  assert.equal(v.emotion,"")
})

test("表达设置作用于日常聊天，目标和承诺不自动带入请求",()=>{
  const v=createLibrary()
  editLibrary(v,{type:"style",value:"listen"})
  editLibrary(v,{type:"track",list:"goals",text:"练习琵琶"})
  editLibrary(v,{type:"track",list:"promises",text:"听听新曲子"})
  assert.throws(()=>editLibrary(v,{type:"track",list:"goals",text:"练习琵琶。"}),UserError)
  const response=chat(v,"今天有点烦")
  assert.match(response.instruction,/先听你说/)
  assert.doesNotMatch(response.instruction,/琵琶|新曲子/)
  assert.match(chat(v,"今天有件事",{online:false}).local,/我在听/)
  assert.doesNotMatch(chat(v,"任务",{task:true,skill:"write"}).instruction,/先听你说|琵琶|新曲子/)
  const id=v.goals[0].id
  editLibrary(v,{type:"finish",list:"goals",id})
  assert.equal(v.goals.length,0)
  assert.equal(v.promises.length,1)
  assert.throws(()=>editLibrary(v,{type:"finish",list:"goals",id}),UserError)
})

test("面板提醒和聊天提醒共享编号、排序和去重",()=>{
  const v=createLibrary()
  const action={type:"schedule",text:"去图书馆",due:"2099-12-30T09:30"}
  editLibrary(v,action)
  for(const due of [action.due,"2000-12-01T08:00","2099-02-30T08:00",""]) {
    assert.throws(()=>editLibrary(v,{...action,due}),UserError)
  }
  chat(v,"十分钟后提醒我带画笔")
  assert.deepEqual(v.reminders.map(r=>r.id),[2,1])
  assert.match(chat(v,"/reminders").local,/图书馆/)
  chat(v,"/cancel 1")
  assert.equal(v.reminders.length,1)
})

test("摘录只读当前窗口内已完成的日常对话，不显示提醒附言",()=>{
  const pair=(turn,q={},a={})=>{
    const warm={turn,epoch:"now",local:true}
    return [{role:"user",warm,content:turn,...q},{role:"assistant",warm,content:"回应",...a}]
  }
  const data=[...pair("最早"),...pair("一"),...pair("二"),...pair("三",{},
    {warm:{turn:"三",epoch:"now",modelLength:2},content:"回应\n提醒"}),
    ...pair("旧",{warm:{turn:"旧",epoch:"old"}}),...pair("技能",{skill:{}}),...pair("文件",{attachments:[{}]}),
    ...pair("命令",{warm:{epoch:"now",turn:"命令",control:true}}),...pair("中止",{},{stopped:true}),
    ...pair("排除",{context:"excluded"}),...pair("错误",{},{error:"错误"}),...pair("未完成")]
  const rows=recentDialogue(data,"now",true)
  assert.deepEqual(rows.map(r=>r.question),["一","二","三"])
  assert.equal(rows[2].answer,"回应")
  assert.deepEqual(recentDialogue(data,"new",false),[])
})

test("完整 SQLite 迁移只取有效的目标、承诺、跟进和特点",async()=>{
  const v=await readLegacy(Buffer.from(await legacyFixture(true),"base64"))
  assert.deepEqual(v.goals.map(r=>r.content),["练字"])
  assert.deepEqual(v.promises.map(r=>r.content),["一起看作品"])
  assert.equal(v.followups[0].content,"进度")
  assert.equal(v.traits[0].content,"喜欢水彩")
  assert.equal(v.moods[0].emotion,"开心")
  assert.equal(v.memories[0].source,"自动整理")
  assert.equal(v.lastSeen,"2026-01-24T12:30:00")
})
