async function api(path,x={}){
 const prefix='lab.project.'
 if(path==='list')return {spent:Number(localStorage.labSpend||0),versions:[...(localStorage['lab.auto']?[{id:-1,name:'自动恢复 · '+JSON.parse(localStorage['lab.auto']).name,stamp:JSON.parse(localStorage['lab.auto']).stamp}]:[]),...JSON.parse(localStorage.labList||'[]')]}
 if(path==='load')return x.id===-1?JSON.parse(localStorage['lab.auto']).state:JSON.parse(localStorage.getItem(prefix+x.id))
 if(path==='save'){
 const id=Date.now(),list=JSON.parse(localStorage.labList||'[]')
 if(x.auto){
  localStorage['lab.auto']=JSON.stringify({stamp:new Date().toISOString(),name:x.name,state:x.state})
  return {id:-1}
 }
 if(list.length>=20)throw Error('手动版本已满，请先导出并删除不需要的版本')
 list.unshift({id,name:x.name,stamp:new Date().toISOString()})
 localStorage.setItem(prefix+id,JSON.stringify(x.state))
 try{localStorage.labList=JSON.stringify(list)}catch(e){localStorage.removeItem(prefix+id);throw e}
 for(const old of list.slice(20))localStorage.removeItem(prefix+old.id)
 return {id}
 }
 if(path==='ocr')throw Error('网页版请使用视觉模型或手动录入。')
 if(path!=='ai'||location.protocol!=='https:')throw Error('在线模型需要 HTTPS')
 const url=new URL(x.url)
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('请核对模型地址')
 x.model=x.model.trim()
 if(url.origin==='https://api.deepseek.com'&&/^(ds|deepseek)$/i.test(x.model))throw Error('DeepSeek 不接受该简称。请在在线模型第二栏填入 deepseek-flash，再发送。未请求服务商')
 const cost=Number(x.price),spent=Number(localStorage.labSpend||0)
 if(!Number.isFinite(cost)||cost<0.01||spent+cost>70)throw Error('已超过浏览器预算或单次金额无效')
 localStorage.labSpend=String(spent+cost)
 /*AI*/
}

