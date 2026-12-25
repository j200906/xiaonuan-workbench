import test from "node:test"
import assert from "node:assert/strict"
import { builtins, readCommand, readComposer, validName } from "../src/skills.js"
import { contextFor } from "../src/api.js"

test("内置技能由斜杠调出，名称与别名可检索", () => {
  assert.equal(readCommand("/").options.length,8)
  assert.equal(readCommand("/写").options[0].name,"写作")
  assert.equal(readCommand("／代码").exact.name,"编程")
  assert.equal(readCommand("/translate").exact.name,"翻译")
  assert.equal(readCommand("/会议纪要").exact.name,"纪要")
  assert.equal(readCommand("普通正文 /写作"),null)
  assert.equal(readCommand("/var/log/app"),null)
  assert.equal(readCommand("/unknown 只是文本"),null)
})
test("技能放入系统提示，不改写正文", () => {
  for (const preset of builtins) {
    const {skill,body} = readCommand("/" + preset.name + " 第一行\n第二行")
    assert.equal(skill.id,preset.id)
    const payload = contextFor([{role:"user",content:body}],skill.prompt,true)
    assert.equal(payload[0].role,"system")
    assert.ok(payload[0].content.includes(preset.prompt))
    assert.ok(payload[0].content.includes("仔细分析"))
    assert.deepEqual(payload[1],{role:"user",content:"第一行\n第二行"})
  }
})
test("自定义技能可匹配且不能覆盖内置技能或别名", () => {
  const skills = [{ id:"custom-1", name:"复盘", prompt:"回顾进展" }]
  assert.equal(readCommand("/复盘 本周任务",skills).skill.prompt,"回顾进展")
  assert.ok(validName("写作",skills))
  assert.ok(validName("编程助手",skills))
  assert.ok(validName("复盘",skills))
  assert.ok(validName("复 盘",skills))
  assert.equal(validName("复盘",skills,"custom-1"),"")
})

test("新菜单把小暖排在首位，旧接口仍只解析一次技能", () => {
  const custom = [{id:"custom", name:"复盘", prompt:"回顾进展"}]
  for (const slash of ["/", "／"]) {
    const result = readComposer(slash, custom)
    assert.equal(result.body, slash)
    assert.equal(result.agent, false)
    assert.equal(result.exact, undefined)
    const [agent, ...skills] = result.options
    assert.equal(agent.name, "小暖")
    assert.equal(agent.id, "xiaonuan")
    assert.equal(agent.prompt, "")
    assert.equal(agent.agent, true)
    assert.deepEqual(skills, [...builtins, ...custom])
    assert.ok(skills.every(s => !("agent" in s)))
    assert.deepEqual(readCommand(slash, custom).options, skills)
  }
  assert.deepEqual(readCommand("/小暖").options, [])
  assert.equal(readCommand("/小暖 你好"), null)
  assert.equal(readCommand("/计划 /小暖 你好").body, "/小暖 你好")
})

test("没有空格时仅给出候选与精确匹配，空格才激活小暖", () => {
  for (const entry of ["/小暖", "／暖暖", "/XiaoNuan"]) {
    const result = readComposer(entry)
    assert.equal(result.body, entry)
    assert.equal(result.agent, false)
    assert.equal(result.skill, undefined)
    assert.equal(result.exact.id, "xiaonuan")
    assert.equal(result.options[0], result.exact)
    assert.deepEqual(readComposer(entry + "　"), {agent:true, body:""})
  }
  assert.equal(readComposer("／xIaO").options[0].name, "小暖")
  assert.equal(readComposer("/小").exact, undefined)
  for (const item of builtins) {
    for (const name of [item.name, ...item.aliases]) {
      const text = "/" + name.toUpperCase()
      const result = readComposer(text)
      assert.equal(result.exact, item)
      assert.equal(result.options[0], item)
      assert.equal(result.skill, undefined)
      assert.equal(result.body, text)
      assert.deepEqual(readComposer(text + " 内容"), {agent:false, skill:item, body:"内容"})
    }
  }
})

