import { memo } from "react"

// An interpolated skyline with small seeded variations at several scales.
// Keep the middle open for the composer, even on a narrow display.
function ridge(seed:number, points:number[], roughness:number, trees=false) {
  let n = seed
  function rand() {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
  const bands = [7,19,50,140,370,910].map(size => Array.from({length:size+1},()=>rand()-.5))
  function at(p:number[],t:number) {
    const x=t*(p.length-1), i=Math.min(p.length-2,Math.floor(x)), f=x-i
    return p[i]+(p[i+1]-p[i])*(f*f*(3-2*f))
  }
  const path = []
  for(let x=0;x<=1800;x+=trees?1:2) {
    const t=x/1800
    let y=at(points,t)
    for(let i=0;i<bands.length;i++) y+=roughness*at(bands[i],t)*(.55**i)
    if(trees && y<852) y-=rand()**2*9
    path.push(x + " " + Math.round(y*10)/10)
  }
  return "M"+path.join("L")+"V975H0Z"
}
const ridges = [
  ridge(110,[468,493,538,514,559,626,613,643,616,637,571,588,524,488,455],54),
  ridge(202,[543,576,582,649,632,646,681,698,682,608,625,586,608,533],58),
  ridge(841,[572,610,666,676,700,723,748,741,761,729,714,680,632,607,544],47),
  ridge(86,[663,682,747,743,776,801,838,824,831,793,754,756,677,657],39,true),
  ridge(101,[753,786,804,862,910,977,970,960,970,950,890,851,803,756,718],31,true)
]
const palette = ["#c9d4df","#afc1d0","#8ea7bc","#67849e","#415e78"]

export const Mountains = memo(function Mountains() {
  return <svg className="art mountains" viewBox="0 0 1800 960" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      {palette.map((color,i) => <linearGradient id={"wash"+i} key={i} x2="0" y2="1">
        <stop offset="0%" stopColor={color}/>
        <stop offset="45%" stopColor={color} stopOpacity=".6"/>
        <stop offset="100%" stopColor="#e0e9ef" stopOpacity=".95"/>
      </linearGradient>)}
      <linearGradient id="lake" x2="0" y2="1">
        <stop stopColor="#edf3f6" stopOpacity=".8"/>
        <stop offset=".25" stopColor="#d8e5ed"/>
        <stop offset="1" stopColor="#b7cbdb"/>
      </linearGradient>
      <linearGradient id="fog">
        <stop stopColor="#f2f6f8" stopOpacity="0"/>
        <stop offset=".5" stopColor="#f8fafb" stopOpacity=".55"/>
        <stop offset="1" stopColor="#f2f6f8" stopOpacity="0"/>
      </linearGradient>
    </defs>
    {ridges.map((d,i) => <path key={i} d={d} fill={`url(#wash${i})`}/>)}
    <path fill="url(#lake)" d="M0 856H1800V960H0Z"/>
    <g transform="translate(0 1712) scale(1 -1)" opacity=".24">
      <path d={ridges[4]} fill="#4f6c85"/>
    </g>
    <path d="M0 623H1800V960H0Z" fill="url(#fog)"/>
    <g stroke="#fff" opacity=".52">
      <path d="M0 857H1800M350 877H513M966 904H1443M531 929H861M47 893H284M1435 938H1817M532 866H1024"/>
    </g>
  </svg>
})
