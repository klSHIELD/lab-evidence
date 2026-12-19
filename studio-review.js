const lastChecks=new WeakMap()
const studioDrafts=new WeakMap()
function studioReview(host,chart,batch,go,lockedFile){
 const {study,job,stamp}=chart
 const root=el('div','',host);root.className='studioReview'
 const draft=lockedFile?{file:lockedFile,chosen:true,text:''}:studioDrafts.get(job)||{text:'',file:null}
 if(!lockedFile)studioDrafts.set(job,draft)
 const bar=el('div','',root);bar.className='studioHead'
 const source=el('select','',bar);source.ariaLabel='核验报告来源'
 source.add(new Option('粘贴报告正文',''))
 const files=[...job.reports]
 if(draft.file&&!files.includes(draft.file))files.push(draft.file)
 for(const [i,f] of files.entries())source.add(new Option(f.name,String(i)))
 const local=el('input','',root);local.type='file';local.accept='.docx,.pdf,.txt,.md';local.hidden=true
 if(!lockedFile)el('button','选择报告',bar).onclick=()=>local.click()
 else source.disabled=true
 const run=el('button','核验正文',bar)
 const editor=el('textarea','',root)
 editor.placeholder='粘贴要核对的实验结果，或选择一份 Word、PDF、TXT、Markdown 报告'
 editor.ariaLabel='待核验正文'
 const status=el('div','',root);status.setAttribute('role','status')
 const output=el('div','',root)
 let version=0
 function valid(){return root.isConnected&&batch===latestBatch&&stamp===planStamp(batch)}
 function invalidate(){if(!lockedFile)lastChecks.delete(job);version++;output.replaceChildren();status.textContent='正文已变化，请重新核验。';run.disabled=false}
 editor.oninput=()=>{draft.text=editor.value;invalidate()}
 async function inspect(){
  const id=++version
  output.replaceChildren()
  const body=editor.value,file=draft.file
  if(!body.trim()||body.length>200000){status.textContent='请输入 1 至 20 万字的正文。';return}
  status.textContent='正在核对计算结果和指导书…';run.disabled=true
  try{
   const guide=await job.getGuide?.()
   if(id!==version)return
   if(!valid())throw Error('分析条件已变化，请重新分析。')
   const title=file?.name||'粘贴正文',review={},edits=[]
   const text=auditStudy(study,title,body,true,guide,edits,file,review)
   if(!lockedFile)lastChecks.set(job,{stamp,review})
   const {findings,basis}=review
   const count=key=>findings.filter(f=>f.group===key).length
   status.textContent=findings.length?'已检查 '+findings.length+' 项 · 冲突 '+count('error')+' · 待补 '+count('missing')+' · 人工复核 '+count('review')+' · 仅覆盖可识别内容':'未识别到可核验的指标，请写明指标名称、数值和单位。'
   const actions=el('div','',output);actions.className='studioHead'
   el('button','导出核验记录',actions).onclick=()=>download('核验记录.txt',text)
   el('button','下载清单 Excel',actions).onclick=async()=>{
    try{const z=await scriptLoad('index.js','fflate');if(valid()&&id===version)download('核验清单.xlsx',auditWorkbook(z,[{id:'01',name:study.name,title,review}]))}
    catch(e){status.textContent=e.message}
   }
   const split=el('div','',output);split.className='studioSplit'
   const paper=el('div','',split);paper.className='studioPaper'
   const evidence=el('div','',split);evidence.className='studioEvidence'
   const list=el('select','',evidence);list.ariaLabel='选择核验条目'
   const detail=el('div','',evidence)
   const labels=new Map(auditGroups),marks=new Map(),byLine=new Map()
   findings.forEach((f,i)=>{
    list.add(new Option((i+1)+' · '+labels.get(f.group)+' · '+(f.key||f.text.slice(0,24)),String(i)))
    if(!f.line)return
    if(!byLine.has(f.line))byLine.set(f.line,[])
    byLine.get(f.line).push(f)
   })
   function focus(f,scroll){
    if(!valid()){invalidate();status.textContent='数据已变化，请重新分析。';return}
    for(const [item,mark] of marks)mark.setAttribute('aria-pressed',String(item===f))
    list.selectedIndex=findings.indexOf(f)
    detail.replaceChildren()
    if(f){
     el('strong',labels.get(f.group),detail)
     el('p',f.text,detail)
     if(f.formula&&Number.isFinite(f.expected)){
      el('small','本次计算 · '+f.formula,detail)
      el('b',fmt(f.expected)+' '+f.target,detail)
     }
     const mark=marks.get(f)
     if(mark&&scroll)paper.scrollTop=Math.max(0,mark.offsetTop-paper.clientHeight/3)
    }
    el('small','计算依据',detail)
    el('div',basis.join('\n'),detail)
    el('button','查看参与计算的测量值',detail).onclick=()=>go('数据表')
   }
   const raw=body.split(/\r?\n/)
   let start=0
   for(const [line,items] of [...byLine].sort((a,b)=>a[0]-b[0])){
    if(line<1||line>raw.length)continue
    if(start<line-1)paper.append(document.createTextNode(raw.slice(start,line-1).join('\n')+'\n'))
    const row=raw[line-1]
    let pos=0
    for(const f of items){
     const k=f.offset
     if(k==null||k<pos||!f.quote||row.slice(k,k+f.quote.length)!==f.quote)continue
     paper.append(document.createTextNode(row.slice(pos,k)))
     const mark=el('button',f.quote,paper);mark.dataset.kind=f.group;mark.onclick=()=>focus(f,false)
     marks.set(f,mark);pos=k+f.quote.length
    }
    paper.append(document.createTextNode(row.slice(pos)))
    for(const f of items.filter(f=>!marks.has(f))){
     const mark=el('button',labels.get(f.group),paper);mark.dataset.kind=f.group;mark.onclick=()=>focus(f,false);marks.set(f,mark)
    }
    paper.append(document.createTextNode('\n'));start=line
   }
   paper.append(document.createTextNode(raw.slice(start).join('\n')))
   list.hidden=!findings.length
   list.onchange=()=>focus(findings[list.selectedIndex],true)
   focus(findings.find(f=>f.line===chart.reviewFocus?.[0]&&f.offset===chart.reviewFocus?.[1])||findings.find(f=>f.group==='error')||findings[0],true)
   delete chart.reviewFocus
   if(edits.length)revisionPanel(output,study,title,body,guide,edits,file)
  }catch(e){status.textContent='核验暂停 · '+e.message}
  finally{if(id===version)run.disabled=false}
 }
 run.onclick=inspect
 source.onchange=async()=>{
  if(!lockedFile)lastChecks.delete(job)
  const id=++version
  output.replaceChildren()
  const file=source.value===''?null:files[+source.value]
  draft.file=file;draft.chosen=true
  editor.readOnly=!!file;editor.value=file?'':draft.text
  editor.hidden=!!file;run.disabled=false;status.textContent=''
  if(!file){if(editor.value.trim())await inspect();return}
  run.disabled=true;status.textContent='正在读取报告…'
  try{
   if(file.size>10e6)throw Error('请选择 10 MB 以内的文件。')
   const content=/\.(docx|pdf)$/i.test(file.name)?await readDocument(file):await file.text()
   if(id!==version)return
   editor.value=content;run.disabled=false;await inspect()
  }catch(e){if(id===version)status.textContent='读取失败 · '+e.message}
 }
 local.onchange=()=>{
  const f=local.files[0];if(!f)return
  if(!/\.(pdf|docx|md|txt)$/i.test(f.name)){status.textContent='请选择 Word、PDF、MD 或 TXT。';return}
  files.push(f);source.add(new Option(f.name,String(files.length-1)));source.selectedIndex=files.length;source.onchange()
 }
 source.selectedIndex=draft.chosen?files.indexOf(draft.file)+1:Math.max(0,job.report?.selectedIndex||0)
 source.onchange()
}
