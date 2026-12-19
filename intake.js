$('upload').accept+=',.zip,.tsv,.dat'
$('question').placeholder='拖入 ZIP、表格或报告，也可以直接粘贴多列数据…'
$('attach').lastChild.textContent=' 文件 / ZIP'
const oldFiles=accept
let selectedStudy=null
const fitChoices=['线性','二次','指数','对数','幂律']
function studyMethod(s){return [4,6].includes(s.i)?'指数':s.type||'线性'}
function coefficientName(s){return ({二次:'一次项系数',指数:'指数系数',对数:'对数系数',幂律:'幂指数'})[studyMethod(s)]||'斜率'}
const archiveHints=new WeakMap()
async function unpackLab(file,docx=false){
 const z=await scriptLoad('index.js','fflate'),files=[]
 let count=0,total=0,resume=false
 const stream=new z.Unzip(entry=>{
  if(resume)return
  resume=!docx&&!count&&entry.name==='resume.labdesk'
  if(++count>(docx?512:60))throw Error('压缩包项目过多，请拆分')
  const name=entry.name
  if(name.endsWith('/')||/(__MACOSX|\/\._)/.test(name))return
  if(/(^|[\\/])\.\.([\\/]|$)|^[/\\]|[\x00-\x1f]/.test(name))throw Error('文件路径异常')
  const chunks=[]
  let size=0
  entry.ondata=(err,chunk,end)=>{
   if(err)throw err
   total+=chunk.length;size+=chunk.length
   if(total>30e6||size>10e6)throw Error('解压后单件限 10 MB，合计限 30 MB')
   chunks.push(chunk)
   if(end)files.push(new File(chunks,name,{type:({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'})[name.split('.').pop().toLowerCase()]||''}))
  }
  entry.start()
 })
 stream.register(z.UnzipInflate)
 const bytes=new Uint8Array(await file.arrayBuffer())
 for(let i=0;i<bytes.length;i+=4096)stream.push(bytes.subarray(i,i+4096),i+4096>=bytes.length)
 if(!files.length||(!docx&&files.length>30))throw Error('请提供含 1–30 个文件的普通 ZIP')
 return files
}
function studyTable(name,text,reports=[],jobs=[],first=1,hasHeader){
 reports=reports.slice()
 const matrix=Array.isArray(text)
 const lines=matrix?text:text.replace(/^\uFEFF/,'').replace(/\r?\n$/,'').split(/\r?\n/)
 if(lines.length>5001)throw Error('请拆分为每表最多 5000 组')
 const sep=matrix?null:['\t',',','，',';'].find(s=>lines[0].includes(s))||(lines.slice(1,6).every(l=>!l.trim().includes(' '))?'\t':/\s+/)
 const rows=matrix?lines.slice():lines.map(l=>(typeof sep==='string'?l:l.trim()).split(sep).map(x=>x.trim().replace(/^"(.*)"$/,'$1')))
 if(!rows[0]?.length)throw Error('缺少数据列')
 const numeric=s=>/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(s)
 const header=hasHeader??!rows[0].every(numeric)
 const cols=header?rows.shift():rows[0].map((_,i)=>'列 '+(i+1))
 if(cols.length>100||!rows.length||rows.length>5000)throw Error('需要 1–100 列、1–5000 行数据')
 if(rows.some(r=>r.length>cols.length))throw Error('存在多余列，请检查表头或分隔符')
 const patterns=[['伏安法',/电流|^I\b/i,/电压|^U\b/i],['单摆',/摆长/,/周期/],['胡克定律',/伸长|形变/,/力/],['自由落体',/时间/,/下落|落距/],['RC 放电',/时间/,/^(?!.*充电).*电压/],['标准曲线',/浓度/,/吸光度|峰面积/],['温度变化',/时间/,/温度/],['运动学',/时间/,/位移|距离/]]
 patterns.push(['幅频响应',/频率|frequency|^f\b/i,/输出|vout|uout/i])
 const hit=patterns.find(([,x,y])=>cols.some(v=>x.test(v))&&cols.some(v=>y.test(v)))
 const card=say(name+' · '+rows.length+' 组 · '+(cols.length===1?'单列统计':hit?.[0]||'通用数据')+'\n')
 const start=first+Number(header)
 const stats=columnWorkbench(card,cols,rows,numeric,start)
 if(cols.length===1){jobs.push({name,card,stats,onlyStats:true,out:stats.box,cols,rows,start,header});stats.show();installCleaner(jobs.at(-1));return}
 const pickCol=(label,index)=>{
  const s=el('select','',card);s.setAttribute('aria-label',label)
  cols.forEach((c,i)=>s.add(new Option(label+' · '+(c||i+1),i)))
  s.selectedIndex=index;return s
 }
 const x=pickCol('X',hit?cols.findIndex(v=>hit[1].test(v)):0),y=pickCol('Y',hit?cols.findIndex(v=>hit[2].test(v)):1)
 const mode=el('select','',card)
 ;['通用数据','单摆','胡克定律','自由落体','RC 放电','伏安法'].forEach(t=>mode.add(new Option(t)))
 for(const t of ['标准曲线','幅频响应','牛顿冷却'])mode.add(new Option(t))
 mode.value=hit&&(patterns.indexOf(hit)<6||hit[0]==='幅频响应')?hit[0]:'通用数据'
 const method=el('select','',card)
 method.setAttribute('aria-label','拟合方法')
 fitChoices.forEach(t=>method.add(new Option(t+'拟合',t)))
 const meanBox=el('div','',card);meanBox.hidden=true
 const meanNote=el('strong','',meanBox)
 const weighting=el('select','',meanBox)
 weighting.setAttribute('aria-label','均值拟合权重')
 weighting.add(new Option('等权拟合','equal'));weighting.add(new Option('逆方差加权 · 仅线性','precision'))
 const unbind=el('button','返回单列拟合',meanBox)
 const out=el('p','',card)
 const job={name,card,out,stats,cols,rows,start,mode,x,y,header,method,weighting,reports}
 jobs.push(job)
 function preview(){
  if(selectedStudy?.job===job)selectedStudy=null
  method.hidden=mode.value!=='通用数据'
  const type=method.hidden?'线性':method.value
  job.run=null
  job.spectrum=null;job.calibration=null
  out.replaceChildren()
  let means=job.useMean&&!job.meanPending&&job.comparison?.repeatCsv?job.comparison:null
  meanBox.hidden=!job.useMean
  x.disabled=y.disabled=mode.disabled=!!job.useMean
  y.hidden=!!job.useMean
  if(job.useMean&&!means){
   meanNote.textContent='均值拟合已暂停，请重新计算误差棒并确认读数列。'
   return
  }
  if(means){
   x.selectedIndex=means.indices[0];y.selectedIndex=means.indices[1]
   meanNote.textContent='Y = '+means.origin
   if(weighting.value==='precision'){
    meanNote.textContent+=' · 加权仅支持线性，切换非线性模型将恢复等权。'
    try{means={...means,weights:precisionWeights(means)}}
    catch(e){out.textContent=e.message;return}
    meanNote.textContent+=' · 按均值标准误平方的倒数加权。重复次数少时估计可能不稳定。'
   }
  }
  const i=mode.value==='牛顿冷却'?6:mode.selectedIndex>=6?0:mode.selectedIndex,X=cols[x.value],Y=means?means.label:cols[y.value]
  if(x.value===y.value)return out.textContent='请选择两个不同的变量'
  if(i===5){
   el('button','进入伏安法核验',out).onclick=()=>importBase([new File([[X+','+Y,...rows.map(r=>[r[x.value],r[y.value]].join(','))].join('\n')],name+'.csv')])
   return
  }
  const bad=[],pts=means?means.rows.map(r=>[r[1],r[3]]):rows.map((r,j)=>{
   if(!numeric(r[x.value])||!numeric(r[y.value]))bad.push(j+start)
   return [+r[x.value],+r[y.value]]
  })
  if(bad.length)return out.textContent='缺失或非数值共 '+bad.length+' 行，请检查源行 '+bad.slice(0,8).join('、')+'。未删除数据。'
  if(mode.value==='幅频响应'){
   const input=pickCol('输入幅值',cols.findIndex(c=>/输入|vin|uin/i.test(c)))
   out.append(input)
   const area=el('div','',out)
   input.onchange=()=>{
    job.spectrum=null;area.replaceChildren()
    try{
     if(input.selectedIndex<0||[x.value,y.value].includes(input.value))throw Error('请指定独立的输入幅值列')
     job.spectrum=frequencyStudy(pts,rows.map(r=>numeric(r[input.value])?+r[input.value]:NaN),X,cols[input.value],Y,start)
     renderSpectrum(area,job.spectrum)
    }catch(e){area.textContent=e.message}
   }
   input.onchange();return
  }
  if(hit?.[0]==='温度变化'&&!i&&!means)el('button','按牛顿冷却分析',out).onclick=()=>{mode.value='牛顿冷却';mode.onchange()}
  const ambient=i===6?el('input','',el('label','实测环境温度 (℃)',out)):null
  if(ambient){
   ambient.type='number';ambient.step='any';ambient.placeholder='必填'
   ambient.oninput=()=>{job.lastResult='';if(selectedStudy?.job===job)selectedStudy=null}
   if(/℉|°F|华氏|开尔文|\bK\b/.test(Y)||/小时|\bh\b/.test(X))return el('small','请将时间换算成秒、温度换算成摄氏度后导入',out)
  }
  if(i)el('small',labModes[i===6?5:i][4]+' 请确认单位。',out)
  const scale=(s,u)=>u==='m'?/mm|毫米/.test(s)?.001:/cm|厘米/.test(s)?.01:1:/ms|毫秒/.test(s)?.001:1
  const sx=i===6&&/分钟|min/i.test(X)?60:i?scale(X,i<=2?'m':'s'):1,sy=i===1?scale(Y,'s'):i===3?scale(Y,'m'):i===2&&/mN/.test(Y)||i===4&&/mV/.test(Y)?.001:1
  if(sx!==1||sy!==1)el('small',' 换算 X × '+sx+'，Y × '+sy,out)
  const data=pts.map(([a,b])=>[a*sx,b*sy])
  if(mode.value==='标准曲线')job.calibration=standardCurve(out,data,X,Y)
  const show=el('button','确认并绘图',out)
  const report=el('select','',out)
  report.setAttribute('aria-label','选择核验报告')
  report.add(new Option('核验当前草稿',''))
  reports.forEach((f,j)=>report.add(new Option(f.name,j)))
  const stem=s=>s.replace(/\.[^.]+$/,'').replace(/[-_ ]?(数据|报告|data|report)$/i,'').toLowerCase()
  const local=reports.filter(f=>parentLabPath(f.name)===parentLabPath(name.split(' / ')[0]))
  const matches=local.filter(f=>stem(f.name)===stem(name)||name.includes(' / ')&&stem(f.name.split('/').at(-1))===stem(name.split(' / ').at(-1)))
  if(matches.length===1)report.selectedIndex=reports.indexOf(matches[0])+1
  else if(local.length===1)report.selectedIndex=reports.indexOf(local[0])+1
  if(job.reportChoice!==undefined)report.selectedIndex=reports.indexOf(job.reportChoice)+1
  report.onchange=()=>{
   job.reportChoice=reports[report.selectedIndex-1]||null
   const group=deskGroups.find(g=>g.jobs.includes(job))
   group?.run.invalidateAttachments?.()
  }
  const audit=el('button','绘图并核验',out)
  job.audit=audit
  audit.onclick=async()=>{
   const idx=report.selectedIndex-1,file=reports[idx]
   audit.disabled=true
   try{
    const body=!file?$('report').value:/\.(docx|pdf)$/i.test(file.name)?await readDocument(file):await file.text()
    if(!body.trim()||body.length>200000)throw Error('请选择有文字的报告，或先填写报告草稿（最多 20 万字）')
    const guide=await job.getGuide?.()
    if(!out.contains(audit)||!card.isConnected||report.selectedIndex-1!==idx)return
    if(!show.onclick())return
    auditStudy(selectedStudy,file?.name||'当前草稿',body,false,guide,[],file)
   }catch(e){say('核验暂停 · '+e.message)}finally{audit.disabled=false}
  }
  job.run=(background=false)=>{
   if(show.disabled||!out.contains(show))throw Error(out.textContent)
   if(!show.onclick(background?'background':true))throw Error($('labResult').textContent||'无法拟合')
   return {study:selectedStudy,svg:serializeStudy('fit'),residual:serializeStudy('residual'),file:reports[report.selectedIndex-1]}
  }
  job.report=report
  job.compareReports=el('button','对照两版报告',out)
  job.compareReports.hidden=reports.length<2
  job.compareReports.onclick=()=>openReportDiff(job)
  show.onclick=(batch)=>{
   if(ambient)try{coolingPoints(data,ambient.value,start)}catch(e){if(batch==='background'||batch===true)throw e;say(e.message);return false}
   $('labMode').selectedIndex=i===6?5:i;configureLab()
   if(ambient)ambientField.value=ambient.value
   if(!i){$('regType').value=type;$('xLabel').value=X;$('yLabel').value=Y}
   $('pairs').value=data.map(r=>r.join(',')).join('\n')
   if(batch!=='background')openPanel('analysis')
   const analyze=$('analyzeLab')
   analyze.repeats=means
   try{analyze.click()}finally{delete analyze.repeats}
   const p=$('labResult').querySelector('p')
   if(p&&$('labResult').querySelector('svg')){
    if(job.title){$('sgTitle').value=job.title;currentGraph.refresh()}
    selectedStudy={name,summary:p.textContent,axes:[$('xLabel').value,$('yLabel').value],data,i,weights:means?.weights,type:$('regType').value,ambient:ambient?.value,source:[X,Y],sx,sy,start,job,turns:[]}
    job.lastResult=p.textContent
    $('experiment').textContent=name
    if(batch!==true&&batch!=='background')say(name+' · '+selectedStudy.axes.join(' → ')+'\n'+p.textContent)
    return true
   }
  }
  try{
   const t=data.map(([a,b])=>[i===3?a*a:a,i===1?b*b:b])
   if(i===6||i===4||i===1&&/平方|²|\^2/.test(Y)){if(i===1){show.disabled=audit.disabled=true;el('small','已平方的周期请使用通用数据模式',out)}return}
   if(type!=='线性'){
    try{
     const m=regress(t,type)
     el('div',type+'预览 · R² '+(m.q==null?'不可用':fmt(m.q))+' · RMSE '+fmt(m.rm),out)
    }catch(e){show.disabled=audit.disabled=true;el('div',e.message+'，请核对变量或切换拟合方法。',out)}
    return
   }
   if(means?.weights){
    const w=regress(t,type,means.weights),plain=regress(t,type)
    el('div','斜率对照 · 等权 '+fmt(plain.a)+' → 加权 '+fmt(w.a),out)
    const detail=el('details','',out)
    el('summary','查看各组权重和标准误',detail)
    el('pre',means.weights.map((v,k)=>'源行 '+(start+k)+' · SE '+fmt(means.rows[k][5])+' · 权重 '+fmt(100*v)+'%').join('\n'),detail).style.maxHeight='220px'
    detail.lastChild.style.overflow='auto'
    return
   }
   const r=regress(t,'线性')
   el('div','线性预览 · R² '+(r.q==null?'不可用':fmt(r.q))+' · 斜率 '+fmt(r.a),out)
   if(t.length>=4){
    const n=t.length,mx=t.reduce((s,p)=>s+p[0],0)/n,ss=t.reduce((s,p)=>s+(p[0]-mx)**2,0)
    let best=0,line
    t.forEach(([a,b],j)=>{
     const d=a-mx,h=1/n+d*d/ss,delta=d*(b-r.predict(a))/(ss*(1-h))
     if(h<1-1e-10&&Math.abs(delta)>Math.abs(best)){best=delta;line=j+start}
    })
    if(Math.abs(best)>1e-10*Math.max(1,Math.abs(r.a)))el('div','影响最大 · 源行 '+line+'，仅作对照时去掉该行，斜率变为 '+fmt(r.a-best)+'。原始点全部保留。',out)
   }
  }catch(e){out.textContent=e.message}
 }
 method.onchange=()=>{
  if(method.value!=='线性')weighting.value='equal'
  const reportIndex=job.report?.selectedIndex
  job.lastResult='';preview()
  if(job.report&&reportIndex!=null)job.report.selectedIndex=reportIndex
  refreshDesk()
 }
 x.onchange=y.onchange=mode.onchange=()=>{job.lastResult='';preview();refreshDesk()};preview()
 job.setMean=(enabled,pending=false)=>{
  job.useMean=enabled
  if(!enabled)weighting.value='equal'
  job.meanPending=enabled&&(pending||!job.comparison?.repeatCsv)
  if(enabled)mode.value='通用数据'
  method.onchange()
  const g=deskGroups.find(g=>g.jobs.includes(job))
  if(g){
   g.run.resultBytes=null
   if(g.archive)g.archive.result=null
   g.run.parentNode.querySelector('button[data-zip]')?.remove()
   g.run.batchStatus.textContent='拟合数据已改变，请重新生成结果。'
  }
 }
 weighting.onchange=()=>{
  if(weighting.value==='precision')method.value='线性'
  job.setMean(true,job.meanPending)
 }
 unbind.onclick=()=>job.setMean(false)
 installCleaner(job)
 installComparison(job)
}
accept=async files=>{
 if(files.length>30||files.reduce((s,f)=>s+f.size,0)>30e6)return say('一次最多 30 个文件、合计 30 MB')
 await importGrouped(files.filter(f=>!/\.zip$/i.test(f.name)),files.length===1)
 for(const f of files)try{
  if(/\.zip$/i.test(f.name)){
   archiveHints.delete(f)
   const group=await unpackLab(f)
   const tableFiles=group.filter(g=>/\.(csv|xlsx|dat|tsv|txt|json)$/i.test(g.name))
   const hint=tableFiles.length?
    (tableFiles.every(g=>!g.size)?'包内的数据文件都是空的。请先保存测量值，再重新打包。':'已解压，找到了 '+tableFiles.length+' 个可能含数据的文件。请检查表头下面是否有数值行，或把表格单独上传查看提示。'):
    group.some(g=>/\.zip$/i.test(g.name))?'包内还有 ZIP。请把里面的压缩包单独上传。':
    group.some(g=>/\.xls$/i.test(g.name))?'包内有旧版 XLS 表格。请用 Excel 另存为 XLSX 后上传。':
    '已解压 '+group.length+' 个文件，没有找到可直接计算的数据表。请补充 CSV 或 XLSX，图片和文档可以展开附件单独查看。'
   archiveHints.set(f,hint)
   if(group[0].name==='resume.labdesk'){
    archiveHints.set(f,'这是之前导出的结果包。重新上传并确认恢复，就能继续使用原表。')
    const data=validateDesk(JSON.parse(await group[0].text()))
    if(data.groups.length!==1||data.archives?.some(Boolean))throw Error('结果包恢复信息异常')
    if(confirm('识别到实验结果包。追加 '+data.groups[0].length+' 张表并采用包内绘图设置？不会重复导入图表、报告或自动执行批量分析。')){
     restoreTables(data,false)
     say('已从结果包恢复 '+data.groups[0].length+' 张表及参数。核验报告时请重新添加原稿。')
    }
    continue
   }
   await importGrouped(group,false,f.name)
  }
 }catch(e){
  archiveHints.set(f,/10 MB|30 MB|项目过多|文件路径异常/.test(e.message)?e.message:'压缩包未能正常读取。请检查文件是否完整，或重新打包成普通 ZIP。')
  say(f.name+' · '+e.message)
 }
}
function offerReportAttachment(file){
 const available=deskGroups.flatMap(g=>g.run.isConnected?g.jobs.filter(j=>j.run&&j.report?.isConnected).map(j=>({g,j})):[])
 if(!available.length)return false
 const msg=say(file.name+' · 选择需要核验的数据表')
 const select=el('select','',msg)
 select.setAttribute('aria-label','报告关联表格')
 select.add(new Option('请选择数据表',''))
 available.forEach(({g,j},k)=>select.add(new Option('批次 '+g.number+' · '+j.name,k)))
 const current=available.findIndex(({j})=>j===selectedStudy?.job)
 if(available.length===1||current>=0)select.selectedIndex=available.length===1?1:current+1
 const bind=el('button','关联报告',msg)
 const verify=el('button','关联并核验',msg)
 el('button','单独打开',msg).onclick=()=>oldFiles([file])
 const status=el('div','',msg);status.setAttribute('role','status')
 select.onchange=()=>{
  const target=available[select.selectedIndex-1]
  bind.disabled=verify.disabled=!target
  status.textContent=target?.j.report.value?'将切换当前报告，已有附件仍保留。':''
 }
 select.onchange()
 const attach=async check=>{
  const target=available[select.selectedIndex-1]
  if(!target)return
  const {g,j}=target,run=g.run
  if(!run.isConnected||!j.run||!j.report.isConnected||run.disabled||j.audit.disabled){
   status.textContent='表格暂不可用，请先完成当前任务或检查分析设置。';return
  }
  const originals=run.originals
  if(originals.length>=30||originals.reduce((n,f)=>n+f.size,file.size)>30e6){
   status.textContent='本批附件超过 30 件或 30 MB，请分批处理。';return
  }
  let f=file,n=1
  while(originals.some(o=>o.name===f.name)){
   f=folderFile(file,file.name.replace(/(\.[^.]+)$/, ' ('+(++n)+')$1'))
  }
  originals.push(f)
  j.report.add(new Option(f.name,String(j.reports.length)))
  j.reports.push(f)
  j.compareReports.hidden=false
  j.report.selectedIndex=j.reports.length
  j.report.dispatchEvent(new Event('change',{bubbles:true}))
  select.disabled=bind.disabled=verify.disabled=true
  status.textContent='已关联 '+j.name+' → '+f.name+'。如需保留附件，请重新保存含附件的工作区。'
  if(j.reports.length>1)el('button','与上一版对照',msg).onclick=()=>{
   if(!j.run||!j.card.isConnected)return say('请先重新打开表格并确认拟合设置。')
   const diff=openReportDiff(j)
   diff.after.selectedIndex=j.reports.indexOf(f)
   diff.before.selectedIndex=diff.after.selectedIndex-1
  }
  if(check)await j.audit.onclick()
 }
 bind.onclick=()=>attach(false);verify.onclick=()=>attach(true)
 return true
}
async function readBatch(files,single=false){
 const jobs=[]
 const templates=files.filter(f=>f.size<=10e6&&/\.docx$/i.test(f.name))
 const reports=files.filter(f=>f.size<=10e6&&/\.(md|txt|docx|pdf)$/i.test(f.name)&&!isGuideName(f.name)&&!templateName(f.name))
 for(const f of files)try{
  if(!f.size)throw Error('文件为空，请选择包含数据的文件。')
  if(f.size>10e6)throw Error('单文件限 10 MB')
  if(/\.xlsx$/i.test(f.name)){
   for(const sheet of await workbookSheets(f)){
    const name=f.name+' / '+sheet.label
    try{
     if(sheet.error)throw Error(sheet.error)
     await importInstrument(name,sheet.matrix,reports,jobs,sheet.first)
    }catch(e){say(name+' · '+e.message)}
   }
   continue
  }
  if(/\.json$/i.test(f.name)){studyTable(f.name,jsonRecords(await f.text()),reports,jobs);continue}
  if(/\.(csv|tsv|dat|txt)$/i.test(f.name)){
   let text=await f.text()
   if(text.includes('�'))text=new TextDecoder('gb18030').decode(await f.arrayBuffer())
   if(!/\.txt$/i.test(f.name)||/\n\s*[-+.\d]+[,，;\s]+[-+.\d]+/.test(text)||text.trim().split(/\r?\n/).slice(1).filter(Boolean).length>=2&&text.trim().split(/\r?\n/).slice(1).every(l=>l.trim()&&Number.isFinite(Number(l)))){await importInstrument(f.name,text,reports.filter(r=>r!==f),jobs);continue}
  }
  if(!/\.(docx|pdf|md|txt|png|jpe?g|webp)$/i.test(f.name))throw Error('已跳过，请解压或转为 ZIP、表格、文档或图片')
  if(single&&reports.includes(f)&&offerReportAttachment(f))continue
  if(single)await oldFiles([f])
  else el('button','打开附件',say(f.name)).onclick=()=>oldFiles([f])
 }catch(e){say(f.name+' · '+e.message)}
 if(jobs.length){
  batchPanel(jobs,templates,files)
  latestBatch.originals=files.filter(f=>f.size<=10e6&&/\.(xlsx|csv|tsv|dat|json|md|txt|docx|pdf|png|jpe?g|webp)$/i.test(f.name))
  registerDesk(jobs,latestBatch)
 }
}
const oldSubmitStudy=e=>platformSubmit(e)
form.onsubmit=e=>{
 const q=$('question').value.trim()
 if(/^[\[{]/.test(q)&&/[\]}]$/.test(q)){
  try{JSON.parse(q)}catch{return oldSubmitStudy(e)}
  e.preventDefault();$('question').value='';return accept([new File([q],'粘贴数据.json')])
 }
 if(/(全部|所有|整包|批量|一起).*(处理|计算|分析|核验|绘图)|(处理|分析|核验).*(全部|所有|整包)/.test(q)&&latestBatch?.isConnected){
  e.preventDefault();$('question').value='';latestBatch.click();return
 }
 if((/\n\s*[-+.\d]+[,，;\t ]+[-+.\d]+/.test(q)||q.includes('\n')&&q.split(/\r?\n/).slice(1).every(v=>v.trim()&&Number.isFinite(+v)))&&!q.startsWith('#')){
  e.preventDefault();$('question').value='';return accept([new File([q],'粘贴数据.csv')])
 }
 if(selectedStudy&&/核验|检查报告/.test(q)){
  e.preventDefault();say(q,true);$('question').value=''
  const s=selectedStudy
  if(s.job.report?.value&&s.job.out.isConnected)return s.job.audit.onclick()
  if(s.job.audit?.isConnected)return s.job.audit.onclick()
  return auditStudy(s,'当前草稿',$('report').value)
 }
 if(selectedStudy&&/^(查看结果|分析结果|拟合结果|.*斜率是多少|查看公式|显示方程)[？?。]?$/.test(q)){
  e.preventDefault();say(q,true);$('question').value='';return say(selectedStudy.name+' · '+selectedStudy.axes.join(' → ')+'\n'+selectedStudy.summary)
 }
 return oldSubmitStudy(e)
}
for(const id of ['newChat','run','analyzeLab','labMode','pairs','data'])$(id).addEventListener(id==='labMode'?'change':['data','pairs'].includes(id)?'input':'click',()=>selectedStudy=null,true)
const priorStudyRestore=restore
restore=function(s){selectedStudy=null;return priorStudyRestore(s)}
const studyStyle=el('style','',document.head)
studyStyle.textContent='#conversation select{max-width:95%;padding:6px;margin:6px 5px 0 0;border-radius:8px;background:transparent;color:inherit;border:1px solid #8887}#conversation select option{color:#222;background:white}#conversation .answer p{margin:8px 0;line-height:1.7}#conversation .answer p button{padding:7px 12px;margin:6px;border:1px solid #8888;border-radius:9px}'
function auditStudy(study,title,body,quiet=false,guide,edits=[],file,review={}){
 const findings=[]
 if(!body.trim())return say('当前没有报告正文，请从表格卡片选择附件并点击“绘图并核验”。')
 const {i,data,start,source,sx,sy,name,summary}=study
 const r=regress(i===6?coolingPoints(data,study.ambient,start):data.map(([x,y])=>[i===3?x*x:x,i===1?y*y:y]),studyMethod(study),study.weights)
 const fields=new Map([['样本量',[data.length,'','有效数据行数']],['R²',[r.q,'','1 − SSE/SST']],['RMSE',[r.rm,'','√(SSE/n)']]])
 if(i===6&&r.a<0)fields.set('τ',[-1/r.a,'s','−1 / ln(ΔT) 对 t 的斜率'])
 fields.set(coefficientName(study),[r.a,'',(study.weights?'逆方差加权':'')+studyMethod(study)+'拟合方程中的'+coefficientName(study)])
 if(studyMethod(study)==='二次')fields.set('二次项系数',[r.c,'','二次拟合方程中的 x² 系数'])
 if(r.a>0&&i===1)fields.set('g',[4*Math.PI**2/r.a,'m/s²','4π² / 斜率'])
 if(r.a>0&&i===3)fields.set('g',[2*r.a,'m/s²','2 × 斜率'])
 if(r.a>0&&i===2)fields.set('k',[r.a,'N/m','力对伸长量的斜率'])
 if(r.a<0&&i===4)fields.set('τ',[-1/r.a,'s','−1 / ln(U) 对 t 的斜率'])
 const extra=specialty(study)
 for(const [key,[value,unit]] of Object.entries(extra?.fields||{})){
  if(unit&&Number.isFinite(value))fields.set(key,[value,unit,extra.title+' · '+extra.method+' '+extra.evidence+' '+key])
 }
 const checks=[]
 const re=/(突跃区间中点|振动周期|振动频率|普朗克常量|标定灵敏度|样本量|R²|R\^?2|决定系数|RMSE|二次项系数|一次项系数|指数系数|对数系数|幂指数|斜率|重力加速度|劲度系数|时间常数|\b[kg]|τ)\s*(?:约为|为|是|[=:：≈])\s*([（(]\s*)?([+−-]?(?:\d+\.?\d*|\.\d+)(?:e[+−-]?\d+|\s*[×x*]\s*10(?:\s*\^\s*[+−-]?\d+|[⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))?)\s*([a-zA-Z℃μ·/^⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺\d%]+)?/gi
 let cursor=0
 body.split('\n').forEach((line,j)=>{
  const base=cursor;cursor+=line.length+1
  for(const match of line.matchAll(re)){
   if(checks.length>=100)return
   const [,raw,opening,num,unit='']=match
   const pos=match.index+match[0].indexOf(opening||num,raw.length)
   const intervalText=line.slice(pos)
   const isInterval=opening||/^\s*±/.test(line.slice(match.index+match[0].length))
   let quote=match[0].trim()
   const parsed=reportNumber(num)
   const key=({重力加速度:'g',劲度系数:'k',时间常数:'τ',决定系数:'R²'})[raw]||(/^rmse$/i.test(raw)?'RMSE':/^r/i.test(raw)?'R²':raw)
   const field=fields.get(key)
   const [expected,target,formula]=field||[]
   let result='暂时无法判断 · 本次拟合未提供该指标'
   const context=line.slice(0,match.index).split(/[，。；,;]/).at(-1)
   if(isInterval){
    const checked=reviewInterval(intervalText,key,expected,target,formula)
    quote=checked.quote?line.slice(match.index,pos)+checked.quote:line.slice(match.index,match.index+120).split(/[，。；;]/)[0]
    result=/理论|参考值|假设|标准值|预期|文献|示例/.test(context)?'暂时无法判断 · 参考或假设值不直接与实测值比较':checked.result
   }
   else if(/理论|参考值|假设|标准值|预期|文献|示例/.test(context))result='暂时无法判断 · 参考或假设值不直接与实测值比较'
   else if(!parsed)result='暂时无法判断 · 数值或指数超出范围'
   else if(/^\s*(?:[×*±~～÷/：:^⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹]|\.\d|,\d|[至到]|[+−–—-]\s*\d)/.test(line.slice(match.index+match[0].length)))result='暂时无法判断 · 复合表达式请人工复核'
   else if(Number.isFinite(expected)){

    const factor=reportUnitFactor(unit,target)
    const tolerance=key==='样本量'?0:parsed.tolerance
    const delta=Math.abs(parsed.value*factor-expected)
    const status=target&&!unit?'依据不足 · 缺少单位':!factor||!Number.isFinite(delta+tolerance)?'暂时无法判断 · 请核对单位或数值':delta<=factor*tolerance+Number.EPSILON*Math.abs(expected)*8?'数值一致':'数值不符'
    result=status+' · '+formula+' = '+fmt(expected)+' '+target

    const tail=line.slice(pos+num.length)
    if(status==='数值不符'&&!/理论|参考值|假设|标准值|预期|文献|示例/.test(line)&&!/^\s*(?:[×*±~～]|\.\d|,\d|[至到]|[+\-]\s*\d)/.test(tail)){
     const replacement=correctedNumber(expected/factor,num,key)
     if(replacement!=null){
      edits.push({offset:base+pos,old:num,value:replacement,line:j+1,context:line.slice(Math.max(0,pos-30),pos+num.length+25).trim(),key,unit,reason:result})
      result+=' · 建议改为 '+replacement+' '+unit
     }
    }
   }
   checks.push('提取文本第 '+(j+1)+' 行「'+quote+'」\n'+result)
   findings.push({key,quote,offset:match.index,expected,target,formula,result,group:result.startsWith('数值一致')?'matched':result.startsWith('数值不符')?'error':result.startsWith('依据不足')?'missing':'review',text:checks.at(-1),line:j+1})
  }
 })
 const evidence=['报告核验 · '+title,'数据源 · '+name+'，记录行 '+start+'–'+(start+data.length-1),source[0]+' × '+sx+' → '+source[1]+' × '+sy,extra?.value?summary+'\n专项计算 · '+extra.value+' · '+extra.evidence+' '+extra.note:summary,'按报告末位精度比较，最多列出 100 项。仅检查明确标注的指标。',...checks]
 if(!checks.length)evidence.push('未找到可核验项。可使用 k = 100 N/m、R² = 0.99 等写法。')
 const basis=evidence.slice(1,5)
 if(!checks.length)basis.push(evidence.at(-1))
 evidence.push(...reviewEvidence(study,r,body,guide,findings,basis))
 Object.assign(review,{findings,basis,body,title})
 const content=evidence.join('\n\n')
 if(quiet)return content
 const msg=say(content)
 msg.firstChild.remove()
 renderAuditReview(msg,review)
 const sheet=el('button','下载核验清单 Excel',msg)
 sheet.onclick=async()=>{
  try{
   const z=await scriptLoad('index.js','fflate')
   download('核验清单.xlsx',auditWorkbook(z,[{id:'01',name,title,review}]))
  }catch(e){el('div','清单导出失败 · '+e.message,msg)}
 }
 if(edits.length)revisionPanel(msg,study,title,body,guide,edits,file)
 el('button','导出核验记录',msg).onclick=()=>download('核验记录.txt',content)
}

let latestBatch
function templateName(path){return /模板|template/i.test(path.split('/').at(-1))}
function installTemplates(panel,jobs,templates){
 const select=el('select','',panel)
 select.setAttribute('aria-label','Word 草稿模板')
 const populate=picker=>{
  picker.add(new Option('Word · 默认模板',''))
  templates.forEach((file,i)=>picker.add(new Option('套用 · '+file.name,String(i))))
 }
 populate(select)
 const candidates=templates.filter(f=>templateName(f.name))
 const local=j=>candidates.filter(f=>parentLabPath(f.name)===parentLabPath(j.name.split(' / ')[0]))
 if(templates.length&&(jobs.length>1||candidates.length>1)){
  select.add(new Option('Word · 按表选择模板','local'))
  const box=el('details','',panel)
  const heading=el('summary','',box)
  for(const j of jobs){
   const row=el('label',j.name+' ',box);row.style.display='block'
   const picker=el('select','',row)
   picker.setAttribute('aria-label',j.name+' Word 模板')
   populate(picker)
   const matches=local(j)
   if(matches.length>1)picker.add(new Option('多份模板，请选择','pending'))
   picker.value=matches.length===1?String(templates.indexOf(matches[0])):matches.length?'pending':''
   j.templateChoice=picker
  }
  select.value=candidates.length?'local':''
  const update=()=>{
   box.hidden=select.value!=='local'
   const pending=jobs.filter(j=>j.templateChoice.value==='pending').length
   const defaults=jobs.filter(j=>!j.templateChoice.value).length
   heading.textContent='逐表核对 Word 模板 · 已选 '+(jobs.length-pending-defaults)+' · 默认 '+defaults+' · 待确认 '+pending
   if(pending)box.open=true
  }
  box.onchange=select.onchange=update;update()
 }else if(jobs.length===1&&local(jobs[0]).length===1)select.value=String(templates.indexOf(local(jobs[0])[0]))
 select.choice=j=>select.value==='local'?j.templateChoice.value:select.value
 select.file=j=>templates[select.choice(j)]
 select.description=j=>select.choice(j)==='pending'?'多份候选，请先选择':select.file(j)?.name||'默认模板'
 return select
}
function batchPanel(jobs,templates,files=[]){
 selectedStudy=null
 activeJobs=jobs
 const panel=say('处理计划 · '+jobs.length+' 张表\n请核对各表的列、单位和报告。批量运行会更新绘图区，伏安法请用专用入口。')
 const guideControl=installGuide(panel,jobs,files)
 const template=installTemplates(panel,jobs,templates)
 if(templates.length)el('div','模板正文中可单独一行填写 {{分析结果}}，没有标记时追加在末尾。仅使用可信模板。',panel)
 const run=latestBatch=el('button','批量分析并导出',panel)
 run.template=template
 run.guide=guideControl
 const status=el('div','',panel)
 const stop=el('button','停止',panel);stop.hidden=true
 run.batchStatus=status;run.stopBatch=stop
 const output=el('div','',panel)
 run.onclick=()=>executeBatch(null)
 run.executePlan=options=>executeBatch(options)
 run.jobs=jobs
 const guidePickers=[guideControl,template,...jobs.flatMap(j=>[j.guideChoice,j.templateChoice]).filter(Boolean)]
 run.invalidateAttachments=()=>{
  run.resultBytes=null
  const group=deskGroups.find(g=>g.run===run)
  if(group?.archive)group.archive.result=null
  output.replaceChildren()
  status.textContent='关联文件已变化，请重新生成结果。'
  refreshDesk()
 }
 for(const picker of guidePickers)picker.addEventListener('change',run.invalidateAttachments)
 el('button','自定义处理计划',panel).onclick=()=>prepareLabPlan(run,'')
 async function executeBatch(options,outputNode=output,statusNode=status){
  const output=options?.direct?document.createElement('div'):outputNode
  const status=options?.direct?document.createElement('div'):statusNode
  if(run.disabled||!panel.isConnected)return
  const chosenJobs=options?jobs.filter(j=>options.jobs.includes(j)):jobs
  if(!chosenJobs.length)return
  const needsWord=j=>!options?.statsOnly&&options?.word!==false&&j.run&&!j.spectrum
  const unresolved=chosenJobs.find(j=>needsWord(j)&&template.choice(j)==='pending')
  if(unresolved){status.textContent=unresolved.name+' 有多份 Word 模板，请逐表选择或使用默认模板。';if(options?.direct)throw Error(status.textContent);return}
  const templateCache=new Map()
  const plan=jobs.map(j=>j.name+(j.useMean?' · '+(j.comparison?.origin||'均值待确认'):'')+' → '+(j.mode?.value==='通用数据'?(j.weighting.value==='precision'?'加权':'')+j.method.value+'拟合 · ':'')+(j.spectrum?'幅频响应':j.onlyStats?'单列统计':!j.run?'需单独处理':j.report.value?j.report.selectedOptions[0].text:'仅分析'))
  if(!options&&!confirm('确认以下任务及单位？未指定报告时跳过核验。\n'+plan.map((line,k)=>line+(needsWord(jobs[k])?' · Word：'+template.description(jobs[k]):'')).join('\n')))return
  const started=Date.now(),stamp=planStamp(run)
  let cancelled=false,done=0
  stop.onclick=()=>cancelled=true
  run.disabled=true;stop.hidden=!!options?.direct;output.replaceChildren();refreshDesk()
  const lockedPickers=[...guidePickers,...jobs.map(j=>j.report).filter(Boolean)]
  lockedPickers.forEach(p=>p.disabled=true)
  const files={},notes=[],cache=new Map()
  const records=chosenJobs.map((j,k)=>({id:String(k+1).padStart(2,'0'),name:j.name,title:j.report?.value?j.report.selectedOptions[0].text:'',state:'未执行'}))
  try{
   const z=await scriptLoad('index.js','fflate')
   const save=(path,text)=>files[path]=z.strToU8(text)
   const guides=options?.guides||await guideControl.readAll(chosenJobs)
   const distinct=[...new Set(chosenJobs.map(j=>guides.get(j)).filter(Boolean))]
   if(distinct.length){
    save('requirements.txt',combinedGuidePlan(guides,chosenJobs))
    notes.push('指导书 · '+distinct.map(g=>g.name).join('、')+'，见 requirements.txt')
   }
   for(const [idx,j] of chosenJobs.entries()){
    if(cancelled||!panel.isConnected)break
    status.textContent='正在计算 '+(idx+1)+' / '+chosenJobs.length+' · '+j.name
    await new Promise(resolve=>setTimeout(resolve,20))
    if(cancelled||!panel.isConnected)break
    if(stamp!==planStamp(run)){cancelled=true;notes.push('参数已改变，请重新确认处理计划');break}
    const dir=String(idx+1).padStart(2,'0')+'/'
    const record=records[idx],guide=guides.get(j)
    record.state=options?.statsOnly?'仅统计':options?.audit===false?'未启用核验':j.spectrum||j.onlyStats?'此模式未核验':record.title?'未完成':'未关联报告'
    try{
     const stats=j.stats.report()
     save(dir+'statistics.txt',stats)
     if(j.imageTrace)save(dir+'image-calibration.json',JSON.stringify(j.imageTrace,null,2))
     if(j.comparison)save(dir+'comparison.txt',j.comparison.text)
     if(j.comparison?.repeatCsv){save(dir+'repeats.csv',j.comparison.repeatCsv);save(dir+'error-bars.svg',j.comparison.svg)}
     if(j.comparison?.csv)save(dir+'regression.csv',j.comparison.csv)
     if(j.edits.length)save(dir+'changes.json',JSON.stringify({source:j.name,columns:j.cols,comparison:compareClean(j),changes:j.edits},null,2))
     if(options?.statsOnly){notes.push(dir+j.name+' · 仅统计');continue}
     if(j.spectrum){
      const {summary,svg,csv}=j.spectrum
      save(dir+'frequency.svg',svg);save(dir+'gain.csv',csv);save(dir+'summary.txt',summary)
      notes.push(dir+j.name+' · '+summary);el('div',j.name+' · '+summary,output)
      continue
     }
     if(j.onlyStats){
      notes.push(dir+j.name+' · 统计见 statistics.txt')
      el('div',j.name+' · '+stats,output)
      continue
     }
     if(!j.run)throw Error(j.out.textContent)
     const {study:s,svg,residual,file}=j.run(true)
     const {i,data,start,source,sx,sy}=s
     const rows=i===6?coolingPoints(data,s.ambient,start):data.map(([x,y])=>[i===3?x*x:x,i===1?y*y:y])
     const fit=regress(rows,studyMethod(s),s.weights)
     const info=['# '+s.name,'源列 '+source.join(' → '),'单位换算系数 '+sx+' / '+sy,s.axes.join(' → '),s.summary]
     if(j.imageTrace)info.push('图上估读 · '+j.imageTrace.image+' · 原图未随包导出，标定记录见 image-calibration.json。')
     if(s.weights)save(dir+'weights.csv','\ufeff源行,均值标准误,归一化权重\r\n'+s.weights.map((w,k)=>[start+k,j.comparison.rows[k][5],w].join(',')).join('\r\n'))
     save(dir+'curve.svg',svg)
     const calibration=j.calibration?.()
     if(calibration)info.push(calibration)
     if(options?.residual!==false)save(dir+'residual.svg',residual)
     if(options?.diagnose)save(dir+'diagnosis.txt',studyInsight(s,'诊断'))
     if(options?.word!==false)try{
      const safe=t=>String(t).replaceAll('](fit.svg)','').replace(/[\r\n|]/g,' ')
      const lines=['# '+safe(s.name)+' · 实验分析草稿','数据源列 '+s.source.map(safe).join(' → '),'换算系数 X × '+s.sx+'，Y × '+s.sy,'# 数据处理',s.axes.map(safe).join(' → '),s.summary,'# 拟合图','![图 1](fit.svg)','# 计算明细','|源行|拟合 X|拟合 Y|预测值|残差|']
      fit.rows.slice(0,50).forEach((row,k)=>lines.push('|'+[s.start+k,...row.map(v=>fmt(v))].join('|')+'|'))
      if(fit.rows.length>50)lines.push('仅列前 50 组，完整数据见 points.csv。')
      if(calibration)lines.push('# 标准曲线反算',safe(calibration))
      lines.push('# 待补充','请根据真实记录补充仪器精度、操作条件、误差来源及结论。')
      const draft=await wordBytes({text:lines.join('\n'),svg})
      files[dir+'draft.docx']=draft
      const chosen=template.file(j)
      record.wordTemplate='默认模板'
      if(chosen){
       if(!templateCache.has(chosen))templateCache.set(chosen,unpackLab(chosen,true))
       files[dir+'draft.docx']=await mergeStudyDoc(z,await templateCache.get(chosen),draft)
       record.wordTemplate=chosen.name
      }
      info.push('Word 模板 · '+record.wordTemplate)
     }catch(e){
      const warning=(files[dir+'draft.docx']?'保留默认草稿，套用失败':'草稿生成失败')+' · '+e.message
      info.push(warning);el('div',warning,output)
     }
     save(dir+'points.csv','\ufeff源行,换算后X,换算后Y,拟合输入X,拟合输入Y,预测值,残差\r\n'+fit.rows.map((row,k)=>[start+k,...data[k],...row].join(',')).join('\r\n'))
     if(!i){
      const compare=[]
      for(const type of ['线性','二次','指数','对数','幂律']){
       try{
        const m=regress(rows,type)
        compare.push(type+' · R² '+(m.q===null?'不可用':fmt(m.q))+' · RMSE '+fmt(m.rm))
       }catch(e){compare.push(type+' · '+e.message)}
      }
      info.push('等权模型对照（同一批数据上的误差，仅供比较，主图保持原选方法）',...compare)
      const details=el('details','',output);el('summary',j.name+' · 比较五种拟合',details)
      el('pre',compare.join('\n'),details).style.whiteSpace='pre-wrap'
     }
     if(file&&options?.audit!==false)try{
      if(!cache.has(file))cache.set(file,/\.(pdf|docx)$/i.test(file.name)?readDocument(file):file.text())
      const body=await cache.get(file)
      if(cancelled||!panel.isConnected)break
      if(!body.trim()||body.length>200000)throw Error('正文为空或超过 20 万字')
      const edits=[]
      const review={}
      const check=auditStudy(s,file.name,body,true,guide,edits,file,review)
      record.review=review
      save(dir+'audit.txt',check)
      const count=key=>review.findings.filter(f=>f.group===key).length
      info.push('报告 '+file.name+' · 冲突 '+count('error')+' 项 · 待补 '+count('missing')+' 项 · 人工复核 '+count('review')+' 项，详见核验记录')
      const detail=el('details','',output);el('summary',info.at(-1),detail)
      renderAuditReview(detail,review)
      if(edits.length)revisionPanel(detail,s,file.name,body,guide,edits,file)
     }catch(e){record.state='核验未完成 · '+e.message;info.push(record.state);el('div',info.at(-1),output)}
     save(dir+'summary.txt',info.join('\n'))
     notes.push(dir+' '+info.join('\n'));done++
     el('div','✓ '+j.name+' · '+data.length+' 组 · RMSE '+fmt(fit.rm),output)
    }catch(e){record.state='待处理 · '+e.message;const why=j.name+' · '+record.state;notes.push(why);el('div',why,output)}
    finally{
     if(options?.direct!=='draft.docx'&&!cancelled&&panel.isConnected&&files[dir+'statistics.txt'])try{
      const bytes=resultWorkbook(z,j,files,dir,record)
      files[dir+'analysis.xlsx']=bytes
      el('button',j.name+' · 下载 Excel',output).onclick=()=>download('实验分析-'+dir.slice(0,-1)+'.xlsx',bytes)
     }catch(e){
      const warning=j.name+' · Excel 未生成 · '+e.message
      notes.push(warning);el('div',warning,output)
     }
    }
   }
   if(!panel.isConnected)return
   if(options?.direct){
    if(cancelled||stamp!==planStamp(run))throw Error('数据已变化，请重新分析。')
    const bytes=files['01/'+options.direct]
    const warning=notes.find(n=>/套用失败|草稿生成失败|Excel 未生成/.test(n))
    if(!bytes||records[0].state.startsWith('待处理'))throw Error(warning||records[0].state)
    return {bytes,warning}
   }
   status.textContent=(cancelled?'已停止':'已结束')+' · 已导出统计记录 '+Object.keys(files).filter(k=>k.endsWith('statistics.txt')).length+' 份 · 成功拟合 '+done+' 张'
   if(!cancelled&&records.some(r=>r.title||r.review))try{
    const summary=auditWorkbook(z,records)
    files['audit-overview.xlsx']=summary
    const button=el('button','下载整批核验清单 Excel',output)
    button.onclick=()=>download('整批核验清单.xlsx',summary)
    output.prepend(button)
    notes.unshift('整批报告核验概览及原文摘录见 audit-overview.xlsx，分享前请检查隐私。')
   }catch(e){notes.push('核验汇总未生成 · '+e.message);el('div',notes.at(-1),output)}
   save('index.txt',[status.textContent,...notes].join('\n\n'))
   save('execution.json',JSON.stringify({started:new Date(started).toISOString(),elapsedMs:Date.now()-started,cancelled,guide:distinct.length===1&&chosenJobs.every(j=>guides.get(j))?distinct[0].name:undefined,inputs:chosenJobs.map((j,k)=>({name:j.name,wordTemplate:records[k].wordTemplate||null,guide:guides.get(j)?.name||null,mode:j.mode?.value,weighting:j.useMean?j.weighting.value:undefined,meanColumns:j.useMean?j.comparison?.indices?.slice(1).map(i=>i+1):undefined,method:j.mode?.value==='通用数据'?j.method.value:undefined,rows:j.rows.length,sourceStart:j.start,layout:j.layout,outputs:Object.keys(files).filter(path=>path.startsWith(String(k+1).padStart(2,'0')+'/'))}))},null,2))
   let bytes
   if(!cancelled&&stamp===planStamp(run))try{
    const snapshot=deskSnapshot(true,chosenJobs)
    snapshot.name=chosenJobs[0].name.slice(0,80)
    snapshot.groups[0].forEach(j=>delete j.report)
    const copy=z.strToU8(JSON.stringify(validateDesk(snapshot)))
    if(copy.length>10e6)throw Error('恢复数据超过 10 MB')
    bytes=z.zipSync({'resume.labdesk':copy,...files},{level:1})
    el('div',bytes.length<=30e6?'结果 ZIP 包含所选表格与修改记录，拖回此处即可继续分析。分享前请检查隐私。':'结果包超过 30 MB，解压后拖入 resume.labdesk 即可继续分析。',output)
   }catch(e){el('div','结果包无法直接恢复 · '+e.message,output)}
   bytes??=z.zipSync(files,{level:1})
   run.resultBytes=bytes
   const dl=el('button','下载结果 ZIP',output)
   dl.dataset.zip='true'
   dl.onclick=()=>download('实验分析结果.zip',bytes)
   panel.scrollIntoView({block:'nearest'})
   return bytes
  }catch(e){if(options?.direct)throw e;status.textContent='批量处理失败 · '+e.message}
  finally{lockedPickers.forEach(p=>p.disabled=false);run.disabled=false;stop.hidden=true;refreshDesk()}
 }
 $('conversation').scrollTop=$('conversation').scrollHeight
}

async function mergeStudyDoc(z,parts,draft){
 const out=Object.create(null),base=z.unzipSync(draft)
 const parse=bytes=>{
  if(!bytes)throw Error('模板缺少必要文件')
  const doc=new DOMParser().parseFromString(z.strFromU8(bytes),'application/xml')
  if(doc.doctype||doc.querySelector('parsererror'))throw Error('模板 XML 无效')
  return doc
 }
 const save=(key,doc)=>out[key]=z.strToU8(new XMLSerializer().serializeToString(doc))
 for(const file of parts){
  if(/vbaProject|embeddings|activeX|^__proto__|^constructor/i.test(file.name)||out[file.name])throw Error('模板含嵌入对象或重复项目')
  out[file.name]=new Uint8Array(await file.arrayBuffer())
 }
 const path='word/document.xml',rels='word/_rels/document.xml.rels',types='[Content_Types].xml'
 const target=parse(out[path]),src=parse(base[path]),ct=parse(out[types])
 const w=src.documentElement.namespaceURI
 const body=target.getElementsByTagNameNS(w,'body')[0]
 if(!body)throw Error('需要标准 DOCX 模板')
 const marks=[...body.getElementsByTagNameNS(w,'p')].filter(p=>p.textContent.trim()==='{{分析结果}}')
 if(marks.length>1)throw Error('仅允许一个分析结果标记')
 const anchor=marks[0]||[...body.children].find(e=>e.localName==='sectPr')
 const parent=anchor?.parentNode||body
 const links=parse(out[rels]||base[rels])
 if(!out[rels])links.documentElement.replaceChildren()
 const id='rLab'+crypto.getRandomValues(new Uint32Array(1))[0]
 const rel=links.importNode(parse(base[rels]).documentElement.firstElementChild,true)
 rel.setAttribute('Id',id);rel.setAttribute('Target','media/'+id+'.png')
 links.documentElement.append(rel)
 out['word/media/'+id+'.png']=base['word/media/fit.png']
 if(![...ct.documentElement.children].some(t=>t.getAttribute('Extension')==='png')){
  const png=ct.createElementNS(ct.documentElement.namespaceURI,'Default')
  png.setAttribute('Extension','png');png.setAttribute('ContentType','image/png')
  ct.documentElement.prepend(png)
 }
 const blip=src.getElementsByTagNameNS('*','blip')[0]
 blip.setAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','r:embed',id)
 const ids=new Set([...target.getElementsByTagNameNS('*','docPr')].map(e=>e.getAttribute('id')))
 let num=1
 while(ids.has(String(num)))num++
 src.getElementsByTagNameNS('*','docPr')[0].setAttribute('id',String(num))
 for(const node of src.getElementsByTagNameNS(w,'body')[0].children)parent.insertBefore(target.importNode(node,true),anchor||null)
 marks[0]?.remove()
 save(path,target);save(rels,links);save(types,ct)
 return z.zipSync(out,{level:1})
}

let activeJobs=[]
function studyInsight(s,action){
 const points=s.i===6?coolingPoints(s.data,s.ambient,s.start):s.data.map(([a,b])=>[s.i===3?a*a:a,s.i===1?b*b:b])
 const fit=regress(points,studyMethod(s),s.weights)
 if(action==='诊断'){
  const worst=fit.rows.reduce((k,row,j)=>Math.abs(row[3])>Math.abs(fit.rows[k][3])?j:k,0)
  const [x,y,p,d]=fit.rows[worst]
  const duplicates=points.length-new Set(points.map(r=>r.join(','))).size
  return ['完全重复的测量对 '+duplicates+' 组（可能为重复测量）',Math.abs(d)<1e-12?'各点残差均小于 10⁻¹²。':'最大绝对残差见源行 '+(s.start+worst)+'，拟合坐标 X = '+fmt(x)+'，Y = '+fmt(y)+'，预测 '+fmt(p)+'，残差 '+fmt(d)+'。','残差大不能单独判定测量错误，已保留所有测量。'].join('\n')
 }
 if(action==='比较'){
  const lines=['在 '+s.axes.join(' → ')+' 上比较等权模型，同一批数据，主图不变。']
  for(const type of ['线性','二次','指数','对数','幂律']){
   try{
    const m=regress(points,type)
    let cv='至少需要 6 组'
    if(points.length>=6){
     let error=0
     try{
      for(let k=0;k<3;k++){
       const train=regress(points.filter((_,j)=>j%3!==k),type)
       points.forEach(([x,y],j)=>{if(j%3===k)error+=(train.predict(x)-y)**2})
      }
      cv=Number.isFinite(error)?fmt(Math.sqrt(error/points.length)):'超出范围'
     }catch{cv='训练折数据不足'}
    }
    lines.push(type+' · RMSE '+fmt(m.rm)+' · 验证 RMSE '+cv)
   }catch(e){lines.push(type+' · '+e.message)}
  }
  lines.push('按行轮流分成三折，每次留一折验证。适用于独立测量，时间序列不宜据此选模型。')
  return lines.join('\n')
 }
 return s.axes.join(' → ')+'\n'+s.summary
}
const previousStudySubmit=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 const jobs=activeJobs.filter(j=>j.card.isConnected)
 if(!jobs.length||!q||q.includes('\n')||photo||abortModel)return previousStudySubmit(e)
 const number=q.match(/第\s*(\d+)\s*(张|个表|份)/)
 const named=jobs.filter(j=>q.toLowerCase().includes(j.name.toLowerCase()))
 const switchFile=number||named.length||/^(切换到|查看|分析)?(上一张|下一张)/.test(q)
 const requestFit=q.length<80&&!/比较|对比|不要|别用|不使用|还是|为什么|区别/.test(q)&&q.match(/^(?:请|帮我|用|改用|换成|做|第\s*\d+\s*张|\s)*(线性|二次|指数|对数|幂律)拟合(?:第\s*\d+\s*张)?[。！!]?$/)
 const action=requestFit?'结果':/诊断|异常点|残差最大|最大残差|哪.*行.*问题/.test(q)?'诊断':/比较.*拟合|对比.*模型|比较模型|拟合对比|哪种拟合/.test(q)?'比较':/^(查看结果|分析结果|拟合结果|查看公式|显示方程)|斜率是多少/.test(q)?'结果':''
 const plan=/处理计划|有哪些表|列出文件|怎么处理这些/.test(q)
 const statsRequest=/描述统计|各列统计|平均值|标准差|置信区间|计算不确定度|直方图|中位数/.test(q)
 const spectrumRequest=/查看幅频|截止频率是多少|显示增益表/.test(q)
 const inverse=q.match(/(?:吸光度|峰面积|响应值)\s*(?:为|是|=|：)?\s*([+-]?\d*\.?\d+)(?![.\deE])/)
 const weightRequest=/^(?:改用|用)?(逆方差加权|加权|等权)(?:线性)?拟合$/.exec(q)
 const useMean=/^(?:用|按)?(?:每行|逐行)?均值拟合$/.test(q)
 if(!weightRequest&&!useMean&&!switchFile&&!action&&!plan&&!statsRequest&&!spectrumRequest&&!inverse)return previousStudySubmit(e)
 e.preventDefault();$('question').value='';say(q,true)
 const list=()=>jobs.map((j,k)=>(k+1)+' · '+j.name+' · '+(j.run?'可绘图':'请检查列或进入专用工具')).join('\n')
 if(plan)return say(list()+'\n可以输入“分析第 2 张”“比较拟合”“诊断异常点”或“全部处理”。')
 const targets=jobs.filter(j=>spectrumRequest?j.spectrum:inverse?j.calibration:false)
 const current=targets.length===1?jobs.indexOf(targets[0]):jobs.indexOf(selectedStudy?.job)
 const j=named.length===1?named[0]:number?jobs[Number(number[1])-1]:switchFile?jobs[current+(/上一张/.test(q)?-1:1)]:jobs[current]||(jobs.length===1?jobs[0]:null)
 if(!j||named.length>1)return say('请选择表格编号，例如“分析第 1 张”。\n'+list())
 if(useMean){
  if(!j.comparison?.repeatCsv){
   j.compare?.open(4)
   return say('请先选择横轴及重复读数列，计算误差棒后点击「用每行均值拟合」。')
  }
  j.setMean(true)
 }
 if(weightRequest){
  if(!j.useMean||j.meanPending)return say('请先计算重复测量误差棒，再选择「用每行均值拟合」。')
  j.weighting.value=weightRequest[1]==='等权'?'equal':'precision';j.weighting.onchange()
 }
 if(requestFit){
  if(j.mode?.value!=='通用数据')return say('该表正在使用专用实验或单列统计。需要更换模型时，请先选择通用数据并核对横纵轴。')
  j.method.value=requestFit[1];j.method.onchange()
 }
 if(j.onlyStats||statsRequest){j.stats.show();j.card.scrollIntoView({block:'center'});return}
 if(inverse&&j.calibration){
  const [response,dilution]=j.out.querySelectorAll('input')
  response.value=inverse[1]
  dilution.value=q.match(/稀释\s*(\d+(?:\.\d+)?)\s*倍/)?.[1]||'1'
  response.oninput()
  try{return say(j.name+' · '+j.calibration())}catch(err){return say(err.message)}
 }
 if(spectrumRequest&&!j.spectrum)return say('请选择频率、输入幅值和输出幅值三列，并确认单位。')
 if(j.spectrum){j.card.scrollIntoView({block:'center'});return say(j.spectrum.summary)}
 if(!j.run)return say(j.name+' · '+j.out.textContent)
 try{
  if(selectedStudy?.job!==j||switchFile)j.run()
  if(/核验|检查报告/.test(q))return j.audit.onclick()
  const s=selectedStudy
  const reply=say(s.name+'\n'+studyInsight(s,action))
  const alternatives=action==='比较'&&j.mode.value==='通用数据'?fitChoices.filter(t=>t!==s.type).map(t=>'改用'+t+'拟合'):[]
  for(const label of [...alternatives,'比较拟合','诊断异常点','核验报告']){
   el('button',label,reply).onclick=()=>{
    if(!activeJobs.includes(j))return say('已切换文件批次，请从最新表格选择。')
    if($('question').value.trim())return say('请先发送或清空输入框中的内容。')
    $('question').value='第 '+(jobs.indexOf(j)+1)+' 张 '+label;form.requestSubmit()
   }
  }
 }catch(err){say(j.name+' · '+err.message)}
}


