import { memo, useEffect, useState } from "react"
import { Mountains } from "./Mountains"
import type { Scene } from "./data"

// World coordinates have a fixed horizon. The headlands stay anchored to opposite
// edges so a portrait viewport keeps the lighthouse and never stretches the art.
function random(seed: number) {
  let n = seed
  return () => ((n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296)
}
function Clouds({ w }: { w: number }) {
  const s = Math.min(1, w / 1350)
  return <g>
    <g transform={`translate(-12 398) scale(${s})`}>
      <path fill="url(#mist)" d="M0 -85C65 -104 97 -57 103 -6Q158 -30 183 17Q230 6 251 55Q296 49 320 81Q333 81 358 94L497 106L0 112Z"/>
      <path fill="#fff" opacity=".56" d="M0 -85Q81 -104 103 -6Q113 -19 145 -10Q99 -12 85 33Q79 -6 48 -11Q72 -21 77 -5Q78 -49 0 -37ZM173 17Q230 7 252 55Q227 22 193 40Z"/>
      <path fill="url(#mist)" d="M-5 12Q45 -6 60 61Q128 35 137 92Q153 70 199 97Q217 94 244 114L428 133L0 142Z"/>
      <path fill="#fff" opacity=".56" d="M48 151L287 140L554 156L352 157ZM282 46Q309 41 332 57L428 70L333 63ZM-3 -231L145 -215L188 -205L255 -192L163 -198Z"/>
    </g>
    <g transform={`translate(${w + 6} 358) scale(${-s} ${s})`}>
      <path fill="url(#mist)" d="M0 -158Q79 -151 83 -85Q132 -112 145 -50Q190 -60 213 8Q255 -8 254 27Q283 14 311 66Q340 63 386 84L582 111L0 115Z"/>
      <path fill="white" opacity=".68" d="M0 -158Q79 -151 83 -85Q132 -112 145 -50Q132 -84 89 -61Q85 -40 65 -32Q76 -58 52 -84Q50 -103 26 -107Q45 -110 53 -103Q33 -134 0 -122ZM151 -51Q192 -52 213 8Q201 -25 170 -19Q176 -32 151 -51Z"/>
      <path fill="url(#mist)" d="M0 -37Q57 -71 103 -3Q150 -12 163 41Q200 22 226 61Q261 43 272 85Q296 85 320 105L477 129L0 160Z"/>
      <path fill="url(#mist)" d="M0 31Q62 16 89 61Q131 54 147 103Q198 76 224 117L334 144L0 170Z"/>
      <path fill="white" opacity=".52" d="M228 16L368 -2L463 -1ZM70 173Q170 155 355 165L589 163L323 175ZM0 -249L94 -249L269 -263L104 -242Z"/>
    </g>
    <g fill="white" opacity=".56">
      <path d={`M0 596L${w*.24} 585L${w*.51} 600ZM${w*.59} 623L${w} 599V625Z`}/>
    </g>
  </g>
}

function Water({w, scale}: {w:number; scale:number}) {
  const rand = random(198)
  const ripples = Array.from({length:Math.floor(w*.46)}, (_,i) => {
    const x = rand()*w, y = rand(), scale = 0.28 + y*y
    const size = (3 + rand() ** 3 * 140)*scale
    return <path key={i} d={`M${x|0} ${(692+y*210)|0}l${size*.65} -1l${size*.35} .8l${-size*.8} ${2*scale}z`}
      opacity={.12+rand()*.48} fill={i%4 ? "#ecffff" : "#0577c5"}/>
  })
  const gleams = Array.from({ length: 145 }, (_,i) => {
    const y = rand(), x = w*.415+(rand()+rand()-1)*(100+y*w*.24)
    const size = .6+rand()**4 * 3.7
    return <path key={i} transform={`translate(${x} ${698+y*204}) scale(${size})`} fill="#fff"
      opacity={.45+rand()*.55} d="M-2 0L-.3 -.25L0 -1.6L.28 -.22L2 0L.26 .3L0 1.6L-.23 .24Z"/>
  })
  return <>
    <path fill="#9dcfea" opacity=".8" d="M0 580L40 590L78 587L110 609L143 618L167 607L192 615L211 613L297 643L334 646L365 658L408 657L464 678L541 687L547 691H0Z"/>
    <path fill="#73b3e0" d="M0 606L114 627L146 647L175 645L244 656L277 673L347 676L421 691H0Z"/>
    <path fill="#8fc3de" d={`M${w} 603l-140 20-64 30-30 -2-76 27-55 4-40 9h405Z`}/>
    <path fill="url(#ocean)" d={`M0 690h${w}v210H0Z`}/>
    {ripples}{gleams}
    <g transform={`translate(${w*.50} 765) scale(${Math.min(1, .5+scale*.52)/scale} ${Math.min(1, .5+scale*.52)})`}>
      <path fill="#70bede" d="M-22 3L12 1L23 5L-10 8Z"/>
      <path fill="#33628b" d="M-23 -4H21L14 2H-16Z"/>
      <path fill="#fff" d="M-3 -48L-22 -8L-3 -10ZM0 -44L0 -9H19Q7 -21 0 -44"/>
      <path fill="#f4bd75" d="M-6 -42V-12H-17Z"/>
      <path stroke="white" strokeWidth="1.7" d="M-54 4H8M-28 11H18"/>
    </g>
    <path fill="#4288b5" d="M0 630L51 642L87 648L123 666L152 668L180 685L238 694L256 703H0Z"/>
    <path fill="#286f91" d="M0 632L40 655L76 671L119 680L160 702L176 714H0Z"/>
    <path fill="#408e90" d="M0 676L24 673L45 681L78 692L104 712L147 719L158 731H0Z"/>
    <path fill="#fff" opacity=".76" d="M0 727L65 724L123 730L179 733L74 734L0 730ZM115 710L248 716L162 717Z"/>
  </>
}

function Tower() {
  return <g>
    <g fill="#315f6b">
      <path d="M-82 -7Q-87 -24 -68 -26Q-62 -43 -51 -29Q-45 -31 -41 -20Q-26 -22 -18 -4Z"/>
      <path d="M39 3Q45 -25 53 -19Q72 -40 83 -17Q112 -20 121 5Z"/>
    </g>
    <path fill="#57935c" d="M-74 -12Q-76 -22 -68 -26Q-62 -43 -51 -29L-59 -29L-63 -21ZM48 -14Q71 -39 83 -17Q71 -25 65 -14Z"/>
    <path fill="#fffbe7" d="M-50 -34L-36 -46L10 -32V1H-50Z"/>
    <path fill="#bfdaed" d="M-35 -31H8V1H-35Z"/>
    <path fill="#bf493b" d="M-56 -30L-38 -50L3 -48L13 -29H-24L-38 -43L-51 -30Z"/>
    <path fill="#ff9164" d="M-56 -30L-38 -50L-6 -49L-38 -46L-53 -30Z"/>
    <path fill="#3e607d" d="M-44 -24H-37V-6H-44ZM-28 -24H-22V-14H-28Z"/>
    <path fill="url(#stone)" d="M-17 2L-9 -94H11L22 2Z"/>
    <path fill="#e84b40" d="M-12 -68Q0 -64 14 -68L16 -46Q0 -41 -14 -46Z"/>
    <path fill="#832e48" opacity=".55" d="M5 -66L14 -68L16 -46L6 -44Z"/>
    <path fill="#305574" d="M-4 -33H0V-23H-4ZM-2 -82H1V-74H-2ZM-5 0V-13Q0 -19 5 -13V0Z"/>
    <path fill="#254969" d="M-17 -101H18L13 -95H-12Z"/>
    <path fill="#ffab6c" d="M-10 -117H10V-101H-10Z"/>
    <path fill="#fff3c6" d="M-8 -116H0V-103H-8Z"/>
    <path stroke="#204265" fill="none" strokeWidth="2" d="M-10 -101V-116H10V-101M0 -118V-103M0 -126V-139M-16 -100V-108H16V-100"/>
    <path fill="#d5383e" d="M-15 -116Q-14 -123 0 -131Q13 -124 15 -116Z"/>
    <path fill="#ff7952" d="M-14 -117Q-10 -127 0 -131L-5 -117Z"/>
    <circle cy="-135" r="2.8" fill="#244269"/>
  </g>
}

function Meadow() {
  const rand = random(49)
  return <>
    <path fill="#276678" d="M-603 900L-548 869L-520 823L-496 819L-472 799L-421 795L-366 768L-281 755L-262 731L-200 716L-53 707L0 720V900Z"/>
    <path fill="#438487" d="M-543 863L-512 822L-483 823L-500 835L-518 873L-492 854L-488 875ZM-475 812L-433 792L-457 837ZM-371 784L-327 757L-358 788L-370 823Z"/>
    <path fill="#b2d665" d="M-522 825Q-503 785 -408 778Q-335 727 -254 718Q-163 690 0 715V900H-458L-427 814Q-462 806 -522 825Z"/>
    <path fill="#72b558" d="M-522 825Q-482 794 -412 799Q-356 763 -265 752Q-211 723 -123 724L0 720V900H-458L-431 810Z"/>
    <path fill="#ffeda8" d="M-200 718Q-333 730 -293 741Q-225 753 -205 788L-255 798Q-215 769 -298 747Q-350 730 -200 718Z"/>
    <path fill="#559c59" d="M-520 900Q-412 819 -373 818Q-328 786 -261 800Q-168 743 0 748V900Z"/>
    <path fill="url(#grass)" d="M-623 900Q-565 860 -492 865Q-349 820 -304 831Q-153 778 0 761V900Z"/>
    {Array.from({length:760}, (_,i) => {
      const x = rand()*605, y = 777+x*.21+rand()*(153-x*.24)
      const scale = (y-738)/160, l = scale * (3+rand()**2*42)
      return <path key={i} d={`M${-x|0} ${y|0}l${-l*.66|0} ${-l|0}l${l*.75|0} ${l|0}Z`}
        fill={["#aece4c","#3f9150","#1b7865","#ffed7e","#97c846"][i%5]} opacity=".78"/>
    })}
    {Array.from({length:180}, (_,i) => {
      const x = rand()*550, y = 781+x*.215+rand()*(130-x*.22)
      const size = (.45+rand())*((y-741)/50)
      return <g key={i} transform={`translate(${-x|0} ${y|0}) scale(${size}) rotate(${rand()*90})`}>
        <path fill={i%4 ? "#fffde2" : "#ffdf51"} d="M0 0C-4 -4 0 -4 0 -1Q3 -5 2 0Q5 2 1 1Q0 5 -1 1Q-5 0 0 0Z"/>
        <circle r=".95" fill="#ffbc32"/>
      </g>
    })}
  </>
}

const Art = memo(function Art({ w }: {w: number}) {
  const scale = Math.min(1.2, w/1560)
  const cliff = Math.min(1.15, Math.max(scale, Math.min(w/830, .76)))
  return <svg className="art" viewBox={`0 0 ${w} 900`} preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="mist" x2="0" y2="1"><stop stopColor="#fff" stopOpacity=".97"/><stop offset="1" stopColor="#effbff" stopOpacity=".35"/></linearGradient>
      <linearGradient id="ocean" x2="0" y2="1"><stop stopColor="#559fe0"/><stop offset=".48" stopColor="#38abe8"/><stop offset="1" stopColor="#48d2da"/></linearGradient>
      <linearGradient id="grass" x2=".2" y2="1"><stop stopColor="#a1ce45"/><stop offset=".98" stopColor="#348553"/></linearGradient>
      <linearGradient id="stone"><stop stopColor="#fffcee"/><stop offset=".56" stopColor="#fffbf2"/><stop offset=".58" stopColor="#adcbe0"/><stop offset="1" stopColor="#8caccf"/></linearGradient>
    </defs>
    <Clouds w={w}/>
    <g fill="#396ea1" transform={`translate(${w*.115} 290) scale(${Math.min(1,w/1280)})`}>
      <path d="M-32 -8Q-9 -5 0 6Q10 -6 26 -4Q9 -1 1 13Q-11 -1 -32 -8Z"/>
      <path transform="translate(69 -32) scale(.68) rotate(-14)" d="M-32 -8Q-9 -5 0 6Q10 -6 26 -4Q9 -1 1 13Q-11 -1 -32 -8Z"/>
      <path transform="translate(102 12) scale(.42)" d="M-32 -8Q-9 -5 0 6Q10 -6 26 -4Q9 -1 1 13Q-11 -1 -32 -8Z"/>
    </g>
    <g transform={`scale(${scale} 1)`}><Water w={w/scale} scale={scale}/></g>
    <g transform={`translate(${w} ${900*(1-cliff)}) scale(${cliff})`}>
      <g transform="translate(-193 711)"><Tower/></g>
      <Meadow/>
    </g>
  </svg>
})

export const Coast = memo(function Coast({scene}: {scene:Scene}) {
  const width = () => Math.round(900 * innerWidth / innerHeight)
  const [w, setWidth] = useState(width)
  useEffect(() => {
    const resize = () => setWidth(width())
    window.addEventListener("resize", resize)
    return () => window.removeEventListener("resize", resize)
  }, [])
  return <div className="backdrop" aria-hidden="true">
    {scene === "mist" ? <Mountains/> : scene !== "plain" && <Art w={w}/>}
  </div>
})
