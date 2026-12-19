
const cloudAuth=location.protocol==='https:'&&location.hostname==='120.46.44.118'
let member=null
async function accountCall(action,x={},signal){
 const r=await fetch('/account/'+action,{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({...x,uid:member?.id}),cache:'no-store'})
 if(!r.ok)throw Error(r.status===429?'操作过于频繁，请稍后再试':'账户服务暂不可用')
 const result=await r.json()
 if(result.error)throw Error(result.error)
 return result
}
const accountReady=cloudAuth?accountCall('me').then(r=>{member=r.user;return true}).catch(()=>false):Promise.resolve(true)

