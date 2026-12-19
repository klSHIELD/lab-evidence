const deskActions=el('div','',deskPane)
deskActions.className='deskActions'
$('deskSearch').before(deskActions)
const projectTitle=el('input','',deskActions)
projectTitle.placeholder='项目名称';projectTitle.maxLength=80;projectTitle.setAttribute('aria-label','项目名称')
const saveDesk=el('button','保存当前工作区',deskActions)
const exportDesk=el('button','下载工作区副本',deskActions)
const loadDesk=el('button','导入工作区',deskActions)
const openVersions=el('button','历史版本',deskActions)
const deskNotice=el('p','',deskActions)
deskNotice.setAttribute('role','status')
deskPane.lastElementChild.textContent='默认保存表格、源行和参数。勾选后，保存或下载时会额外包含本批已支持的原文件和最近一次结果 ZIP。重新生成结果后请再次保存附件。'
const archiveLabel=el('label','',deskActions)
const archiveFiles=el('input','',archiveLabel)
archiveFiles.type='checkbox'
archiveLabel.append(' 连同原始附件和结果 ZIP 保存')
archiveLabel.title='包含表格、文档、图片和解压后的文件。可能包含个人信息。'
const deskFile=el('input','',deskActions)
deskFile.type='file';deskFile.accept='.labdesk';deskFile.hidden=true
loadDesk.onclick=()=>deskFile.click()
openVersions.onclick=()=>openPanel('projects')
const styleIds=['sgPreset','sgColor','sgWidth','sgRadius','sgHollow','sgGrid','sgFormula']
function readDeskField(input){return input.type==='checkbox'?input.checked:input.value}
function applyDeskField(input,value){
 if(!input||value==null)return
 if(input.type==='checkbox')input.checked=value===true
 else if(input.tagName==='SELECT'){
  if([...input.options].some(o=>o.value===value))input.value=value
 }else if(typeof value==='string')input.value=value.slice(0,128)
}
function deskSnapshot(all,selected){
 const groups=selected?[{jobs:selected}]:deskGroups.filter(g=>g.run.isConnected&&(all||g.persist)).reverse()
 if(!groups.length)return null
 return {format:'labdesk-1',name:projectTitle.value.trim()||$('name').value,style:styleIds.map(id=>readDeskField($(id))),archives:groups.map(g=>g.archive||null),groups:groups.map(g=>g.jobs.map(j=>({
  gridBook:j.gridBook,name:j.name,cols:j.cols,rows:j.rows,start:j.start,header:j.header,title:j.title,edits:j.edits,layout:j.layout,
  x:j.x?.selectedIndex,y:j.y?.selectedIndex,mode:j.mode?.value,weighting:j.weighting?.value,useMean:!!j.useMean,meanPending:!!j.meanPending,fitType:j.method?.value,report:j.report?.selectedOptions[0]?.text,
  comparison:j.compare?{method:j.compare.method.selectedIndex,target:j.compare.target.selectedIndex,selected:j.compare.checks.map(c=>c.checked),computed:!!j.comparison}:null,
  stats:[...j.stats.box.querySelectorAll('input,select')].map(readDeskField),
  params:j.onlyStats?[]:[...j.out.querySelectorAll('input,select')].filter(c=>c!==j.report).map(readDeskField)
 })))}
}
function validateDesk(d){
 const invalid=()=>{throw Error('副本格式错误或超过 100 张表、100 万个单元格的恢复上限')}
 if(d?.format!=='labdesk-1'||!Array.isArray(d.groups)||!d.groups.length||!Array.isArray(d.style)||typeof d.name!=='string')invalid()
 let n=0,cells=0
 if(d.archives!=null){
  if(!Array.isArray(d.archives)||d.archives.length!==d.groups.length)invalid()
  for(const a of d.archives)if(a!==null){
   if(!Array.isArray(a.files)||a.files.length>30)invalid()
   for(const f of a.files){
    if(typeof f.name!=='string'||! /\.(xlsx|csv|tsv|dat|json|md|txt|docx|pdf|png|jpe?g|webp)$/i.test(f.name)||/[\x00-\x1f\u202e]/.test(f.name))invalid()
    validatePayload(f.data,14000000)
   }
   if(a.result)validatePayload(a.result,30000000)
  }
 }
 for(const group of d.groups){
  if(!Array.isArray(group)||!group.length)invalid()
  for(const j of group){
   if(++n>100||!Array.isArray(j?.cols)||!j.cols.length||j.cols.length>100||!Array.isArray(j.rows)||!j.rows.length||j.rows.length>5000||!Number.isInteger(j.start)||j.start<1||j.start>5001||typeof j.name!=='string'||typeof j.header!=='boolean'||!Array.isArray(j.params)||!Array.isArray(j.stats))invalid()
   cells+=j.rows.length*j.cols.length
   if(cells>1e6||![j.cols,...j.rows].every(row=>Array.isArray(row)&&row.length<=j.cols.length&&row.every(c=>typeof c==='string')))invalid()
   if(j.cols.length>1&&![j.x,j.y].every(k=>Number.isInteger(k)&&k>=0&&k<j.cols.length))invalid()
   if(j.gridBook!==undefined&&!gridBookValid(j.gridBook,j))invalid()
   if(j.edits!==undefined&&!validEdits(j))invalid()
   const ranges=j.layout?.ranges
   if(ranges!==undefined&&(!Array.isArray(ranges)||ranges.length!==j.rows.length||!ranges.every((r,i)=>Array.isArray(r)&&r.length===2&&r.every(Number.isInteger)&&r[0]>=1&&r[1]>=r[0]&&r[1]<=30000&&(!i||r[0]===ranges[i-1][1]+1))))invalid()
  }
 }
 return d
}
function restoreTables(d,persist){
 validateDesk(d)
 const oldSay=say
 try{
  say=previousSay
  styleIds.forEach((id,k)=>applyDeskField($(id),d.style[k]))
  for(const [index,group] of d.groups.entries()){
   const archive=d.archives?.[index]
   const originals=archive?.files.map(f=>new File([unpackPayload(f.data)],f.name))||[]
   const templates=originals.filter(f=>/\.docx$/i.test(f.name))
   const reports=originals.filter(f=>/\.(md|txt|docx|pdf)$/i.test(f.name)&&!isGuideName(f.name)&&!templateName(f.name))
   const jobs=[]
   for(const entry of group){
    studyTable(entry.name,entry.header?[entry.cols,...entry.rows]:entry.rows,reports.filter(f=>f.name!==entry.name),jobs,entry.start-Number(entry.header),entry.header)
    const j=jobs.at(-1)
    j.gridBook=entry.gridBook
    j.edits=(entry.edits||[]).slice()
    j.layout=entry.layout
    showLineRanges(j)
    j.cleanRefresh()
    if(j.compare&&entry.comparison){
     const {method,selected,computed}=entry.comparison
     if([0,1,2,3,4,5,6].includes(method)&&Array.isArray(selected)&&selected.length===j.cols.length){
      if(method>=3)j.compare.target.selectedIndex=entry.comparison.target
      j.compare.method.selectedIndex=method
      j.compare.checks.forEach((c,i)=>c.checked=selected[i]===true)
      j.compare.reset()
      if(computed===true)j.compare.run.onclick()
     }
    }
    if(!j.onlyStats){
     j.x.selectedIndex=entry.x;j.y.selectedIndex=entry.y
     applyDeskField(j.method,entry.fitType);applyDeskField(j.mode,entry.mode);j.mode.onchange()
     if(entry.useMean===true)applyDeskField(j.weighting,entry.weighting)
     if(entry.useMean===true)j.setMean(true,entry.meanPending===true)
     if(j.report)j.report.selectedIndex=Math.max(0,[...j.report.options].findIndex(o=>o.text===entry.report))
     if(j.report)j.reportChoice=j.reports[j.report.selectedIndex-1]||null
     j.title=typeof entry.title==='string'?entry.title.slice(0,45):''
     const params=[...j.out.querySelectorAll('input,select')].filter(c=>c!==j.report)
     params.forEach((c,k)=>applyDeskField(c,entry.params[k]))
     for(const c of params){c.onchange?.();c.oninput?.()}
    }
    const controls=[...j.stats.box.querySelectorAll('input,select')]
    controls.forEach((c,k)=>applyDeskField(c,entry.stats[k]))
    if(j.onlyStats)j.stats.show()
   }
   batchPanel(jobs,templates,originals)
   if(archive?.guide!=null){
    applyDeskField(latestBatch.guide,archive.guide)
    if(Array.isArray(archive.choices))jobs.forEach((j,k)=>applyDeskField(j.guideChoice,archive.choices[k]))
    latestBatch.guide.onchange?.()
   }
   latestBatch.originals=originals
   if(archive?.result)latestBatch.resultBytes=unpackPayload(archive.result)
   if(archive){
    applyDeskField(latestBatch.template,archive.template)
    if(Array.isArray(archive.templateChoices))jobs.forEach((j,k)=>applyDeskField(j.templateChoice,archive.templateChoices[k]))
    latestBatch.template.onchange?.()
   }
   registerDesk(jobs,latestBatch)
   deskGroups[0].persist=persist
   if(persist)deskGroups[0].archive=archive
  }
 }finally{say=oldSay}
 projectTitle.value=d.name.slice(0,80)
 deskOpen.click()
 deskNotice.textContent='已恢复表格和参数。请核对报告、模板与单位。'+(d.archives?.some(Boolean)?'可在批次下查看已保存的附件。':'如需核验，请重新添加报告。')
}
const stateBeforeTables=state
state=function(){
 const snapshot=stateBeforeTables()
 const desk=deskSnapshot(false)
 if(desk)snapshot.fileDesk=desk
 return snapshot
}
const restoreBeforeTables=restore
restore=function(s){
 if(s.fileDesk)validateDesk(s.fileDesk)
 projectTitle.value='';deskNotice.textContent='';archiveFiles.checked=false
 restoreBeforeTables(s)
 if(s.fileDesk)restoreTables(s.fileDesk,true)
}
const reopenDesk=$('reopen').onclick
$('reopen').onclick=async e=>{
 const previous=deskGroups[0]
 const loaded=await reopenDesk(e)
 if(deskGroups.length&&deskGroups[0]!==previous)deskOpen.click()
 return loaded
}
const openBeforeTables=deskOpen.onclick
deskTab.onclick=deskOpen.onclick=()=>{
 if(!projectTitle.value)projectTitle.value=$('name').value==='伏安法测电阻'&&deskGroups.length?deskGroups[0].jobs[0].name.slice(0,80):$('name').value
 openBeforeTables()
}
saveDesk.onclick=async()=>{
 if(!await accountReady)return deskNotice.textContent='无法确认账号，请先下载副本。'
 const snapshot=deskSnapshot(true)
 if(!snapshot)return deskNotice.textContent='请先导入数据表。'
 const groups=deskGroups.slice(),prior=groups.map(g=>[g.persist,g.archive])
 const include=archiveFiles.checked
 try{
  validateDesk(snapshot)
  if(!confirm('将当前全部数据表及项目内容保存到'+(member?'本账号云端':'此浏览器')+'？'+(include?'包含原始资料及结果 ZIP，请确认有权保存这些文件。':'本版本不包含原始附件或 ZIP。')+'这些批次后续随项目自动保存。'))return
  saveDesk.disabled=true
  const archives=include?await packAttachments(groups,3500000):[]
  if(groups.length!==deskGroups.length||groups.some((g,i)=>g!==deskGroups[i]))throw Error('工作区已变化，请重试')
  groups.forEach((g,i)=>{g.persist=true;g.archive=archives[i]})
  $('name').value=snapshot.name.slice(0,80)
  if(new Blob([JSON.stringify(state())]).size>3500000)throw Error('项目超过 3.5 MB，请下载工作区副本')
  await saveVersion()
  deskNotice.textContent='已保存到'+(member?'本账号云端':'此浏览器')+'。通过「历史版本」重新打开。'
 }catch(e){
  groups.forEach((g,i)=>{[g.persist,g.archive]=prior[i]})
  deskNotice.textContent='保存失败 · '+e.message+'。请下载工作区副本。'
 }finally{saveDesk.disabled=false}
}
exportDesk.onclick=async()=>{
 try{
  const desk=deskSnapshot(true)
  if(!desk)throw Error('请先添加数据')
  desk.archives=archiveFiles.checked?await packAttachments(deskGroups.filter(g=>g.run.isConnected).reverse(),30000000):undefined
  const copy=JSON.stringify(validateDesk(desk))
  if(new Blob([copy]).size>30000000)throw Error('副本超过 30 MB，请分批保存')
  download('实验工作区.labdesk',copy)
  deskNotice.textContent='已生成本地副本，包含表格原值'+(desk.archives?'和附件':'')+'，请妥善保管。'
 }catch(e){deskNotice.textContent=e.message}
}
async function importDesk(file){
 if(file.size>30000000)throw Error('副本超过 30 MB')
 const data=validateDesk(JSON.parse(await file.text()))
 if(deskGroups.length&&!confirm('追加副本中的表格并采用其绘图设置？'))return
 restoreTables(data,false)
}
deskFile.onchange=async()=>{
 try{if(deskFile.files[0])await importDesk(deskFile.files[0])}catch(e){deskNotice.textContent='无法导入 · '+e.message}
 finally{deskFile.value=''}
}
const priorDeskAccept=accept
accept=async files=>{
 for(const f of files.filter(f=>/\.labdesk$/i.test(f.name)))try{await importDesk(f)}catch(e){say('无法导入副本 · '+e.message)}
 return priorDeskAccept(files.filter(f=>!/\.labdesk$/i.test(f.name)))
}
$('upload').accept+=',.labdesk'
document.addEventListener('change',e=>{
 if(deskGroups.some(g=>(g.persist||resumeToggle.checked)&&g.jobs.some(j=>j.card.contains(e.target)||graphEditor.contains(e.target))))$('data').dispatchEvent(new Event('labready'))
})
function validatePayload(data,limit){
 if(typeof data!=='string'||data.length>limit||data.length%4||/[^A-Za-z0-9+/=]/.test(data)||data.slice(0,-2).includes('=')||/=([^=])$/.test(data))throw Error('附件编码无效或过大')
}
function unpackPayload(text){
 return Uint8Array.from(atob(text),c=>c.charCodeAt(0))
}
function packPayload(bytes){
 const parts=[]
 for(let i=0;i<bytes.length;i+=24576)parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
 return parts.join('')
}
async function packAttachments(groups,limit){
 let total=0
 const output=[]
 for(const {run} of groups){
  if(run.disabled)throw Error('请先等待批量处理结束')
  const files=run.originals||[],zip=run.resultBytes
  total+=files.reduce((s,f)=>s+4*Math.ceil(f.size/3),0)+4*Math.ceil((zip?.length||0)/3)
  if(total>limit)throw Error('附件超过容量，请取消勾选或分批导出')
  const archive={files:[],template:run.template.value,templateChoices:run.jobs.map(j=>j.templateChoice?.value??''),guide:run.guide.value,choices:run.jobs.map(j=>j.guideChoice?.value??''),result:zip?packPayload(zip):null}
  for(const f of files)archive.files.push({name:f.name,data:packPayload(new Uint8Array(await f.arrayBuffer()))})
  output.push(archive)
 }
 return output
}

