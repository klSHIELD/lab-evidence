const fs=require('fs'),http=require('http'),path=require('path'),{spawn}=require('child_process')
const test=async()=>{
 const check=(v,t)=>{if(!v)throw Error(t+' '+$('conversation').textContent.slice(-150))}
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 try{
  await accountReady
  window.confirm=()=>true;window.prompt=(_,v)=>v
  const qa=s=>[...document.querySelectorAll('#gridLab '+s)]
  const q=s=>qa(s)[0]
  const button=n=>qa('button').find(e=>e.textContent===n)
  const field=(k,v)=>{const e=q('[data-field="'+k+'"]');e.value=v;e.onchange()}
  const jname='冷却.csv'
  if(!sessionStorage.didGrid){
   await accept([new File(['时间(s),材料A(℃),材料B(℃),材料C(℃),样品\n0,80,70,90,A\n1,78,67,89,B\n2,76,64,88,C\n3,74,61,87,D'],jname)])
   const raw=JSON.stringify(latestBatch.jobs[0].rows)
   $('question').value='打开多组工作区'
   await form.onsubmit({preventDefault(){}})
   check($('gridLab')?.open,'chat launch')
   check(qa('.mwPlot path').length===6,'3 series '+q('.mwPlot')?.innerText)
   field('method',1)
   check(q('.mwNumbers').innerText.includes('-3'),'slopes')
   field('test',1)
   check(q('pre').innerText.includes('Pearson'),'matrix')
   field('test',0)
   button('工作表').click()
   const addFormula=(n,s)=>{const inputs=qa('.mwView:not([hidden]) .mwRow:first-child input');inputs[0].value=n;inputs[1].value=s;button('新增计算列').click()}
   addFormula('均值','(B+C+D)/3')
   const cell=k=>q('[data-cell="'+k+'"]')
   check(cell('0:5').value==='80','formula '+q('.mwMsg').innerText)
   const a=cell('0:1');a.value='83';a.onchange()
   check(cell('0:5').value==='81'&&JSON.stringify(latestBatch.jobs[0].rows)===raw,'recalculate')
   button('撤销').click()
   check(cell('0:5').value==='80','undo')
   addFormula('无效','A/0')
   check(!cell('0:6')&&q('.mwMsg').textContent.includes('源行'),'invalid formula')
   button('科研绘图').click()
   field('title','冷却对比')
   await button('保存图表与结果').onclick()
   check(qa('.mwCard').length===1,'saved '+q('.mwMsg').textContent)
   button('科研绘图').click()
   field('type',2)
   field('title','分组柱状图')
   await button('保存图表与结果').onclick()
   check(qa('.mwCard').length===2,'second')
   const initial=member,old=accountCall
   member={id:1}
   accountCall=async (path,body)=>{check(!body.study.includes('80,70'),'privacy');return {answer:JSON.stringify({x:0,ys:[1,3],type:'散点',method:'线性',test:-1})}}
   await button('AI 推荐方案').onclick()
   check(q('.mwReason').innerText.includes('AI 推荐')&&qa('.mwNumbers tr').length===3,'AI plan '+q('.mwReason').innerText)
   accountCall=async()=>({answer:'{"x":0,"ys":[99],"method":"无","type":"散点","test":-1}'})
   await button('AI 推荐方案').onclick()
   check(q('.mwReason').innerText.includes('未应用')&&qa('.mwNumbers tr').length===3,'reject')
   member=initial;accountCall=old
   sessionStorage.didGrid=$('versions').options[0].value
   location.reload();return
  }
  await refresh();$('versions').value=sessionStorage.didGrid;await $('reopen').onclick()
  await wait(250)
  const switchBtn=document.querySelector('.studioTabs .mwLaunch')
  check(switchBtn?.getBoundingClientRect().width>0,'visible switch')
  switchBtn.click()
  check($('gridLab')?.open,'switch from single')
  button('关闭').click();await wait(100)
  check(!$('gridLab')&&switchBtn.isConnected,'return to single')
  if(!$('gridLab')){
   $('question').value='打开多组工作区'
   await form.onsubmit({preventDefault(){}})
   check($('gridLab')?.open,'restored chat launch')
  }
  button('方案库').click()
  check(qa('.mwCard').length===2,'reload')
  button('打开方案').click()
  check(q('.mwPlot svg').textContent.includes('冷却对比')&&qa('.mwNumbers tr').length===5,'restored plot')
  await fetch('/done',{method:'POST',body:'PASS multi-series, fitting, joint analysis, cell, formula, undo, plan mock and reject, 2 saved versions after reload'})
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






