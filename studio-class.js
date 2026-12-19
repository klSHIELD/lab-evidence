const classReviews=new WeakMap()
function classReview(host,charts,batch,go){
 const panel=el('div','',host);panel.className='classReview'
 const state=classReviews.get(charts)||{records:[],files:[],filter:'',search:'',busy:false}
 classReviews.set(charts,state)
 const fresh=()=>batch===latestBatch&&batch.isConnected&&charts.every(c=>c.stamp===planStamp(batch))
 const button=(p,label,fn)=>{const b=el('button',label,p);b.type='button';b.onclick=fn;return b}
 const group=p=>{const g=el('div','',p);g.className='studioHead';return g}
 const head=group(panel)
 el('h3','教师批量核验',head)
 const picker=el('input','',head);picker.type='file';picker.multiple=true;picker.accept='.md,.txt,.docx,.pdf';picker.hidden=true
 button(head,'添加报告',()=>picker.click())
 const summary=el('p','',panel)
 const settings=el('details','',panel)
 el('summary','检查报告与测量表的配对',settings)
 const pairs=el('div','',settings)
 const actions=group(panel)
 const status=el('small','',panel);status.setAttribute('role','status')
 const filters=group(panel)
 const query=el('input','',filters);query.type='search';query.placeholder='查找文件名或原文';query.value=state.search
 const filter=el('select','',filters);filter.ariaLabel='按核验状态筛选'
 for(const [key,label] of [['','所有报告'],['unresolved','未配对或未完成'],...auditGroups])filter.add(new Option(label,key))
 filter.value=state.filter
 const results=el('div','',panel);results.className='classResults'
 const evidence=el('div','',panel);evidence.className='classEvidence'
 const stem=name=>name.replace(/\.[^.\/]+$/,'').toLowerCase()
 function collect(files){
  for(const file of files){
   if(state.files.includes(file))continue
   const possible=charts.filter(c=>stem(c.name)===stem(file.name))
   const folder=file.name.split('/').slice(0,-1).join('/')
   const neighbors=folder?charts.filter(c=>c.name.split('/').slice(0,-1).join('/')===folder):[]
   const chart=possible.length===1?possible[0]:neighbors.length===1?neighbors[0]:undefined
   state.files.push(file)
   state.records.push({id:String(state.files.length).padStart(2,'0'),file,title:file.name,chart,name:chart?.name||'',state:chart?'待确认核验':'未配对'})
  }
 }
 collect(new Set(batch.jobs.flatMap(j=>j.reports||[])))
 picker.onchange=()=>{
  const files=[...picker.files];picker.value=''
  if(state.busy)return
  if(files.some(f=>!f.size||f.size>1e7||!/[.](md|txt|pdf|docx)$/i.test(f.name))||files.length+state.files.length>30||[...state.files,...files].reduce((n,f)=>n+f.size,0)>3e7){
   status.textContent='请使用非空 MD、TXT、PDF 或 DOCX，每份不超过 10 MB，合计不超过 30 份、30 MB。';return
  }
  collect(files);settings.open=true;draw()
 }
 function showEvidence(r){
  if(!fresh()){status.textContent='分析已变化，请重新分析后再核验。';return}
  evidence.replaceChildren()
  const top=group(evidence)
  button(top,'返回清单',()=>{evidence.replaceChildren();results.scrollIntoView({block:'nearest'})})
  el('b',r.title+' → '+r.name,top)
  const details=el('div','',evidence)
  const key=state.filter
  const finding=r.review.findings.find(f=>f.group===key)||r.review.findings.find(f=>f.group==='error')
  studioReview(details,{...r.chart,reviewFocus:finding&&[finding.line,finding.offset]},batch,view=>go(r.chart,view),r.file)
  evidence.scrollIntoView({block:'start'})
 }
 function list(){
  results.replaceChildren();evidence.replaceChildren()
  const shown=state.records.filter(r=>{
   const key=state.filter
   const match=!key||(key==='unresolved'?!r.review:r.review?.findings.some(f=>f.group===key))
   return match&&(r.title+' '+r.name+' '+(r.review?.body||'')).toLowerCase().includes(state.search.toLowerCase())
  })
  const count=(r,key)=>r.review?.findings.filter(f=>f.group===key).length||0
  const priority=r=>!r.review?1:count(r,'error')?0:count(r,'missing')||count(r,'review')?2:3
  shown.sort((a,b)=>priority(a)-priority(b))
  const total=state.records.filter(r=>r.review).length,errors=state.records.filter(r=>count(r,'error')).length
  el('p','已核验 '+total+' / '+state.records.length+' 份 · '+errors+' 份含冲突 · 当前显示 '+shown.length+' 份',results)
  for(const r of shown){
   const row=el('div','',results);row.className='classRow'
   row.dataset.kind=['error','missing','review','matched'][priority(r)]
   const info=el('div','',row)
   el('strong',r.id+' · '+r.title,info)
   el('small',r.name||'请指定测量表',info)
   if(!r.review){
    el('span',r.state,row)
    button(row,'检查配对',()=>{settings.open=true;const target=pairs.querySelectorAll('select')[state.records.indexOf(r)];target.focus();target.scrollIntoView({block:'center'})})
    continue
   }
   const counts=auditGroups.map(([k,label])=>count(r,k)?label+' '+count(r,k):'').filter(Boolean)
   el('span',counts.join(' · ')||'未识别指标，请人工核对',row)
   const tools=el('div','',row)
   button(tools,'查看证据',()=>showEvidence(r)).disabled=state.busy
   const others=state.records.filter(t=>t!==r&&t.chart===r.chart&&t.review)
   if(others.length)button(tools,'对照修订',()=>compare(r,others)).disabled=state.busy
  }
 }
 function compare(before,others){
  if(!fresh()){status.textContent='数据已变，请重新分析。';return}
  evidence.replaceChildren()
  const bar=group(evidence)
  el('strong','原版 · '+before.title,bar)
  const select=el('select','',bar);select.ariaLabel='选择修订版'
  others.forEach((r,i)=>select.add(new Option('修订版 · '+r.title,i)))
  const body=el('div','',evidence)
  select.onchange=()=>{
   body.replaceChildren()
   const after=others[select.selectedIndex],records=[before.review,after.review]
   const changes=reportChanges(...records)
   el('p','两份报告都按 '+before.name+' 的同一组读数核验。未识别的内容不视为已修正。',body)
   if(!changes.length)el('p','没有可按指标对照的数值。',body)
   for(const change of changes){
    const line=el('div','',body);line.className='classRow'
    el('strong',change.key+' · '+change.status,line)
    for(const [k,entries] of [change.a,change.b].entries()){
     const side=el('div','',line)
     el('small',k?'修订版':'原版',side)
     if(!entries.length)el('span','未识别',side)
     for(const item of entries){el('div','第 '+item.line+' 行 · '+item.quote,side);el('small',item.result,side)}
    }
   }
   const exportButton=button(body,'下载修订对照',async()=>{
    try{
     const z=await scriptLoad('index.js','fflate')
     if(fresh()&&exportButton.isConnected)download('报告修订对照.xlsx',reportDiffExcel(z,before.chart.study,records,changes))
    }catch(e){status.textContent=e.message}
   })
  }
  select.onchange()
  evidence.scrollIntoView({block:'start'})
 }
 query.oninput=()=>{state.search=query.value.trim();list()}
 filter.onchange=()=>{state.filter=filter.value;list()}
 function draw(){
  pairs.replaceChildren()
  summary.textContent='当前可用 '+charts.length+' / '+batch.jobs.length+' 张表。按同名或同目录建议配对，请逐项确认。每份最多核验 100 个显式数值，不自动评分。'
  const used=new Set()
  for(const r of state.records){
   const label=el('label',r.id+' · '+r.title,pairs)
   const select=el('select','',label);select.disabled=state.busy
   select.add(new Option('未配对',''))
   charts.forEach((c,i)=>select.add(new Option(c.name,String(i))))
   select.value=r.chart?String(charts.indexOf(r.chart)):''
   if(r.chart)used.add(r.chart)
   select.onchange=()=>{
    r.chart=select.value===''?null:charts[+select.value]
    r.name=r.chart?.name||'';r.review=null;r.state=r.chart?'等待重新核验':'未配对'
    status.textContent='配对已更改，旧判断已清除。';draw()
   }
  }
  const unused=charts.filter(c=>!used.has(c)).map(c=>c.name)
  if(unused.length)el('small','未关联报告的测量表 · '+unused.join('、'),pairs)
  for(const j of batch.jobs)if(!charts.some(c=>c.job===j))el('small',j.name+' · 尚未生成可核验结果，请检查列和单位。',pairs)
  stop.hidden=!state.busy
  start.disabled=state.busy||!used.size
  picker.disabled=state.busy
  save.disabled=state.busy||!state.records.some(r=>r.review)
  list()
 }
 const start=button(actions,'确认配对并核验',async()=>{
  if(state.busy||!fresh()){status.textContent='分析条件已变化，请重新分析。';return}
  state.busy=true;state.stop=false
  for(const r of state.records){r.review=null;r.state=r.chart?'等待核验':'未配对'}
  draw();settings.open=false
  try{
   for(const r of state.records){
    if(state.stop||!fresh())break
    if(!r.chart)continue
    status.textContent='正在核验 '+r.id+' / '+state.records.length+' · '+r.title
    try{
     const text=/\.(pdf|docx)$/i.test(r.title)?await readDocument(r.file):await r.file.text()
     if(!text.trim()||text.length>200000)throw Error('未提取到正文或超过 20 万字')
     const guide=await r.chart.job.getGuide?.()
     if(!fresh()||state.stop)break
     const review={}
     auditStudy(r.chart.study,r.title,text,true,guide,[],r.file,review)
     r.review=review
    }catch(e){r.state='核验失败 · '+e.message}
    list()
    await new Promise(resolve=>setTimeout(resolve,0))
   }
   status.textContent=!fresh()?'计算发生变化，结果已失效。':state.stop?'已停止，未处理的报告保留待核验状态。':'已完成可配对的报告检查。未配对、未识别和失败项需要人工处理。'
  }finally{state.busy=false;state.redraw?.()}
 })
 const stop=button(actions,'停止',()=>{state.stop=true})
 const save=button(actions,'导出全部核验清单',async()=>{
  try{
   const z=await scriptLoad('index.js','fflate')
   if(!fresh()||state.busy)throw Error('请核对当前批次再导出')
   download('教师核验清单.xlsx',auditWorkbook(z,state.records))
  }catch(e){status.textContent=e.message}
 })
 settings.open=!state.records.some(r=>r.review)
 state.redraw=draw
 draw()
}
