export const kinds=['routine','standard','visual','complex','exceptional']

// Offline fallback for direct CLI input. The Codex skill can classify by meaning.
export function classify(task){
  const t=maskData(task).normalize('NFKC').toLowerCase().replace(/^[\w.-]+\.\w+:\s*/,'').trim()
  if(/^(?:please )?(?:what is|define|was ist|qué es)\s+(?:a |an )?(?:concurrency|architecture|replication|deadlocks?|race conditions?|causal inference|formal verification)\??$/u.test(t))return 'routine'
  if(/\b(persistent bug|unsolved|open problem|repeatedly failed|formal verification)\b/.test(t))return 'exceptional'
  if(/\b(complex|intricate|advanced|rigging|topology|multiplayer|data\s*store|replication|large.scale|cross.system|weight paint|distributed systems?|concurrency|deadlocks?|race conditions?|root cause|architecture|architect|zero.downtime|threat model|systematic review|meta.analysis|multi.stage|multi.step|causal inference|prove|derivation|optimization problem|security audit|system design|failure modes|trade.offs|komplex\w*|beweise|fehlerursache|architektur|demuestra|demostrar)\b|证明|架构|複雑/.test(t)
    ||/\b(detailed|heavy|production|scalable)\b.*\b(model|rig|animation|system|migration|infrastructure|simulation|forecast)\b/.test(t)
    ||/\b(reconcile|synthesi[sz]e|integrate|optimi[sz]e)\b.*\b(multiple|conflicting|across|constraints|sources|services)\b/.test(t))return 'complex'
  if(/\b(screenshots?|screen ?shots?|visual (inspection|review|qa)|ocr|computer use|screen recording|bildschirmfoto|captura de pantalla)\b|截图|スクリーンショット/.test(t)
    ||/\b(inspect|compare|analy[sz]e|read|describe|extract|interpret|review|transcribe|spot|identify|beschreibe|lies|vergleiche)\b.*\b(images?|photos?|diagrams?|charts?|mockups?|pictures?|scans?|layouts?|video frames?|bild|foto|diagramm|bilder)\b/.test(t))return 'visual'
  if(t.length<550&&/\b(rename|typos?|tippfehler|spelling|grammar|capitalize|rephrase|proofread|shorten|naming|brainstorm names|alphabetize|translate|convert units|synonyms?|rechtschreibung|übersetze|umbenennen|traduce|corrige)\b|^übersetze|翻译|翻訳/.test(t))return 'routine'
  if(t.length<240&&/^summari[sz]e\b.*\bin (?:a|one|1) sentence\b/.test(t))return 'routine'
  if(t.length<160&&/^(?:please |can you |could you )?(?:what is |what's |define |explain |summari[sz]e (this |a )?(short |brief )?(note|paragraph|email)|write a (short|quick) (email|text|reply)|name (my|a) |was ist |erkläre |gib mir |qué es )/.test(t))return 'routine'
  return 'standard'
}

export function selection(kind,options={}){
  const {allowAstra=true,maxEffort='high'}=options
  const levels=['low','medium','high','xhigh']
  if(typeof allowAstra!=='boolean'||!levels.includes(maxEffort)||Object.keys(options).some(k=>!['allowAstra','maxEffort'].includes(k)))throw Error('Invalid ModelPilot settings')
  if(!kinds.includes(kind))throw Error('Invalid task classification')
  const [model,effort]=kind==='routine'?['gpt-6-luna',0]
    :kind==='visual'?['gpt-6.1-terra',1]
    :allowAstra&&['complex','exceptional'].includes(kind)?['gpt-6.3-astra',kind==='complex'?2:3]
    :['gpt-6.2-sol',1]
  return {model,effort:levels[Math.min(effort,levels.indexOf(maxEffort))]}
}

// Protect quoted material and code while looking for boundaries in prose.
export function maskData(text){
  return text.replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`|"(?:\\[\s\S]|[^"\\])*"|“[^”]*”|«[^»]*»|(?<!\p{L})'[^'\n]+'(?!\p{L})/gu,
    span=>'\0'.repeat(span.length))
}

export function parseTasks(input,keepProse=false){
  const text=input.trim()
  if(text.startsWith('[')){
    try{return JSON.parse(text)}catch(e){if(/^\[\s*["{\]]/.test(text))throw e}
  }
  if(keepProse||/```|^\s*(?:select\s+.+\s+from|insert\s+into|update\s+\w+\s+set|delete\s+from)\s/i.test(text))return [text]
  const masked=maskData(text)
  const bullets=[...masked.matchAll(/^(?:[ \t]*)(?:[-*•]|\d+[.)])[ \t]+/gm)]
  if(bullets.length){
    const intro=text.slice(0,bullets[0].index).trim()
    return bullets.map((mark,i)=>{
      const body=text.slice(mark.index+mark[0].length,bullets[i+1]?.index).trim()
      return intro ? intro+'\n'+body : body
    })
  }
  const verbs=[
    'create|build|make|rename|fix|add|animate|inspect|implement|design|write|model|rig|test',
    'translate|draft|analyze|analyse|summarize|summarise|compare|research|debug|review|proofread',
    'plan|prepare|calculate|explain|edit|extract|describe|develop|prove|diagnose|evaluate|outline',
    'rewrite|format|convert|organize|organise|prioritize|prioritise|classify|brainstorm|check',
    'erstelle|schreibe|übersetze|analysiere|prüfe|korrigiere|vergleiche|plane|entwirf',
    'traduce|escribe|resume|analiza|redacta|rédige|traduis|résume'
  ].join('|')
  const separator=/(?:[,.!?]\s+(?:and\s+)?(?:then\s+)?|\s+(?:and\s+(?:then\s+)?|then\s+|und\s+|dann\s+))/
  const breaks=new RegExp(String.raw`(?:;\s*|${separator.source}(?=(?:${verbs})(?!\p{L})))`,'giu')
  const parts=[]
  let start=0
  for(const match of masked.matchAll(breaks)){
    parts.push(text.slice(start,match.index))
    start=match.index+match[0].length
  }
  return [...parts,text.slice(start)].filter(s=>s.trim())
}
