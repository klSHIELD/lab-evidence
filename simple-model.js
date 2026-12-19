;(()=>{
 if(!secure||!settings)return
 const panel=slots[1][1],url=$('url'),model=$('model'),key=$('secret')
 setup.hidden=true
 panel.insertBefore(settings,forget);settings.open=true
 settings.querySelector('summary').hidden=true
 settings.querySelector('small').hidden=true
 const service=el('select','',settings),names=el('select','',settings)
 service.ariaLabel='服务商';names.ariaLabel='选择模型'
 service.add(new Option('DeepSeek','ds'));service.add(new Option('自定义兼容接口','other'))
 const endpoint='https://api.deepseek.com/chat/completions'
 for(const id of ['deepseek-flash','deepseek-v4-pro'])names.add(new Option(id,id))
 const adv=el('details','',settings);el('summary','高级配置',adv)
 const field=(parent,label,node)=>{const wrap=el('label',label,parent);wrap.className='modelField';wrap.append(node);return wrap}
 const options=el('div','',settings);settings.prepend(options)
 field(options,'服务商',service)
 const choice=field(options,'模型',names)
 field(options,'API Key',key)
 const consent=el('label','',options)
 const remember=el('input','',consent)
 remember.type='checkbox';remember.id='rememberModel';remember.disabled=true
 consent.append(' 在此浏览器记住密钥和模型')
 const note=el('small','',options)
 const engine=$('engine')
 const hint='仅限私人设备。勾选后点「使用此模型」保存，不随实验同步。'
 const unavailable='此浏览器暂时无法记住密钥，本次仍可使用。'
 let owner,dirty=false,selected=false
 for(const field of [service,names,url,model,key,remember,$('price')]){
  for(const event of ['input','change'])field.addEventListener(event,()=>{dirty=true})
 }
 url.addEventListener('input',()=>{key.value='';note.textContent='接口已修改，请为新地址填写密钥。'})
 el('p','自备密钥仅在主动勾选后加密保存在这个浏览器，解密所需的凭据也在本机。共享设备请勿勾选。退出账号后记录仍保留，可在模型与费用中清除。',privacy)
 field(adv,'接口地址',url)
 field(adv,'模型名称',model)
 field(adv,'单次预算预占（元）',$('price'))
 $('price').value||='1'
 $('ask').hidden=true
 for(const id of ['share','shareDraft'])adv.append($(id).closest('label'))
 adv.append($('cost'))
 const actions=el('div','',settings)
 const refresh=()=>{
  const ds=service.value==='ds'
  choice.hidden=!ds;adv.open=!ds
  url.readOnly=model.readOnly=ds
  if(ds){url.value=endpoint;model.value=names.value}
  note.textContent=hint
 }
 service.value=!url.value||url.value===endpoint?'ds':'other'
 if([...names.options].some(o=>o.value===model.value))names.value=model.value
 if(url.value&&model.value&&model.value!==names.value)service.value='other'
 service.onchange=()=>{key.value='';refresh()}
 names.onchange=refresh;refresh()
 const validate=()=>{
  if(service.value==='ds')refresh()
  const dest=new URL(url.value)
  if(dest.protocol!=='https:'||dest.username||dest.password||dest.search||dest.hash||!key.value.trim()||!model.value.trim())throw Error('请检查 HTTPS 地址、模型名称和密钥。')
  return dest
 }
 const test=el('button','测试连接',actions)
 test.onclick=async()=>{
  try{
   const dest=validate()
   if(!dest.pathname.endsWith('/chat/completions'))throw Error('此地址不支持模型列表检测。')
   dest.pathname=dest.pathname.replace(/chat\/completions$/,'models')
   if(!confirm('向 '+dest.origin+' 发送密钥查询模型列表，不发送实验资料。'))return
   test.disabled=true;note.textContent='正在检查…'
   const res=await fetch(dest,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+key.value.trim()}})
   if(!res.ok)throw Error('HTTP '+res.status+' · 请检查密钥或服务地址。')
   const list=(await res.json()).data
   note.textContent=list?.some(item=>item.id===model.value)?'已连接，模型在列表中。尚未测试生成。':'已连接，列表中未找到此模型，请核对名称。'
  }catch(e){note.textContent=e.message}finally{test.disabled=false}
 }

 const apply=el('button','使用此模型',actions)
 forget.textContent='清除本机密钥'
 const encode=value=>new TextEncoder().encode(value)
 // The local wrapping key stays in IndexedDB. No secrets go into project snapshots.
 function vault(op,value){
  return new Promise((resolve,reject)=>{
   const request=indexedDB.open('lab-models',1)
   request.onupgradeneeded=()=>request.result.createObjectStore('credentials')
   request.onerror=request.onblocked=()=>reject(Error('无法打开本机存储'))
   request.onsuccess=()=>{
    const db=request.result
    try{
     const tx=db.transaction('credentials',op==='get'?'readonly':'readwrite')
     const store=tx.objectStore('credentials')
     const result=op==='put'?store.put(value,owner):store[op](owner)
     tx.oncomplete=()=>resolve(result.result)
     tx.onabort=()=>reject(tx.error)
    }catch(e){reject(e)}finally{db.close()}
   }
  })
 }
 async function saveLocal(){
  const config={service:service.value,url:url.value.trim(),model:model.value.trim(),price:$('price').value,key:key.value.trim()}
  const wrapping=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encode(owner)},wrapping,encode(JSON.stringify(config)))
  await vault('put',{wrapping,iv,cipher})
 }
 const modeKey=()=> 'lab.modelMode.'+owner
 engine.addEventListener('change',()=>{
  selected=true
  if(owner)try{localStorage.setItem(modeKey(),engine.selectedIndex===1?'custom':'other')}catch{}
 })
 const ready=accountReady.then(async ok=>{
  if(!ok||!crypto.subtle||!window.indexedDB)throw Error()
  const identity=member?JSON.stringify([member.id,member.email]):'guest'
  const hash=await crypto.subtle.digest('SHA-256',encode(identity))
  owner=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
  const record=await vault('get')
  remember.disabled=false
  if(!record)return
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData:encode(owner)},record.wrapping,record.cipher)
  const config=JSON.parse(new TextDecoder().decode(bytes))
  if(dirty||key.value)return
  service.value=config.service
  if(service.value==='ds')names.value=config.model
  url.value=config.url;model.value=config.model;$('price').value=config.price
  refresh()
  if(!service.value||url.value!==config.url||model.value!==config.model)throw Error()
  key.value=config.key;remember.checked=true
  note.textContent='已从此浏览器恢复。共享设备使用后请清除本机密钥。'
  if(!selected&&localStorage.getItem(modeKey())==='custom'){
   engine.selectedIndex=1;engine.dispatchEvent(new Event('change'))
  }
 }).catch(()=>{note.textContent=unavailable}).finally(()=>{settings.dataset.modelReady='yes'})
 const busy=value=>{for(const b of [apply,forget,test,key,model,names,url,service,$('price')])b.disabled=value}
 remember.onchange=()=>{note.textContent=remember.checked?'点「使用此模型」后记住。仅建议在私人设备启用。':'点「使用此模型」后移除本机记录，仅本页有效。'}


 apply.onclick=async()=>{
  try{validate()}catch(e){note.textContent=e.message;return}
  await ready
  if(remember.checked||(!remember.disabled&&owner)){
   busy(true)
   try{
    if(remember.checked)await saveLocal()
    else await vault('delete')
   }catch{note.textContent='未能更新本机存储。请检查浏览器网站数据权限。';return}
   finally{busy(false)}
  }
  note.textContent=remember.checked?'已保存，下次用同一浏览器和账号打开时自动恢复。':'仅在本页使用。'
  engine.selectedIndex=1;engine.dispatchEvent(new Event('change'));prefs.close();$('question').focus()
 }
 forget.onclick=async()=>{
  dirty=true;busy(true)
  key.value='';historyAI=[];remember.checked=false
  if(engine.selectedIndex===1){engine.selectedIndex=0;engine.dispatchEvent(new Event('change'))}
  try{
   await ready
   if(!owner)throw Error()
   await vault('delete')
   localStorage.removeItem(modeKey())
   note.textContent='本机当前账号的密钥已清除。'
  }catch{note.textContent='本页已清除，无法确认本机存储已删除。请检查浏览器权限。'}
  finally{busy(false)}
 }
 setup.onclick=()=>selectSetting(1)
})()
