const libraryApi=api
api=async function(path,x={}){
 if(!['list','organize','remove','recover','purge'].includes(path))return libraryApi(path,x)
 if(!await accountReady)throw Error('账号状态未确认')
 if(member)return accountCall(path,x)
 if(path==='list'){
  const result=await libraryApi(path,x)
  result.versions=result.versions.filter(v=>!!v.trashed===!!x.trash).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned))
  return result
 }
 const list=JSON.parse(localStorage.labList||'[]')
 if(x.id===-1&&path==='remove'){
  if(list.length>=20)throw Error('请先清理回收站')
  const auto=JSON.parse(localStorage['lab.auto'])
  const id=Date.now()
  if(list.some(v=>v.id===id))throw Error('请稍后重试')
  list.unshift({name:auto.name,id,stamp:auto.stamp,trashed:1})
  localStorage.setItem('lab.project.'+id,JSON.stringify(auto.state))
  try{localStorage.labList=JSON.stringify(list)}catch(e){localStorage.removeItem('lab.project.'+id);throw e}
  localStorage.removeItem('lab.auto')
  return {}
 }
 const v=list.find(t=>t.id===x.id)
 if(!v)throw Error('找不到该版本')
 if(path==='organize'&&!v.trashed&&x.name?.trim())Object.assign(v,{name:x.name.trim(),folder:x.folder.trim(),pinned:x.pinned})
 else if(path==='remove'&&!v.trashed)v.trashed=1
 else if(path==='recover'&&v.trashed)v.trashed=0
 else if(path==='purge'&&v.trashed)list.splice(list.indexOf(v),1)
 else throw Error('版本已变化，请重新打开')
 localStorage.labList=JSON.stringify(list)
 if(path==='purge')localStorage.removeItem('lab.project.'+v.id)
 return {}
}
const organizer=el('dialog','',document.body)
organizer.id='organizer'
organizer.innerHTML='<div class="orgHead"><strong>实验版本</strong><button aria-label="关闭">×</button></div><div class="orgHead"><input type="search" placeholder="搜索名称或分组" aria-label="搜索名称或分组"><select aria-label="筛选分组"></select><button id="orgBin">回收站</button></div><small id="orgNote" role="status"></small><div id="orgList"></div>'
organizer.querySelector('button').onclick=()=>organizer.close()
const orgQuery=organizer.querySelector('input'),orgFolder=organizer.querySelector('select')
let orgBinMode=false,orgRows=[],orgSeq=0
const manageVersions=el('button','管理版本',panes.projects)
removeVersion.before(manageVersions)
removeVersion.textContent='移入回收站'
removeVersion.onclick=async()=>{
 const id=Number($('versions').value)
 if(!id||!confirm('将所选版本移入回收站？可从「管理版本」恢复。'))return
 try{await api('remove',{id});await refresh()}catch(e){error(e)}
}
const orgEntry=el('button','管理实验',head)
$('recent').before(orgEntry)
const orgBulk=el('div','',organizer)
orgBulk.className='orgBulk'
$('orgList').before(orgBulk)
function orgSelection(filtered){
 orgBulk.replaceChildren()
 orgBulk.hidden=!filtered.length
 const label=el('label','',orgBulk)
 const all=el('input','',label);all.type='checkbox'
 label.append('全选当前列表')
 const count=el('span','',orgBulk)
 count.setAttribute('aria-live','polite')
 const boxes=new Map(),buttons=[]
 function update(){
  let n=0
  for(const box of boxes.values()){
   if(box.checked)n++
   box.closest('.orgRow').classList.toggle('orgSelected',box.checked)
  }
  count.textContent='已选 '+n+' / '+filtered.length
  all.indeterminate=n>0&&n<filtered.length
  all.checked=n>0&&n===filtered.length
  for(const b of buttons)b.disabled=!n
 }
 all.onchange=()=>{for(const box of boxes.values())box.checked=all.checked;update()}
 function action(text,path){
  const btn=el('button',text,orgBulk)
  buttons.push(btn)
  if(path==='purge')btn.className='orgDanger'
  btn.onclick=async()=>{
   const selected=filtered.filter(v=>boxes.get(v).checked)
   if(!selected.length||organizer.inert)return
   const message=path==='remove'?'移入回收站后可以恢复。':path==='purge'?'永久删除后无法恢复。':'将恢复到我的实验。'
   const names=selected.map(v=>'· '+v.name+'（'+(v.auto||v.id===-1?'自动快照':'v'+v.id)+'）')
   if(!confirm(text+' '+selected.length+' 个版本？'+message+'\n\n'+names.join('\n')))return
   const errors=[]
   let done=0,notice=''
   const prevent=e=>e.preventDefault()
   organizer.addEventListener('cancel',prevent)
   organizer.inert=true
   try{
    const current=(await api('list',{trash:orgBinMode})).versions
    for(const v of selected){
     count.textContent='处理中 '+(done+errors.length+1)+' / '+selected.length
     try{
      if(!current.some(w=>w.id===v.id&&w.stamp===v.stamp&&w.name===v.name))throw Error('版本已更新，请重新选择')
      if(v.id===-1&&!member){
       const auto=JSON.parse(localStorage['lab.auto']||'null')
       if(!auto||'自动恢复 · '+auto.name!==v.name||Date.parse(auto.stamp)!==new Date(v.stamp).getTime())throw Error('自动快照已更新，请重新选择')
      }
      await api(path,{id:v.id})
      done++
     }catch(e){errors.push(v.name+' · '+e.message)}
    }
    notice=text+'成功 '+done+' 项'+(errors.length?'，失败 '+errors.length+' 项。'+errors.join('；'):'')
   }catch(e){notice='未执行批量操作 · '+e.message}
   finally{
    try{await refresh();await orgLoad()}
    catch(e){notice+=' · 列表刷新失败，请重新打开。'+e.message}
    organizer.inert=false
    organizer.removeEventListener('cancel',prevent)
    $('orgNote').textContent=notice+'。'+$('orgNote').textContent
    organizer.scrollTop=0
   }
  }
 }
 if(orgBinMode){action('批量恢复','recover');action('永久删除所选','purge')}
 else action('移入回收站','remove')
 update()
 return (v,title)=>{
  const wrap=document.createElement('label')
  title.before(wrap)
  const box=el('input','',wrap)
  box.type='checkbox';box.onchange=update
  box.setAttribute('aria-label','选择 '+v.name+' · v'+v.id)
  boxes.set(v,box);wrap.append(title)
 }
}
function orgDraw(){
 const list=$('orgList')
 list.replaceChildren()
 const filtered=orgRows.filter(v=>(!orgFolder.value||v.folder===orgFolder.value)&&(v.name+' '+(v.folder||'')).toLowerCase().includes(orgQuery.value.trim().toLowerCase()))
 $('orgNote').textContent=(member?'账号云端':'此浏览器')+' · '+filtered.length+' 个版本 · 回收站仍占用容量，手动记录和回收站共 20 个名额'
 const attachPick=orgSelection(filtered)
 if(!filtered.length)el('p','没有匹配记录',list)
 for(const v of filtered){
  const item=el('div','',list);item.className='orgRow'
  const title=el('strong',(v.pinned?'★ ':'')+v.name,item)
  attachPick(v,title)
  el('small',(v.folder||'未分组')+' · v'+v.id+' · '+new Date(v.stamp).toLocaleString(),item)
  const controls=el('div','',item)
  const act=(label,path,extra={})=>{
   const b=el('button',label,controls)
   b.onclick=async()=>{
    if(path==='purge'&&!confirm('永久删除「'+v.name+'」？无法在应用内恢复。'))return
    if(path==='remove'&&!confirm('将「'+v.name+'」移入回收站？'))return
    b.disabled=true
    try{
     await api(path,{id:v.id,...(typeof extra==='function'?extra():extra)})
     await refresh();await orgLoad()
    }catch(e){$('orgNote').textContent=e.message;b.disabled=false}
   }
  }
  if(orgBinMode){act('恢复','recover');act('永久删除','purge');continue}
  el('button','打开',controls).onclick=async()=>{
   await refresh()
   $('versions').value=String(v.id)
   if(!$('versions').value)return orgLoad()
   organizer.close();$('reopen').click()
  }
  if(v.id!==-1&&!v.auto){
   act(v.pinned?'取消置顶':'置顶','organize',{name:v.name,folder:v.folder||'',pinned:!v.pinned})
   const edit=el('button','重命名与分组',controls)
   edit.onclick=()=>{
    edit.remove()
    const name=el('input','',item),folder=el('input','',item)
    name.value=v.name;name.maxLength=80;name.setAttribute('aria-label','版本名')
    folder.value=v.folder||'';folder.maxLength=32;folder.placeholder='分组，如大学物理';folder.setAttribute('aria-label','分组')
    title.parentElement.after(name,folder)
    act('保存修改','organize',()=>{
     if(!name.value.trim())throw Error('版本名称不能为空')
     return {name:name.value.trim(),folder:folder.value.trim(),pinned:!!v.pinned}
    })
    name.focus()
   }
  }
  act('移入回收站','remove')
 }
}
async function orgLoad(){
 const seq=++orgSeq
 orgRows=[]
 orgBulk.replaceChildren();orgBulk.hidden=true
 organizer.querySelector('.orgHead strong').textContent=orgBinMode?'回收站':'我的实验'
 $('orgBin').textContent=orgBinMode?'返回版本':'回收站'
 $('orgList').replaceChildren();$('orgNote').textContent='读取中…'
 try{
  const result=await api('list',{trash:orgBinMode})
  if(seq!==orgSeq)return
  orgRows=result.versions
  const old=orgFolder.value
  orgFolder.replaceChildren(new Option('全部分组',''))
  for(const f of new Set(orgRows.map(v=>v.folder).filter(Boolean)))orgFolder.add(new Option(f,f))
  if(orgRows.some(v=>v.folder===old))orgFolder.value=old
  orgDraw()
 }catch(e){$('orgNote').textContent=e.message}
}
$('orgBin').onclick=()=>{orgBinMode=!orgBinMode;orgQuery.value='';orgFolder.value='';return orgLoad()}
orgQuery.oninput=orgFolder.onchange=orgDraw
manageVersions.onclick=orgEntry.onclick=openVersions.onclick=()=>{
 orgBinMode=false;orgQuery.value='';orgFolder.value=''
 organizer.showModal();return orgLoad()
}
el('style',`
#organizer{width:min(590px,94vw);max-height:82dvh;box-sizing:border-box;padding:20px;border:1px solid var(--edge);border-radius:18px;background:var(--base);color:var(--ink)}
#organizer::backdrop{background:#1116}
#organizer .orgHead,#organizer .orgRow>div{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#organizer .orgHead{justify-content:space-between;margin-bottom:12px}
#organizer input,#organizer select{width:auto;max-width:100%;min-width:0;padding:9px;flex:1}
#organizer .orgRow{padding:15px 0;border-bottom:1px solid var(--edge);overflow-wrap:anywhere}
#organizer small{display:block;color:var(--muted);margin:7px 0}
#organizer button{font-size:13px;padding:7px 10px;border:1px solid var(--edge);border-radius:8px}
#organizer .orgBulk:not([hidden]){display:flex;align-items:center;flex-wrap:wrap;gap:8px;position:sticky;top:-20px;background:var(--base);padding:12px 0;border-bottom:1px solid var(--edge);z-index:2;font-size:13px}
#organizer .orgBulk span{margin-right:auto;color:var(--muted)}
#organizer label{display:flex;align-items:center;gap:9px;cursor:pointer;min-height:30px}
#organizer input[type=checkbox]{flex:none;width:18px;height:18px;padding:0;margin:0;cursor:pointer;appearance:auto;accent-color:#30659a}
#organizer .orgRow{padding:10px 8px}
#organizer .orgSelected{background:var(--tint);border-radius:9px}
#organizer .orgDanger{color:#c04039}
#organizer .orgBulk button:disabled{opacity:.46;cursor:default}
#organizer[inert]{cursor:progress}
`,document.head)
