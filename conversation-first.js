// The conversation stays visible. Detailed controls remain available in the same batch.
$('ideas').replaceChildren()
$('ideas').hidden=true
$('welcome').querySelector('h1').textContent='把实验资料发给我'
$('welcome').querySelector('p').textContent='拖入 ZIP、表格或报告，我会先读文件，再告诉你能分析什么。'
$('question').placeholder='上传文件，或直接说想做什么…'
$('attach').lastChild.textContent=' 上传文件'
intro[0].textContent='把文件拖到这里，或点「上传文件」。一个 ZIP 可以包含数据、指导书和报告。'
intro[1].textContent='简单的两列数据压缩包会自动出图。需要选择列或确认单位时，我会提示你。'
intro[2].textContent='想调整列、单位或报告时，展开「查看文件和设置」。'
el('style','#ideas:empty{display:none!important} #conversation .uploadReply{white-space:pre-line;padding:10px 4px} #conversation .uploadReply>button{margin:8px 8px 0 0;padding:8px 14px;font-size:14px} #conversation .uploadReply>button.primary{background:var(--ink);color:var(--surface)} #conversation .uploadFiles{border-top:1px solid var(--edge);margin-top:12px} #conversation .uploadFiles>summary{padding:10px 0;font-size:14px} #conversation .uploadFiles>.answer{padding:8px 0;border-bottom:1px solid var(--edge)} #conversation .uploadFiles>.answer>button:nth-child(-n+2){display:none} #conversation .uploadReply>button[hidden]{display:none!important}',document.head)
function revealBatch(run){
 if(!run?.isConnected)return
 if(run.fileDetails)run.fileDetails.open=true
 deskJump(run.parentNode)
}
function fitReady(j){return !!(j.run&&j.audit?.isConnected&&!j.audit.disabled)}
function quickReading(study){
 const fit=fitScenario(study)
 const xs=fit.rows.map(row=>row[0]),lo=Math.min(...xs),hi=Math.max(...xs)
 const a=fit.predict(lo),b=fit.predict(hi)
 const lines=study.summary.split('\n')
 const value=lines.find(t=>/^(g =|k =|τ =|环境温度|斜率方向异常)/.test(t))
 const trend='在拟合曲线上，'+study.axes[0]+' 从 '+fmt(lo)+' 到 '+fmt(hi)+' 时，'+study.axes[1]+' 的两端预测值分别为 '+fmt(a)+' 和 '+fmt(b)+'。'
 const worst=fit.rows.reduce((k,r,i)=>Math.abs(r[3])>Math.abs(fit.rows[k][3])?i:k,0)
 const error=Math.abs(fit.rows[worst][3])
 const note=error<1e-12?'各点的绝对残差均小于 10⁻¹²。':'源行 '+(study.start+worst)+' 偏离拟合曲线最多，绝对残差为 '+fmt(error)+'。建议核对原始读数。'
 return {headline:value||lines.find(t=>t.startsWith('y = '))||lines[0],trend,note}
}
let lastPreview=null
async function downloadChatFile(run,job,word,stamp){
 if(!run.isConnected||run!==latestBatch||staleTable()||uploadingLab||stamp!==planStamp(run))return say('文件或设置已变化，请在最新分析结果中下载。')
 if(run.disabled)return say('正在处理文件，请稍后再下载。')
 if(word&&(job.onlyStats||job.spectrum||!fitReady(job)))return say('Word 草稿需要已完成拟合的表格。当前可以下载 Excel。')
 const name=job.name.replace(/[^\w\u4e00-\u9fff.-]+/g,'_').slice(0,80)+(word?'_报告草稿.docx':'_分析.xlsx')
 const msg=say('正在生成 '+name)
 try{
  const result=await run.executePlan({jobs:[job],direct:word?'draft.docx':'analysis.xlsx',word,audit:false,statsOnly:!!job.onlyStats})
  if(!result||run!==latestBatch||uploadingLab||staleTable())throw Error('当前任务已变化，请重新分析。')
  download(name,result.bytes)
  msg.firstChild.textContent='已发起下载 · '+name+(result.warning?'\n'+result.warning.split('\n').find(l=>l.includes('套用失败')):'')
  el('button','重新下载',msg).onclick=()=>download(name,result.bytes)
 }catch(e){msg.firstChild.textContent='未能生成文件 · '+e.message;el('button','查看文件和设置',msg).onclick=()=>revealBatch(run)}
}
function chatPreview(answer,charts,run){
 const block=el('section','',answer)
 block.className='chatPreview'
 block.style.cssText='display:block;min-width:0;width:100%;max-width:710px;box-sizing:border-box;padding:12px;margin:10px 0;border:1px solid var(--edge);border-radius:14px;background:var(--surface);color:inherit;white-space:normal;overflow-wrap:anywhere'
 const choose=el('select','',block)
 choose.setAttribute('aria-label','查看哪张表的分析结果')
 choose.style.cssText='width:100%;max-width:100%;margin:0 0 10px;box-sizing:border-box'
 charts.forEach(({name},i)=>choose.add(new Option((i+1)+' / '+charts.length+'　'+name,i)))
 if(charts.length===1){choose.hidden=true;el('small',charts[0].name,block)}
 const headline=el('p','',block)
 headline.style.cssText='font-size:17px;font-weight:600;margin:5px 0'
 const meaning=el('p','',block);meaning.style.margin='5px 0'
 const canvas=el('figure','',block);canvas.style.margin='8px 0'
 const note=el('small','',block);note.style.display='block'
 const actions=el('footer','',block)
 actions.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:8px 0'
 const toggle=el('button','查看残差',actions)
 const save=el('button','下载图片',actions)
 el('button','下载 Excel',actions).onclick=()=>downloadChatFile(run,current.job,false,current.stamp)
 const word=el('button','下载 Word 草稿',actions)
 word.onclick=()=>downloadChatFile(run,current.job,true,current.stamp)
 const edit=el('button','调整图表',actions)
 const explanation=el('details','',block)
 el('summary','查看计算细节',explanation)
 const formula=el('p','',explanation);formula.style.whiteSpace='pre-wrap'
 let current,residual=false
 const image=()=>residual?current.residual:current.svg
 function draw(){
  const source=new DOMParser().parseFromString(image(),'image/svg+xml').documentElement
  source.setAttribute('role','img')
  source.setAttribute('aria-label',current.name+(residual?'残差图':'分析图'))
  source.style.cssText='display:block;width:100%;height:auto;max-width:100%;background:white;color:#17202a;border-radius:8px'
  canvas.replaceChildren(source)
  toggle.textContent=residual?'返回拟合图':'查看残差'
 }
 toggle.onclick=()=>{residual=!residual;draw()}
 save.onclick=async()=>{
  const filename=current.name.split('/').at(-1).replace(/[\\:*?"<>|]/g,'_')+(residual?'-残差':'-分析')
  const xml=image()
  try{download(filename+'.png',await studyPng(xml,1800))}
  catch{download(filename+'.svg',xml)}
 }
 edit.onclick=()=>{
  if(!fitReady(current.job))return revealBatch(run)
  try{current.job.run();graphEditor.open=true}catch(e){say(e.message)}
 }
 choose.onchange=()=>{
  current=charts[choose.selectedIndex]
  residual=false
  const {study,job}=current
  word.style.display=study?'':'none'
  toggle.hidden=edit.hidden=!study
  toggle.style.display=edit.style.display=study?'':'none'
  if(study){
   const reading=quickReading(study)
   headline.textContent=reading.headline
   meaning.textContent=reading.trend
   note.textContent=reading.note
   formula.textContent=study.axes.join(' → ')+'\n'+study.summary
  }else{
   headline.textContent='幅频响应'
   meaning.textContent=current.summary.split('\n').slice(0,2).join(' ')
   note.textContent='横轴使用对数刻度。'
   formula.textContent=current.summary
  }
  draw()
  if(run===latestBatch&&current.stamp===planStamp(run)){
   lastPreview=current
   if(!study)selectedStudy=null
   else if(fitReady(job)&&selectedStudy?.job!==job)job.run(true)
  }
 }
 choose.onchange()
}
function quickAnalyze(run,only=null){
 if(!run?.isConnected)return say('这批文件已经关闭，请重新上传。')
 if(run.disabled)return say('正在处理这批文件，完成后会显示下载入口。')
 const jobs=only?[only]:run.jobs
 const results=[],charts=[],stamp=planStamp(run)
 for(const j of jobs){
  try{
   if(j.onlyStats){results.push(j.name+'\n'+j.stats.report().split('\n').slice(0,5).join('\n'));continue}
   if(j.spectrum){charts.push({job:j,name:j.name,svg:j.spectrum.svg,summary:j.spectrum.summary,stamp});results.push(j.name+'\n'+j.spectrum.summary);continue}
   if(!fitReady(j)){
    results.push(j.name+' · '+(j.mode.value==='伏安法'?'需确认电流、电压单位。':j.out.textContent.slice(0,145)||'请确认列和单位。'));continue
   }
   const result=j.run(true),{study}=result
   charts.push({...result,name:j.name,job:j,stamp})
   results.push(j.name+' · '+study.axes.join(' → ')+'\n'+study.summary)
  }catch(e){results.push(j.name+' · '+e.message)}
 }
 const first=charts.find(c=>c.study)?.job
 const answer=say(results.slice(0,4).join('\n\n')+(results.length>4?'\n\n另有 '+(results.length-4)+' 张表，展开全部结果查看。':''))
 if(charts.length){
  answer.firstChild.textContent=jobs.length===1?'已完成 '+jobs[0].rows.length+' 组数据的分析。':'共 '+jobs.length+' 张表，生成了 '+charts.length+' 张图。'+(charts.length>1?'切换表名即可查看。':'')+(jobs.length>charts.length?'其余结果见下方汇总。':'')
  chatPreview(answer,charts,run)
 }
 if(charts.length?jobs.length>1:results.length>4){
  const more=el('details','',answer);el('summary','查看全部表格结果',more)
  el('div',results.join('\n\n'),more)
 }
 if(jobs.length===1&&first?.report.value)el('button','核验报告',answer).onclick=()=>fitReady(first)?first.audit.onclick():revealBatch(run)
 if(jobs.length===1&&jobs[0].onlyStats)el('button','下载 Excel',answer).onclick=()=>downloadChatFile(run,jobs[0],false,stamp)
 el('button','打包全部结果',answer).onclick=()=>runUploadBatch(run)
 el('button','查看文件和设置',answer).onclick=()=>revealBatch(run)
 answer.scrollIntoView({block:'start'})
}
async function runUploadBatch(run){
 if(!run.isConnected||run.disabled)return
 const message=say('正在准备分析结果…')
 const status=message.firstChild
 const watch=new MutationObserver(()=>{status.textContent=run.batchStatus.textContent})
 watch.observe(run.batchStatus,{childList:true})
 try{
  const bytes=await run.onclick()
  status.textContent=bytes?run.batchStatus.textContent+'。结果已打包，可下载查看。':run.batchStatus.textContent||'未开始处理。'
  if(bytes)el('button','下载结果 ZIP',message).onclick=()=>download('实验分析结果.zip',bytes)
  el('button','查看处理详情',message).onclick=()=>revealBatch(run)
  message.scrollIntoView({block:'center'})
 }finally{watch.disconnect()}
}
function chatAxes(run,tables,primary,answer){
 let j=tables.find(t=>!fitReady(t))||tables[0]
 const picker=el('select','',answer)
 primary.before(picker)
 picker.setAttribute('aria-label','选择要调整列的表格')
 picker.className='axisTable'
 picker.style.cssText='display:block;max-width:100%;min-height:38px;margin-top:8px'
 tables.forEach((t,i)=>picker.add(new Option(t.name,i)))
 picker.selectedIndex=tables.indexOf(j)
 picker.onchange=()=>{j=tables[picker.selectedIndex];populate();sync()}
 const row=el('div','',answer)
 primary.before(row)
 row.className='chatAxes'
 row.style.cssText='display:flex;flex-wrap:wrap;align-items:end;gap:8px;margin-top:10px'
 const controls=[j.x,j.y].map((original,i)=>{
  const label=el('label',i?'纵轴 Y':'横轴 X',row)
  label.style.cssText='flex:1 1 110px;min-width:0;font-size:14px'
  const select=el('select','',label)
  select.style.cssText='display:block;width:100%;min-height:38px;margin:4px 0 0'
  select.onchange=()=>change(i,select.value)
  return select
 })
 const swap=el('button','交换轴',row)
 swap.onclick=()=>change(0,j.y.value)
 const hint=el('small','',answer)
 hint.setAttribute('role','status')
 primary.before(hint)
 function populate(){
  for(const select of controls){
   select.replaceChildren()
   j.cols.forEach((name,k)=>select.add(new Option((k+1)+' · '+(name||'未命名'),k)))
  }
 }
 function available(t){return t.mode.value==='通用数据'&&!t.useMean&&t.card.isConnected&&run.jobs.includes(t)}
 function sync(){
  tables.forEach((t,i)=>{
   picker.options[i].disabled=!available(t)
   picker.options[i].text=t.name+(fitReady(t)?'':' · 待确认')
  })
  const next=tables.find(available)
  if(!available(j)&&next){j=next;picker.selectedIndex=tables.indexOf(j);populate()}
  const active=available(j)
  picker.style.display=active&&run.jobs.length>1?'block':'none'
  row.style.display=active?'flex':'none'
  hint.style.display=active?'block':'none'
  const count=run.jobs.filter(t=>fitReady(t)||t.onlyStats||t.spectrum).length
  primary.textContent=count?(run.jobs.length===1?'开始分析':count===run.jobs.length?'分析全部表格':'分析可用的 '+count+' 张表'):'检查原始数据'
  primary.onclick=()=>count?quickAnalyze(run):revealBatch(run)
  if(!active)return
  controls[0].value=j.x.value;controls[1].value=j.y.value
  const ok=fitReady(j)
  hint.textContent=ok?'将使用这两列进行'+j.method.value+'拟合。':j.out.textContent.slice(0,120)
 }
 function change(i,value){
  if(run.disabled||!j.card.isConnected||j.useMean||j.mode.value!=='通用数据'){sync();return}
  const [axis,other]=i?[j.y,j.x]:[j.x,j.y]
  if(value===other.value)other.value=axis.value
  axis.value=value
  j.method.onchange()
  run.invalidateAttachments()
  run.batchStatus.textContent='分析列已变化，请重新生成结果。'
  sync()
 }
 const observer=new MutationObserver(sync)
 for(const t of run.jobs)observer.observe(t.out,{childList:true})
 populate()
 sync()
}
function presentImport(run,last,archive,files){
 const log=$('conversation'),nodes=[]
 for(let n=last?last.nextElementSibling:log.firstElementChild;n;n=n.nextElementSibling)nodes.push(n)
 const jobs=run.jobs
 const ready=jobs.filter(fitReady),reports=ready.filter(j=>j.report?.value)
 const names=jobs.slice(0,3).map(j=>{
  const index=j.onlyStats?0:j.y.selectedIndex
  const column=j.stats.describe(index)
  const overview=column.stats?(j.cols[index]||'第 '+(index+1)+' 列')+' 范围 '+fmt(column.stats.min)+' 至 '+fmt(column.stats.max):column.lines[1]
  return j.name+' · '+j.rows.length+' 组 · '+(j.onlyStats?'单列统计':j.mode.value)+'\n'+overview
 })
 const j=jobs[0]
 let text='我读到了 '+jobs.length+' 张表，共 '+jobs.reduce((s,j)=>s+j.rows.length,0)+' 组数据。'
 if(archive)text='已解压 '+archive+'（'+files.length+' 个文件）。'+text
 text+='\n'+names.join('\n')+(jobs.length>3?'\n还有 '+(jobs.length-3)+' 张表。':'')
 if(reports.length)text+='\n已关联 '+reports.length+' 份报告，可以一起核验。'
 const waiting=jobs.filter(t=>!fitReady(t)&&!t.onlyStats&&!t.spectrum)
 const axes=jobs.filter(t=>t.cols.length>2&&t.mode?.value==='通用数据')
 const chooseAxes=axes.length>0
 const other=waiting.filter(t=>!axes.includes(t))
 if(chooseAxes)text+=axes.length>1?'\n切换表名可分别选列，选好后一起分析。':'\n打开多列工作区同时比较多组数据，或选择两列单独分析。'
 if(other.length)text+='\n'+other.length+' 张表需要确认。'+(other[0].mode.value==='伏安法'?'请确认电流和电压单位。':other[0].out.textContent.slice(0,110))
 else if(!chooseAxes&&jobs.length===1&&ready.length)text+='\n我会用 '+j.cols[j.x.value]+' 和 '+j.cols[j.y.value]+' 计算并绘图。'
 const warnings=nodes.filter(n=>/跳过|失败|无法|限制|超过|异常路径|未导入|含公式/.test(n.firstChild?.textContent||''))
 const missingUnits=new Map()
 const unitsClear=t=>{
  if(!t.mode||!t.x||!t.y)return false
  const pair=({'单摆':['m','s'],'胡克定律':['m','N'],'RC 放电':['s','V'],'自由落体':['s','m']})[t.mode.value]
  if(!pair)return true
  const rules={m:/(?:^|[^a-zA-Z])(?:mm|cm|m|毫米|厘米|米)(?:[)）\]]|$)/,s:/(?:^|[^a-zA-Z])(?:ms|s|毫秒|秒)(?:[)）\]]|$)/,V:/(?:^|[^a-zA-Z])(?:mV|V)(?:[)）\]]|$)/,N:/(?:^|[^a-zA-Z])(?:mN|N)(?:[)）\]]|$)/}
  const missing=pair.map((u,i)=>({u,k:+(i?t.y:t.x).value})).filter(({u,k})=>!rules[u].test(t.cols[k].trim()))
  missingUnits.set(t,missing)
  return !missing.length
 }
 const uncertain=jobs.filter(t=>t.mode&&t.x&&t.y&&!unitsClear(t))
 if(uncertain.length)text+='\n请先核对表头单位。'+uncertain[0].name+' 的单位不完整或不在支持范围，请在「查看文件和设置」核实后再计算。'
 const readyForCheck=uploadingLab&&!uncertain.length&&!warnings.length&&
  jobs.length<=5&&jobs.reduce((n,t)=>n+t.rows.length,0)<=5000&&
  jobs.every(t=>fitReady(t)&&!t.onlyStats&&!t.spectrum&&!['伏安法','牛顿冷却'].includes(t.mode.value)&&t.cols.length===2&&t.rows.length>=3&&
   (t.mode.value!=='RC 放电'||/放电/.test(t.cols[t.y.value]))&&
   t.rows.every(row=>row.length===2&&row.every(v=>String(v).trim()!==''&&Number.isFinite(Number(v)))))
 run.readyForCheck=readyForCheck&&jobs.length===1
 const auto=readyForCheck&&!queuedLabQuestion&&!$('question').value.trim()
 if(auto)text+='\n已按当前列顺序自动预览，原始数据未改动。'
 else if(!chooseAxes&&!waiting.length&&!queuedLabQuestion)text+='\n点「开始分析」，或直接告诉我想看什么。'
 if(warnings.length)text+='\n有 '+warnings.length+' 条导入提醒，请展开查看。'
 const answer=say(text)
 answer.classList.add('uploadReply')
 const details=el('details','',answer);details.className='uploadFiles'
 el('summary','查看文件和设置',details)
 for(const n of nodes)details.append(n)
 run.fileDetails=details
 const action=(label,fn)=>{
  const b=el('button',label,answer);b.onclick=fn;details.before(b);return b
 }
 const primary=jobs.length===1&&j.mode?.value==='伏安法'?
  action('确认单位并计算',()=>j.out.querySelector('button').click()):
  waiting.length===jobs.length?
  action('确认数据',()=>{details.open=true;deskJump(j.card)}):
  action('开始分析',()=>quickAnalyze(run))
 primary.className='primary'
 if(jobs.length===1&&uncertain.length&&j.cols.length===2&&!chooseAxes&&j.x.value!==j.y.value&&
    missingUnits.get(j).every(({k})=>/^(伸长量|伸长|形变量|弹力|力|拉力|摆长|周期|时间|距离|下落距离|高度|放电电压|电压|位移|t|T|L|x|F|U|h)$/.test(j.cols[k].trim()))){
  const form=el('div','',answer);form.className='unitPrompt';primary.before(form)
  const stamp=planStamp(run),original=j.cols.slice(),chosen=j.report?.selectedIndex
  const picks=missingUnits.get(j).map(({u,k})=>{
   const sel=el('select','',el('label',original[k]+' ',form))
   sel.add(new Option('选择单位',''))
   for(const unit of ({m:['mm','cm','m'],N:['N','mN'],s:['ms','s'],V:['mV','V']})[u])sel.add(new Option(unit,unit))
   return {sel,k}
  })
  primary.textContent='确认单位并分析'
  primary.disabled=true
  form.onchange=()=>primary.disabled=picks.some(({sel})=>!sel.value)
  primary.onclick=()=>{
   if(latestBatch!==run||!run.isConnected||stamp!==planStamp(run)||uploadingLab)return say('设置已变化，请在最新表格中核对单位。')
   const apply=cols=>{
    for(const {k} of picks){
     j.cols[k]=cols[k]
     for(const axis of [j.x,j.y])axis.options[k].text=cols[k]
    }
    j.method.onchange()
    if(j.report&&chosen>=0)j.report.selectedIndex=chosen
   }
   const adjusted=original.slice()
   for(const {sel,k} of picks)adjusted[k]+='('+sel.value+')'
   apply(adjusted)
   if(!fitReady(j)){const why=j.out.textContent;apply(original);details.open=true;return say('未完成分析。'+why.slice(0,120))}
   run.invalidateAttachments()
   form.textContent='已确认 '+adjusted.join('、')+'，原始文件未改动。'
   primary.remove()
   quickAnalyze(run,j)
  }
 }
 if(chooseAxes)chatAxes(run,axes,primary,answer)
 if(jobs.some(t=>t.cols.length>2)){
  const tables=jobs.filter(t=>t.cols.length>2)
  const open=action('多列工作区',()=>openGridLab(tables[pick?.selectedIndex||0]))
  let pick
  if(tables.length>1){
   pick=el('select','',answer);pick.ariaLabel='多列工作表'
   tables.forEach(t=>pick.add(new Option(t.name)))
   open.before(pick)
  }
  open.className='mwOpen'
  if(chooseAxes){primary.before(open);if(pick)open.before(pick)}
 }
 if(auto){
  primary.remove()
  run.autoPreview=()=>{
   try{quickAnalyze(run)}
   catch(e){details.before(primary);say('自动预览未完成 · '+e.message+'。可展开文件检查设置。')}
  }
 }
 if(reports.length===1)action('核验报告',()=>reports[0].audit?.isConnected?reports[0].audit.onclick():revealBatch(run))
 if(!auto&&(jobs.length>1||reports.length))action(reports.length>1?'批量分析并核验':'生成报告和图表',()=>runUploadBatch(run))
 for(const b of [...answer.children].filter(n=>n.tagName==='BUTTON'&&['复制','收藏'].includes(n.textContent)))b.remove()
 const observe=new MutationObserver(()=>{
  if(!run.isConnected){observe.disconnect();return}
  if(/失败|请逐表选择|已停止/.test(run.batchStatus.textContent))details.open=true
 })
 observe.observe(run.batchStatus,{childList:true})
 answer.scrollIntoView({block:'nearest'})
}
const receiveLabFiles=accept
let uploadingLab=false,queuedLabQuestion='',failedImport=null,queuedReceipt=null
function revealChatReply(message){
 if(!message?.isConnected||message!==$('conversation').lastElementChild)return
 const graph=message.querySelector('.chatPreview figure')
 if(graph)graph.scrollIntoView({block:'center',behavior:'instant'})
 else if(message.getBoundingClientRect().height>innerHeight*.75)message.scrollIntoView({block:'start',behavior:'instant'})
 else message.scrollIntoView({block:'nearest',behavior:'instant'})
}
new MutationObserver(records=>{
 const latest=$('conversation').lastElementChild
 if(!latest||uploadingLab||!records.some(r=>Array.from(r.addedNodes).includes(latest)))return
 revealChatReply(latest)
}).observe($('conversation'),{childList:true})
function staleTable(){
 return failedImport&&failedImport.prior===latestBatch&&failedImport.receipt.isConnected
}
function importAdvice(files,f){
 if(files.length>30||files.reduce((sum,item)=>sum+item.size,0)>30e6)return '一次最多上传 30 个文件，合计 30 MB。请分批上传。'
 if(!f.size)return '文件大小为 0 字节。请先保存实验数据，再重新上传。'
 if(archiveHints.has(f))return archiveHints.get(f)
 if(/\.labdesk$/i.test(f.name))return '这是工作区副本，请展开读取详情查看恢复情况。'
 if(f.size>10e6)return '单个数据文件不能超过 10 MB，请拆成几张小表。'
 if(/\.xls$/i.test(f.name))return '这是旧版 XLS，请用 Excel 另存为 XLSX 后上传。'
 return '请检查表头下面是否有数值行。建议第一行放列名，每行记录一组测量值，另存为 CSV 或 XLSX。'
}
function recoverImport(readings=[]){
 const failed=failedImport
 const message=say('“'+failed.name+'”没有读到新表格。'+(failed.prior?.isConnected?'我没有用旧表计算。':'')+'\n'+failed.advice)
 message.classList.add('uploadReply','importRecovery')
 message.setAttribute('role','status')
 for(const b of [...message.children].filter(n=>n.tagName==='BUTTON'&&['复制','收藏'].includes(n.textContent)))b.remove()
 for(const node of readings){
  const attachment=node.querySelector('details')
  if(attachment?.querySelector('button')&&attachment.querySelector('summary')?.textContent==='查看附件和读取说明'){
   message.append(attachment)
   node.remove()
  }else{
   let trace=message.querySelector('.importTrace')
   if(!trace){
    trace=el('details','',message);trace.className='importTrace uploadFiles'
    el('summary','查看读取详情',trace)
   }
   trace.append(node)
   if(node.querySelector('input,select,textarea')||[...node.querySelectorAll('button')].some(b=>!['复制','收藏'].includes(b.textContent)))trace.open=true
  }
 }
 el('button','重新上传',message).onclick=()=>$('upload').click()
 const prior=failed.prior
 if(prior?.isConnected){
  const label=prior.jobs[0].name+(prior.jobs.length>1?' 等 '+prior.jobs.length+' 张表':'')
  el('button','继续使用 '+label,message).onclick=()=>{
   if(uploadingLab||failed!==failedImport||!prior.isConnected||prior!==latestBatch)return say('当前文件已变化，请使用最近一次上传的结果。')
   failedImport=null
   say('已切回 '+label+'。')
   quickAnalyze(prior)
  }
 }
 $('conversation').scrollTop=$('conversation').scrollHeight
}
accept=async files=>{
 if(!files.length)return
 if(uploadingLab)return say('上一批还在读取，请稍后再添加文件。')
 document.body.classList.remove('inStudio')
 uploadingLab=true
 const log=$('conversation'),prior=latestBatch
 let dataFile=Array.from(files).find(f=>/\.(zip|csv|tsv|dat|json|xlsx?|labdesk)$/i.test(f.name))
 lastPreview=null
 const previousFailure=failedImport
 const receipt=previousSay(files.length===1?'已上传 · '+files[0].name:'已上传 '+files.length+' 个文件',true)
 const progress=previousSay(files.some(f=>/\.zip$/i.test(f.name))?'收到压缩包了，正在解压并检查数据…':'收到文件了，正在读取…')
 progress.setAttribute('role','status')
 progress.classList.add('readingProgress')
 const busy=el('progress','',progress);busy.ariaLabel='导入与分析进度'
 try{
  if(files.length===1&&/\.json$/i.test(files[0].name)&&files[0].size<=6000000){
   let format
   try{format=JSON.parse(await files[0].text())?.format}catch{}
   if(format==='lab-transfer-1'||format==='lab-transfer-2'){
    dataFile=null
    const dt=new DataTransfer()
    dt.items.add(files[0]);picker.files=dt.files
    await picker.onchange()
    if(receipt.isConnected)say('未替换当前项目。')
    else say('已恢复项目副本，请核对单位和排除行后重新计算。')
    return
   }
  }
  await receiveLabFiles(files)
  if(progress.isConnected&&!progress.nextElementSibling)say('没有导入新内容。请检查文件或重新选择。')
 }catch(e){say('读取失败 · '+e.message)}
 finally{
  uploadingLab=false
  const readings=[]
  for(let node=progress.nextElementSibling;node;node=node.nextElementSibling){
   if(node.classList.contains('answer')&&node!==queuedReceipt)readings.push(node)
  }
  progress.remove()
  queuedReceipt?.remove()
  queuedReceipt=null
  const queued=queuedLabQuestion
  queuedLabQuestion=''
  failedImport=prior!==latestBatch?null:dataFile?{prior,receipt,name:dataFile.name,advice:importAdvice(Array.from(files),dataFile)}:previousFailure
  if(receipt.isConnected&&prior!==latestBatch&&latestBatch?.isConnected)await markWorkspace(latestBatch)
  if(!queued&&receipt.isConnected&&prior!==latestBatch&&latestBatch?.isConnected&&latestBatch.autoPreview){
   const preview=latestBatch.autoPreview
   delete latestBatch.autoPreview
   preview()
  }
  if(receipt.isConnected&&prior===latestBatch&&dataFile&&staleTable()){
   if(queued)say(queued,true)
   recoverImport(readings)
  }else if(queued&&receipt.isConnected){
   if(prior===latestBatch)staleTable()?recoverImport():say('这次没有读到新表格，未使用之前的数据。请检查文件内容后再试。')
   else{
    const input=$('question'),draft=input.value
    input.value=queued
    try{await form.onsubmit({preventDefault(){}})}
    finally{document.body.classList.remove('inStudio');if(!input.value||input.value===queued)input.value=draft}
   }
  }
  if(receipt.isConnected)revealChatReply(log.lastElementChild)
 }
}
function parseChatAxes(q){
 if(q.length>140||/不|别|取消|为什么|如何|怎么|解释|是否|假设|如果|拟合|回归|对比|误差|[?？]/.test(q))return
 const text=q.trim().replace(/^(?:请|帮我|麻烦|给我|直接|画图|绘图|[，, ])+/,'').replace(/[，,、\s]*(?:帮我)?(?:画图|绘图|作图|画一下|分析一下)?[。！!]*$/,'')
 if(/^(?:交换|互换|调换|对调)(?:一下)?(?:横纵轴|横轴和纵轴|XY轴|坐标轴)$/i.test(text))return {swap:true}
 const parts=text.split(/\s*[，,、；;]\s*/).map(p=>p.trim())
 if(parts.length!==2)return
 const axes={}
 for(const part of parts){
  const aft=part.match(/^(?:用|以|把|将)?(.+?)\s*(?:作为|设为|用作|当作|做|作|为|当)\s*(横轴|纵轴|[xy]轴)$/i)
  const pre=part.match(/^(横轴|纵轴|[xy]轴)\s*(?:设为|改成|用|是|为|选|[:：=])\s*(.+)$/i)
  if(!aft&&!pre)return
  const key=/^(横|x)/i.test(aft?aft[2]:pre[1])?'x':'y'
  axes[key]=(aft?aft[1]:pre[2]).trim()
 }
 if(axes.x&&axes.y)return axes
}
function plotChatAxes(run,axes){
 if(run.disabled)return say('正在处理这批文件，请完成后再换列。')
 const j=run.jobs.length===1?run.jobs[0]:lastPreview?.job
 if(!run.jobs.includes(j)||run.jobs.length>1&&lastPreview.stamp!==planStamp(run))return say('这批有多张表，请先在上传回复里选列并分析，再切换到要调整的图。')
 if(j.mode?.value!=='通用数据'||j.useMean)return say('当前表使用专用分析方法，不能直接交换变量。请在文件设置里确认分析方法。')
 const norm=v=>String(v).replace(/\s/g,'')
 const find=name=>{
  const num=name.match(/^第\s*(\d+)\s*列$/)
  if(num)return Number(num[1])-1
  const hits=j.cols.map((v,i)=>({v:norm(v),i}))
  const exact=hits.filter(t=>t.v===norm(name))
  const cols=exact.length?exact:hits.filter(t=>t.v.replace(/[(（\[][^(（\[]+[)）\]]$/,'')===norm(name))
  return cols.length===1?cols[0].i:-1
 }
 const x=axes.swap?j.y.selectedIndex:find(axes.x),y=axes.swap?j.x.selectedIndex:find(axes.y)
 const bad=[x,y].findIndex(i=>i<0||i>=j.cols.length)
 if(bad>=0||x===y)return say((bad>=0?'无法唯一确定“'+(bad?axes.y:axes.x)+'”对应的列。':'横轴和纵轴需要不同的列。')+'没有改动当前图表。\n'+j.cols.slice(0,16).map((v,i)=>'第'+(i+1)+'列 '+v).join('、')+'\n可以直接说“第1列做横轴，第2列做纵轴”。')
 const before=[j.x.value,j.y.value]
 if(x===j.x.selectedIndex&&y===j.y.selectedIndex&&fitReady(j))return quickAnalyze(run,j)
 const previous=selectedStudy
 j.x.selectedIndex=x;j.y.selectedIndex=y;j.method.onchange()
 if(!fitReady(j)){
  const why=j.out.textContent.slice(0,140)
  j.x.value=before[0];j.y.value=before[1];j.method.onchange()
  selectedStudy=previous
  return say('这两列暂时不能绘图，已保留原来的选列。\n'+why)
 }
 run.invalidateAttachments()
 run.batchStatus.textContent='分析列已变化，请重新生成结果。'
 return quickAnalyze(run,j)
}
const previousConversationSubmit=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 if(uploadingLab){
  e.preventDefault()
  if(!q)return
  if(queuedLabQuestion)return say('已收到上一条请求，请等读完文件再发送下一条。')
  queuedLabQuestion=q;$('question').value=''
  queuedReceipt=previousSay('已收到你的请求，读完文件就开始。')
  return queuedReceipt
 }
 if(!photo&&q.length<70&&/支持什么格式|支持哪些格式|能传什么|支持哪些文件|可以上传什么|上传限制|文件大小限制|压缩包怎么弄|怎么上传/.test(q)){
  e.preventDefault();$('question').value='';say(q,true)
  const msg=say('点「上传文件」或直接拖进聊天框。数据推荐 CSV、XLSX，也可以用 TSV、DAT、JSON 或含数据的 TXT。\n可以把表格和 PDF、Word（DOCX）、图片一起打成普通 ZIP。请把表格直接放在包内，不要再套一层 ZIP。\n每次最多 30 个文件、合计 30 MB。ZIP 解压后也限 30 个文件、合计 30 MB，单个文件最多 10 MB。')
  el('button','上传文件',msg).onclick=()=>$('upload').click()
  return
 }
 if(!photo&&q&&staleTable()&&(latestBatch?.isConnected||/为什么|怎么回事|没读|失败|怎么办|图|算|分析|统计|导出|下载|打包|拟合|回归|斜率|残差|偏差|结果|数据|表格|横轴|纵轴|压缩包|处理|文件|生成报告|核验报告|excel|word|zip/i.test(q))){
  e.preventDefault();$('question').value='';say(q,true)
  return recoverImport()
 }
 if(!photo&&latestBatch?.isConnected&&/^(?:请|帮我|能不能|给我)*(?:这张图怎么看|这个图怎么看|这张图说明了什么|这说明什么|解释一下这张图|怎么理解这个结果|结果怎么样|哪个点偏差最大|残差是什么意思)[？?。！!]*$/.test(q)){
  e.preventDefault();$('question').value='';say(q,true)
  if(q.includes('残差是什么意思'))return say('残差是实测值减去拟合曲线的预测值。正值表示测量点在曲线上方，负值表示在下方。请先核对偏差较大的原始读数，不要直接删点。')
  if(lastPreview&&!lastPreview.study&&lastPreview.stamp===planStamp(latestBatch)&&!selectedStudy)return say(lastPreview.name+'\n'+lastPreview.summary)
  const s=selectedStudy
  if(!s||!latestBatch.jobs.includes(s.job))return quickAnalyze(latestBatch)
  const detail=quickReading(s)
  const fit=fitScenario(s)
  const metric=fit.q==null?'纵轴读数没有变化，无法用 R² 评价拟合。':'R² = '+fmt(fit.q)+'，均方根误差为 '+fmt(fit.rm)+'。这些数值只描述本次拟合，不能单独证明实验假设成立。'
  return say(s.name+'\n'+(q.includes('偏差最大')?detail.note:[detail.headline,detail.trend,metric,detail.note].join('\n')))
 }
 if(!photo&&latestBatch?.isConnected&&/^(?:请|帮我|给我|直接|把当前表)?(?:帮我)?(?:下载|导出|生成)(?:一份|当前表的)?\s*(?:word(?:报告|草稿)?|excel(?:表格)?|xlsx|docx)[。！!]?$/i.test(q)){
  e.preventDefault();$('question').value='';say(q,true)
  const run=latestBatch,job=run.jobs.length===1?run.jobs[0]:selectedStudy?.job||lastPreview?.job
  if(!run.jobs.includes(job)){say('请在分析结果中选择表格，再点对应的下载按钮。');return quickAnalyze(run)}
  return downloadChatFile(run,job,/word|docx/i.test(q),lastPreview?.job===job?lastPreview.stamp:planStamp(run))
 }
 const axes=!photo&&latestBatch?.isConnected&&parseChatAxes(q)
 if(axes){e.preventDefault();$('question').value='';say(q,true);return plotChatAxes(latestBatch,axes)}
 const simple=q.length<100&&!q.includes('\n')&&!/不要|不想|不用|别|不需要|为什么|如何拟合|怎么计算|解释|不分析|取消/.test(q)
 const context=simple&&(/压缩包|zip|整包|文件|这些数据|这批数据/i.test(q)||/^(请|能不能|可以|麻烦|帮我|给我|先|直接|开始|继续|一键|一下|全部|所有|分析|处理|绘图|画图|计算|看看|数据|实验|吧|吗|[，。？！!?,\s])+$/.test(q))
 if(!photo&&context&&(/分析|处理|计算|看看|画图|绘图|核验|检查|报告|总结|读到|收到|什么/.test(q))&&!/第\s*\d|拟合|统计|误差棒|对比|对照|回归/.test(q)){
  if(!latestBatch?.isConnected)return previousConversationSubmit(e)
  e.preventDefault();$('question').value='';say(q,true)
  if(/收到|读到|什么文件/.test(q))return say('当前批次已读到：\n'+latestBatch.jobs.map(j=>j.name+' · '+j.rows.length+' 组').join('\n'))
  if(/核验|检查报告|生成报告|导出|打包/.test(q))return runUploadBatch(latestBatch)
  if(latestBatch.jobs.length===1&&latestBatch.jobs[0].mode?.value==='伏安法')return latestBatch.jobs[0].out.querySelector('button').click()
  return quickAnalyze(latestBatch)
 }
 return previousConversationSubmit(e)
}