test("智能体和技能可按任意顺序组合，保留正文换行、斜杠和末尾空格", () => {
  const plan = builtins.find(item => item.id === "plan")
  const body = "帮我安排\n  第一项 /写作  \n第二项 🌅 "
  for (const prefix of ["/小暖 /计划 ", "/计划 /小暖 ", "／XIAONUAN　/plan\t", "/规划\n／暖暖  "]) {
    assert.deepEqual(readComposer(prefix + body), {agent:true, skill:plan, body})
    assert.deepEqual(readComposer(prefix), {agent:true, skill:plan, body:""})
  }
  assert.deepEqual(readComposer("/写作 /小暖 /计划 测试"), {agent:true, skill:plan, body:"测试"})
})

test("只剥离已完成的部分，保留尚在输入的命令", () => {
  const menu = readComposer("/小暖 /")
  assert.equal(menu.agent, true)
  assert.equal(menu.body, "/")
  assert.ok(menu.options.some(item => item.id === "plan"))
  const partial = readComposer("／小暖 /计")
  assert.equal(partial.agent, true)
  assert.equal(partial.body, "/计")
  assert.equal(partial.options[0].id, "plan")
  assert.equal(partial.exact, undefined)
  assert.equal(partial.skill, undefined)
  const pending = readComposer("/计划 ／小暖")
  assert.equal(pending.agent, false)
  assert.equal(pending.skill.id, "plan")
  assert.equal(pending.body, "／小暖")
  assert.equal(pending.exact.agent, true)
})

test("分类只给出菜单状态，供工作台按当前标签筛选", () => {
  for (const [group, names] of [
    ["agents", ["智能体", "Agent", "agents"]],
    ["skills", ["技能", "SKILL", "skills"]],
    ["all", ["全部", "all"]]
  ]) {
    for (const name of names) {
      const value = "／" + name
      const result = readComposer(value)
      assert.equal(result.group, group)
      assert.equal(result.body, value)
      assert.equal(result.agent, false)
      assert.equal(result.skill, undefined)
      assert.equal(result.exact, undefined)
      assert.ok(result.options.some(item => item.agent))
      assert.ok(result.options.some(item => item.id === "write"))
      assert.equal(readComposer(value + " ").group, group)
      assert.equal(readComposer(value + " 正文"), null)
    }
  }
  const result = readComposer("/小暖 /技能")
  assert.equal(result.agent, true)
  assert.equal(result.group, "skills")
  assert.equal(result.body, "/技能")
})

test("正文和文件路径不触发命令，已激活小暖时保留原生指令", () => {
  for (const value of [
    "", " /小暖", "普通正文 /写作", "https://example.com/plan", "//server/share",
    "/var/log/app", "/plan/report.md", "／小暖／照片", "/小暖\\文件", "/写作/计划 帮我",
    "/ 未知", "/unknown 只是文本", "/history 喜欢", "/snooze 1 15"
  ]) {
    assert.equal(readComposer(value), null, value)
    if (value && !value.startsWith(" ")) {
      assert.deepEqual(readComposer("/小暖 " + value), {agent:true, body:value}, value)
    }
  }
  const unknown = readComposer("/小暖 /help")
  assert.equal(unknown.agent, true)
  assert.equal(unknown.body, "/help")
  assert.deepEqual(unknown.options, [])
})

test("自定义技能可与小暖组合，内置名称、别名和分类均受保护", () => {
  const review = {id:"custom", name:"复盘", prompt:"回顾进展"}
  const custom = [review]
  assert.deepEqual(readComposer("/小暖 /复盘 本周任务", custom),
    {agent:true, skill:review, body:"本周任务"})
  assert.deepEqual(readComposer("/复盘", custom).exact, review)
  for (const name of ["小暖","暖暖","XiaoNuan","智能体","agent","AGENTS","技能","Skill","skills","全部","all","PLAN","规划"]) {
    assert.ok(validName(name, custom), name)
    assert.ok(validName(name, custom, review.id), name)
  }
  assert.equal(validName("小暖日记", custom), "")
  const imported = [{...review, name:"小暖", agent:true, aliases:["test"]}]
  assert.equal(readComposer("/小暖", imported).exact.id, "xiaonuan")
  assert.equal(readComposer("/", imported).options.filter(item => item.agent).length, 1)
  assert.deepEqual(readComposer("/test", imported).options, [])
})
