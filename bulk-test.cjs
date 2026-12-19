const fs=require('fs'),http=require('http'),path=require('path'),{spawn}=require('child_process')
const test=async()=>{
 const check=(v,t)=>{if(!v)throw Error(t+' '+$('conversation').textContent.slice(-150))}
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 try{
  await accountReady
  window.confirm=()=>true
  for(const name of ['保留','测试一','测试二','测试三']){
   await api('save',{name,auto:name==='测试三',state:{data:'abc'}})
   await wait(15)
  }
  await manageVersions.onclick()
  const first=()=>orgBulk.querySelector('button'),all=()=>orgBulk.querySelector('input')
  const row=()=>$('orgList').querySelector('input')
  const total=()=>document.querySelectorAll('.orgSelected').length
  check(first().disabled,'disabled')
  row().click();check(all().indeterminate&&total()===1,'single')
  orgQuery.value='测试';orgQuery.oninput()
  check(total()===0,'reset')
  all().click();check(total()===3,'filter')
  let prompt=''
  window.confirm=x=>{prompt=x;return false}
  await first().onclick();check(total()===3&&!prompt.includes('保留'),'cancel')
  window.confirm=()=>true
  await first().onclick()
  check((await api('list')).versions.length===1,'remove '+$('orgNote').innerText)
  await $('orgBin').onclick()
  check(total()===0,'reset bin')
  all().click();check(total()===3,'bin all')
  await first().onclick()
  check((await api('list')).versions.length===4,'recover')
  await $('orgBin').onclick()
  orgQuery.value='测试';orgQuery.oninput();all().click();await first().onclick()
  await $('orgBin').onclick();all().click()
  window.confirm=()=>false;await orgBulk.querySelector('.orgDanger').onclick()
  check(total()===3,'purge cancel')
  window.confirm=()=>true;await orgBulk.querySelector('.orgDanger').onclick()
  check(!(await api('list',{trash:true})).versions.length&&(await api('list')).versions[0].name==='保留','purge')
  await fetch('/done',{method:'POST',body:'PASS filtered multi-select, snapshot, cancel, restore, purge'})
 }catch(e){await fetch('/done',{method:'POST',body:String(e.stack||e)})}
}
const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'labplus-'))
let child
const server=http.createServer(async(req,res)=>{
 const n=req.url.slice(1)
 if(n.startsWith('stage-')){console.log(n);return res.end('ok')}
 if(n==='done'||n==='doc'){
 const chunks=[];for await(const c of req)chunks.push(c)
 const b=Buffer.concat(chunks);res.end('ok')
 if(n==='doc')fs.writeFileSync('test-output.docx',b)
 else{console.log(b.toString());child.kill();process.exit(b.toString().startsWith('PASS')?0:1)}
 return
 }
 if(n==='fixture')return res.end(fs.readFileSync('lab-test.pdf'))
 if(n==='class-demo')return res.end(fs.readFileSync('teacher-demo/教师批量核验.zip'))
 if(n==='teacher-demo')return res.end(fs.readFileSync('teacher-demo/弹簧实验.zip'))
 if(n==='workbook')return res.end(fs.readFileSync('workbook-demo.xlsx'))
 if(process.env.MODEL_UI_TEST&&n==='app.js'){
  res.setHeader('Content-Type','text/javascript')
  return res.end(fs.readFileSync('public-lab/app.js','utf8').replace("path!=='ai'||location.protocol!=='https:'","path!=='ai'||!x||x.key!=='test-only'").replace(/const cloudAuth=.*/,'const cloudAuth=true').replace(/const secure=.*/,'const secure=true').replace('async function accountCall(action,x={},signal){',"async function accountCall(action,x={},signal){if(action==='me')return {user:{id:1}};if(action==='save'){const id=x.auto?-1:Date.now();localStorage['mock'+id]=JSON.stringify(x.state);const v=JSON.parse(localStorage.mockList||'[]').filter(o=>o.id!==id);localStorage.mockList=JSON.stringify([{id,name:x.name,stamp:Date.now()},...v]);return {id}}if(action==='list')return {spent:0,versions:JSON.parse(localStorage.mockList||'[]')};if(action==='load')return JSON.parse(localStorage['mock'+x.id]);"))
 }
 if(!n&&process.env.JOURNEY_WIDTH){
  res.setHeader('Content-Type','text/html;charset=utf-8')
  return res.end('<iframe style="border:0" width="'+Number(process.env.JOURNEY_WIDTH)+'" height="844" src="/journey"></iframe>')
 }
 if(!n||n==='journey'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(fs.readFileSync('public-lab/index.html','utf8').replace('</html>','<script>('+(process.env.JOURNEY_WIDTH?journey:test).toString()+')()</script></html>'))}
 if(!/^(lib\/)?[\w.-]+$/.test(n)||!fs.existsSync('public-lab/'+n)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',n.endsWith('.js')?'text/javascript':n.endsWith('.css')?'text/css':'application/octet-stream')
 fs.createReadStream('public-lab/'+n).pipe(res)
}).listen(0,'127.0.0.1',()=>{
 child=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless','--disable-gpu','--no-first-run','--window-size=1366,850','--user-data-dir='+dir,'http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,stdio:'ignore'})
 setTimeout(()=>{console.error('Browser test timed out');child.kill();process.exit(2)},50000)
})






