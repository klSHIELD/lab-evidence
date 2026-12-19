const requirementRules=[
 ['误差分析',/误差分析|分析误差|误差来源/,/误差分析|误差来源|系统误差|随机误差/,'列出可能来源，区分系统误差和随机误差。'],
 ['不确定度',/不确定度/,/不确定度|u[AaBbCc]\s*=/,'注明仪器误差限、分布假设和合成方式。'],
 ['残差图',/残差图|残差分布/,/残差图|残差分布/,'打开绘图设置查看残差，并核对 residual.svg。'],
 ['拟合曲线',/拟合曲线|拟合图|绘制曲线|作图/,/拟合曲线|拟合图|曲线图/,'核对图题、轴名、单位和曲线。'],
 ['拟合方程',/拟合方程|回归方程|直线方程/,/拟合方程|回归方程|[yY]\s*=.*[xX]/,'写明自变量、因变量和拟合参数。'],
 ['决定系数',/决定系数|R²|R\^?2/i,/决定系数|R²|R\^?2/i,'引用本次拟合的 R²。'],
 ['实验结论',/实验结论|总结实验|得出结论/,/实验结论|结论|综上/,'说明结果、适用范围和限制。'],
 ['原始数据',/原始数据|测量记录/,/原始数据|测量记录/,'附测量表并标记单位与缺失项。']
]
function guideRules(body){
 const found=new Map()
 body.split(/\r?\n/).forEach((line,j)=>{
  for(const part of line.split(/[；;。！？]/)){
   if(!part.trim()||/无需|不必|不需要|禁止|选做|可选|不用/.test(part))continue
   if(!/要求|提交|应|需|请|至少|不少于|不得少于|记录|写出|给出|计算|标注|分析|绘制|包括|必须|完成|列出|测量|附上/.test(part))continue
   const ref='指导书第 '+(j+1)+' 行「'+part.trim().slice(0,180)+'」'
   const m=part.match(/(?:至少|不少于|不得少于|最少)\s*(?:测量|记录|采集|完成|提供|获取|进行)?\s*(\d{1,5})\s*组/)
   if(m&&+m[1]>(found.get('组数')?.min||0))found.set('组数',{name:'组数',min:+m[1],ref})
   for(const [name,rule,pattern,tip] of requirementRules){
    if(rule.test(part)&&!found.has(name))found.set(name,{name,pattern,tip,ref})
   }
  }
 })
 return [...found.values()]
}
function guidePlan(guide,jobs){
 const lines=['指导书 · '+guide.name,'按关键词提取，请对照原文确认必做项。']
 if(!guide.rules.length)lines.push('未识别明确要求，请人工核对。')
 for(const r of guide.rules){
  lines.push(r.ref+'\n'+r.name+' · '+(r.min?'至少 '+r.min+' 组，需确认每行是否代表一组独立测量。':r.tip))
 }
 for(const j of jobs){
  const count=guide.rules.find(r=>r.min)
  const enough=count&&j.rows.length<count.min?' · 行数不足 '+(count.min-j.rows.length)+' 行':''
  const task=j.spectrum?'计算增益与截止点':j.onlyStats?'统计重复测量':j.run?'核对单位 → 拟合 → 绘图 → 生成草稿':'检查数据与列映射'
  lines.push(j.name+' · '+j.rows.length+' 行'+enough+'\n'+task+(j.report?.value?' → 核验 '+j.report.selectedOptions[0].text:' · 尚未选择报告附件'))
 }
 return lines.join('\n\n')
}
function isGuideName(name){return /指导|guide|实验要求/i.test(name.split('/').at(-1))}
function combinedGuidePlan(guides,jobs){
 const byGuide=new Map()
 for(const j of jobs){
  const guide=guides.get(j)
  if(!byGuide.has(guide))byGuide.set(guide,[])
  byGuide.get(guide).push(j)
 }
 return [...byGuide].map(([g,list])=>g?guidePlan(g,list):'未使用指导书 · '+list.map(j=>j.name).join('、')).join('\n\n')
}
function installGuide(panel,jobs,files){
 const docs=files.filter(f=>f.size<=10e6&&/\.(docx|pdf|txt|md)$/i.test(f.name)&&!templateName(f.name))
 const select=el('select','',panel)
 select.setAttribute('aria-label','核验依据')
 select.add(new Option('不使用指导书',''))
 select.add(new Option('使用项目指导书','project'))
 docs.forEach((f,i)=>select.add(new Option('指导书 · '+f.name,String(i))))
 const candidates=docs.filter(f=>isGuideName(f.name))
 const multiple=jobs.length>1||candidates.length>1
 if(multiple){
  select.add(new Option('按表选择 · 优先匹配同目录指导书','local'))
  const box=el('details','',panel)
  const label=el('summary','',box)
  for(const j of jobs){
   const folder=parentLabPath(j.name.split(' / ')[0])
   const nearby=candidates.filter(f=>parentLabPath(f.name)===folder)
   const line=el('label',j.name+' ',box);line.style.display='block'
   const picker=el('select','',line)
   picker.setAttribute('aria-label',j.name+' 指导书')
   picker.add(new Option('不使用指导书',''))
   if(nearby.length>1)picker.add(new Option('多份候选，请选择','pending'))
   docs.forEach((f,i)=>picker.add(new Option(f.name,String(i))))
   picker.value=nearby.length===1?String(docs.indexOf(nearby[0])):nearby.length?'pending':''
   j.guideChoice=picker
  }
  const update=()=>{
   box.hidden=select.value!=='local'
   const pending=jobs.filter(j=>j.guideChoice.value==='pending').length
   const matched=jobs.filter(j=>/^\d+$/.test(j.guideChoice.value)).length
   label.textContent='逐表核对指导书 · 已选 '+matched+' · 待确认 '+pending+' · 未使用 '+(jobs.length-matched-pending)
   if(pending)box.open=true
  }
  select.value=candidates.length?'local':''
  select.onchange=box.onchange=update;update()
 }else if(candidates.length===1&&jobs.every(j=>parentLabPath(j.name.split(' / ')[0])===parentLabPath(candidates[0].name)))select.value=String(docs.indexOf(candidates[0]))
 const selected=j=>select.value==='local'?j.guideChoice.value:select.value
 const get=async(j,cache=new Map())=>{
  const choice=selected(j)
  if(!choice)return null
  if(choice==='pending')throw Error(j.name+' 有多份指导书，请在处理计划中逐表选择或明确不使用。')
  if(cache.has(choice))return cache.get(choice)
  const file=docs[Number(choice)]
  const text=choice==='project'?$('guide').value:/\.(pdf|docx)$/i.test(file.name)?await readDocument(file):await file.text()
  if(!text.trim()||text.length>200000)throw Error('指导书为空或超过 20 万字，请更换文件。')
  if(choice!==selected(j))throw Error('指导书选择已改变，请重新运行')
  const guide={name:file?.name||'项目指导书',rules:guideRules(text)}
  Object.defineProperty(guide,'excerpt',{value:text.split(/\r?\n/).map((line,k)=>[k+1,line.trim()]).filter(([,line])=>line).slice(0,12).map(([n,line])=>n+' '+line.slice(0,120)).join('\n').slice(0,380)})
  cache.set(choice,guide)
  return guide
 }
 for(const j of jobs)j.getGuide=()=>get(j)
 select.readAll=async list=>{
  const map=new Map(),cache=new Map()
  for(const j of list)map.set(j,await get(j,cache))
  return map
 }
 const plan=el('button','按指导书规划',panel)
 plan.onclick=async()=>{
  try{
   const guides=await select.readAll(jobs)
   if(!panel.isConnected)return
   if(![...guides.values()].some(Boolean))return say('请在本批次选择指导书，或先在项目中填写要求。')
   const text=combinedGuidePlan(guides,jobs)
   const msg=say(text)
   el('button','下载计划',msg).onclick=()=>download('requirements.txt',text)
   return text
  }catch(e){say(e.message)}
 }
 select.plan=plan
 return select
}
function reviewEvidence(study,fit,body,guide,findings=[],basis=[]){
 const lines=body.split(/\r?\n/),out=[]
 const record=(group,text,line)=>{out.push(text);findings.push({group,text,line})}
 if(guide){
  out.push('要求对照 · '+guide.name+'（仅比对提取文字，命中不代表内容正确）')
  basis.push(out.at(-1))
  if(!guide.rules.length)record('review','暂时无法判断 · 未提取到明确要求。')
  for(const item of guide.rules){
   if(item.min){
    record(study.data.length<item.min?'missing':'located',item.ref+'\n'+(study.data.length<item.min?'组数不足':'行数达到要求')+' · 本次拟合 '+study.data.length+' 行，要求至少 '+item.min+' 组。请确认测量独立性。')
    continue
   }
   const idx=lines.findIndex(l=>item.pattern.test(l)&&!/缺少|待补|未完成|未提供|尚未|待填写/.test(l))
   record(idx<0?'missing':'located',item.ref+'\n'+item.name+' · '+(idx<0?'未找到文字依据 · '+item.tip:'报告第 '+(idx+1)+' 行「'+lines[idx].trim().slice(0,140)+'」'),idx+1)
  }
 }
 const captions=new Map(),references=[]
 for(const [j,line] of lines.entries()){
  if(references.length>=100||out.length>100)break
  const caption=line.match(/^\s*(?:#+\s*)?(图|表)\s*(\d+)(?:[：:、.\s]|$)/)
  if(caption){
   const key=caption[1]+caption[2]
   if(captions.has(key))record('review','编号重复 · '+key+'，报告第 '+captions.get(key)+'、'+(j+1)+' 行，请核对题注。',j+1)
   captions.set(key,j+1)
  }
  for(const m of line.matchAll(/(?:见|如|参照|根据|由)\s*(图|表)\s*(\d+)(?![\d.-])/g)){
   references.push([m[1]+m[2],j+1,m[0]])
   if(references.length>=100)break
  }
  const trend=line.match(/(?:拟合直线斜率|拟合斜率|斜率)\s*(?:为|是|呈)\s*(正|负)/)
  if(trend&&studyMethod(study)==='线性'&&Math.abs(fit.a)>1e-12&&!/假设|若|如果|理论|并非|是否|可能/.test(line)&&((fit.a>0)!==(trend[1]==='正'))){
   record('error','与数据矛盾 · 报告第 '+(j+1)+' 行「'+trend[0]+'」，本次拟合斜率 '+fmt(fit.a)+'。请检查横纵轴和结论方向。',j+1)
  }
 }
 for(const [key,n,ref] of references)if(!captions.has(key))record('missing','依据不足 · 报告第 '+n+' 行「'+ref+'」未匹配到独立题注。请核查 '+key+' 或图片内文字。',n)
 return out
}
const auditGroups=[['error','数值或结论冲突'],['missing','依据或要求待补'],['review','需要人工复核'],['matched','数值吻合'],['located','要求对照 · 仅确认已定位']]
function renderAuditReview(parent,{title,body,basis,findings}){
 const panel=el('div','',parent)
 panel.className='auditReview'
 panel.style.cssText='white-space:normal;overflow-wrap:anywhere;margin:10px 0'
 const lines=body.split(/\r?\n/)
 const groups=auditGroups
 el('strong','报告核验 · '+title,panel)
 const issues=findings.filter(f=>['error','missing','review'].includes(f.group)).length
 const info=el('p',findings.length?'已列出 '+findings.length+' 项，'+issues+' 项需关注。仅覆盖可识别的内容。':'没有可自动核对的条目，请查看计算依据和指标写法。',panel)
 info.style.margin='5px 0'
 const evidence=el('details','',panel)
 el('summary','计算依据与数据来源',evidence)
 el('div',basis.join('\n\n'),evidence).style.whiteSpace='pre-wrap'
 evidence.open=!findings.length
 if(!findings.length)return
 const search=el('input','',panel)
 search.type='search';search.placeholder='搜索指标、行号或建议'
 search.setAttribute('aria-label','搜索核验条目')
 search.style.cssText='width:100%;box-sizing:border-box;margin:8px 0'
 const sections=[]
 for(const [key,label] of groups){
  const subset=findings.filter(f=>f.group===key)
  if(!subset.length)continue
  const section=el('details','',panel)
  section.dataset.group=key
  section.open=key!=='matched'&&key!=='located'
  section.style.cssText='padding:7px 0;border-top:1px solid var(--edge)'
  const heading=el('summary',label+' · '+subset.length,section)
  const items=subset.map(f=>{
   const card=el('div','',section)
   card.style.cssText='padding:8px 12px;margin:6px 0;border-left:3px solid var(--edge);white-space:pre-wrap'
   el('div',f.text,card)
   if(f.line){
    const context=el('details','',card)
    el('summary','查看原文 · 第 '+f.line+' 行',context)
    context.ontoggle=()=>{
     if(!context.open||context.childElementCount>1)return
     for(let k=Math.max(1,f.line-1);k<=Math.min(lines.length,f.line+1);k++){
      const row=el('div',k+'　'+lines[k-1],context)
      row.style.cssText='max-height:160px;overflow:auto;white-space:pre-wrap'
      if(k===f.line)row.style.fontWeight='bold'
     }
    }
   }
   return {card,text:f.text.toLowerCase()}
  })
  sections.push({section,heading,label,items,initial:section.open})
 }
 const none=el('small','未找到匹配条目，请尝试其他关键词。',panel)
 none.hidden=true;none.setAttribute('role','status')
 search.oninput=()=>{
  const q=search.value.toLowerCase().trim()
  let total=0
  for(const s of sections){
   let count=0
   for(const item of s.items){
    item.card.hidden=!item.text.includes(q)
    if(!item.card.hidden)count++
   }
   total+=count;s.section.hidden=!count
   s.heading.textContent=s.label+' · '+count
   s.section.open=q?count>0:s.initial
  }
  none.hidden=total>0
 }
}
const beforeGuide=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 if(latestBatch?.isConnected&&q.length<100&&/按.*指导书.*规划|检查指导书要求|提取实验要求/.test(q)){
  e.preventDefault();say(q,true);$('question').value=''
  return latestBatch.guide.plan.onclick()
 }
 return beforeGuide(e)
}
