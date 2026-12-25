import { useLayoutEffect, useRef } from "react"
import { Braces, ClipboardList, CornerDownLeft, FileText, Languages, Lightbulb, NotebookPen, Pencil, PenLine, Plus, Sparkles, WandSparkles } from "lucide-react"
import type { Shortcut } from "./data"
import { Sun } from "./Sun"

export type Option = Shortcut & { hint?:string, agent?:boolean }
type Group = "all" | "skills" | "agents"
const groups = [["all","全部"], ["skills","技能"], ["agents","智能体"]] as const
const icons:Record<string,typeof Sparkles> = {
  write:PenLine, translate:Languages, summary:FileText, code:Braces, ideas:Lightbulb, edit:WandSparkles,
  minutes:NotebookPen, plan:ClipboardList
}

export function SkillIcon({id}:{id:string}) {
  const Icon = Object.hasOwn(icons,id) ? icons[id] : Sparkles
  return <Icon size={19} aria-hidden="true"/>
}

// Keep the textarea in place when the on-screen keyboard changes the viewport.
function fitMenu(menu:HTMLDivElement, composer:HTMLElement) {
  const viewport = window.visualViewport
  const start = viewport?.offsetTop ?? 0
  const end = start + (viewport?.height ?? window.innerHeight)
  const bounds = composer.getBoundingClientRect()
  let above = bounds.top - start - 18
  let below = end - bounds.bottom - 18
  // If tags or attachments fill the form, anchor to the input itself.
  const input = composer.querySelector("textarea")
  if (Math.max(above, below) < 120 && input) {
    const rect = input.getBoundingClientRect()
    above = rect.top - start - 14
    below = end - rect.bottom - 14
  }
  const up = composer.closest(".in-chat") ? above >= 160 || above > below : below < 196 && above > below
  const space = up ? above : below
  const gap = up ? bounds.top - start - space - 9 : end - bounds.bottom - space - 9
  menu.classList.toggle("above", up)
  menu.classList.toggle("compact", space < 188)
  menu.style.setProperty("--menu-gap", gap + "px")
  menu.style.setProperty("--menu-space", Math.floor(space) + "px")
}

// Scroll only the options, never the conversation or the page behind the menu.
function revealSelection(list:HTMLDivElement) {
  const row = list.querySelector<HTMLElement>('[aria-selected="true"]')
  if (!row) return
  const top = row.offsetTop
  const bottom = top + row.offsetHeight
  if (top < list.scrollTop) list.scrollTop = top
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight
}

export function SkillMenu({options,index,pick,edit,group,changeGroup}:{
  options:Option[]; index:number; pick:(skill:Option)=>void; edit:(skill?:Shortcut)=>void
  group:Group; changeGroup:(group:Group)=>void
}) {
  const menu = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = menu.current!
    const composer = el.parentElement!
    const fit = () => fitMenu(el, composer)
    const observer = new ResizeObserver(fit)
    observer.observe(composer)
    const selection = new ResizeObserver(() => list.current && revealSelection(list.current))
    selection.observe(list.current!)
    window.addEventListener("resize", fit)
    window.addEventListener("scroll", fit)
    window.visualViewport?.addEventListener("resize", fit)
    window.visualViewport?.addEventListener("scroll", fit)
    fit()
    return () => {
      observer.disconnect()
      selection.disconnect()
      window.removeEventListener("resize", fit)
      window.removeEventListener("scroll", fit)
      window.visualViewport?.removeEventListener("resize", fit)
      window.visualViewport?.removeEventListener("scroll", fit)
    }
  },[])
  useLayoutEffect(() => {
    if (list.current) revealSelection(list.current)
  },[index,group,options.length,options[index]?.id])

  return <div className="skill-menu" ref={menu} onMouseDown={e => e.preventDefault()}>
    <header>
      <nav aria-label="命令分类">
        {groups.map(([key,label]) => <button type="button" key={key} aria-pressed={group===key}
          aria-controls="skills" onClick={() => changeGroup(key)}>{label}</button>)}
      </nav>
      <small className="skill-keys"><span>↑ ↓ 选择</span><span>Enter 确认</span><span>Esc 关闭</span></small>
      {group!=="agents" && <button type="button" className="quick-add" aria-label="添加自定义技能"
        title="添加自定义技能" onClick={() => edit()}><Plus size={18}/></button>}
    </header>
    <div id="skills" role="listbox" aria-label="可用命令" ref={list}>
      {!options.length && <p role="status">{group==="agents" ? "没有匹配的智能体，试试 /小暖。" : "没有匹配的命令，换个词试试。"}</p>}
      {options.map((item,i) => {
        const custom = !item.agent && !item.hint
        const kind = item.agent ? "智能体" : "技能"
        const hint = item.hint || (custom ? "自定义技能" : kind)
        return <div className="skill-row" key={kind+item.id}>
          <button type="button" id={"skill-"+i} role="option" aria-selected={index===i}
            className={item.agent ? "agent-option" : undefined} title={kind+" · /"+item.name+" · "+hint}
            onClick={() => pick(item)}>
            {item.agent ? <Sun size={22}/> : <SkillIcon id={item.id}/>}
            <b>/{item.name}</b><span>{hint}</span>
            {!custom && <small>{group==="all" ? kind : index===i && <CornerDownLeft size={15} aria-hidden="true"/>}</small>}
          </button>
          {custom && <button className="icon" aria-label={"编辑"+item.name} title={"编辑"+item.name}
            type="button" onClick={() => edit(item)}><Pencil/></button>}
        </div>
      })}
    </div>
    {group!=="agents" && <footer>
      <button type="button" className="add-skill" onClick={() => edit()}><Plus size={16}/>添加自定义技能</button>
    </footer>}
  </div>
}
