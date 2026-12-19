const deskGroups=[]
const deskPane=panes.files=el('section','',$('content'))
deskPane.id='fileDesk';deskPane.hidden=true
const deskTab=buttons.files=el('button','文件',$('tabs'))
$('tabs').prepend(deskTab)
const deskOpen=el('button','实验文件',$('topbar'))
deskOpen.id='deskOpen';deskOpen.hidden=true
const closeDesk=[...$('tabs').children].find(b=>b.textContent==='×')
closeDesk.setAttribute('aria-label','收起工作区')
deskPane.innerHTML='<div class="deskTitle"><h2>实验文件</h2><button id="deskAdd">＋ 添加资料</button></div><p id="deskCount"></p><input type="search" id="deskSearch" placeholder="搜索文件名、工作表或列名" aria-label="搜索实验文件"><div id="deskFilters"></div><div id="deskCards"></div><small>此列表保留在本次页面中。刷新或切换项目之前，请下载所需结果。原文件请自行保留。</small>'
$('deskAdd').onclick=()=>$('upload').click()
let deskFilter='全部'
const deskStyle=el('style','',document.head)
deskStyle.textContent=`
#deskOpen{white-space:nowrap;font-size:13px;border:1px solid var(--edge);padding:6px 10px}
#topbar #experiment{min-width:0;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}
#fileDesk{padding:clamp(10px,2vw,24px);min-width:0;color:var(--ink)}
#fileDesk .deskTitle,#fileDesk .deskActions,#deskFilters{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
#fileDesk .deskTitle{justify-content:space-between}
#fileDesk h2,#fileDesk h3{margin:0;font-weight:600}
#fileDesk h3{font-size:15px;overflow-wrap:anywhere}
#fileDesk p,#fileDesk small{font-size:13px;line-height:1.6;color:var(--muted);white-space:pre-wrap;overflow-wrap:anywhere}
#fileDesk button{padding:7px 10px;font-size:13px;border-radius:8px;border:1px solid var(--edge)}
#fileDesk button[aria-pressed=true],#fileDesk .deskRun{color:var(--base);background:var(--ink)}
#deskSearch{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px}
#deskFilters{margin:12px 0 20px}
#fileDesk .deskItem{border:1px solid var(--edge);padding:14px;border-radius:14px;margin:10px 0 16px}
#fileDesk summary{cursor:pointer;font-size:13px;margin:12px 0}
#fileDesk .deskScroll{overflow:auto;max-height:250px}
#fileDesk table{width:100%;border-collapse:collapse;font-size:12px}
#fileDesk th,#fileDesk td{white-space:nowrap;padding:6px 10px;text-align:right;border-bottom:1px solid var(--edge)}
#fileDesk th{position:sticky;top:0;background:var(--base)}
#fileDesk .deskWarn{color:#a45920}
#fileDesk .deskProgress{white-space:pre-wrap;overflow-wrap:anywhere}
#conversation .answer{overflow-wrap:anywhere;min-width:0}
#conversation .answer input{max-width:100%;box-sizing:border-box}
#conversation .answer details{margin:8px 0}
#conversation .answer summary{cursor:pointer}
@media(max-width:700px){#topbar:has(#deskOpen:not([hidden])) #badge{display:none}#toolbar{flex-wrap:wrap}#deskOpen{font-size:12px}#fileDesk .deskItem{padding:10px}#fileDesk button{min-height:38px}}
`
function deskState(j){
 return j.onlyStats?(j.stats.report().includes('未计算')?'待检查':'统计'):j.spectrum?'频响':j.lastResult?'已拟合':j.run&&j.out.contains(j.audit)&&!j.audit.disabled?'待确认':j.mode?.value==='伏安法'?'伏安法':'待检查'
}
function deskJump(target){
 for(let p=target.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true
 if(matchMedia('(max-width: 960px)').matches)closeDesk.click()
 requestAnimationFrame(()=>target.scrollIntoView({block:'center',behavior:'smooth'}))
}
function deskPreview(j,box){
 const details=el('details','',box)
 el('summary','预览数据 · '+j.rows.length+' 行 × '+j.cols.length+' 列',details)
 details.ontoggle=()=>{
  if(!details.open||details.children.length>1)return
  const scroll=el('div','',details);scroll.className='deskScroll'
  const table=el('table','',scroll),head=el('tr','',table)
  for(const value of ['源行',...j.cols])el('th',value||'—',head)
  j.rows.slice(0,50).forEach((r,k)=>{
   const tr=el('tr','',table)
   el('td',String(j.start+k),tr)
   j.cols.forEach((_,i)=>el('td',r[i]||'—',tr))
  })
  if(j.rows.length>50)el('small','预览前 50 行，分析使用完整数据。',details)
 }
}
function refreshDesk(){
 const groups=deskGroups.filter(g=>g.run.isConnected)
 const jobs=groups.flatMap(g=>g.jobs)
 deskOpen.hidden=!jobs.length
 deskOpen.textContent='文件 · '+jobs.length
 if(deskPane.hidden)return
 const list=$('deskCards');list.replaceChildren()
 const query=$('deskSearch').value.trim().toLowerCase()
 const count=jobs.filter(j=>deskState(j)==='待检查').length
 $('deskCount').textContent=jobs.length+' 张数据表 · '+count+' 张待检查 · '+groups.length+' 个批次'
 let displayed=0
 for(const group of groups){
  const visible=group.jobs.filter(j=>[j.name,...j.cols].join(' ').toLowerCase().includes(query)&&(deskFilter==='全部'||deskFilter===deskState(j)))
  if(!visible.length)continue
  displayed+=visible.length
  const header=el('div','',list);header.className='deskTitle'
  el('strong','批次 '+group.number+' · 共 '+group.jobs.length+' 张',header)
  const action=el('button',group.run.disabled?'停止处理':'处理整批',header)
  if(!group.run.disabled)el('button','自定义计划',header).onclick=()=>{
   if(matchMedia('(max-width: 960px)').matches)closeDesk.click()
   return prepareLabPlan(group.run,'')
  }
  action.onclick=()=>group.run.disabled?group.run.stopBatch.click():group.run.click()
  if(group.run.batchStatus.textContent||group.run.disabled){
   const progress=el('p',group.run.batchStatus.textContent,list)
   progress.setAttribute('role','status')
   group.progress=progress
  }
  const dl=group.run.parentNode.querySelector('button[data-zip]')
  if(dl)el('button','下载 ZIP',header).onclick=()=>dl.click()
  else if(group.run.resultBytes)el('button','下载存档结果',header).onclick=()=>download('实验分析结果.zip',group.run.resultBytes)
  if(group.run.originals?.length){
   const attachments=el('details','',list)
   el('summary','原始资料 · '+group.run.originals.length+' 件',attachments)
   for(const f of group.run.originals){
    const link=el('button',f.name+' · '+Math.ceil(f.size/1024)+' KB',attachments)
    link.onclick=async()=>download(f.name.split(/[\\/]/).at(-1),new Uint8Array(await f.arrayBuffer()))
   }
  }
  for(const j of visible){
   const item=el('div','',list);item.className='deskItem'
   el('h3',j.name,item)
   const status=deskState(j)
   const detail=el('p',status+' · '+(j.mode?.value||'重复测量')+' · '+(j.x?[j.cols[j.x.value],j.useMean?(j.comparison?.label||"均值待确认"):j.cols[j.y.value]].join(' → '):j.cols[0]),item)
   if(status==='待检查'){detail.className='deskWarn';el('p',j.out.textContent.slice(0,180),item)}
   if(j.lastResult||j.spectrum)el('p',j.lastResult||j.spectrum.summary,item)
   deskPreview(j,item)
   const actions=el('div','',item);actions.className='deskActions'
   el('button','定位原表',actions).onclick=()=>deskJump(j.card)
   if(j.mode)el('button','复用方法',actions).onclick=()=>recipeDialog(j)
   el('button','检查与修正'+(j.edits.length?' · '+j.edits.length:''),actions).onclick=()=>j.cleanOpen()
   el('button','统计',actions).onclick=()=>{j.stats.show();deskJump(j.stats.box)}
   if(j.compare)el('button','多列对照',actions).onclick=()=>j.compare.open()
   if(j.spectrum||j.onlyStats)el('button','答辩练习',actions).onclick=()=>{launchPractice(j);deskJump($('conversation').lastElementChild)}
   if(j.run&&j.out.contains(j.audit)&&!j.audit.disabled){
    const plot=el('button',j.lastResult?'重绘':'确认绘图',actions);plot.className='deskRun'
    plot.onclick=()=>{try{j.run()}catch(e){el('p',e.message,item)}}
    el('button','核验',actions).onclick=async()=>{await j.audit.onclick();deskJump($('conversation').lastElementChild)}
   }
  }
 }
 if(!displayed)el('p',jobs.length?'没有匹配的表格，请尝试其他关键词。':'拖入 ZIP、Excel 或 CSV，数据表会出现在这里。',list)
}
function registerDesk(jobs,run){
 if(jobs.length&&$('name').value==='伏安法测电阻'&&!$('data').value.trim()&&!projectTitle.value.trim())$('name').value=jobs[0].name.slice(0,80)
 const group={jobs,run,number:deskGroups.length+1}
 deskGroups.unshift(group)
 group.observer=new MutationObserver(()=>{if(group.progress?.isConnected)group.progress.textContent=run.batchStatus.textContent})
 group.observer.observe(run.batchStatus,{childList:true})
 $('deskSearch').value=''
 $('deskFilters').firstElementChild.click()
 $('experiment').textContent=jobs.length===1?jobs[0].name:'本批实验 · '+jobs.length+' 张表'
}
for(const filter of ['全部','待检查','待确认','已拟合','统计','频响','伏安法']){
 const b=el('button',filter,$('deskFilters'))
 b.onclick=()=>{
  deskFilter=filter
  for(const button of $('deskFilters').children)button.setAttribute('aria-pressed',String(b===button))
  refreshDesk()
 }
}
$('deskSearch').oninput=refreshDesk
deskTab.onclick=deskOpen.onclick=()=>{
 openPanel('files');refreshDesk()
 $('experiment').textContent=selectedStudy?.name||'实验工作区'
}
const restoreDesk=restore
restore=function(s){
 for(const group of deskGroups)group.observer.disconnect()
 deskGroups.length=0;activeJobs=[];latestBatch=null
 $('deskSearch').value='';restoreDesk(s);refreshDesk()
}
$('welcome').querySelector('p').textContent='拖入实验压缩包、表格、图片或报告。确认数据后，计算、绘图并核对报告。'
$('experiment').textContent='新实验'
$('newChat').addEventListener('click',()=>{if(!hasStarted)$('experiment').textContent='新实验'})
const ideas=$('ideas').querySelectorAll('button')
for(const b of ideas)if(b.textContent.includes('分析数据'))b.querySelector('small').textContent='ZIP、Excel、CSV、JSON'
const intro=help.querySelectorAll('p')
if(intro.length>=3){
 intro[0].textContent='① 拖入 ZIP 或多张表格。打开顶部「文件」，可搜索工作表、预览源行，检查缺失数据。'
 intro[1].textContent='② 核实实验类型、列和单位。输入「分析第 2 张」「比较拟合」「诊断异常点」继续处理。'
 intro[2].textContent='③ 点击「处理整批」并确认计划。完成后下载 ZIP。Word 模板可单独一行写 {{分析结果}}。'
}
