function validEdits(j){
 if(!Array.isArray(j.edits)||j.edits.length>500)return false
 const cells=new Map()
 for(const e of j.edits.slice().reverse()){
  if(!e||!Number.isInteger(e.line)||!Number.isInteger(e.column)||e.column<1||e.column>j.cols.length||typeof e.from!=='string'||typeof e.to!=='string'||typeof e.reason!=='string')return false
  const r=j.rows[e.line-j.start],key=e.line+':'+e.column
  if(!r||(cells.get(key)??r[e.column-1])!==e.to)return false
  cells.set(key,e.from)
 }
 return true
}
function columnIssues(j,k){
 const missing=[],text=[],repeat=[],outlier=[],numbers=[],seen=new Map()
 j.rows.forEach((row,i)=>{
  const raw=row[k]?.trim(),line=j.start+i
  if(!raw)missing.push(line)
  else if(!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(raw)||!Number.isFinite(+raw))text.push(line)
  else numbers.push([+raw,line])
  const signature=JSON.stringify(row)
  if(seen.has(signature))repeat.push([line,seen.get(signature)])
  else seen.set(signature,line)
 })
 if(numbers.length>=5){
  const sorted=numbers.map(p=>p[0]).sort((a,b)=>a-b)
  const q=t=>{const i=(sorted.length-1)*t,a=Math.floor(i);return sorted[a]+(sorted[a+1]-sorted[a])*(i-a)}
  const lo=q(.25),hi=q(.75),margin=1.5*(hi-lo)
  for(const [v,line] of numbers)if(v<lo-margin||v>hi+margin)outlier.push(line)
 }
 return {missing,text,repeat,outlier}
}
function compareClean(j){
 if(!j.edits.length)return ''
 const original=j.rows.map(r=>r.slice())
 for(const e of j.edits.slice().reverse())original[e.line-j.start][e.column-1]=e.from
 const k=j.onlyStats?0:j.y.selectedIndex
 function calculate(rows){
  const column=c=>rows.map(r=>{
   const v=r[c]
   if(!v?.trim()||!Number.isFinite(Number(v)))throw Error('原始值缺失或非数字')
   return Number(v)
  })
  try{
   const repeats=j.useMean?j.comparison?.indices?.slice(1).map(column):null
   if(j.useMean&&(!repeats||j.meanPending))throw Error('请重新确认重复读数列')
   const groups=repeats?rows.map((_,i)=>describeSeries(repeats.map(c=>c[i]))):null
   const y=groups?groups.map(g=>g.mean):column(k)
   if(j.onlyStats||j.mode.value!=='通用数据'&&j.mode.value!=='标准曲线')return '均值 '+fmt(describeSeries(y).mean)
   const weights=groups&&j.weighting.value==='precision'?precisionWeights({rows:groups.map((g,i)=>[j.start+i,null,null,null,null,g.se])}):null
   const type=j.mode.value==='通用数据'?j.method.value:'线性'
   const m=regress(column(j.x.selectedIndex).map((x,i)=>[x,y[i]]),type,weights)
   return (weights?'加权':'')+type+coefficientName({type})+' '+fmt(m.a)+' · RMSE '+fmt(m.rm)
  }catch(e){return '无法计算（'+e.message+'）'}
 }
 return '对照列 '+(j.useMean?'逐行均值':j.cols[k])+' · 原始单位\n修正前 '+calculate(original)+'\n工作副本 '+calculate(j.rows)
}
function installCleaner(j){
 j.edits=[]
 const button=el('button','检查与修正',j.card)
 j.cleanRefresh=()=>{button.textContent='检查与修正'+(j.edits.length?' · 已改 '+j.edits.length+' 处':'')}
 j.cleanOpen=button.onclick=()=>{
  const dialog=el('dialog','',document.body)
  dialog.className='cleanDialog'
  dialog.innerHTML='<div><strong>检查与修正</strong><button aria-label="关闭">关闭</button></div><p></p><label>检查列 <select></select></label><section></section><hr><label>源行 <input type="number" step="1"></label><p></p><label>核对后的读数 <input type="text" maxlength="64" placeholder="请根据原始记录填写"></label><label>修正依据 <input maxlength="140" placeholder="例如核对第 3 行纸质记录"></label><p role="status"></p><div><button>应用到副本</button><button>撤销上一步</button><button>下载修改记录</button></div><pre></pre>'
  const [close,apply,undo,save]=dialog.querySelectorAll('button')
  const [title,original,status]=dialog.querySelectorAll('p')
  const [line,value,reason]=dialog.querySelectorAll('input')
  const select=dialog.querySelector('select'),issues=dialog.querySelector('section'),history=dialog.querySelector('pre')
  title.textContent=j.name+' · 仅修改工作副本，保留原值。修改后请重新计算和导出。'
  j.cols.forEach((c,k)=>select.add(new Option((k+1)+' · '+c,k)))
  line.min=j.start;line.max=j.start+j.rows.length-1;line.value=j.start
  function showValue(){
   const r=j.rows[line.valueAsNumber-j.start]
   original.textContent=r?'当前值 · '+(r[select.selectedIndex]||'空白'):'请输入有效源行'
   value.value='';reason.value=''
  }
  function render(){
   const {missing,text,repeat,outlier}=columnIssues(j,select.selectedIndex)
   issues.replaceChildren()
   for(const [label,items] of [['缺失',missing],['非数值',text],['整行重复',repeat],['疑似离群',outlier]]){
    const p=el('p',label+' · '+items.length+' ',issues)
    for(const t of items.slice(0,12)){
     const row=Array.isArray(t)?t[0]:t
     el('button',Array.isArray(t)?row+' 同 '+t[1]:'行 '+row,p).onclick=()=>{line.value=row;showValue();value.focus()}
    }
    if(items.length>12)el('small','仅列前 12 项',p)
   }
   el('small','至少 5 个有效数值时按四分位距的 1.5 倍筛查。重复或离群不等于错误，请核对后决定。',issues)
   undo.disabled=save.disabled=!j.edits.length
   history.textContent=j.edits.slice(-10).reverse().map(e=>'行 '+e.line+' 列 '+e.column+' · '+(e.from||'空白')+' → '+e.to+' · '+e.reason).join('\n')
   showValue()
   if(j.edits.length)el('p',compareClean(j),issues)
  }
  function update(e,next){
   const i=e.line-j.start
   const row=Array.from({length:j.cols.length},(_,k)=>j.rows[i][k]??'')
   row[e.column-1]=next;j.rows[i]=row
   j.stats.invalidate();j.cleanRefresh();j.compare?.reset()
   if(j.mode)j.mode.onchange()
   const group=deskGroups.find(g=>g.jobs.includes(j))
   if(group){
    group.run.resultBytes=null
    if(group.archive)group.archive.result=null
    group.run.parentNode.querySelector('button[data-zip]')?.remove()
    group.run.batchStatus.textContent='数据已修正，请重新执行。'
    if(group.persist)$('data').dispatchEvent(new Event('labready'))
   }
   select.selectedIndex=e.column-1;line.value=e.line
   render();refreshDesk()
   status.textContent='已更新工作副本。旧图表和核验记录仅反映修改前的数据。'
  }
  apply.onclick=()=>{
   if(deskGroups.some(g=>g.jobs.includes(j)&&g.run.disabled))return status.textContent='请先停止批量任务。'
   const number=line.valueAsNumber,r=j.rows[number-j.start],k=select.selectedIndex,to=value.value.trim()
   if(!r||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(to)||!Number.isFinite(+to)||!reason.value.trim())return status.textContent='请填写有效源行、数值和修正依据。'
   if(j.edits.length>=500)return status.textContent='本表已达 500 次修改上限。'
   if(r[k]===to)return status.textContent='数值没有变化。'
   const e={line:number,column:k+1,from:r[k]||'',to,reason:reason.value.trim(),time:new Date().toISOString()}
   j.edits.push(e);update(e,to)
  }
  undo.onclick=()=>{
   if(deskGroups.some(g=>g.jobs.includes(j)&&g.run.disabled))return status.textContent='请先停止批量任务。'
   const e=j.edits.pop();if(e)update(e,e.from)
  }
  save.onclick=()=>download('修改记录.json',JSON.stringify({name:j.name,columns:j.cols,changes:j.edits},null,2))
  line.oninput=showValue;select.onchange=render;close.onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  render();dialog.showModal()
  return {dialog,select,line,value,reason,apply,undo,close}
 }
}
el('style',`
.cleanDialog{width:min(94vw,580px);max-height:85dvh;overflow:auto;box-sizing:border-box;border:1px solid var(--edge);background:var(--base);color:var(--ink);padding:20px;border-radius:16px}
.cleanDialog::backdrop{background:#10151e66}
.cleanDialog>div{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between}
.cleanDialog label{display:block;margin:8px 0}
.cleanDialog section{display:block;padding:8px 12px;margin:8px 0;background:var(--tint);border-radius:12px}
.cleanDialog input,.cleanDialog select{width:100%;box-sizing:border-box;padding:8px}
.cleanDialog button{padding:6px 9px;margin:2px;border:1px solid var(--edge);border-radius:8px}
.cleanDialog pre,.cleanDialog p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}
`,document.head)
const beforeCleaning=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 if(!/^(?:检查数据质量|清洗数据|修正数据|数据清洗|检查缺失值)$/.test(q))return beforeCleaning(e)
 e.preventDefault();$('question').value='';say(q,true)
 const job=selectedStudy?.job||(activeJobs.length===1?activeJobs[0]:null)
 if(job?.card.isConnected)return job.cleanOpen()
 deskOpen.click();say('请在文件工作区选择数据表的「检查与修正」。')
}
