function compareLabTables(prev,next){
 const settings=t=>[t.name,t.mode,t.cols[t.x],t.cols[t.y],t.fitType,t.useMean?'重复测量均值':'单列',t.start]
 const a=settings(prev),b=settings(next)
 const changes=['文件','实验模式','横轴','纵轴','拟合方法','测量处理','起始行'].map((key,i)=>[key,String(a[i]??'—'),String(b[i]??'—')])
 const rows=[]
 const aligned=prev.start===next.start&&prev.cols.length===next.cols.length&&prev.cols.every((c,i)=>c===next.cols[i])
 if(aligned)for(let i=0;i<Math.max(prev.rows.length,next.rows.length);i++){
  const left=prev.rows[i],right=next.rows[i]
  if(!left||!right){rows.push([i+next.start,left?'仅旧版':'仅当前','整行',left?.join(' / ')||'',right?.join(' / ')||'']);continue}
  for(let k=0;k<next.cols.length;k++)if(String(left[k]??'')!==String(right[k]??''))rows.push([i+next.start,'变更',next.cols[k]+' (列 '+(k+1)+')',String(left[k]??''),String(right[k]??'')])
 }
 return {changes,rows,aligned}
}
function versionDesk(host,chart,batch){
 const box=el('div','',host);box.className='versionDesk'
 const fresh=()=>box.isConnected&&batch.isConnected&&latestBatch===batch&&chart.stamp===planStamp(batch)
 const heading=el('div','',box);heading.className='studioHead'
 const button=(p,t,fn)=>{const b=el('button',t,p);b.type='button';b.onclick=fn;return b}
 const title=el('input','',heading);title.value=chart.name.slice(0,72);title.ariaLabel='版本名称';title.maxLength=80
 const save=button(heading,'保存本表版本',async()=>{
  if(!await accountReady||!fresh())return status.textContent='账户或实验状态变化，请刷新后重试。'
  if(!title.value.trim())return status.textContent='请填写版本名称。'
  if(!confirm('将当前测量表、选列和分析参数保存到'+(member?'当前账号云端':'此浏览器')+'，不含其他表、报告正文或附件。确认保存？'))return
  save.disabled=true
  try{
   const fileDesk=deskSnapshot(false,[chart.job])
   fileDesk.name=title.value.trim()
   validateDesk(fileDesk)
   const state={data:'',fileDesk}
   if(new Blob([JSON.stringify(state)]).size>3500000)throw Error('本表过大，请导出工作区副本。')
   const result=await api('save',{name:fileDesk.name,state,auto:false})
   await refresh()
   await reload(result.id)
   status.textContent='已保存独立版本 v'+result.id+'。原工作区保持不变。'
  }catch(e){status.textContent='保存或刷新未完成 · '+e.message}
  finally{save.disabled=false}
 })
 const status=el('p','',box);status.setAttribute('role','status')
 el('small','当前表 · '+chart.name+'。选择历史版本只读取对照，不替换当前实验。登录后可在另一台设备上刷新列表读取已保存版本。',box)
 const controls=el('div','',box);controls.className='studioHead'
 const versions=el('select','',controls);versions.ariaLabel='历史版本'
 button(controls,'刷新版本',()=>reload())
 const tables=el('select','',controls);tables.ariaLabel='对照表格'
 const output=el('div','',box)
 let request=0,previous=[],source
 async function reload(id){
  const n=++request
  output.replaceChildren();versions.replaceChildren();tables.replaceChildren();previous=[]
  try{
   const data=await api('list')
   if(!fresh()||n!==request)return
   versions.add(new Option('选择历史版本',''))
   for(const v of data.versions)versions.add(new Option(v.name+' · '+new Date(v.stamp).toLocaleString()+' · v'+v.id,v.id))
   status.textContent=(member?'云端':'此浏览器')+' · 共 '+data.versions.length+' 个存档。'
   if(id){versions.value=String(id);await versions.onchange()}
  }catch(e){if(n===request)status.textContent='未能刷新 · '+e.message}
 }
 versions.onchange=async()=>{
  const n=++request
  previous=[];tables.replaceChildren();output.replaceChildren()
  if(!versions.value)return
  status.textContent='正在读取选择的版本…'
  try{
   const data=await api('load',{id:Number(versions.value)})
   if(n!==request||!fresh())return
   if(!data?.fileDesk)throw Error('该存档未保存测量表。可用「保存本表版本」建立对照。')
   validateDesk(data.fileDesk)
   previous=data.fileDesk.groups.flat()
   source=versions.selectedOptions[0].text
   previous.forEach((t,k)=>tables.add(new Option((k+1)+' · '+t.name,k)))
   const hits=previous.filter(t=>t.name===chart.name)
   tables.selectedIndex=hits.length===1?previous.indexOf(hits[0]):previous.length===1?0:-1
   status.textContent=tables.selectedIndex<0?'请选择一张可比的历史表格。':'已读取历史表格。'
   if(tables.selectedIndex>=0)tables.onchange()
  }catch(e){if(n===request)status.textContent='对照未完成 · '+e.message}
 }
 tables.onchange=()=>{
  output.replaceChildren()
  if(!fresh()||tables.selectedIndex<0)return
  const old=previous[tables.selectedIndex],now=deskSnapshot(false,[chart.job]).groups[0][0]
  const {changes,rows,aligned}=compareLabTables(old,now)
  const headline=aligned?'按源行与列位置比较，发现 '+rows.length+' 处差异。插行或重新排序可能影响后续行的对应关系。':'表头、列顺序或起始行不同，未按行比较。请先核对变量及单位。'
  el('p',headline,output)
  const fields=[['参数','历史版本','当前版本'],...changes,['数据量',old.rows.length,now.rows.length]]
  const cells=[['源行','变化','列','历史读数','当前读数'],...rows]
  const metrics=[['模型','历史','当前']]
  if(aligned&&old.mode===now.mode&&old.x===now.x&&old.y===now.y&&!old.useMean&&!now.useMean&&chart.study.i!==6){
   try{
    const s=chart.study
    const data=old.rows.map(r=>[old.x,old.y].map((j,k)=>{
     if(!String(r[j]??'').trim()||!Number.isFinite(+r[j]))throw Error('缺失或非数值')
     return Number(r[j])*(k?s.sy:s.sx)
    }))
    const before=fitScenario({...s,data,type:old.fitType}),after=fitScenario(s)
    metrics.push(['R²',before.q==null?'—':fmt(before.q),after.q==null?'—':fmt(after.q)],['RMSE',fmt(before.rm),fmt(after.rm)])
    if(old.fitType==='线性'&&studyMethod(s)==='线性')metrics.push(['斜率',fmt(before.a),fmt(after.a)],['截距',fmt(before.b),fmt(after.b)])
   }catch{el('p','旧版读数无法按同一坐标复算。',output)}
  }
  if(metrics.length===1)el('p','参数、坐标或测量处理不可直接比较，仅列出记录差异。',output)
  const addGrid=matrix=>{
   const table=el('table','',output);table.className='contrastGrid'
   matrix.forEach((row,i)=>{const tr=el('tr','',table);row.forEach(v=>el(i?'td':'th',v,tr))})
  }
  addGrid(fields)
  if(metrics.length>1)addGrid(metrics)
  if(rows.length)addGrid(cells.slice(0,51))
  if(rows.length>50)el('small','页面只显示前 50 处差异。',output)
  button(output,'导出版本对照',async()=>{
   try{
    const z=await scriptLoad('index.js','fflate')
    if(!fresh()||!output.contains(eventTarget)||rows.length>50000)throw Error('请重新对照或缩小范围至 5 万处差异以内。')
    download('版本对照.xlsx',makeWorkbook(z,add=>{
     add('实验设置',[['历史版本',source],['对照说明',headline],...fields,...metrics],64)
     if(aligned)add('读数变化',cells,64)
    }))
   }catch(e){status.textContent=e.message}
  })
  const eventTarget=output.lastElementChild
 }
 reload()
}
