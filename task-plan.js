function planStamp(run){
 return JSON.stringify([run.guide.value,run.guide.value==='project'?$('guide').value:null,run.template.value,styleIds.map(id=>readDeskField($(id))),run.jobs.map(j=>[j.guideChoice?.value,j.templateChoice?.value,j.title,j.useMean,j.meanPending,j.edits,...[...j.card.querySelectorAll('select,input')].map(readDeskField)])])
}
async function prepareLabPlan(run,q){
 const msg=say('本批处理计划 · '+run.jobs.length+' 张表')
 const progress=el('div','读取已选择的指导书…',msg)
 progress.setAttribute('role','status')
 const stamp=planStamp(run)
 let guides
 try{guides=await run.guide.readAll(run.jobs)}catch(e){progress.textContent='无法读取指导书 · '+e.message+'。请更换文件或取消指导书选项。';return}
 if(!msg.isConnected||!run.isConnected)return
 const fields=el('fieldset','',msg)
 fields.style.cssText='min-width:0;border:1px solid var(--edge);border-radius:12px;padding:12px'
 const mark=(text,on)=>{
  const label=el('label','',fields);label.style.cssText='display:block;margin:7px 0;line-height:1.6'
  const c=el('input','',label);c.type='checkbox';c.checked=on;c.style.width='auto';label.append(' '+text)
  return c
 }
 const distinct=[...new Set([...guides.values()].filter(Boolean))]
 progress.textContent=distinct.length?'已读取 '+distinct.length+' 份指导书，请核对下方各表的依据。':'未选指导书，按表头和你的指令安排。'
 for(const guide of distinct){
  const detail=el('details','',fields)
  el('summary',guide.name+' · 原文依据 '+guide.rules.length+' 项',detail)
  el('div',guide.rules.map(r=>r.ref).join('\n')||'未匹配明确要求，请人工检查。',detail)
 }

 const target=q.match(/第\s*(\d+)\s*(?:张|份|个表)/)
 const choices=run.jobs.map((j,k)=>{
  const ready=j.spectrum||j.onlyStats||j.run&&j.out.contains(j.audit)&&!j.audit.disabled
  const label=j.onlyStats?'单列统计':(j.mode.value==='通用数据'?(j.weighting.value==='precision'?'加权':'')+j.method.value+'拟合':j.mode.value)+' · '+j.cols[j.x.value]+' → '+(j.useMean?j.comparison?.origin||'均值待确认':j.cols[j.y.value])
  const check=mark((k+1)+' · '+j.name+' · '+label,!!ready&&(!target||+target[1]===k+1))
  const guide=guides.get(j),min=guide?.rules.find(r=>r.min)?.min
  const warnings=distinct.length?['指导书 · '+(guide?.name||'未使用')]:[]
  if(j.run&&run.template.options.length>1)warnings.push('Word 模板 · '+run.template.description(j))
  if(!ready)warnings.push('需单独处理 · '+j.out.textContent.slice(0,120))
  if(min&&j.rows.length<min)warnings.push('行数比要求少 '+(min-j.rows.length)+' 行，请核对是否需要补测。')
  if(j.report?.value)warnings.push('关联报告 · '+j.report.selectedOptions[0].text)
  else if(j.run&&/核验|检查报告/.test(q))warnings.push('没有关联报告，本表将跳过核验。')
  if(j.mode?.selectedIndex>0&&j.mode.selectedIndex<=4)warnings.push(labModes[j.mode.selectedIndex][4])
  if(warnings.length)el('small',warnings.join('\n'),fields).style.display='block'
  el('button','核对选列和单位',fields).onclick=()=>deskJump(j.card)
  return check
 })
 el('hr','',fields)
 const statsOnly=mark('仅做各列统计，跳过拟合与报告',/仅统计|只做统计|只统计|只要统计/.test(q))
 const word=mark('生成 Word 草稿 · '+run.template.selectedOptions[0].text,!/(不要|不用|无需|不生成|跳过|不出).{0,4}(word|草稿|报告)/i.test(q))
 const residual=mark('导出残差图',!/不要残差图|无需残差图/.test(q))
 const diagnose=mark('定位最大残差与重复记录',/诊断|异常|检查|误差/.test(q)||distinct.some(g=>g.rules.some(r=>r.name==='误差分析')))
 const audit=mark('核验已关联的报告附件',!/不核验|无需核验/.test(q))
 const summary=el('div','',fields)
 const start=el('button','确认单位并执行',fields)
 const refresh=el('button','重新规划',fields)
 refresh.onclick=()=>prepareLabPlan(run,q)
 const sync=()=>{
  const selected=run.jobs.filter((j,k)=>choices[k].checked)
  const fit=selected.filter(j=>j.run&&j.out.contains(j.audit)&&!j.audit.disabled)
  const checks=fit.filter(j=>j.report.value)
  for(const c of [word,residual,diagnose,audit])c.disabled=statsOnly.checked||!fit.length
  audit.disabled||=!checks.length
  const pending=word.checked&&!statsOnly.checked&&fit.some(j=>run.template.choice(j)==='pending')
  start.disabled=!selected.length||pending
  summary.textContent=pending?'请先确认重名模板并重新规划，或取消生成 Word 草稿。':'统计 '+selected.length+' 张'+(statsOnly.checked?'':' · 拟合 '+fit.length+' 张 · 频响 '+selected.filter(j=>j.spectrum).length+' 张 · 核验 '+(audit.checked?checks.length:0)+' 份')+' · 导出 ZIP'
  return selected
 }
 fields.onchange=sync;sync()
 start.onclick=async()=>{
  if(!run.isConnected||run.disabled||planStamp(run)!==stamp){
   progress.textContent='配置已变化或任务正在执行。请核对后重新规划。';return
  }
  const jobs=sync()
  if(!jobs.length)return
  fields.disabled=true
  const mirror=()=>progress.textContent=run.batchStatus.textContent||'开始处理…'
  const watch=new MutationObserver(mirror)
  watch.observe(run.batchStatus,{childList:true})
  const stop=el('button','停止任务',msg)
  stop.onclick=()=>run.stopBatch.click()
  try{
   const bytes=await run.executePlan({jobs,guides,statsOnly:statsOnly.checked,word:word.checked,residual:residual.checked,diagnose:diagnose.checked,audit:audit.checked})
   mirror()
   if(bytes){
    el('button','下载本次结果 ZIP',msg).onclick=()=>download('实验分析结果.zip',bytes)
    msg.scrollIntoView({block:'nearest'})
   }
   return bytes
  }finally{watch.disconnect();stop.remove();fields.disabled=false;sync()}
 }
 msg.scrollIntoView({block:'nearest'})
 return {choices,statsOnly,word,diagnose,audit,start,progress}
}
const beforeTaskPlan=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 if(!latestBatch?.isConnected||q.includes('\n')||q.length>300||!/(按.*(?:老师|指导书|要求).*(?:处理|分析|完成|生成|检查|核验)|帮我处理一下|处理整个实验|自定义处理|制定计划|只做统计|只统计|仅统计|批量.*(?:检查|诊断|不要|只要)|一键处理)/.test(q))return beforeTaskPlan(e)
 e.preventDefault();say(q,true);$('question').value=''
 return prepareLabPlan(latestBatch,q)
}