// Session snapshots include only structured measurements. Attachments remain opt-in.
const resumePolicy=el('label','',slots[2][1])
const resumeToggle=el('input','',resumePolicy)
resumeToggle.type='checkbox'
resumeToggle.id='resumeTables'
resumePolicy.append(' 自动保存测量表和分析参数（不自动附带原始文件）')
const resumeKey=()=> 'lab.resumeTables.'+(member?'user.'+member.id:'local')
const resumePreference=()=>localStorage.getItem(resumeKey())
accountReady.then(()=>{resumeToggle.checked=resumePreference()==='yes'||(!member&&resumePreference()===null)})
resumeToggle.onchange=()=>{
 localStorage.setItem(resumeKey(),resumeToggle.checked?'yes':'no')
 if(resumeToggle.checked&&latestBatch?.isConnected)markWorkspace(latestBatch)
}
async function markWorkspace(batch){
 if(!await accountReady||batch!==latestBatch||!batch?.isConnected)return
 const group=deskGroups.find(g=>g.run===batch)
 if(!group?.jobs.length)return
 if(member&&resumePreference()===null){
  const ok=confirm('要让「最近实验」能直接恢复工作区吗？\n允许后，会把测量表、源行和分析参数随自动快照保存到当前账号云端，不附带原始文件。仅用于你有权上传的数据。\n取消则不自动保存新表。可在设置 → 数据管理更改。')
  localStorage.setItem(resumeKey(),ok?'yes':'no')
  resumeToggle.checked=ok
 }
 if(resumePreference()==='no'&&!group.persist){
  $('message').textContent='当前表未存档'
  return
 }
 if(!member&&resumePreference()===null)resumeToggle.checked=true
 if(!$('name').value.trim()||$('name').value==='新实验')$('name').value=group.jobs[0].name.slice(0,80)
 $('data').dispatchEvent(new Event('labready'))
}
function workspaceState(auto){
 const data=state()
 const pending=deskGroups.filter(g=>g.run.isConnected&&!g.persist)
 if(!pending.length)return data
 if(auto&&!resumeToggle.checked)return data
 if(!auto&&member&&!resumeToggle.checked&&!confirm('将当前工作区的测量表与参数一起保存到账号云端？不包含新附件。'))return null
 const desk=deskSnapshot(true)
 validateDesk(desk)
 data.fileDesk=desk
 data.fileDesk.name=$('name').value.trim()
 if(new Blob([JSON.stringify(data)]).size>3500000)throw Error('工作区超过 3.5 MB，请在文件中下载工作区副本')
 return data
}
const workspaceSave=saveVersion
saveVersion=async function(auto=false){
 if(!await accountReady)throw Error('无法确认存储位置，请先下载副本')
 return workspaceSave(auto)
}
