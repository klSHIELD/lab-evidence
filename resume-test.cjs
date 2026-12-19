const fs=require('fs'),http=require('http'),path=require('path'),{spawn}=require('child_process')
const test=async()=>{
 const check=(v,t)=>{if(!v)throw Error(t+' '+$('conversation').textContent.slice(-150))}
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 try{
  await accountReady
  window.confirm=()=>true
  if(!sessionStorage.resumeCheck){
   await accept([new File(['伸长量(cm),力(N)\n1,1\n2,2\n3,3\n4,4\n5,5.8\n6,6\n7,7\n8,8'],'弹簧恢复.csv')])
   check(document.body.classList.contains('inStudio'),'analysis')
   await wait(3500)
   const s=await api('load',{id:Number($('versions').options[0].value)})
   check(s.fileDesk.groups[0][0].rows.length===8&&!s.fileDesk.archives.some(Boolean),'automatic table only')
   sessionStorage.resumeCheck='yes';location.reload();return
  }
  await refresh()
  await wait(120)
  const recent=document.querySelector('#recent button:not([hidden])')
  check(recent?.textContent.includes('弹簧恢复'),'recent after reload')
  if(!member){
   const trash=recent.parentElement.querySelector('.recentTrash')
   check(trash&&getComputedStyle(trash).opacity==='0','hidden trash')
   trash.focus()
   check(getComputedStyle(trash).opacity==='1','visible on focus')
   window.confirm=()=>false;trash.click();await wait(50)
   check(!(await api('list',{trash:true})).versions.length,'cancel')
   window.confirm=()=>true;trash.click();await wait(150)
   const item=(await api('list',{trash:true})).versions[0]
   check(item?.name.includes('弹簧恢复')&&document.querySelector('.trashTip'),'trash snapshot')
   await api('recover',{id:item.id});await refresh();await wait(100)
  }
  document.querySelector('#recent button:not([hidden])').click()
  await wait(300)
  check(document.body.classList.contains('inStudio')&&$('studio').innerText.includes('100.95')&&activeJobs[0].rows.length===8,'automatic reopen')
  await wait(400)
  check(document.querySelector('.autoBrief')?.innerText.includes('对斜率影响最大'),'auto rank '+document.querySelector('.autoBrief')?.innerText)
  const svg=document.querySelector('.studioPlot svg')
  const w=svg.viewBox.baseVal.width
  document.querySelectorAll('.plotTools button')[1].click()
  check(svg.viewBox.baseVal.width<w,'zoom')
  document.querySelector('.autoBrief button:last-child').click()
  check(document.querySelector('.trialInsight')?.innerText.includes('%'),'relative change')
  document.querySelector('.trialShelf:has(small) button').click()
  check(document.querySelector('.trialShelf:has(small)').innerText.includes('1/6'),'save scenario')
  await saveVersion(false)
  check((await api('load',{id:Number($('versions').lastElementChild.value)})).fileDesk.groups[0][0].rows.length===8,'manual')
  const legacy=await api('save',{name:'旧记录',auto:false,state:{data:'',messages:[{text:'旧对话'}]}})
  await refresh();$('versions').value=legacy.id;$('reopen').click();await wait(200)
  check($('conversation').textContent.includes('没有保存测量表')&&!activeJobs.length,'legacy')
  await accept([new File(['伸长量,力\n1,1\n2,2\n3,3\n4,4'],'弹簧.csv')])
  const form=document.querySelector('.unitPrompt')
  check(form,'unit prompt')
  const selectors=form.querySelectorAll('select')
  selectors[0].value='cm';selectors[1].value='N';form.onchange();form.nextElementSibling.click()
  await wait(400)
  check(document.querySelector('.mainResult')?.innerText.includes('100 N/m'),'unit conversion')
  await fetch('/done',{method:'POST',body:'PASS units > trash > zoom > trial > import > autosave > reload > recent > workspace > manual > legacy'})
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






