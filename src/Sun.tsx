export function Sun({size=24}) {
  return <svg aria-hidden="true" className="sun" width={size} height={size} viewBox="0 0 32 32" fill="none">
    <g stroke="#d48226" strokeLinecap="round" strokeWidth="2">
      <path d="M16 2v3.2M5.6 6.2 8 8.6m16 0 2.4-2.4M2 15h3m22 0h3"/>
      <path fill="#ffb54d" stroke="none" d="M7 18a9 9 0 0 1 18 0Z"/>
      <path stroke="#cb7124" d="M3 20.2h26M8 24.5h16M13 28.6h6"/>
    </g>
  </svg>
}

// The little sunrise from 6.0's brain panel, shared by the welcome and the map.
export function Dawn({small=false}:{small?:boolean}) {
  const id=small?"map-sun":"home-sun"
  return <svg className="dawn" viewBox="0 0 200 132" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
        <stop stopColor="#ffdb78"/><stop offset=".62" stopColor="#ffb849"/><stop offset="1" stopColor="#fa913d"/>
      </linearGradient>
    </defs>
    <g strokeLinecap="round" strokeLinejoin="round">
      <path stroke="#ee9935" strokeWidth="5" d="M100 8v11M70 15l5 10m-30 8 9 8M29 61l12 3m89-49-5 10m30 8-9 8m25 20-12 3"/>
      <path d="M49 87a51 51 0 1 1 102 0Q100 99 49 87" fill={"url(#"+id+")"}/>
      <path d="M58 66Q66 46 85 42" stroke="#fff2b1" strokeWidth="4"/>
      <path stroke="#67401e" strokeWidth="5.4" d="M81 67v4m38-4v4"/>
      <path stroke="#83481e" strokeWidth="3.4" d="M94 75q6 7 12 0"/>
      <path stroke="#f28845" strokeWidth="6" d="M66 76h6m56 0h6"/>
      <path stroke="currentColor" strokeWidth="4.3" d="M25 85q65 16 150 1M60 105q40 7 81-1m-53 16h22"/>
      <path stroke="currentColor" strokeWidth="3" opacity=".58" d="M9 98h23m126 1h28m-56 17h12m-98-3h9"/>
    </g>
  </svg>
}

export function Horizon(){
  return <svg className="horizon" aria-hidden="true" viewBox="0 0 400 168" preserveAspectRatio="xMidYMax slice" fill="none">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#fbfcfd"/><stop offset=".56" stopColor="#fff2da"/><stop offset="1" stopColor="#f9e4cf"/></linearGradient>
      <linearGradient id="peak" x2="0" y2="1"><stop stopColor="#839fb8"/><stop offset="1" stopColor="#c4d5df"/></linearGradient>
      <linearGradient id="water" x2="0" y2="1"><stop stopColor="#d3e2e7"/><stop offset="1" stopColor="#ffffff"/></linearGradient>
      <linearGradient id="reflection" x2="0" y2="1"><stop stopColor="#ffd891"/><stop offset="1" stopColor="#fff6e6" stopOpacity="0"/></linearGradient>
    </defs>
    <path fill="url(#sky)" d="M0 0h400v168H0z"/>
    <path fill="#efbf97" opacity=".61" d="M0 99 28 92 60 99Q84 96 101 101T144 99L164 101 192 94 209 101 236 103 250 106 261 105 271 108 309 108 321 104 329 105 344 99 367 95 388 80 400 81V136H0Z"/>
    <path fill="#c4c4c5" d="m0 89 22 7 11 5 39-1 30 9 24-3 11 3 23-4 14 4 28-6 13 4 32 2 25 5 26-1 19-1 37-8 25-11 21-5v42H0z"/>
    <path fill="url(#peak)" d="m0 105 37 3 31 6 29-2 15 3 15-1 24-5 18 4 31-2 20 4 23 1 24 4 39-1 21-6 11-1 21-7 9-1 22-7 10-4v38H0Z"/>
    <path fill="#6d8aa2" d="M0 100 12 105 24 106 46 114 62 114 79 118 91 118 119 122 174 121 200 124 257 126 304 125 317 122 335 122 369 115 373 112 400 106V129H0Z"/>
    <path fill="url(#water)" d="M0 126H400V168H0Z"/>
    <path fill="url(#reflection)" d="m255 126 57 0-17 3 15 2-27 3 22 2-7 3 24 3-48 9-25-7 38-6-29-4 20-3z"/>
    <g stroke="white" strokeLinecap="round" opacity=".83"><path d="M172 134h68m24-4h56m-98 9h49m11 0h22M338 133h33M40 138h76m-18 6h76M246 146h67M284 135h14"/></g>
    <path d="M323 60q4-.3 7 3 3-5 8-5m-27-8q3 0 5 2 2-3 5-3m21-5q2 .2 4 2 2-3 5-3" stroke="#7e8792" strokeWidth="1.25" strokeLinecap="round"/>
  </svg>
}
