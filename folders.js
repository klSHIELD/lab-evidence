function parentLabPath(name){
 return name.slice(0,name.lastIndexOf('/')+1)
}
function folderFile(f,path){
 return new File([f],path,{type:f.type,lastModified:f.lastModified})
}
async function checkCopies(files){
 const seen=new Map(),names=new Map(),unique=[],duplicates=[]
 for(const f of files){
  const sizeKey=f.size
  const candidates=seen.get(sizeKey)||[]
  let matched
  if(candidates.length){
   const data=new Uint8Array(await f.arrayBuffer())
   for(const other of [...candidates].sort((a,b)=>Number(b.name===f.name)-Number(a.name===f.name))){
    const bytes=new Uint8Array(await other.arrayBuffer())
    if(data.every((v,i)=>v===bytes[i])){matched=other;break}
   }
  }
  if(matched)duplicates.push({file:f,original:matched})
  const prev=names.get(f.name)
  if(prev){
   if(matched!==prev)throw Error('同一路径存在不同文件，请重命名后导入 · '+f.name)
   continue
  }
  names.set(f.name,f);unique.push(f)
  candidates.push(f);seen.set(sizeKey,candidates)
 }
 return {unique,duplicates}
}
async function importGrouped(files,single=false,archive=''){
 if(!files.length)return
 const previous=latestBatch,log=$('conversation'),last=log.lastElementChild
 try{
  const {unique,duplicates}=await checkCopies(files)
  if(duplicates.length)say('发现相同内容 · 同路径副本只读一次，不同路径保留。\n'+duplicates.map(d=>d.file.name+' 与 '+d.original.name).join('\n'))
  await readBatch(unique,single)
  if(latestBatch!==previous&&latestBatch?.isConnected)presentImport(latestBatch,last,archive,unique)
  else if(archive){
   const nodes=[]
   for(let n=last?last.nextElementSibling:log.firstElementChild;n;n=n.nextElementSibling)nodes.push(n)
   const docs=unique.filter(f=>/\.(png|jpe?g|webp|pdf|docx|txt|md)$/i.test(f.name))
   const message=say('已解压 '+archive+'，共 '+unique.length+' 个文件，未读到可计算的表格。'+(docs.length?'请展开附件，选择一份图片或文档继续。':'请检查包里是否有 CSV 或 XLSX 数据表。'))
   const details=el('details','',message)
   el('summary','查看附件和读取说明',details)
   for(const node of nodes)details.append(node)
   details.open=docs.length>0&&docs.length<=3
  }
 }catch(e){say('导入暂停 · '+e.message)}
}
async function collectLabEntries(entries){
 let count=0,total=0
 const files=[]
 async function visit(entry,prefix,depth){
  if(++count>600||depth>12)throw Error('目录层级或项目太多，请选择更具体的实验目录。')
  if(!entry||entry.name.startsWith('.')||entry.name==='__MACOSX'||entry.name.startsWith('~$'))return
  const path=prefix+entry.name
  if(entry.isFile){
   const f=await new Promise((resolve,reject)=>entry.file(resolve,reject))
   total+=f.size
   if(total>100e6)throw Error('目录超过 100 MB，请缩小选择范围。')
   files.push(folderFile(f,path));return
  }
  if(!entry.isDirectory)return
  const reader=entry.createReader()
  while(true){
   const children=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject))
   if(!children.length)break
   for(const child of children)await visit(child,path+'/',depth+1)
  }
 }
 for(const item of entries)await visit(item,'',0)
 return files
}
async function folderReview(files){
 const supported=files.filter(f=>!/(^|\/)(\.|~\$|__MACOSX)/.test(f.name)&&/\.(csv|xlsx|json|zip|txt|md|dat|tsv|pdf|docx|jpeg|jpg|png|webp)$/i.test(f.name))
 if(!supported.length||files.length>600||files.reduce((s,f)=>s+f.size,0)>100e6)throw Error('请选择含受支持实验资料的目录，最多 600 项、100 MB。')
 const dialog=el('dialog','',document.body);dialog.className='cleanDialog'
 const title=el('div','',dialog)
 el('strong','选择要导入的资料',title)
 el('button','取消',title).onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 el('small','仅在浏览器内检查。已过滤隐藏或不支持的文件 '+(files.length-supported.length)+' 件。请取消选择无关资料。',dialog)
 const tools=el('div','',dialog)
 const all=el('button','全部选择',tools),none=el('button','全部取消',tools)
 const list=el('div','',dialog)
 list.style.cssText='display:block;max-height:42vh;overflow:auto;overflow-wrap:anywhere'
 const controls=supported.map(f=>{
  const label=el('label','',list)
  const b=el('input','',label);b.type='checkbox';b.style.width='auto'
  b.disabled=f.size>(/\.zip$/i.test(f.name)?30e6:10e6)
  b.checked=!b.disabled
  label.append(' '+f.name+' · '+Math.ceil(f.size/1024)+' KB'+(b.disabled?' · 超过单件限制':''))
  return b
 })
 const note=el('p','',dialog)
 const run=el('button','导入所选资料',dialog)
 function update(){
  const selected=supported.filter((f,i)=>controls[i].checked)
  const size=selected.reduce((s,f)=>s+f.size,0)
  note.textContent='已选 '+selected.length+' / 30 件 · '+(size/1e6).toFixed(2)+' / 30 MB'
  run.disabled=!selected.length||selected.length>30||size>30e6
  return selected
 }
 all.onclick=none.onclick=e=>{controls.forEach(c=>c.checked=!c.disabled&&e.target===all);update()}
 list.onchange=update;update()
 run.onclick=async()=>{
  const selected=update()
  if(run.disabled)return
  dialog.close();await accept(selected)
 }
 dialog.showModal()
 return {dialog,controls,run,update}
}
const folderChooser=el('input','',document.body)
folderChooser.type='file';folderChooser.multiple=true;folderChooser.hidden=true
folderChooser.setAttribute('webkitdirectory','')
const folderPick=el('button','导入文件夹',deskActions)
const folderQuick=el('button','文件夹',$('toolbar'));folderQuick.type='button'
$('attach').after(folderQuick)
folderQuick.onclick=folderPick.onclick=()=>folderChooser.click()
folderChooser.onchange=async()=>{
 try{await folderReview([...folderChooser.files].map(f=>folderFile(f,f.webkitRelativePath||f.name)))}catch(e){say(e.message)}
 finally{folderChooser.value=''}
}
document.addEventListener('drop',async e=>{
 const entries=Array.from(e.dataTransfer?.items||[],x=>x.webkitGetAsEntry?.()).filter(Boolean)
 if(!entries.some(t=>t.isDirectory))return
 e.preventDefault();e.stopImmediatePropagation()
 try{await folderReview(await collectLabEntries(entries))}catch(err){say('文件夹读取失败 · '+err.message)}
},true)
if(!('webkitdirectory' in folderChooser))folderPick.hidden=folderQuick.hidden=true
