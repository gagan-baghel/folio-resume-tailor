// All the marks in this illustration are decorative. No resume content is embedded.
export default function PaperArt({ name }: { name: string }) {
  return <svg className="paper-art" aria-hidden="true" viewBox="0 0 400 220" fill="none" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="1" y2=".8">
        <stop stopColor="#eeebff"/><stop offset=".46" stopColor="#e5e1ff"/><stop offset="1" stopColor="#cdc5ff"/>
      </linearGradient>
      <linearGradient id="sheet" x1="0" y1="0" x2=".85" y2="1">
        <stop stopColor="#fff"/><stop offset=".62" stopColor="#fdfdff"/><stop offset="1" stopColor="#e6e4ff"/>
      </linearGradient>
      <linearGradient id="barrel">
        <stop stopColor="#4432b8"/><stop offset=".16" stopColor="#7e67ff"/><stop offset=".34" stopColor="#ac9bff"/>
        <stop offset=".56" stopColor="#7053fa"/><stop offset=".82" stopColor="#5035da"/><stop offset="1" stopColor="#3521a1"/>
      </linearGradient>
      <linearGradient id="metal">
        <stop stopColor="#8785ae"/><stop offset=".28" stopColor="white"/><stop offset=".5" stopColor="#deddf8"/>
        <stop offset=".75" stopColor="#b2b2d8"/><stop offset="1" stopColor="#60588d"/>
      </linearGradient>
      <linearGradient id="star" x1=".1" y1=".1" x2=".9" y2="1">
        <stop stopColor="#ae91ff"/><stop offset="1" stopColor="#5e3ee2"/>
      </linearGradient>
      <filter id="shadow" width="180%" height="160%" x="-40%" y="-20%">
        <feDropShadow dx="2" dy="8" stdDeviation="8" floodColor="#4a3599" floodOpacity=".20"/>
        <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#4333ac" floodOpacity=".12"/>
      </filter>
      <path id="spark" d="M0-20Q2-3 17 0Q2 3 0 20Q-2 3-17 0Q-2-3 0-20Z"/>
    </defs>
    <path fill="url(#sky)" d="M0 0h400v220H0z"/>
    {Array.from({length: 15}, (_, i) => <path key={i} stroke="white" strokeOpacity=".47" strokeWidth=".85"
      d={'M-30 ' + (54 + i * 9) + ' C120 ' + (49 + i * 14) + ' 151 ' + (328 - i * 7) + ' 432 ' + (38 + i * 8)}/>)}
    <g filter="url(#shadow)" transform="rotate(8 205 153)">
      <rect width="191" height="239" x="114" y="40" rx="7" fill="#f6f5ff"/>
    </g>
    <g transform="rotate(-8 192 149)" filter="url(#shadow)">
      <rect width="204" height="259" x="88" y="30" rx="7" fill="url(#sheet)" stroke="#fff" strokeWidth="1.4"/>
      <text x="190" y="63" textAnchor="middle"
        fontFamily="Georgia, Times New Roman, serif" fontWeight="bold" fontSize={name.length > 17 ? 14 : 18.5}
        fill="#28263e">{name.slice(0, 23)}</text>
      <rect x="130" y="71" rx="1.5" width="119" height="3.4" fill="#9292a9"/>
      {[0, 1, 2].map(i => <rect key={i} x={106 + i * 55} y="81" width={i === 2 ? 50 : 47} height="2.8" rx="1.4" fill="#c8c8d9"/>)}
      {['SUMMARY', 'EXPERIENCE', 'EDUCATION'].map((section, i) => <g key={section} transform={'translate(106 ' + (106 + i * 47) + ')'}>
        <text fontFamily="Georgia, serif" fontSize="7.2" fontWeight="bold" letterSpacing=".2" fill="#46455a">{section}</text>
        <path d="M0 3h163" stroke="#777790" strokeWidth=".6"/>
        {[161, 150, i ? 142 : 109, 108].slice(0,i ? 4 : 3).map((width, j) =>
          <rect key={j} y={7 + j * 7.2} width={width} height="3.3" rx="1.65" fill={i && !j ? '#a9a9bf' : '#d0d1e0'}/>)}
      </g>)}
    </g>
    <g transform="translate(338 57) rotate(37)" filter="url(#shadow)">
      <rect x="-10" width="20" height="132" rx="9" fill="url(#barrel)"/>
      <path d="M-10 15h20v4h-20zM-10 111h20v3h-20z" fill="url(#metal)"/>
      <path d="M-10 128H10L1.2 154H-1.2Z" fill="url(#metal)"/>
      <path d="M-2.9 149H2.9L1 156Q0 158-1 156Z" fill="#3e3481"/>
      <rect x="-6.5" y="16" width="4.4" height="42" rx="2" fill="#3b288f" opacity=".42"/>
      <rect x="-7.5" y="14" width="4" height="42" rx="2" fill="url(#metal)"/>
    </g>
    <use href="#spark" transform="translate(56 77) scale(.9)" fill="url(#star)"/>
    <use href="#spark" transform="translate(71 54) scale(.42)" fill="#9675ff"/>
    <use href="#spark" transform="translate(330 173) scale(.82)" fill="white"/>
    <use href="#spark" transform="translate(352 156) scale(.38)" fill="white"/>
    <circle cx="297" cy="32" r="3" fill="white"/><circle cx="59" cy="155" r="3.8" fill="white"/>
  </svg>
}
