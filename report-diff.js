const submitBeforeDiff=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 const m=q.match(/^(?:第\s*(\d+)\s*张\s*)?(?:对比|对照|比较)(?:两版报告|报告版本|两份报告)$/)
 if(!m)return submitBeforeDiff(e)
 e.preventDefault();$('question').value='';say(q,true)
 const job=m[1]?activeJobs[Number(m[1])-1]:selectedStudy?.job||(activeJobs.length===1?activeJobs[0]:null)
 if(!job?.card.isConnected)return say('请指定本批表格，例如「第 1 张对照两版报告」。')
 if(!job.run||!job.reports||job.reports.length<2)return say('请先确认可拟合的数据列，并为该表添加两份报告。')
 return openReportDiff(job)
}
function reportChanges(before,after){
 const collect=review=>{
  const map=new Map()
  for(const f of review.findings){
   if(!f.key)continue
   if(!map.has(f.key))map.set(f.key,[])
   map.get(f.key).push(f)
  }
  return map
 }
 const left=collect(before),right=collect(after)
 const items=[]
 for(const key of new Set([...left.keys(),...right.keys()])){
  const a=left.get(key)||[],b=right.get(key)||[]
  let status
  if(a.length>1||b.length>1)status='多处出现，需逐条核对'
  else if(!b.length)status='新版未识别'
  else if(!a.length)status=b[0].group==='matched'?'新增且吻合':'新增待核对'
  else if(b[0].group==='matched'){
   status=a[0].group==='error'?'由不符变为吻合':a[0].group==='matched'?'两版均吻合':'新版吻合，原版待判断'
  }else if(b[0].group==='error'){
   status=a[0].group==='error'?'仍不符':a[0].group==='matched'?'由吻合变为不符':'新版不符'
  }else status='新版待复核'
  items.push({key,status,a,b})
 }
 return items
}
function reportDiffExcel(z,study,records,items){
 return makeWorkbook(z,add=>{
  const rows=[['指标','对照结果','版本','提取文本行号','原文','本次计算与判断']]
  for(const item of items){
   for(const [label,list] of [['原版',item.a],['新版',item.b]]){
    if(!list.length)rows.push([item.key,item.status,label,'','未识别',''])
    for(const f of list)rows.push([item.key,item.status,label,f.line,f.quote,f.result])
   }
  }
  add('版本对照',rows,64)
  addReviewSheets(add,records.map((review,k)=>({id:k?'新版':'原版',name:study.name,title:review.title,review})))
 })
}
function openReportDiff(job){
 const dialog=el('dialog','',document.body)
 dialog.className='cleanDialog'
 el('h2','对照两版报告',dialog)
 el('p',job.name+' · 两份报告将使用当前表格、拟合设置和指导书重新核验。请确认两版描述的是同一实验。',dialog)
 const choices=['原版','新版'].map(label=>{
  const select=el('select','',el('label',label+' ',dialog))
  select.setAttribute('aria-label',label)
  job.reports.forEach((file,k)=>select.add(new Option(file.name,k)))
  return select
 })
 const [before,after]=choices
 after.selectedIndex=job.report.selectedIndex>0?job.report.selectedIndex-1:job.reports.length-1
 before.selectedIndex=after.selectedIndex>0?after.selectedIndex-1:1
 const swap=el('button','交换版本',dialog)
 swap.onclick=()=>{const k=before.selectedIndex;before.selectedIndex=after.selectedIndex;after.selectedIndex=k}
 const run=el('button','复算并对照',dialog)
 const status=el('p','',dialog);status.setAttribute('role','status')
 el('button','关闭',dialog).onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 run.onclick=async()=>{
  if(before.value===after.value){status.textContent='请选两份不同的报告。';return}
  const group=deskGroups.find(g=>g.jobs.includes(job))
  if(!group||group.run.disabled||!job.run){status.textContent='请先完成当前批次并确认拟合设置。';return}
  const stamp=planStamp(group.run)
  const files=choices.map(s=>job.reports[s.selectedIndex])
  run.disabled=swap.disabled=before.disabled=after.disabled=true
  status.textContent='正在读取两版报告…'
  try{
   const bodies=[]
   for(const f of files){
    const body=/\.(pdf|docx)$/i.test(f.name)?await readDocument(f):await f.text()
    if(!body.trim()||body.length>200000)throw Error(f.name+' 正文为空或超过 20 万字')
    bodies.push(body)
   }
   const guide=await job.getGuide()
   if(!dialog.open)return
   if(!job.card.isConnected||group.run.disabled||planStamp(group.run)!==stamp)throw Error('数据或设置已变化，请重新对照。')
   const {study}=job.run(true)
   const records=files.map((file,i)=>{
    const review={}
    auditStudy(study,file.name,bodies[i],true,guide,[],file,review)
    return review
   })
   const items=reportChanges(...records)
   const msg=say('报告版本对照 · '+job.name+'\n'+files.map(f=>f.name).join(' → ')+'\n'+(items.length?items.map(t=>t.key+' · '+t.status).join('\n'):'没有识别到可对照的数值指标。'))
   el('small','仅对照每版前 100 个已识别数值。未识别不代表已修正，重复指标不自动配对。',msg)
   for(const item of items){
    const detail=el('details','',msg)
    el('summary',item.key+' · '+item.status,detail)
    for(const [label,list] of [['原版',item.a],['新版',item.b]]){
     el('strong',label,detail)
     if(!list.length)el('div','未识别',detail)
     for(const f of list)el('div',f.text,detail).style.whiteSpace='pre-wrap'
    }
   }
   records.forEach((review,k)=>{
    const box=el('details','',msg)
    el('summary',(k?'新版':'原版')+' · 查看完整核验与原文',box)
    renderAuditReview(box,review)
   })
   el('button','下载版本对照 Excel',msg).onclick=async()=>{
    try{download('报告版本对照.xlsx',reportDiffExcel(await scriptLoad('index.js','fflate'),study,records,items))}
    catch(e){el('div','导出失败 · '+e.message,msg)}
   }
   dialog.close()
   msg.scrollIntoView({block:'start'})
   return {study,items,records}
  }catch(e){status.textContent=e.message}
  finally{run.disabled=swap.disabled=before.disabled=after.disabled=false}
 }
 dialog.showModal()
 return {dialog,run,before,after,swap,status}
}
