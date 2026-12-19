const assert=require('assert/strict')
const origin='https://120.46.44.118'
async function call(action,x={},cookie=''){
 const res=await fetch((process.env.TEST_BASE||'http://127.0.0.1:8721')+'/account/'+action,{method:'POST',headers:{origin,'content-type':'application/json',cookie},body:JSON.stringify(x)})
 return {...await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]}
}
async function test(){
 const password=crypto.randomUUID(),newpass=crypto.randomUUID()
 const user=async()=>call('register',{email:crypto.randomUUID()+'@example.invalid',password})
 const a=await user(),b=await user()
 const req=(u,k,x={})=>call(k,{...x,uid:u.user.id},u.cookie)
 const id=(await req(a,'save',{name:'study',state:{data:'demo'}})).id
 assert(id)
 assert.equal((await req(b,'list')).versions.length,0)
 assert((await req(b,'load',{id})).error)
 await req(b,'remove',{id})
 assert.equal((await req(a,'load',{id})).data,'demo')
 await req(a,'password',{password,next:newpass})
 assert(!(await req(a,'me')).user)
 assert((await call('login',{email:a.user.email,password})).error)
 const again=await call('login',{email:a.user.email,password:newpass})
 assert.equal((await req(again,'load',{id})).data,'demo')
 assert.equal((await req(again,'sessions')).active,1);assert.equal((await req(again,'archive')).versions.length,1);await req(again,'revoke');await req(b,'close',{email:b.user.email,password});assert(!(await req(b,'me')).user);await req(again,'logout')
 assert(!(await req(again,'me')).user)
 console.log('PASS accounts, isolation, logout, password reset and reload')
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
