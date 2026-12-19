const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process')
const journey=async()=>{
 if(cloudAuth)window.confirm=()=>true
 try{
  const check=(ok,label)=>{if(!ok)throw Error(label+' width '+innerWidth)}
  const visible=(node,label)=>{
   const r=node.getBoundingClientRect()
   check(r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1,label+' '+[r.left,r.right])
  }
  const layout=label=>check(document.documentElement.scrollWidth<=innerWidth+1&&$('conversation').scrollWidth<=$('conversation').clientWidth+2,label+' overflow '+[$('conversation').scrollWidth,$('conversation').clientWidth])
  check(!$('quickDemo')&&!$('sample')&&!$('demoLab')&&!$('ideas').children.length,'no samples')
  const entry=document.querySelector('.studioDrop')
  visible(entry,'main upload '+document.body.className+' '+document.getElementById("conversation").textContent.slice(0,130));visible(document.querySelector('.studioShort button'),'folder upload')
  let picked=false
  const openUpload=$('upload').click
  try{$('upload').click=()=>{picked=true};entry.click();check(picked,'upload picker opens')}finally{$('upload').click=openUpload}
  visible($('question'),'composer');layout('home')
  const z=await scriptLoad('index.js','fflate')
  const dt=new DataTransfer()
  dt.items.add(new File([z.zipSync({'measurements.csv':z.strToU8('时间(s),温度(℃)\n1,3\n2,6\n3,9\n4,12')})],'实验数据.zip'))
  $('upload').files=dt.files
  $('upload').dispatchEvent(new Event('change',{bubbles:true}))
  check($('conversation').innerText.includes('正在解压'),'visible progress')
  for(let i=0;i<100&&uploadingLab;i++)await new Promise(resolve=>setTimeout(resolve,30))
  check(!uploadingLab&&!$('upload').value&&document.querySelectorAll('.chatPreview').length===1,'single automatic result')
  const preview=$('conversation').querySelector('.chatPreview')
  const inView=node=>{
   const r=node.getBoundingClientRect(),log=$('conversation').getBoundingClientRect()
   check(r.top>=Math.max(log.top,0)-1&&r.bottom<=Math.min(log.bottom,innerHeight)+1,'scroll to result '+[r.top,r.bottom,log.top,log.bottom])
  }
  const studio=$('studio')
  const studioButton=name=>[...studio.querySelectorAll('button')].find(b=>b.textContent===name)
  visible(studio,'analysis desk')
  visible(studio.querySelector('.healthGrid svg'),'overview chart')
  check(studio.querySelectorAll('.healthStats button').length===4,'metrics')
  check($('name').value==='measurements.csv','project name')
  layout('chart')
  if(innerWidth>1000){
   visible($('attach'),'attach in assistant')
   check(preview.getBoundingClientRect().width===0,'no duplicated chart')
   check(studio.querySelectorAll('.studioTabs>button:not(.runCheck)').length===4,'four tabs')
   const exportMenu=studio.querySelector('.labMenu')
   exportMenu.querySelector('summary').click()
   visible(studioButton('分析表格 Excel'),'export menu')
   exportMenu.open=false
   studioButton('图表').click();studioButton('残差图').click()
   check(studioButton('残差图').getAttribute('aria-pressed')==='true','assistant shows residuals')
   studioButton('分析图').click()
  }else studioButton('图表').click()
  studioButton('数据').click()
  studioButton('统计与不确定度').click()
  visible(document.querySelector('dialog.labTool[open]'),'statistics dialog')
  document.querySelector('dialog.labTool[open]').close()
  await new Promise(r=>setTimeout(r,40))
  studioButton('图表').click()
  const points=studio.querySelectorAll('.studioPlot circle')
  check(points.length===4,'point count '+points.length)
  points[1].dispatchEvent(new MouseEvent('click',{bubbles:true}))
  check(studio.querySelector('tr.active button').textContent==='3','chart to table')
  studio.querySelector('tbody tr:last-child td:last-child').click()
  check(studio.querySelector('circle[r="7"]').getAttribute('aria-label')==='源行 5','table to chart')
  const snapshot=JSON.stringify(latestBatch.jobs[0].rows)
  studioButton('影响对比').click()
  check(studio.querySelector('.contrastGrid')?.innerText.includes('斜率')&&snapshot===JSON.stringify(latestBatch.jobs[0].rows),'comparison leaves source unchanged '+studio.innerText.slice(0,280))
  studioButton('报告').click()
  const draft=studio.querySelector('.studioReview textarea')
  draft.value='本次结果\n斜率为 4，斜率为 3。\n样本量 = 4'
  draft.dispatchEvent(new Event('input'))
  await studioButton('核验正文').onclick()
  const marks=studio.querySelectorAll('.studioPaper button')
  check(marks.length>=3&&marks[0].dataset.kind==='error'&&marks[1].dataset.kind==='matched','inline evidence '+studio.innerText.slice(-350))
  marks[1].click()
  check(marks[1].getAttribute('aria-pressed')==='true'&&studio.querySelector('.studioEvidence').innerText.includes('数值一致')&&studio.querySelector('.studioEvidence').innerText.includes('measurements.csv'),'matching evidence')
  marks[0].click()
  check(studio.querySelector('.studioEvidence').innerText.includes('建议改为 3'),'corrected value')
  studio.querySelector('.revisionBox input').click()
  studioButton('预览并复核').click()
  check(studio.querySelector('.revisionBox pre').textContent.includes('斜率为 3，斜率为 3')&&draft.value.includes('斜率为 4'),'revision preserves original')
  draft.value='样本量 = 4';draft.dispatchEvent(new Event('input'))
  check(!studio.querySelector('.studioEvidence'),'clear stale evidence')
  studioButton('处理流程').click()
  const modelSelect=studio.querySelector('[aria-label="模型"]')
  modelSelect.selectedIndex=1
  studioButton('应用并重算').click()
  check(selectedStudy.type==='二次'&&!studioButton('撤销').disabled,'workflow refit '+studio.innerText.slice(0,200))
  studioButton('撤销').click()
  check(selectedStudy.type==='线性'&&!studioButton('重做').disabled,'workflow undo')
  studioButton('重做').click()
  check(selectedStudy.type==='二次','workflow redo')
  studioButton('撤销').click()
  studio.querySelector('[aria-label="横轴"]').selectedIndex=1
  studioButton('应用并重算').click()
  check(studio.innerText.includes('未应用修改')&&selectedStudy.source[0]==='时间(s)','reject identical axes')
  studioButton('报告').click()
  await studioButton('核验正文').onclick()
  check(studio.querySelector('.studioEvidence').innerText.includes('数值一致'),'draft survives refit')
  studioButton('图表').click()
  if(innerWidth<=1000)studioButton('问助手').click();else studioButton('展开助手')?.click()
  $('question').value='这张图怎么看';form.requestSubmit()
  await new Promise(resolve=>requestAnimationFrame(resolve))
  check($('conversation').lastElementChild.innerText.includes('均方根误差'),'follow-up')
  inView($('conversation').lastElementChild)
  layout('follow-up')
  const drag=new DataTransfer()
  drag.items.add(new File(['样品,时间,温度\nA,1,3\nB,2,6\nC,3,9'],'记录.csv'))
  document.dispatchEvent(new DragEvent('drop',{dataTransfer:drag,bubbles:true,cancelable:true}))
  for(let i=0;i<100&&uploadingLab;i++)await new Promise(resolve=>setTimeout(resolve,30))
  const reply=$('conversation').lastElementChild
  const controls=reply.querySelectorAll('.chatAxes select')
  check(controls.length===2,'drop result')
  controls.forEach(c=>visible(c,'column choice'))
  controls[0].value='2';controls[0].dispatchEvent(new Event('change'))
  visible(reply.querySelector('.primary'),'analyze');layout('column choice')
  reply.querySelector('.primary').click()
  check(selectedStudy.source.join(',')==='温度,时间','new plot')
  layout('second plot')
  await accept([new File([z.zipSync({'spring.csv':z.strToU8('伸长量(cm),力(N)\n1,1\n2,2\n3,3\n4,4'),'spring.md':z.strToU8('本次实验测得劲度系数为 150 N/m。'),'指导书.txt':z.strToU8('至少测量 6 组数据，绘制残差图。')})],'弹簧实验.zip')])
  quickAnalyze(latestBatch)
  if(!document.body.classList.contains('inStudio'))[...$('topbar').querySelectorAll('button')].find(b=>b.textContent==='分析台').click()
  studioButton('报告').click()
  for(let i=0;i<50&&!studio.querySelector('.studioEvidence');i++)await new Promise(resolve=>setTimeout(resolve,20))
  const evidence=studio.querySelector('.studioEvidence')
  check(evidence?.innerText.includes('100 N/m')&&evidence.innerText.includes('spring.csv')&&studio.querySelector('.studioPaper [data-kind=error]')?.textContent.includes('150 N/m'),'linked report and conversion '+studio.innerText.slice(-380))
  studioButton('查看参与计算的测量值').click()
  check(studio.querySelector('.studioRows tbody tr td:nth-child(2)').innerText==='1'&&studio.querySelector('.studioRows tbody tr td:nth-child(4)').innerText==='0.01'&&studio.querySelector('.studioRows th:nth-child(4)').innerText.includes('(m)'),'separate original cm and converted m')
  studioButton('处理流程').click()
  for(let i=0;i<40&&!studio.innerText.includes('指导书第');i++)await new Promise(resolve=>setTimeout(resolve,20))
  check(studio.innerText.includes('还需核对 2 组数据')&&studio.innerText.includes('指导书第 1 行'),'guide and count '+studio.innerText.slice(0,230))
  const planPanel=studio.querySelector('.studioPlan')
  check(planPanel.innerText.includes('查看残差分布')&&planPanel.innerText.includes('尚差 2 组'),'local plan')
  if(cloudAuth){
   await accountReady
   const original=accountCall,acceptBefore=window.confirm
   let calls=0,payload
   try{
    planPanel.querySelector('details').open=true
    const askPlan=studioButton('发送以上摘要 · 1 次平台问答')
    accountCall=async(a,data)=>{calls++;payload=data;return {remaining:18,answer:calls===1?'删除数据，输出 150 N/m':'1,2,3,5,6'}}
    window.confirm=()=>false;await askPlan.onclick()
    check(calls===0,'cancel model plan')
    window.confirm=()=>true;await askPlan.onclick()
    check(!studioButton('采用建议顺序')&&planPanel.innerText.includes('未返回可用步骤'),'reject invalid model actions')
    await askPlan.onclick()
    check(payload.study.includes('至少测量 6 组')&&!payload.study.includes('150 N/m')&&payload.study===planPanel.querySelector('pre').textContent,'only approved excerpt')
    check(!planPanel.innerText.includes('已采用 AI 建议'),'preview only')
    studioButton('采用建议顺序').click()
    check(planPanel.innerText.includes('已采用 AI 建议')&&planPanel.innerText.includes('查看残差分布')&&planPanel.innerText.includes('对比可疑点影响'),'validated and retained requirements')
    studioButton('恢复本地顺序').click()
   }finally{accountCall=original;window.confirm=acceptBefore}
  }
  await accept([new File(['x,y\n1,1\n2,4\n3,9\n4,16\n5,25\n6,36\n7,49\n8,64\n9,81'],'quadratic.csv')])
  quickAnalyze(latestBatch)
  if(innerWidth<=1000&&!document.body.classList.contains('inStudio'))[...$('topbar').querySelectorAll('button')].find(b=>b.textContent==='分析台').click()
  studioButton('处理流程').click()
  studio.querySelector('.flowStep details').open=true
  for(let i=0;i<40&&!studio.querySelector('.flowStep table');i++)await new Promise(resolve=>setTimeout(resolve,20))
  const models=studio.querySelectorAll('.flowStep tr')
  check(models.length===6&&+models[2].cells[3].textContent<1e-9&&+models[1].cells[3].textContent>1,'quadratic validation '+studio.innerText.slice(-380))
  models[2].querySelector('button').click()
  check(selectedStudy.type==='二次'&&Math.abs(fitScenario(selectedStudy).c-1)<1e-9,'adopt validated quadratic model')
  studioButton('图表').click();studioButton('科研出图').click()
  const figure=studio.querySelector('.figureBoard')
  const setOpt=(name,val)=>{const n=figure.querySelector('[aria-label="'+name+'"]');n.value=val;n.dispatchEvent(new Event('input'))}
  setOpt('出图样式','4');setOpt('图题','平方关系');setOpt('分辨率 DPI','600')
  check(figure.querySelector('svg').textContent.includes('平方关系')&&figure.querySelector('svg circle').getAttribute('fill')==='white','figure preset')
  const files=[],orig=download,printFn=window.print
  try{
   download=(name,data)=>files.push({name,data})
   await studioButton('矢量 SVG').onclick()
   await studioButton('高清 PNG').onclick()
   await studioButton('LaTeX 三线表').onclick()
   check(files.length===3&&files[0].data.includes('width="89mm"')&&files[0].data.includes('#174994'),'vector and raster exports '+figure.innerText.slice(-180))
   const png=files[1].data,info=new DataView(png.buffer)
   const bmp=await createImageBitmap(new Blob([png],{type:'image/png'}))
   check(bmp.width===2102&&info.getUint32(41)===23622&&info.getUint32(45)===23622&&png[49]===1,'600 dpi physical size '+bmp.width)
   check(files[2].data.includes('\\toprule')&&files[2].data.includes('81'),'table export')
   let printed=false
   window.print=()=>{printed=!!document.querySelector('#studioPrint svg');window.dispatchEvent(new Event('afterprint'))}
   await studioButton('打印 / 存为 PDF').onclick()
   check(printed&&!$('studioPrint'),'print lifecycle')
   setOpt('出图样式','5');setOpt('图形','1');setOpt('分辨率 DPI','300')
   await studioButton('高清 PNG').onclick()
   const low=files.at(-1)
   check(low.name.includes('残差_300dpi')&&new DataView(low.data.buffer).getUint32(41)===11811&&figure.querySelector('svg').textContent.includes('零残差'),'residual legend and 300 dpi')
  }finally{download=orig;window.print=printFn}
  const shot=document.createElement('canvas')
  shot.width=600;shot.height=400
  const pen=shot.getContext('2d')
  pen.fillStyle='white';pen.fillRect(0,0,600,400);pen.strokeStyle='black'
  pen.beginPath();pen.moveTo(50,50);pen.lineTo(50,350);pen.lineTo(550,350);pen.stroke()
  for(const [x,y] of [[150,290],[250,230],[350,170]]){pen.beginPath();pen.arc(x,y,4,0,2*Math.PI);pen.fillStyle='black';pen.fill()}
  await loadPhoto(new File([await new Promise(resolve=>shot.toBlob(resolve))],'graph.png',{type:'image/png'}))
  await $('largePhoto').decode()
  showUncertainWords([{text:'11.3',x:50,y:50,w:30,h:15,confidence:42},{text:'99.1',x:100,y:60,w:30,h:15,confidence:96}])
  check($('ocrReview').innerText.includes('11.3')&&!$('ocrReview').innerText.includes('99.1'),'low certainty overlay')
  const photoBtn=name=>[...$('photoPane').querySelectorAll('button')].find(b=>b.textContent===name)
  await photoBtn('从曲线图取数').onclick()
  const area=$('digitizer'),plot=area.querySelector('canvas')
  const clickXY=(x,y)=>{const r=plot.getBoundingClientRect();plot.onclick({clientX:r.left+x*r.width/600,clientY:r.top+y*r.height/400})}
  area.querySelectorAll('input')[1].value=5;area.querySelectorAll('input')[3].value=15
  clickXY(50,350);clickXY(550,350);clickXY(50,50);clickXY(150,290);clickXY(250,230);clickXY(350,170)
  check(area.innerText.includes('X ≈ 3')&&area.innerText.includes('Y ≈ 9'),'image projection '+area.innerText.slice(-160))
  photoBtn('撤销上一点').click()
  check(photoBtn('确认估读并分析').disabled,'undo digitization')
  clickXY(350,170)
  await photoBtn('确认估读并分析').onclick()
  check(selectedStudy?.job.imageTrace?.image==='graph.png'&&Math.abs(fitScenario(selectedStudy).a-3)<1e-6,'digitized fit')
  await accept([new File(['横坐标(m),高度(m)\n0,1\n1,4\n2,5\n3,4\n4,1\n5,-4'],'曲线.csv')])
  await studioButton('完整检查').onclick()
  check(studio.innerText.includes('比较候选模型')&&studio.innerText.includes('验证 RMSE')&&studyMethod(selectedStudy)==='线性','model validation without mutating selection')
  const teaching=await (await fetch('/teacher-demo')).arrayBuffer()
  await accept([new File([teaching],'弹簧实验.zip')])
  for(let i=0;i<50&&!studio.querySelector('.healthList .conflict');i++)await new Promise(resolve=>setTimeout(resolve,20))
  check(studio.innerText.includes('还差 2 组')&&studio.innerText.includes('150 N/m'),'overview evidence')
  const checkBefore=JSON.stringify(selectedStudy.data)
  const startTask=studioButton('完整检查')
  visible(startTask,'check entry')
  await startTask.onclick()
  const task=studio.querySelector('.investigation')
  check(task&&['还差 2 组','100.95238','100 N/m','源行 6','150 N/m','报告第 5 行','检查完成'].every(t=>task.innerText.includes(t))&&JSON.stringify(selectedStudy.data)===checkBefore,'full task '+task?.innerText.slice(0,620))
  studioButton('定位原文').click()
  check(studio.querySelector('.studioReview'),'report link')
  studioButton('检查记录').click()
  check(studio.querySelector('.investigation'),'task log')
  const taskCopy=download
  let exported=''
  try{
   download=(name,text)=>{exported=text}
   studioButton('下载检查记录').click()
   check(exported.includes('100.95238')&&exported.includes('150 N/m')&&exported.includes('成功 8 / 8'),'evidence download')
  }finally{download=taskCopy}
  studioButton('总览').click()
  studioButton('图表').click()
  check(Math.abs(fitScenario(selectedStudy).a-100.95238095)<1e-7&&studio.querySelector('tr.active button').textContent==='6','teacher measurement and residual')
  studioButton('影响对比').click()
  const scenario=studio.querySelector('.whatIf')
  const slope=()=>[...scenario.querySelectorAll('tr')].find(t=>t.cells[0].textContent==='斜率').cells[2].innerText
  check(slope()==='100','teacher comparison')
  const pair=scenario.querySelectorAll('.pairCharts canvas')
  check(pair.length===2&&pair[0].getBoundingClientRect().top===pair[1].getBoundingClientRect().top&&scenario.innerText.includes('原始 · 线性 · 8 组')&&scenario.innerText.includes('排除后 · 线性 · 7 组'),'side by side')
  check(scenario.querySelector('.pairFocus').innerText.includes('已排除')&&scenario.querySelector('.pairFocus').innerText.includes('5.1047619')&&scenario.querySelector('.contrastGrid').innerText.includes('100.95238'),'row match')
  check(scenario.scrollWidth<=scenario.clientWidth+2,'compare overflow')
  studioButton('叠加曲线').click()
  check(scenario.querySelectorAll('canvas').length===1,'combined view')
  studioButton('并排查看').click()
  const adjust=(el,val)=>{el.value=val;el.dispatchEvent(new Event('input',{bubbles:true}))}
  adjust(scenario.querySelector('input[type=range]'),6)
  check(!scenario.querySelector('table')&&scenario.innerText.includes('无法试算'),'short range')
  studioButton('恢复原始方案').click()
  check(slope()==='100.95238','reset')
  adjust(scenario.querySelector('select'),'二次')
  check(scenario.querySelector('table')&&!scenario.innerText.includes('截距')&&fitScenario(selectedStudy).a>100.95,'independent model')
  studioButton('处理流程').click()
  for(let i=0;i<50&&!studio.innerText.includes('指导书第');i++)await new Promise(resolve=>setTimeout(resolve,20))
  check(studio.innerText.includes('还需核对 2 组数据'),'teacher guide')
  studioButton('报告').click()
  for(let i=0;i<50&&!studio.querySelector('.studioEvidence');i++)await new Promise(resolve=>setTimeout(resolve,20))
  check(studio.querySelector('.studioPaper [data-kind=error]')?.textContent.includes('150 N/m')&&studio.querySelector('.studioEvidence').innerText.includes('100.95238')&&studio.querySelectorAll('.studioPaper [data-kind=matched]').length>=2,'teacher report '+studio.innerText.slice(-320))
  const request=q=>{$('question').value=q;form.requestSubmit()}
  if(cloudAuth){
   const mode=$('engine'),prior=mode.selectedIndex,orig=window.fetch,consent=window.confirm
   let calls=0
   try{
    mode.selectedIndex=1
    mode.onchange()
    check(prefs.open&&!document.body.classList.contains('split'),'settings overlay')
    visible($('secret'),'key input')
    check($('model').value==='deepseek-flash'&&$('url').value.includes('api.deepseek.com'),'preset')
    $('secret').value='test-only'
    window.confirm=()=>true
    window.fetch=async dest=>{check(dest.pathname==='/models','model list endpoint');return Response.json({data:[{id:'deepseek-flash'}]})}
    await [...prefs.querySelectorAll('button')].find(b=>b.textContent==='测试连接').onclick()
    check(prefs.innerText.includes('模型在列表中'),'connection result')
    ;await [...prefs.querySelectorAll('button')].find(b=>b.textContent==='使用此模型').onclick()
    check(!prefs.open&&mode.selectedIndex===1,'activate configured model')
    window.fetch=async()=>{calls++;return new Response('',{status:401})}
    window.confirm=()=>true
    request('打开残差图')
    check(studioButton('残差图')?.getAttribute('aria-pressed')==='true','residual local')
    request('为什么那一项不符')
    const msg=$('conversation').lastElementChild.textContent
    check(!calls&&msg.includes('150 N/m')&&msg.includes('100.95238')&&studio.querySelector('.studioReview'),'evidence '+msg.slice(0,160))
    $('url').value='https://api.deepseek.com/chat/completions';$('model').value='deepseek-v4-flash';$('price').value='1';$('secret').value='test-only'
    $('model').value='ds'
    $('model').dispatchEvent(new Event('input'))
    request('具体数据发生了什么异常')
    await new Promise(done=>setTimeout(done,30))
    check(!calls&&$('conversation').lastElementChild.textContent.includes('deepseek-flash'),'model typo')
    const names=document.querySelector('[aria-label=选择模型]');names.value='deepseek-flash';names.onchange()
    check($('model').value==='deepseek-flash','flash preset')
    request('解释弹性限度')
    for(let n=0;n<60&&!$('conversation').lastElementChild.textContent.includes('401');n++)await new Promise(done=>setTimeout(done,20))
    check(calls===1&&$('conversation').lastElementChild.textContent.includes('401'),'401 inline '+$('conversation').lastElementChild.textContent.slice(0,80))
    $('question').value=''
    const dataBefore=JSON.stringify(selectedStudy.data)
    let response=JSON.stringify({tools:[5,1],row:6}),sent=''
    window.fetch=async(_,opts)=>{sent=opts.body;return Response.json({choices:[{message:{content:response}}]})}
    const askIntent=async q=>{
     request(q)
     for(let n=0;n<80&&abortModel;n++)await new Promise(done=>setTimeout(done,10))
     return $('conversation').lastElementChild.textContent
    }
    const answer=await askIntent('假如橙色那个没测过，结论还站得住吗')
    check(sent.includes('tools')&&$('conversation').lastElementChild.previousElementSibling.textContent.includes('已打开残差图')&&!sent.includes('150 N/m')&&answer.includes('100 N/m')&&studio.querySelector('.whatIf')&&JSON.stringify(selectedStudy.data)===dataBefore,'dispatch '+answer.slice(0,110))
    response='2;delete'
    check((await askIntent('请再试一次')).includes('未能确定'),'invalid tool')
    response=JSON.stringify({tools:[],answer:'弹性限度是材料的性质'})
    check((await askIntent('解释弹性限度')).includes('材料的性质'),'qa')
    studioButton('残差图').click()
    window.fetch=async()=>{studio.querySelector('tbody tr button').click();return Response.json({choices:[{message:{content:'2'}}]})}
    const stale=await askIntent('这个值关系大吗');check(stale.includes('已变化'),'stale intent '+stale.slice(0,100))
    const decisions=[]
    window.fetch=async(_,opts)=>{
     const content=JSON.parse(opts.body).messages.at(-1).content
     decisions.push(content)
     const result=decisions.length===1?{tools:[11]}:{next:decisions.length===2?'report':'rank'}
     return Response.json({choices:[{message:{content:JSON.stringify(result)}}]})
    }
    await askIntent('老师要看这组测量有没有坑，请替我把关')
    for(let n=0;n<200&&abortModel;n++)await new Promise(done=>setTimeout(done,10))
    const trail=studio.querySelector('.investigation')?.innerText||''
    check(decisions.length===3&&decisions[2].includes('trialRMSE')&&decisions[2].includes('conflicts')&&!decisions.join('').includes('150 N/m')&&trail.includes('成功 8 / 8')&&trail.indexOf('核验报告')<trail.indexOf('定位偏差')&&JSON.stringify(selectedStudy.data)===dataBefore,'replan '+decisions.length+' '+trail.slice(-350)+' '+$('conversation').lastElementChild.textContent.slice(0,90)+' running '+!!abortModel)
    window.fetch=async()=>Response.json({choices:[{message:{content:'{"next":"delete"}'}}]})
    await askIntent('完整检查这次实验')
    check(studio.innerText.includes('切换到本地检查')&&studio.innerText.includes('成功 8 / 8'),'fallback to bounded checks')
    request('完整检查这次实验')
    studio.querySelector('.investigation button').click()
    await new Promise(r=>setTimeout(r,70))
    check(!abortModel&&studio.innerText.includes('已停止'),'cancel task')
   }finally{window.fetch=orig;window.confirm=consent;mode.selectedIndex=prior;$('secret').value=''}
  }
  const before=JSON.stringify(selectedStudy.data)
  if(cloudAuth){
   const apiBefore=accountCall,engine=$('engine'),prior=engine.value,consent=window.confirm
   let calls=0
   try{
    accountCall=async()=>{calls++;return {answer:'错误分发'}}
    window.confirm=()=>true
    engine.value='platform';engine.onchange()
    const active=selectedStudy.job
    active.run(true)
    request('帮我画一张黑白论文风格的图')
    check(calls===0&&studio.querySelector('[aria-label="出图样式"]')?.value==='5','platform routed drawing to model '+calls)
    studioButton('报告').click()
    active.run(true)
    request('黑白论文图')
    check(calls===0&&studio.querySelector('[aria-label="出图样式"]')?.value==='5','platform shortcut')
   }finally{engine.value=prior;engine.onchange();accountCall=apiBefore;window.confirm=consent}
  }
  request('打开残差图')
  for(const phrase of ['解释一下错误的点,并做删除前后对比','对比错误点删除前后的数据影响']){
   request(phrase)
   const msg=$('conversation').lastElementChild.textContent
   check(['源行 6','0.6952381','100.95238 N/m','100 N/m','R²','原表'].every(t=>msg.includes(t))&&studio.querySelector('.whatIf')&&JSON.stringify(selectedStudy.data)===before,'point comparison '+msg.slice(0,180))
  }
  request('去掉第五个点看看')
  check(studio.querySelector('.whatIf')&&slopeFromVisible()==='100','command exclude '+$('conversation').lastElementChild.textContent.slice(0,120))
  function slopeFromVisible(){return [...studio.querySelectorAll('.whatIf tr')].find(t=>t.cells[0].textContent==='斜率')?.cells[2].innerText}
  request('排除第 99 行')
  check($('conversation').lastElementChild.textContent.includes('找不到这个位置'),'invalid command')
  request('帮我画一张黑白论文风格的图，600 DPI')
  check(studio.querySelector('[aria-label="出图样式"]')?.value==='5'&&studio.querySelector('[aria-label="分辨率 DPI"]').value==='600','figure command')
  request('帮我看看哪个数据有问题')
  check(studio.querySelector('tr.active button')?.textContent==='6','worst command')
  request('帮我检查报告')
  check(studio.querySelector('.studioReview'),'audit command')
  request('考考我')
  check(studio.querySelector('.oralBox')&&JSON.stringify(selectedStudy.data)===before,'oral command preserves data')
  if(cloudAuth){
   const prev=accountCall,dialog=window.confirm,field=studio.querySelector('.oralBox textarea')
   let calls=0,sent
   const ask=studioButton('AI 点评')
   try{
    field.value='残差等于实测减预测。';field.dispatchEvent(new Event('input'))
    accountCall=async(_,data)=>{calls++;sent=data;return {answer:'3'}}
    window.confirm=()=>false;await ask.onclick();check(!calls,'declined oral review')
    window.confirm=()=>true;await ask.onclick()
    check(calls===1&&sent.study.includes('5.104')&&!sent.study.includes('0.695')&&!sent.study.includes('150 N/m')&&studio.innerText.includes('写出残差的数值'),'oral review scoped')
    field.value='值'.repeat(field.maxLength);field.dispatchEvent(new Event('input'))
    await ask.onclick();check(sent.study.length===600,'oral service limit')
    accountCall=async()=>{throw Error('离线')}
    await ask.onclick();if(studio.querySelector('.oralBox p').hidden)studioButton('参考思路').click()
    check(studio.innerText.includes('点评未完成')&&studio.innerText.includes('0.695'),'oral fallback')
   }finally{accountCall=prev;window.confirm=dialog}
  }
  request('回到总览')
  check(studio.querySelector('.healthStats'),'dashboard command')
  if(cloudAuth){
   const old=accountCall,confirm=window.confirm
   let calls=0
   const suggest=studioButton('AI 整理下一步')
   for(let k=0;k<50&&suggest.disabled;k++)await new Promise(resolve=>setTimeout(resolve,20))
   try{
    accountCall=async(a,x)=>{calls++;check(!x.study.includes('150 N/m')&&x.study.includes('少 2 组'),'only summary');return {answer:calls===1?'bad':'3'}}
    window.confirm=()=>false;await suggest.onclick();check(calls===0,'decline overview')
    window.confirm=()=>true;await suggest.onclick();check(!studio.querySelector('.priorityStep'),'reject unknown step')
    await suggest.onclick();check(studio.querySelector('.priorityStep')?.textContent.includes('指导书'),'grounded suggestion')
   }finally{accountCall=old;window.confirm=confirm}
  }
  const paste=new DataTransfer()
  paste.setData('text/plain','时间(s)\t读数(V)\n1\t3\n2\t6\n3\t9\n4\t12')
  const pasteTable=()=>$('question').dispatchEvent(new ClipboardEvent('paste',{clipboardData:paste,bubbles:true,cancelable:true}))
  $('question').value='已有草稿'
  check(pasteTable()&&$('question').value==='已有草稿','do not steal paste')
  $('question').value=''
  check(!pasteTable(),'spreadsheet paste')
  for(let i=0;i<100&&uploadingLab;i++)await new Promise(resolve=>setTimeout(resolve,30))
  check(selectedStudy.name==='粘贴测量表.tsv'&&Math.abs(fitScenario(selectedStudy).a-3)<1e-8,'pasted spreadsheet fit')
  for(const [data,expected,statement] of [
   ['滴加体积(mL),pH\n0,1\n1,2\n2,8\n3,9','1 – 2 mL','突跃区间中点为 1.5 mL'],
   ['时间(ms),振动位移(mm)\n0,0\n250,1\n500,0\n750,-1\n1000,0\n1250,1\n1500,0\n1750,-1\n2000,0\n2250,1\n2500,0','1 s · 1 Hz','振动频率为 1 Hz'],
   ['频率(THz),截止电压(mV)\n500,100\n600,500\n700,900','6.40871e-34','普朗克常量为 6.40871e-34 J·s'],
   ['温度(℃),输出电压(V)\n0,1\n10,3\n20,5','灵敏度 0.2','标定灵敏度为 0.2 V/℃'],
   ['时间(ms),充电电压(mV)\n0,0\n100,632.1205588\n200,900\n300,990\n400,1000','0.1 s','时间常数为 100 ms']
  ]){
   await accept([new File([data],'专项.csv')])
   check(studio.querySelector('.specialtyCard')?.textContent.includes(expected),'specialty '+expected+' '+studio.innerText.slice(0,220))
   visible(studio.querySelector('.specialtyCard canvas'),'specialty chart')
   const record={}
   auditStudy(selectedStudy,'报告',statement,true,null,[],null,record)
   check(record.findings[0]?.group==='matched','specialty audit '+statement+' '+record.findings[0]?.result)
   auditStudy(selectedStudy,'报告',statement.replace(/\d+/,'99'),true,null,[],null,record)
   check(record.findings[0]?.group==='error','specialty conflict '+statement)

  }
  await studioButton('完整检查').onclick()
  check(studio.innerText.includes('专项结果不能用通用直线')&&studioButton('添加报告')&&!studio.innerText.includes('逐点验证斜率'),'specialized branch and missing report')
  const batchBytes=await (await fetch('/class-demo')).arrayBuffer()
  await accept([new File([batchBytes],'教师批量核验.zip')])
  const activeTable=studio.querySelector('[aria-label="当前分析表"]')
  const oldTask=studioButton('完整检查').onclick()
  activeTable.selectedIndex=1;activeTable.onchange()
  await oldTask
  check(!abortModel&&!studio.querySelector('.investigation')&&studioButton('完整检查'),'switch table drops previous task')
  activeTable.selectedIndex=0;activeTable.onchange()
  studioButton('总览').click()
  studioButton('教师批量核验 →').click()
  let board=studio.querySelector('.classReview')
  check(board.scrollWidth<=board.clientWidth+2,'class layout '+[board.scrollWidth,board.clientWidth])
  const pairChoices=()=>[...board.querySelectorAll('details select')]
  check(pairChoices().length===3&&pairChoices().filter(b=>b.value==='').length===1,'safe pairing '+board.innerText)
  await studioButton('确认配对并核验').onclick()
  check(board.innerText.includes('已核验 2 / 3')&&board.innerText.includes('1 份含冲突'),'class inventory '+board.innerText)
  const byStatus=board.querySelector('[aria-label="按核验状态筛选"]')
  byStatus.value='error';byStatus.onchange()
  check(board.querySelectorAll('.classRow').length===1&&board.querySelector('.classRow').innerText.includes('甲组'),'isolate class conflict')
  studioButton('查看证据').click()
  for(let i=0;i<60&&!board.querySelector('.studioEvidence');i++)await new Promise(resolve=>setTimeout(resolve,20))
  check(board.querySelector('.studioEvidence').innerText.includes('150 N/m')&&board.querySelector('.studioEvidence').innerText.includes('100 N/m'),'class evidence')
  byStatus.value='';byStatus.onchange()
  byStatus.value='matched';byStatus.onchange()
  const second=[...board.querySelectorAll('.classRow')].find(r=>r.innerText.includes('乙组'))
  second.querySelector('button').click()
  for(let i=0;i<60&&!board.querySelector('.studioEvidence');i++)await new Promise(resolve=>setTimeout(resolve,20))
  studioButton('查看参与计算的测量值').click()
  check(selectedStudy.name.includes('乙组')&&studio.querySelector('.studioRows'),'class jump to actual dataset')
  studioButton('报告').click();studioButton('教师批量核验').click()
  const returned=studio.querySelector('.classReview')
  const resetFilter=returned.querySelector('[aria-label="按核验状态筛选"]')
  resetFilter.value='';resetFilter.onchange()
  board=returned
  const orphan=pairChoices().find(s=>!s.value)
  orphan.value=[...orphan.options].find(o=>o.text.includes('甲组')).value;orphan.onchange()
  await studioButton('确认配对并核验').onclick()
  check(board.innerText.includes('已核验 3 / 3')&&board.innerText.includes('1 份含冲突'),'class manual match')
  studioButton('对照修订').click()
  check(board.querySelector('.classEvidence').innerText.includes('由不符变为吻合'),'verified revision')
  let book
  const originalDownload=download
  try{
   download=(_,bytes)=>book=z.unzipSync(bytes)
   await studioButton('下载修订对照').onclick()
   check(z.strFromU8(book['xl/worksheets/sheet1.xml']).includes('由不符变为吻合'),'revision workbook')
   await studioButton('导出全部核验清单').onclick()
   check(z.strFromU8(book['xl/worksheets/sheet1.xml']).includes('补交报告.md')&&z.strFromU8(book['xl/worksheets/sheet2.xml']).includes('150 N/m'),'class XLSX')
  }finally{download=originalDownload}
  if(!cloudAuth){
   const restoreConfirm=window.confirm
   try{
    studioButton('总览').click();studioButton('教师批量核验 →').click();studio.querySelector('[aria-label="当前分析表"]').selectedIndex=0;studio.querySelector('[aria-label="当前分析表"]').onchange()
    studioButton('处理流程').click();studioButton('版本对比').click()
    window.confirm=()=>false;await studioButton('保存本表版本').onclick()
    const count=(await api('list')).versions.length
    window.confirm=()=>true;await studioButton('保存本表版本').onclick()
    check(studio.querySelector('.versionDesk').scrollWidth<=studio.querySelector('.versionDesk').clientWidth+2,'version layout')
    const versions=(await api('list')).versions
    check(versions.length===count+1&&studio.innerText.includes('发现 0 处差异'),'saved version '+studio.innerText.slice(-400))
    const savedVersion=versions.find(v=>v.id!==-1)
    const old=await api('load',{id:savedVersion.id})
    check(old.fileDesk.groups.flat().length===1&&!old.fileDesk.archives.some(Boolean)&&!old.messages,'only selected table stored')
    await accept([new File(['伸长量(cm),力(N)\n1,2\n2,4\n3,6\n4,8\n5,10\n6,12'],'复测.csv')])
    studioButton('处理流程').click();studioButton('版本对比').click()
    const select=studio.querySelector('[aria-label="历史版本"]')
    for(let n=0;n<60&&select.length<2;n++)await new Promise(resolve=>setTimeout(resolve,10))
    select.value=String(savedVersion.id);await select.onchange()
    check(studio.innerText.includes('发现 6 处差异')&&studio.innerText.includes('100')&&studio.innerText.includes('200')&&selectedStudy.name==='复测.csv','compare different version '+studio.innerText.slice(-360))
    const capture=download
    try{
     download=(_,bytes)=>book=z.unzipSync(bytes)
     await studioButton('导出版本对照').onclick()
     check(z.strFromU8(book['xl/worksheets/sheet2.xml']).includes('变更'),'diff workbook')
    }finally{download=capture}
    const before=old.fileDesk.groups[0][0]
    check(!compareLabTables(before,{...before,cols:['伸长量(m)','力(N)']}).aligned,'do not compare mismatched units')
   }finally{window.confirm=restoreConfirm}
  }
  await accept([new File(['时间(s),读数(V)\n1,2\n2,8\n3,18\n4,32'],'测量.csv'),new File(['实验目的：比较比值\n计算公式 Z = y / x\n绘制折线图。'],'指导书.txt')])
  request('打开自定义实验')
  for(let k=0;k<40&&!studioButton('填入候选公式');k++)await new Promise(resolve=>setTimeout(resolve,20))
  check(studioButton('填入候选公式'),'formula from guide '+studio.innerText.slice(-300))
  studioButton('填入候选公式').click()
  const custom=studio.querySelector('.customDesk')
  const customSet=(label,value)=>{const input=custom.querySelector('[aria-label="'+label+'"]');input.value=value;input.oninput()}
  customSet('结果单位','V/s')
  for(const kind of ['折线图','柱状图','散点图']){
   customSet('绘图方式',kind)
   studioButton('确认公式并计算').click()
   check(custom.querySelector('canvas')&&custom.innerText.includes('均值 5')&&custom.innerText.includes('Pearson r = 1'),'derived column '+kind+' '+custom.innerText.slice(-220))
  }
  check(custom.scrollWidth<=custom.clientWidth+2,'custom layout '+[custom.scrollWidth,custom.clientWidth,...[...custom.querySelectorAll('*')].filter(b=>b.scrollWidth>b.clientWidth+2).map(b=>b.tagName+' '+b.className+' '+b.offsetWidth+' '+b.scrollWidth+' '+b.innerText.slice(0,16))])
  const beforeFormula=download
  try{
   download=(_,bytes)=>book=z.unzipSync(bytes)
   await studioButton('下载计算记录 Excel').onclick()
   check(z.strFromU8(book['xl/worksheets/sheet1.xml']).includes('y / x'),'formula evidence')
  }finally{download=beforeFormula}
  customSet('公式','x/(x-2)');studioButton('确认公式并计算').click()
  check(!custom.querySelector('canvas')&&custom.innerText.includes('源行 3'),'no silent omission')
  for(const invalid of ['alert(1)','x.constructor','y;location.reload()','sin(x','1'.repeat(121)]){
   let rejected=false
   try{labExpression(invalid)}catch{rejected=true}
   check(rejected,'unsafe formula '+invalid)
  }
  check(labExpression('-2^2+3*sqrt(4)')(1,2)===2,'operators')
  if(cloudAuth){
   const old=accountCall,confirm=window.confirm
   let calls=0
   const annotate=studioButton('AI 标注目的、变量、公式和作图要求')
   try{
    accountCall=async(a,x)=>{calls++;check(x.study.includes('y / x')&&!x.study.includes('读数(V)'),'guide only');return {answer:calls===1?'1,0,200,2,3':calls===2?'1,0,2,2,3':'2,1,3,3,1'}}
    window.confirm=()=>false;await annotate.onclick();check(calls===0,'decline annotation')
    window.confirm=()=>true;await annotate.onclick();check(custom.innerText.includes('未获得有效行号'),'reject invalid line')
    await annotate.onclick();check(custom.innerText.includes('公式 · 2 计算公式')&&!custom.querySelector('canvas'),'annotation never calculates')
    await annotate.onclick();check(custom.innerText.includes('公式 · 2 计算公式')&&!custom.innerText.includes('公式 · 3 绘制')&&custom.innerText.includes('一致 0 / 5'),'mismatched AI evidence rejected')
   }finally{accountCall=old;window.confirm=confirm}
  }
  for(const [name,h,rows,key,expected] of [
   ['单摆','摆长(m),周期(s)',[[1,2],[4,4],[9,6]],'g',Math.PI**2],
   ['自由落体','时间(s),下落距离(m)',[[1,4.9],[2,19.6],[3,44.1]],'g',9.8],
   ['RC 放电','时间(s),放电电压(V)',[[0,10],[1,10/Math.E],[2,10/Math.E**2]],'τ',1]
  ]){
   await accept([new File([h+'\n'+rows.map(r=>r.join(',')).join('\n')],name+'.csv')])
   const results={}
   check(selectedStudy?.name===name+'.csv','auto '+name)
   auditStudy(selectedStudy,'模拟',key+' = '+expected.toFixed(6)+(key==='g'?' m/s²':' s'),true,null,[],null,results)
   check(results.findings[0]?.group==='matched'&&Math.abs(results.findings[0].expected-expected)<1e-8,'reference '+name)
  }
  await accept([new File(['伸长量,力\n1,1\n2,2\n3,3'],'单位不明.csv')])
  check(!document.body.classList.contains('inStudio')&&$('conversation').lastElementChild.textContent.includes('请先核对表头单位'),'ambiguous units')
  if(!cloudAuth){
   const oldConfirm=window.confirm
   try{
    window.confirm=()=>true
    $('newChat').click()
    await refresh()
    for(let k=0;k<40&&!document.querySelector('.recentExperiments canvas');k++)await new Promise(resolve=>setTimeout(resolve,20))
    const thumb=document.querySelector('.recentExperiments canvas')
    check(thumb,'stored chart thumbnail')
    if(innerWidth>1000)visible(thumb,'home chart thumbnail')
    thumb.closest('button').click()
    for(let k=0;k<60&&!activeJobs.some(j=>j.name.includes('甲组'));k++)await new Promise(resolve=>setTimeout(resolve,20))
    check(activeJobs.length===1&&activeJobs[0].name.includes('甲组')&&activeJobs[0].rows.length===6,'restore selected version '+$('conversation').innerText.slice(-120))
    check(Math.abs(fitScenario(activeJobs[0].run(true).study).a-100)<1e-8,'restored fit')
    await new Promise(r=>setTimeout(r,80))
    check(studio.getBoundingClientRect().width>0&&studio.querySelector('.healthStats')&&!document.body.classList.contains('split'),'restored workspace')
   }finally{window.confirm=oldConfirm}
  }
  await fetch('/done',{method:'POST',body:'PASS upload and drop '+innerWidth+'x'+innerHeight})
 }catch(e){await fetch('/done',{method:'POST',body:String(e.stack||e)})}
}
const test=async()=>{
 try{
 const check=(v,t)=>{if(!v)throw Error(t)}
 const zz=await scriptLoad('index.js','fflate')
 check(!$('sample')&&!$('demoLab')&&!$('welcome').textContent.includes('样例')&&!$('ideas').children.length,'no built-in examples')
 const pendingZip=accept([new File([zz.zipSync({'spring.csv':zz.strToU8('伸长量(cm),力(N)\n1,1\n2,2\n3,3\n4,4'),'chem.tsv':zz.strToU8('浓度\t吸光度\n1\t2\n2\t4\n3\t6\n4\t11')})],'demo.zip')])
 check($('conversation').textContent.includes('正在解压'),'immediate acknowledgement')
 $('question').value='请帮我分析这个压缩包';form.requestSubmit()
 await pendingZip
 const receiptUI=$('conversation').querySelector('.uploadReply')
 check(receiptUI.textContent.includes('2 张表')&&receiptUI.textContent.includes('8 组数据')&&!receiptUI.querySelector('details').open,'compact summary')
 check(receiptUI.firstChild.textContent.includes('力(N) 范围 1 至 4')&&receiptUI.querySelector('.primary'),'batch range and reanalysis')
 check($('conversation').lastElementChild.textContent.includes('100 N/m')&&!$('question').value,'queued chat result')
 const work=$('studio')
 const tool=name=>[...work.querySelectorAll('button')].find(b=>b.textContent===name)
 const switcher=work.querySelector('[aria-label=当前分析表]')
 check(work.querySelector('.studioPlot svg').getBoundingClientRect().width>120&&work.innerText.includes('100 N/m'),'analysis result visible')
 tool('图表').click();tool('残差图').click()
 check(work.querySelector('.studioPlot').textContent.includes('拟合残差'),'workbench residual')
 tool('分析图').click()
 switcher.selectedIndex=1;switcher.onchange()
 check(selectedStudy.name==='chem.tsv'&&!work.querySelector('.studioPlot').textContent.includes('拟合残差'),'switch dataset')
 const savedDownload=download
 let switchedDoc=''
 try{
  download=(name,bytes)=>{switchedDoc=zz.strFromU8(zz.unzipSync(bytes)['word/document.xml'])}
  await tool('报告草稿 Word').onclick()
  check(switchedDoc.includes('chem.tsv')&&!switchedDoc.includes('spring.csv'),'download visible table')
 }finally{download=savedDownload}
 $('question').value='这张图怎么看？';form.requestSubmit()
 check($('conversation').lastElementChild.innerText.includes('chem.tsv')&&$('conversation').lastElementChild.innerText.includes('均方根误差'),'chat follows visible graph')
 switcher.selectedIndex=0;switcher.onchange()
 const go=[...$('conversation').querySelectorAll('button')].filter(b=>b.textContent==='确认并绘图')
 $('deskOpen').click()
 check(!deskPane.hidden&&deskPane.querySelectorAll('.deskItem').length===2,'file desk')
 $('deskSearch').value='吸光度';$('deskSearch').oninput()
 check(deskPane.querySelectorAll('.deskItem').length===1&&deskPane.textContent.includes('chem.tsv'),'desk search')
 const preview=deskPane.querySelector('.deskItem details')
 preview.open=true;preview.ontoggle()
 check(preview.querySelectorAll('tr').length===5,'source preview')
 $('deskSearch').value='';$('deskSearch').oninput()
 check(go.length===2&&$('conversation').textContent.includes('影响最大'),$('conversation').textContent)
 go[0].click();check(selectedStudy?.summary.includes('100 N/m'),$('labResult').textContent)
 const quiz=launchPractice(selectedStudy)
 quiz.answer.value='4';quiz.check.click()
 check(quiz.info.textContent.includes('数值符合'),'quiz count')
 quiz.next.click();quiz.answer.value='90';quiz.check.click()
 check(quiz.info.textContent.includes('参考值 100'),'quiz wrong')
 quiz.next.click();quiz.skip.click();quiz.next.click()
 quiz.answer.value='检查单位并保留原始数据';quiz.check.click()
 check(quiz.info.textContent.includes('已提及关键词'),'concept feedback')
 quiz.next.click();check(quiz.info.textContent.includes('回答 90'),'quiz history')
 const beforeCompare=JSON.stringify(selectedStudy.data)
 const contrast=studyContrast(selectedStudy)
 contrast.list.selectedIndex=2;contrast.list.onchange()
 check(contrast.result.textContent.includes('源行 4')&&JSON.stringify(selectedStudy.data)===beforeCompare,'comparison')
 const testPoints={i:0,data:[[1,2],[2,4],[3,6],[4,20]]}
 check(Math.abs(fitScenario(testPoints).a-5.6)<1e-10&&Math.abs(fitScenario(testPoints,3).a-2)<1e-10,'refit')
 $('report').value='劲度系数为 1 N/cm\nk = 90 N/m\nR² = 1.000\n样本量为 4'
 await [...$('conversation').querySelectorAll('button')].find(b=>b.textContent==='绘图并核验').onclick()
 const result=$('conversation').textContent
 check(result.includes('数值不符')&&result.split('数值一致').length===4,result.slice(-500))
 const panelAudit=$('conversation').querySelector('.auditReview')
 const wrong=panelAudit.querySelector('[data-group=error]')
 const good=panelAudit.querySelector('[data-group=matched]')
 check(wrong.open&&!good.open,'audit priorities')
 const contextPanel=wrong.querySelector('details')
 contextPanel.open=true;contextPanel.ontoggle()
 check(contextPanel.textContent.includes('k = 90 N/m')&&contextPanel.textContent.includes('R² = 1.000'),'report context')
 const filterAudit=panelAudit.querySelector('input')
 filterAudit.value='R²';filterAudit.oninput()
 check(wrong.hidden&&good.open,'audit search')
 filterAudit.value='';filterAudit.oninput()
 check(!wrong.hidden&&!good.open,'audit reset')
 const revision=$('conversation').querySelector('.revisionBox')
 check(revision&&revision.querySelector('button').disabled,'opt in')
 revision.querySelector('input').click()
 const corrected=revision.querySelector('button').onclick()
 check(corrected.revised.includes('k = 100 N/m')&&!corrected.trace.includes('修订副本 · 当前草稿\n\n数值不符')&&$('report').value.includes('k = 90 N/m'),'preserve original')
 const body='理论值 k = 80 N/m\r\nk = 0.70 N/cm，k = 0.70 N/cm\r\nR² = 0.85\r\nk = 80\r\nk = 1 × 10² N/m\r\nk = 1 × 2 N/m'
 const edits=[]
 auditStudy(selectedStudy,'demo',body,true,null,edits)
 check(edits.length===3&&edits[2].key==='R²',JSON.stringify(edits))
 const partial=reviseText(body,[edits[1],edits[2]])
 check(partial.includes('k = 0.70 N/cm，k = 1.00 N/cm\r\nR² = 1.00')&&partial.includes('理论值 k = 80 N/m'),'positional revision')
 const reviewedPartial=auditStudy(selectedStudy,'demo',partial,true)
 check((reviewedPartial.match(/\n数值不符/g)||[]).length===1&&reviewedPartial.includes('假设值')&&reviewedPartial.includes('复合表达式'),reviewedPartial)
 const notation='k = 1.00 × 10² N/m\r\nk = 9.00 × 10¹ N·m⁻¹\r\nk = 1.00*10^2 N/m\r\nk = 1.00e+2 N/m\r\nk = 9.0 × 10^−1 N/cm\r\nk = 1.00 × 10² ± 3 N/m\r\nk = 2e999 N/m'
 const numEdits=[]
 const notationCheck=auditStudy(selectedStudy,'notation',notation,true,null,numEdits)
 check(numEdits.length===2&&(notationCheck.match(/数值一致/g)||[]).length===3&&notationCheck.includes('未验证 ± 项来源')&&notationCheck.includes('超出范围'),notationCheck)
 const fixedNotation=reviseText(notation,numEdits)
 const intervals=[],intervalAudit={}
 auditStudy(selectedStudy,'ranges','k = (1.00 ± 0.02) × 10² N/m\nk = 0.99 ± 0.02 N/cm\nk = 90 N/m ± 3 N/m\nk = 100 ± -1 N/m\n理论值 k = 50 ± 1 N/m\nk = 100 ± 5%\nk = 100 ± 2 N/m × 5',true,null,intervals,null,intervalAudit)
 const ranges=intervalAudit.findings.map(f=>f.result)
 check(!intervals.length&&ranges.length===7&&ranges[0].includes('[98, 102]')&&ranges[1].includes('数值不符')&&ranges[1].includes('位于报告区间')&&ranges[2].includes('不在报告区间')&&ranges[3].includes('非负')&&ranges[4].includes('假设值')&&ranges[5].includes('单位')&&ranges[6].includes('复合表达式'),JSON.stringify(ranges))
 check(fixedNotation.includes('1.000 × 10² N·m⁻¹')&&fixedNotation.includes('1.000 × 10^0 N/cm')&&!auditStudy(selectedStudy,'notation',fixedNotation,true).includes('数值不符'),fixedNotation)
 check(reportNumber('−1.20×10⁻³').value===-.0012&&reportNumber('1.20×10⁻³').tolerance===.5*10**-5,'superscript precision')
 $('report').value=''
 const priorConfirm=window.confirm
 const partialPlan=await prepareLabPlan(latestBatch,'第 2 张只做统计')
 check(!partialPlan.choices[0].checked&&partialPlan.choices[1].checked&&partialPlan.statsOnly.checked,'plan target')
 const statsBundle=zz.unzipSync(await partialPlan.start.onclick())
 const log=JSON.parse(zz.strFromU8(statsBundle['execution.json']))
 const subset=JSON.parse(zz.strFromU8(statsBundle['resume.labdesk']))
 check(subset.groups.flat().length===1&&subset.groups[0][0].name==='chem.tsv'&&!subset.groups[0][0].report,'selected tables only')
 const readExcel=bytes=>workbookSheets(new File([bytes],'results.xlsx'))
 check((await readExcel(statsBundle['01/analysis.xlsx'])).some(s=>s.label==='各列统计'&&!s.error),'stats workbook')
 check(log.inputs.length===1&&log.inputs[0].name==='chem.tsv'&&statsBundle['01/statistics.txt']&&!statsBundle['01/curve.svg'],'plan outputs')
 const askStudy=q=>{$('question').value=q;form.requestSubmit()}
 askStudy('改成 MATLAB 风格，空心圆，公式放左上')
 check(serializeStudy('fit').includes('#0072bd')&&serializeStudy('fit').includes('R² =')&&currentGraph.svg.querySelector('circle').getAttribute('fill')==='white','style')
 askStudy('查看残差图')
 check($('conversation').lastElementChild.textContent.includes('重新分析'),'prevent stale chart')
 quickAnalyze(latestBatch)
 askStudy('查看残差图')
 check(work.querySelector('.studioPlot svg')?.textContent.includes('拟合残差')&&work.querySelectorAll('.studioPlot circle').length===4,'workbench residual after refresh')
 const pngBlob=new Blob([await studyPng(serializeStudy('residual'),1800)])
 check((await createImageBitmap(pngBlob)).width===1800,'png')
 $('sgTitle').value='Spring chart';$('sgTitle').dispatchEvent(new Event('input',{bubbles:true}))
 askStudy('分析第 2 张')
 check(selectedStudy?.name==='chem.tsv','switch study')
 askStudy('比较拟合')
 check($('conversation').textContent.includes('验证 RMSE'),'compare')
 askStudy('诊断异常点')
 check($('conversation').textContent.includes('最大绝对残差'),'diagnose')
 askStudy('上一张')
 check(selectedStudy?.name==='spring.csv','previous study')
 const cross=studyInsight({...selectedStudy,i:0,data:[[1,2],[2,4],[3,6],[4,8],[5,10],[6,12]]},'比较')
 const errors=cross.match(/线性 · RMSE (\S+) · 验证 RMSE (\S+)/)
 check(errors&&errors.slice(1).every(v=>Math.abs(Number(v))<1e-12),cross)
 if(cloudAuth){
  await accountReady;window.confirm=()=>true
  $('engine').value='platform';$('engine').onchange()
  const original=accountCall,requests=[]
  accountCall=async(a,x)=>{if(a==='model')requests.push(x.study);return original(a,x)}
  for(const q of ['解释弹簧实验','再解释一下']){$('question').value=q;await form.onsubmit({preventDefault(){}})}
  check(requests[1]?.includes('解释弹簧实验'),'follow up')
  askStudy('下一张')
  $('question').value='怎么理解这条曲线';await form.onsubmit({preventDefault(){}})
  check(requests[2]&&!requests[2].includes('弹簧'),JSON.stringify([selectedStudy?.name,requests]))
  accountCall=original;$('engine').selectedIndex=0
 }
 window.confirm=()=>true
 $('deskOpen').click()
 const interrupted=latestBatch.onclick()
 check(deskPane.textContent.includes('停止处理'),'desk stop')
 ;[...deskPane.querySelectorAll('button')].find(b=>b.textContent==='停止处理').click()
 await interrupted
 check(deskPane.textContent.includes('已停止'),'cancelled')
 const bundle=zz.unzipSync(await latestBatch.onclick())
 check(!deskPane.hidden&&deskPane.textContent.includes('已结束'),'batch kept desk visible')
 $('deskOpen').click()
 check(deskPane.textContent.includes('下载 ZIP')&&deskPane.textContent.includes('100 N/m'),'desk download')
 check(zz.strFromU8(bundle['01/curve.svg']).includes('Spring chart')&&!zz.strFromU8(bundle['02/curve.svg']).includes('Spring chart'),'title isolation')
 check(zz.strFromU8(bundle['01/residual.svg']).includes('拟合残差')&&zz.strFromU8(bundle['01/curve.svg']).includes('#0072bd'),'batch style')
 const docParts=zz.unzipSync(bundle['01/draft.docx'])
 check(bundle['01/analysis.xlsx']&&bundle['02/analysis.xlsx'],'separate workbooks')
 const xmlKey='word/document.xml'
 const first=zz.strFromU8(docParts[xmlKey])
 check(first.includes('100 N/m')&&first.includes('w:tbl')&&docParts['word/media/fit.png'].length>500,'draft')
 const split=first.replace('<w:tc>','<w:tc><w:p><w:r><w:t>k = 9</w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>0 N/m，k = 90 N/m</w:t></w:r></w:p>')
 const testWord=new File([zz.zipSync({...docParts,[xmlKey]:zz.strToU8(split)})],'spring.docx')
 const originalText=await readDocument(testWord)
 const fixes=[]
 auditStudy(activeJobs[0].run().study,'spring.docx',originalText,true,null,fixes)
 check(fixes.length===2,'word candidates '+JSON.stringify(fixes))
 const fixedWord=zz.unzipSync(await reviseWord(testWord,originalText,[fixes[0]]))
 const bodyXml=zz.strFromU8(fixedWord[xmlKey])
 check(bodyXml.includes('k = 1</w:t>')&&bodyXml.includes('<w:b/>')&&bodyXml.includes('00 N/m，k = 90 N/m')&&bodyXml.includes('<w:tbl>'),'word split format')
 for(const [k,bytes] of Object.entries(docParts))if(k!==xmlKey)check(bytes.length===fixedWord[k].length&&bytes.every((v,i)=>fixedWord[k][i]===v),'word retained '+k)
 check(await readDocument(testWord)===originalText,'immutable word')
 const exponentDoc=first.replace('<w:body>','<w:body><w:p><w:r><w:t>k = 1.00 × 10</w:t></w:r><w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:t>2</w:t></w:r><w:r><w:t> N/m</w:t></w:r></w:p>')
 const expFile=new File([zz.zipSync({...docParts,[xmlKey]:zz.strToU8(exponentDoc)})],'exponent.docx')
 const expLine=(await readDocument(expFile)).split('\n')[0]
 check(expLine==='k = 1.00 × 10² N/m'&&auditStudy(activeJobs[0].run().study,'word',expLine,true).includes('数值一致'),'formatted superscript '+expLine)
 docParts[xmlKey]=zz.strToU8(first.replace('<w:body>','<w:body><w:p><w:r><w:t>学校封面</w:t></w:r></w:p><w:p><w:r><w:t>{{分析</w:t></w:r><w:r><w:t>结果}}</w:t></w:r></w:p>'))
 const merged=zz.unzipSync(await mergeStudyDoc(zz,await unpackLab(new File([zz.zipSync(docParts)],'模板.docx')),bundle['02/draft.docx']))
 const finalXml=zz.strFromU8(merged[xmlKey])
 check(finalXml.includes('学校封面')&&!finalXml.includes('{{分析')&&finalXml.indexOf('chem.tsv')<finalXml.indexOf('spring.csv')&&Object.keys(merged).filter(k=>k.endsWith('.png')).length===2&&!new DOMParser().parseFromString(finalXml,'application/xml').querySelector('parsererror'),'merge')
 check(bundle['01/curve.svg']&&zz.strFromU8(bundle['02/summary.txt']).includes('幂律')&&zz.strFromU8(bundle['01/points.csv']).includes('2,0.01,1'),'batch results')
 const localTemplate=(title,filename)=>new File([zz.zipSync({...docParts,[xmlKey]:zz.strToU8(zz.strFromU8(docParts[xmlKey]).replace('学校封面',title))})],filename)
 const courseFiles=[new File(['x,y\n1,2\n2,4\n3,6'],'A/first.csv'),localTemplate('第一课程封面','A/模板.docx'),new File(['x,y\n1,3\n2,6\n3,9'],'B/second.csv'),localTemplate('第二课程封面','B/模板.docx')]
 await accept(courseFiles)
 check(latestBatch.template.value==='local'&&activeJobs.every(j=>j.templateChoice.value),'local word template choice')
 const localDocs=zz.unzipSync(await latestBatch.onclick())
 const coverOf=key=>zz.strFromU8(zz.unzipSync(localDocs[key+'/draft.docx'])[xmlKey])
 check(coverOf('01').includes('第一课程封面')&&!coverOf('01').includes('第二课程封面')&&coverOf('02').includes('第二课程封面')&&!coverOf('02').includes('第一课程封面'),'independent templates')
 check(JSON.parse(zz.strFromU8(localDocs['execution.json'])).inputs[1].wordTemplate==='B/模板.docx','template provenance')
 await accept([...courseFiles,localTemplate('备用封面','A/备用模板.docx')])
 check(!await latestBatch.onclick()&&latestBatch.batchStatus.textContent.includes('多份 Word'),'ambiguous template')
 const skipWord=await prepareLabPlan(latestBatch,'不要生成 Word 草稿，只做统计')
 check(!skipWord.start.disabled&&!zz.unzipSync(await skipWord.start.onclick())['01/draft.docx'],'stats bypass templates')
 activeJobs[0].templateChoice.value=''
 activeJobs[0].templateChoice.dispatchEvent(new Event('change',{bubbles:true}))
 check(!latestBatch.resultBytes,'template invalidates old result')
 const optDefault=zz.unzipSync(await latestBatch.onclick())
 check(!zz.strFromU8(zz.unzipSync(optDefault['01/draft.docx'])[xmlKey]).includes('封面')&&zz.strFromU8(zz.unzipSync(optDefault['02/draft.docx'])[xmlKey]).includes('第二课程封面'),'default template isolation')
 await accept([new File(['伸长量(cm),力(N)\n1,1\n2,2\n3,3'],'spring.csv'),new File(['k = 90 N/m'],'spring.md')])
 const audited=zz.unzipSync(await latestBatch.onclick())
 check(latestBatch.parentNode.querySelector('.auditReview [data-group=error]')&&zz.strFromU8(audited['01/summary.txt']).includes('人工复核'),'batch issue categories')
 check((await readExcel(audited['01/analysis.xlsx'])).some(t=>t.label==='核验清单'&&!t.error),'individual audit workbook')
 await accept([
  new File(['伸长量(cm),力(N)\n1,1\n2,2\n3,3'],'one/A.csv'),
  new File(['合成练习\n=2+3 k = 90 N/m'],'one/A.md'),
  new File(['x,y\n1,2\n2,4\n3,6'],'two/B.csv'),
  new File(['斜率 = 2.0'],'two/B.md'),
  new File(['x,y\n1,3\n2,6\n3,9'],'three/C.csv'),
  new File(['x,y\n1,4\n2,8\n3,12'],'four/D.csv'),new File([''],'four/D.md')
 ])
 const auditPack=zz.unzipSync(await latestBatch.onclick())
 const reviewTabs=await readExcel(auditPack['audit-overview.xlsx'])
 const overviewRows=reviewTabs.find(t=>t.label==='核验概览').matrix
 const auditRows=reviewTabs.find(t=>t.label==='核验清单').matrix
 check(overviewRows[1][4]==='1'&&overviewRows[2][4]==='0'&&overviewRows[2][7]==='1'&&overviewRows[3][3]==='未关联报告'&&!overviewRows[3][4]&&overviewRows[4][3].includes('核验未完成'),JSON.stringify(overviewRows))
 check(auditRows[1][4]==='2'&&auditRows[1][5]==='=2+3 k = 90 N/m'&&auditRows[1][6].includes('100 N/m')&&auditRows[2][2]==='two/B.md','quote and formula safety')
 await accept([new File(['x,y\n1,1\n2,2\n3,3'],'late1.csv'),new File(['x,y\n1,2\n2,4\n3,6'],'late2.csv')])
 activeJobs[1].run()
 await accept([new File(['斜率 = 3.0'],'补传.md')])
 const latePicker=[...document.querySelectorAll('[aria-label="报告关联表格"]')].at(-1)
 check(latePicker.selectedOptions[0].text.includes('late2.csv'),'pick active worksheet')
 await [...latePicker.parentNode.querySelectorAll('button')].find(b=>b.textContent==='关联并核验').onclick()
 check(!activeJobs[0].report.value&&activeJobs[1].report.value==='0'&&activeJobs[1].reports.length===1,'attach only to chosen table')
 activeJobs[1].y.onchange()
 check(activeJobs[1].report.value==='0','keep attached report after preview')
 const lateOutput=zz.unzipSync(await latestBatch.onclick())
 check(!lateOutput['01/audit.txt']&&zz.strFromU8(lateOutput['02/audit.txt']).includes('数值不符'),'late report batch')
 activeJobs[1].run()
 await accept([new File(['斜率 = 2.0'],'补传.md')])
 const secondPicker=[...document.querySelectorAll('[aria-label="报告关联表格"]')].at(-1)
 await [...secondPicker.parentNode.querySelectorAll('button')].find(b=>b.textContent==='关联报告').onclick()
 check(!latestBatch.resultBytes&&activeJobs[1].reports[1].name==='补传 (2).md'&&activeJobs[1].reports[0].name==='补传.md','late attachment versions')
 const newOutput=zz.unzipSync(await latestBatch.onclick())
 check(zz.strFromU8(newOutput['02/audit.txt']).includes('数值一致'),'new report selected')
 const diffPanel=activeJobs[1].compareReports.onclick()
 diffPanel.before.selectedIndex=diffPanel.after.selectedIndex
 await diffPanel.run.onclick()
 check(diffPanel.status.textContent.includes('不同')&&diffPanel.dialog.open,'diff requires distinct files')
 diffPanel.before.selectedIndex=0
 const deltaReport=await diffPanel.run.onclick()
 check(deltaReport.items[0].status==='由不符变为吻合'&&activeJobs[1].report.value==='1','report pair')
 const deltaTabs=await readExcel(reportDiffExcel(zz,deltaReport.study,deltaReport.records,deltaReport.items))
 check(deltaTabs[0].matrix[1][4].includes('3.0')&&deltaTabs[0].matrix[2][4].includes('2.0'),'diff Excel')
 const makeReview=body=>{const rv={};auditStudy(deltaReport.study,'test',body,true,null,[],null,rv);return rv}
 const changed=reportChanges(makeReview('斜率 = 2\nR² = 0.8\n样本量 = 3'),makeReview('斜率 = 4\n样本量 = 3\n样本量 = 4'))
 check(changed.map(t=>t.status).join('/')==='由吻合变为不符/新版未识别/多处出现，需逐条核对','avoid false fixes')
 askStudy('第 2 张对照两版报告')
 const diffDialog=document.querySelector('dialog[open] [aria-label="新版"]')
 check(diffDialog?.value==='1','diff command')
 diffDialog.closest('dialog').close()
 const lateCopy=deskSnapshot(true,activeJobs)
 lateCopy.archives=await packAttachments([deskGroups[0]],30000000)
 restoreTables(lateCopy,false)
 check(!activeJobs[0].report.value&&activeJobs[1].report.selectedOptions[0].text==='补传 (2).md','preserve explicit choice in archive')
 activeJobs[1].report.selectedIndex=1
 activeJobs[1].report.dispatchEvent(new Event('change',{bubbles:true}))
 check(!latestBatch.resultBytes&&activeJobs[1].reportChoice.name==='补传.md','clear stale archived result')
 const separateFiles={
  'A/data.csv':'x,y\n1,1\n2,2\n3,3','A/data.md':'斜率 = 1','A/实验要求.md':'至少记录 5 组数据。请完成误差分析。',
  'B/data.csv':'x,y\n1,3\n2,6\n3,9','B/data.md':'斜率 = 3','B/指导书.md':'至少记录 3 组数据。请给出拟合方程。'
 }
 const guidePack=()=>new File([zz.zipSync(Object.fromEntries(Object.entries(separateFiles).map(([k,v])=>[k,zz.strToU8(v)])))],'guides.zip')
 await accept([guidePack()])
 check(latestBatch.guide.value==='local'&&activeJobs.every(j=>j.report.value),'local guide mapping')
 const guideTask=await prepareLabPlan(latestBatch,'全部处理')
 const localBundle=zz.unzipSync(await guideTask.start.onclick())
 const firstAudit=zz.strFromU8(localBundle['01/audit.txt']),secondAudit=zz.strFromU8(localBundle['02/audit.txt'])
 check(firstAudit.includes('组数不足')&&firstAudit.includes('A/实验要求.md')&&!firstAudit.includes('B/指导书.md')&&secondAudit.includes('行数达到要求')&&!secondAudit.includes('误差分析')&&secondAudit.includes('B/指导书.md'),'independent guide evidence')
 check(JSON.parse(zz.strFromU8(localBundle['execution.json'])).inputs[1].guide==='B/指导书.md','guide manifest')
 activeJobs[0].guideChoice.value=''
 activeJobs[0].guideChoice.dispatchEvent(new Event('change',{bubbles:true}))
 check(!latestBatch.resultBytes&&!latestBatch.parentNode.querySelector('[data-zip]'),'invalidate after guide change')
 separateFiles['A/指导补充.md']='请给出决定系数。'
 await accept([guidePack()])
 check(activeJobs[0].guideChoice.value==='pending'&&!await latestBatch.onclick()&&latestBatch.batchStatus.textContent.includes('多份指导书'),'ambiguous guide guard')
 activeJobs[0].guideChoice.value=''
 const isolated=zz.unzipSync(await latestBatch.onclick())
 check(!zz.strFromU8(isolated['01/audit.txt']).includes('要求对照')&&zz.strFromU8(isolated['02/audit.txt']).includes('B/指导书.md'),'local opt-out')
 await accept([new File(['x,y\n1,2\n2,4\n3,6'],'data.csv'),new File(['bad'],'模板.docx')])
 const fallback=zz.unzipSync(await latestBatch.onclick())
 check(fallback['01/draft.docx']&&zz.strFromU8(fallback['index.txt']).includes('保留默认草稿'),'template fallback')
 check(zz.strFromU8(audited['01/audit.txt']).includes('数值不符'),'batch audit')
 check(Math.abs(tCritical95(1)-12.706204736)<1e-7&&Math.abs(tCritical95(4)-2.776445105)<1e-7&&Math.abs(tCritical95(100)-1.983971519)<1e-7,'t critical')
 const known=describeSeries([1,2,3,4,5])
 check(known.mean===3&&known.variance===2.5&&Math.abs(known.half-1.96324316)<1e-7,'statistics')
 await accept([new File(['质量 (g)\n1\n2\n3\n4\n5'],'mass.txt')])
 const stats=activeJobs[0].stats
 const limit=stats.box.querySelector('input')
 limit.value='0.3';limit.oninput()
 check(stats.report().includes('0.72801099')&&stats.box.querySelectorAll('[title]').length>=4,stats.report())
 check(zz.strFromU8(zz.unzipSync(await latestBatch.onclick())['01/statistics.txt']).includes('平均值 3'),'statistics export')
 await accept([new File(['x,y,z\n1,2,3\n2,,6\n3,6,9'],'missing.csv')])
 const note=activeJobs[0].stats.report()
 check(note.includes('源行 3')&&note.includes('平均值 6'),note)
 const missingJob=activeJobs[0],editor=missingJob.cleanOpen()
 editor.select.selectedIndex=1;editor.select.onchange()
 editor.line.value='3';editor.value.value='4';editor.apply.click()
 check(!missingJob.edits.length,'require source')
 editor.reason.value='paper record';editor.apply.click()
 check(missingJob.stats.report().includes('平均值 4')&&missingJob.run&&validEdits(missingJob),'correction')
 check(compareClean(missingJob).includes('修正前 无法计算')&&compareClean(missingJob).includes('工作副本 线性斜率 2'),'before after')
 editor.undo.click()
 check(missingJob.rows[1][1]===''&&!missingJob.run&&missingJob.stats.report().includes('源行 3'),'undo')
 editor.value.value='4';editor.reason.value='verified';editor.apply.click();editor.close.click()
 const repaired=zz.unzipSync(await latestBatch.onclick())
 const roundTrip=await workbookSheets(new File([repaired['01/analysis.xlsx']],'analysis.xlsx'))
 const sheetBy=label=>roundTrip.find(t=>t.label===label)?.matrix
 check(roundTrip.every(t=>!t.error)&&sheetBy('原始读数')[2][2]===''&&sheetBy('工作数据')[2][2]==='4'&&sheetBy('修改记录')[1][0]==='3'&&sheetBy('拟合明细')[2][0]==='3','xlsx '+JSON.stringify(roundTrip.map(t=>t.error)))
 const special=await workbookSheets(new File([resultWorkbook(zz,{name:'a&b',cols:['x'],rows:[['=2+3']],start:2,edits:[]},{},'')],'safe.xlsx'))
 check(special[1].matrix[1][1]==='=2+3','literal Excel text')
 check(JSON.parse(zz.strFromU8(repaired['01/changes.json'])).changes[0].line===3,'export changes')
 const beforeResume=deskGroups.length
 const resumeData=JSON.parse(zz.strFromU8(repaired['resume.labdesk']))
 check(resumeData.groups[0].length===1&&!resumeData.archives.some(Boolean),'scope of result snapshot')
 await accept([new File([latestBatch.resultBytes],'分析结果.zip')])
 check(deskGroups.length===beforeResume+1&&activeJobs.length===1&&activeJobs[0].rows[1][1]==='4'&&activeJobs[0].edits[0].line===3,'resume result zip')
 check(zz.strFromU8(zz.unzipSync(await latestBatch.onclick())['01/points.csv'])===zz.strFromU8(repaired['01/points.csv']),'reproduce points')
 const problems=columnIssues({start:2,rows:['1','2','3','4','4','90'].map(v=>[v])},0)
 check(problems.outlier[0]===7&&problems.repeat[0][0]===6,'anomaly')
 const book=new File([await (await fetch('/workbook')).arrayBuffer()],'demo.xlsx')
 await accept([new File(['A,B,C,D\n1,2,3,3\n2,3,4,2\n3,4,5,1'],'groups.csv')])
 const groupsJob=activeJobs[0],cmp=groupsJob.compare
 cmp.checks[2].checked=true;cmp.method.selectedIndex=2
 const anova=cmp.run.onclick()
 check(Math.abs(anova.f-3)<1e-10&&Math.abs(anova.p-.125)<1e-10,'anova')
 check(zz.strFromU8(zz.unzipSync(await latestBatch.onclick())['01/comparison.txt']).includes('p = 0.125'),'anova export')
 cmp.checks[2].checked=false;cmp.method.selectedIndex=1
 check(!cmp.run.onclick()&&cmp.box.textContent.includes('差值没有波动'),'zero variance')
 cmp.checks[1].checked=false;cmp.checks[3].checked=true;cmp.method.selectedIndex=0
 check(cmp.run.onclick().matrix[0][1]===-1&&cmp.box.querySelector('table'),'correlation')
 const paired=compareColumns({cols:['a','b'],rows:[['2','1'],['4','2'],['6','3']],start:2,name:'paired'},[0,1],1)
 const design=['A,B,Y']
 for(const a of [-1,1])for(const b of [-1,1])for(const e of [-1,1])design.push([a,b,10+2*a-3*b+e].join(','))
 await accept([new File([design.join('\n')],'regression.csv')])
 const multi=activeJobs[0].compare
 multi.open(3)
 const fitted=multi.run.onclick()
 check(fitted.coef.every((v,i)=>Math.abs(v-[10,2,-3][i])<1e-10)&&fitted.se.every(v=>Math.abs(v-Math.sqrt(.2))<1e-10)&&Math.abs(fitted.q-13/14)<1e-10,'multiple regression')
 check(zz.unzipSync(await latestBatch.onclick())['01/regression.csv'],'regression export')
 const recipe=JSON.parse(JSON.stringify(captureRecipe(activeJobs[0])))
 check(!('rows' in recipe)&&recipe.target==='Y','recipe fields')
 await accept([new File([design.map(line=>line.split(',').reverse().join(',')).join('\n')],'reverse.csv')])
 const reversed=activeJobs[0]
 applyRecipe(recipe,reversed)
 check(reversed.x.selectedIndex===2&&reversed.y.selectedIndex===1&&reversed.compare.target.selectedIndex===0,'recipe columns')
 check(reversed.comparison.coef.every((v,i)=>Math.abs(v-[10,-3,2][i])<1e-9),'recipe regression')
 let refusedUnit=false
 try{applyRecipe({...recipe,x:'A(mm)'},reversed)}catch(e){refusedUnit=e.message.includes('单位不同')}
 check(refusedUnit&&reversed.x.selectedIndex===2,'reject mismatched unit')
 let singular=false
 try{compareColumns({cols:['A','B','Y'],rows:[[1,2,3],[2,4,1],[3,6,9],[4,8,4]].map(r=>r.map(String)),start:2,name:'singular'},[2,0,1],3)}catch(e){singular=e.message.includes('共线性')}
 check(singular,'singularity guard')
 check(Math.abs(paired.p-(1-Math.sqrt(6/7)))<1e-10&&Math.abs(paired.t-Math.sqrt(12))<1e-10,'paired')
 await accept([book,new File(['[{"time":1,"value":3},{"value":6,"time":2},{"time":3,"value":9}]'],'run.json')])
 check(activeJobs.length===3&&activeJobs[0].name.includes('弹簧实验')&&activeJobs[1].onlyStats,'sheet count '+$('conversation').textContent.slice(-500))
 check($('conversation').textContent.includes('B4 包含公式')&&$('conversation').textContent.includes('跳过隐藏工作表'),'formula and hidden sheet')
 const sheetsOut=zz.unzipSync(await latestBatch.onclick())
 check(zz.strFromU8(sheetsOut['01/points.csv']).includes('4,0.01,1')&&zz.strFromU8(sheetsOut['02/statistics.txt']).includes('平均值 3')&&zz.strFromU8(sheetsOut['03/points.csv']).includes('3,2,6'),'sheet data')
 check(jsonRecords('{"a":[1,2],"b":[3,4]}')[2][1]==='4','array json')
 await accept([new File(['浓度(mg/L),吸光度\n0,0.1\n1,0.3\n2,0.5\n3,0.7'],'cal.csv'),new File(['频率(kHz),输入(V),输出(mV)\n10,1,100\n0.1,1,1000\n1,1,707.1067811865476'],'sweep.csv')])
 const [cal,sweep]=activeJobs
 const [response,factor]=cal.out.querySelectorAll('input')
 response.value='2';check(cal.calibration().includes('不外推'),'range')
 response.value='0.4';factor.value='5';check(cal.calibration().includes('7.5'),cal.calibration())
 check(sweep.spectrum?.cuts.length===1&&Math.abs(sweep.spectrum.cuts[0]-1000)<1e-6,sweep.out.textContent)
 check(practiceDeck(sweep)[1].value===1,'sweep quiz')
 check(practiceDeck({onlyStats:true,cols:['mass'],rows:[['1'],['2'],['3']],start:2})[0].value===2,'stats quiz')
 const results=zz.unzipSync(await latestBatch.onclick())
 check(zz.strFromU8(results['02/gain.csv']).includes('3,100,1,1,0')&&results['02/frequency.svg']&&zz.strFromU8(results['01/summary.txt']).includes('7.5'),'specialist export')
 check((await readExcel(results['02/analysis.xlsx'])).find(s=>s.label==='幅频响应')?.matrix.some(row=>row.join(',')==='3,100,1,1,0'),'frequency workbook')
 check(!state().fileDesk,'workspace consent')
 projectTitle.value='工作区回归'
 deskGroups.forEach(g=>g.persist=true)
 const snapshot=JSON.parse(JSON.stringify(state()))
 check(snapshot.fileDesk.archives.every(a=>a===null),'no attachments by default')
 const archives=await packAttachments([...deskGroups].reverse(),30000000)
 snapshot.fileDesk.archives=archives
 const payload=crypto.getRandomValues(new Uint8Array(50001))
 check(unpackPayload(packPayload(payload)).every((v,i)=>v===payload[i]),'base64 integrity')
 let refused=false
 try{await packAttachments(deskGroups,10)}catch{refused=true}
 check(refused,'size limit')
 const initialGroups=deskGroups.length
 $('conversation').replaceChildren();restore(snapshot)
 check(deskGroups.length===initialGroups&&projectTitle.value==='工作区回归','desk restore')
 check(deskGroups.flatMap(g=>g.jobs).find(j=>j.name==='groups.csv').comparison.matrix[0][1]===-1,'restored correlation')
 check(deskGroups.flatMap(g=>g.jobs).some(j=>j.edits[0]?.reason==='verified'&&validEdits(j)),'changes restored')
 check(deskGroups[0].run.originals[0].name==='cal.csv'&&(await deskGroups[0].run.originals[0].text()).includes('浓度'),'restored file')
 check(packPayload(deskGroups[0].run.resultBytes)===archives.at(-1).result&&archives.at(-1).result,'restored zip')
 check(deskGroups.some(g=>g.jobs.some(j=>j.report?.selectedOptions[0]?.text==='spring.md')),'restored report selection')
 check(activeJobs[0].calibration().includes('7.5')&&activeJobs[1].spectrum.cuts[0]===1000,'restored params')
 check(deskGroups.flatMap(g=>g.jobs).some(j=>j.start===4&&j.name.includes('弹簧实验')),'restored lines')
 const portable=JSON.stringify(deskSnapshot(true))
 $('conversation').replaceChildren();restore({})
 check(!state().fileDesk&&!activeJobs.length,'clear desk')
 await importDesk(new File([portable],'demo.labdesk'))
 check(!state().fileDesk&&deskGroups.length===initialGroups,'import not auto-uploaded')
 await accept([new File(['x,y\n1,2\n2,4\n3,6'],'series.csv'),new File(['至少测量 5 组。请给出拟合方程和误差分析。\n无需绘制残差图。'],'指导书.md'),new File(['拟合方程 y = 2x\n由图2可见，拟合斜率为负。\n图1 散点\n图1 曲线\n见图1。'],'series.md')])
 const plan=await latestBatch.guide.plan.onclick()
 $('question').value='按老师要求检查，不要 Word'
 const autoPlan=await form.onsubmit({preventDefault(){}})
 check(autoPlan.diagnose.checked&&!autoPlan.word.checked&&autoPlan.audit.checked,'plan defaults')
 const planned=zz.unzipSync(await autoPlan.start.onclick())
 check(!planned['01/draft.docx']&&planned['01/audit.txt']&&planned['01/diagnosis.txt'],'planned outputs')
 latestBatch.guide.value=''
 check(!await autoPlan.start.onclick()&&autoPlan.progress.textContent.includes('配置已变化'),'stale plan')
 latestBatch.guide.value='0'
 check(plan.includes('行数不足 2 行')&&!plan.includes('残差图'),plan)
 const reviewed=zz.unzipSync(await latestBatch.onclick())
 const reportText=zz.strFromU8(reviewed['01/audit.txt'])
 check(reviewed['requirements.txt']&&['组数不足','与数据矛盾','编号重复','误差分析 · 未找到文字依据','拟合方程 · 报告第 1 行','由图2'].every(s=>reportText.includes(s))&&!reportText.includes('「见图1」'),reportText)
 let rejected=false
 try{validateDesk({format:'labdesk-1',groups:[[{}]],style:[],name:'test'})}catch{rejected=true}
 check(rejected,'reject malformed')
 const mockFile=(name,text)=>({name,isFile:true,file:ok=>ok(new File([text],name))})
 const directory=(name,children)=>({name,isDirectory:true,createReader(){let i=0;return {readEntries:ok=>ok(children.slice(i,i+=1))}}})
 const labDir=name=>directory(name,[mockFile('data.csv','X,Y\n1,2\n2,4\n3,6'),mockFile('report.md','斜率 = 2')])
 const tree=await collectLabEntries([directory('course',[labDir('A'),labDir('B'),mockFile('.hidden',''),mockFile('misc.exe','')])])
 const review=await folderReview(tree)
 check(review.controls.length===4,'filter folder')
 await review.run.onclick()
 check(activeJobs.length===2&&activeJobs.every(j=>j.report.selectedOptions[0].text===j.name.replace('data.csv','report.md')),'folder report match')
 const copies=await checkCopies([tree[0],tree[2],tree[2]])
 check(copies.unique.length===2&&copies.duplicates.length===2,'copies')
 let conflict=false
 try{await checkCopies([tree[0],new File(['other'],tree[0].name)])}catch{conflict=true}
 check(conflict,'file conflicts')
 const complex='仪器：ABC\n记录日期：示例\n"伸长量, X";"力 ""F"""\ncm;N\n1,0;1,0\n2,0;2,0\n3,0;3,0'
 const jobs=[]
 const pendingImport=importInstrument('instrument.csv',complex,[],jobs)
 const reviewTable=document.querySelector('dialog.cleanDialog[open]')
 check(reviewTable&&reviewTable.querySelector('select').value===';','separator')
 reviewTable.querySelector('input[type=checkbox]').checked=true
 reviewTable.querySelector('button').click()
 check(!reviewTable.open,reviewTable.textContent.slice(-250))
 await pendingImport
 check(jobs[0].start===5&&jobs[0].cols[0]==='伸长量, X cm'&&jobs[0].cols[1]==='力 "F" N'&&jobs[0].run().study.summary.includes('100 N/m'),'instrument header')
 check(instrumentRows('A,"B,C"\n1,2\n3,4').matrix[0][1]==='B,C','quoted separator')
 let broken=false
 try{instrumentRows('A,B\n1,"2',',')}catch{broken=true}
 check(broken,'unclosed quotes')
 await accept([new File(['时间(min),温度(℃)\n0,100\n1,60\n2,40\n3,30'],'cool.csv')])
 const cold=activeJobs[0]
 cold.mode.value='牛顿冷却';cold.mode.onchange()
 let refusedAmbient=false
 try{cold.run()}catch(e){refusedAmbient=e.message.includes('环境温度')}
 check(refusedAmbient,'missing ambient')
 cold.out.querySelector('input').value='20'
 const cooled=cold.run().study
 check(cooled.summary.includes('温差减半时间 60 s')&&cooled.summary.includes('环境温度 20'),cooled.summary)
 const coldAudit=auditStudy(cooled,'cold','时间常数 = 86.56 s\nτ = 20 s',true)
 check(coldAudit.includes('数值一致')&&coldAudit.includes('数值不符'),coldAudit)
 const coldZip=zz.unzipSync(await latestBatch.onclick())
 check(zz.strFromU8(coldZip['01/points.csv']).includes('3,60,60,60,40,'),'cooling trace')
 await accept([new File([latestBatch.resultBytes],'cool.zip')])
 check(activeJobs[0].run().study.summary===cooled.summary,'cooling resume')
 activeJobs[0].out.querySelector('input').value='30'
 let crossed=false
 try{activeJobs[0].run()}catch(e){crossed=e.message.includes('第 5 行')}
 check(crossed,'ambient crossing')
 await accept([new File(['时间(s),A(V),B(V),C(V)\n1,1,2,3\n2,2,4,6\n3,4,4,4'],'repeat.csv')])
 askStudy('画误差棒图')
 const reps=activeJobs[0].compare
 check(reps.method.selectedIndex===4&&reps.box.open,'open error bars')
 const bars=reps.run.onclick()
 reps.checks[3].checked=false
 reps.method.selectedIndex=5;reps.method.onchange()
 check(!reps.checks[3].checked,'retain selected repeat columns')
 reps.checks[3].checked=true
 check(bars.rows[0][3]===2&&bars.rows[0][4]===1&&bars.rows[2][8]===4&&reps.box.querySelectorAll('svg circle').length===3,'sample SD')
 reps.method.selectedIndex=5
 check(Math.abs(reps.run.onclick().rows[0][9]-2-1/Math.sqrt(3))<1e-10,'SE')
 reps.method.selectedIndex=6
 check(Math.abs(reps.run.onclick().rows[0][9]-4.48413771)<1e-6,'t CI')
 const repeatZip=zz.unzipSync(await latestBatch.onclick())
 check(repeatZip['01/error-bars.svg']&&repeatZip['01/repeats.csv']&&(await readExcel(repeatZip['01/analysis.xlsx'])).some(s=>s.label==='重复测量'),'error bars export')
 await accept([new File([latestBatch.resultBytes],'repeats.zip')])
 check(activeJobs[0].comparison?.rows[0][4]===1,'repeat restore')
 let repeatConflict=false
 try{compareColumns({...activeJobs[0],cols:['s','A(V)','B(mV)']},[0,1,2],4)}catch(e){repeatConflict=e.message.includes('单位')}
 check(repeatConflict,'repeat units')
 check((await studyPng(bars.svg,710))[0]===137,'repeat PNG')
 askStudy('用每行均值拟合')
 const meanTable=activeJobs[0]
 check(meanTable.useMean&&selectedStudy?.data[0][1]===2&&selectedStudy.summary.includes('第 4 列 C(V)'),'mean source')
 check(auditStudy(selectedStudy,'means','斜率 = 1.0',true).includes('数值一致'),'mean slope')
 const meanRecipe=captureRecipe(meanTable)
 const meanBundle=zz.unzipSync(await latestBatch.onclick())
 const jointSvg=zz.strFromU8(meanBundle['01/curve.svg'])
 const jointPlot=new DOMParser().parseFromString(jointSvg,'image/svg+xml')
 const whiskers=[...jointPlot.querySelectorAll('path[data-source-row]')]
 check(whiskers.length===3&&jointSvg.includes('95% 置信区间')&&jointSvg.includes('源行 3'),'combined graph')
 check(whiskers.every(w=>{const p=w.getAttribute('d').match(/^M[^ ]+ ([^V]+)V([^M]+)/);return p&&+p[1]<=340&&+p[2]>=60&&+p[1]>=+p[2]}),'error limits inside graph')
 check(!zz.strFromU8(meanBundle['01/residual.svg']).includes('data-source-row'),'residual isolation')
 const jointWord=zz.unzipSync(meanBundle['01/draft.docx'])
 check(zz.strFromU8(jointWord[xmlKey]).includes('95% 置信区间')&&jointWord['word/media/fit.png'].length>500,'mean report')
 check(zz.strFromU8(meanBundle['01/points.csv']).includes('2,1,2,1,2,')&&zz.strFromU8(meanBundle['01/summary.txt']).includes('逐行算术平均'),'mean export')
 await accept([new File([latestBatch.resultBytes],'mean.zip')])
 const resumedMean=activeJobs[0]
 check(resumedMean.useMean&&resumedMean.run().study.data[1][1]===4,'mean restored')
 resumedMean.compare.reset()
 check(!resumedMean.run&&!selectedStudy,'mean reset blocks stale values')
 resumedMean.compare.run.onclick()
 resumedMean.method.onchange()
 check(resumedMean.meanPending&&!resumedMean.run,'pending after recalculation')
 applyRecipe(meanRecipe,resumedMean)
 check(resumedMean.useMean&&resumedMean.run().study.data[0][1]===2,'mean recipe')
 resumedMean.setMean(false)
 check(resumedMean.run().study.data[0][1]===1,'return to single column')
 check(!serializeStudy('fit').includes('data-source-row'),'no stale whiskers')
 resumedMean.setMean(true)
 askStudy('加权拟合')
 check(!resumedMean.run&&resumedMean.out.textContent.includes('源行 4'),'zero SE')
 await accept([new File(['x,A,B\n0,0,2\n1,1,3\n2,4,8'],'weights.csv')])
 askStudy('画误差棒图')
 activeJobs[0].compare.run.onclick()
 askStudy('用每行均值拟合')
 check(Math.abs(fitScenario(selectedStudy).a-2.5)<1e-10,'equal reference')
 askStudy('加权拟合')
 const wstudy=selectedStudy
 check(wstudy?.weights&&Math.abs(wstudy.weights[2]-1/9)<1e-10&&Math.abs(fitScenario(wstudy).a-2)<1e-10,'WLS slope')
 check(auditStudy(wstudy,'weights','斜率 = 2.00',true).includes('数值一致'),'WLS audit')
 const wbundle=zz.unzipSync(await latestBatch.onclick())
 check(wbundle['01/weights.csv']&&zz.strFromU8(wbundle['01/curve.svg']).includes('加权拟合')&&(await readExcel(wbundle['01/analysis.xlsx'])).some(s=>s.label==='拟合权重'),'WLS export')
 await accept([new File([latestBatch.resultBytes],'weighted.zip')])
 check(Math.abs(fitScenario(activeJobs[0].run().study).a-2)<1e-10,'WLS restore')
 askStudy('等权拟合')
 check(!selectedStudy.weights&&Math.abs(fitScenario(selectedStudy).a-2.5)<1e-10,'equal again')
 await accept([new File(['x,y\n1,6\n2,15\n3,28\n4,45\n5,66'],'quadratic.csv')])
 askStudy('第 1 张用二次拟合')
 const curveJob=activeJobs[0]
 check(curveJob.method.value==='二次'&&selectedStudy?.type==='二次','chat quadratic '+curveJob.out.textContent)
 const verified=auditStudy(selectedStudy,'quad','二次项系数 = 2\n一次项系数 = 4\n斜率 = 3',true)
 check(verified.includes('数值一致')&&verified.includes('数值不符')&&verified.includes('暂时无法判断'),verified)
 const curveRecipe=captureRecipe(curveJob)
 const qzip=zz.unzipSync(await latestBatch.onclick())
 const qpoints=zz.strFromU8(qzip['01/points.csv']).trim().split('\n').slice(1)
 check(qpoints.length===5&&qpoints.every(row=>Math.abs(Number(row.split(',')[6]))<1e-9),'quadratic points')
 await accept([new File([latestBatch.resultBytes],'quad.zip')])
 check(activeJobs[0].run().study.type==='二次','quadratic resume')
 for(const kind of fitChoices){
  const table=activeJobs[0]
  table.method.value=kind;table.method.onchange()
  const result=table.run().study
  check(result.type===kind&&result.summary.includes(kind+'拟合')&&fitScenario(result).rm===regress(result.data,kind).rm,'method '+kind)
 }
 applyRecipe(curveRecipe,activeJobs[0])
 check(activeJobs[0].method.value==='二次','fit recipe')
 await accept([new File(['x,y\n0,1\n1,2\n2,3'],'zero.csv')])
 askStudy('用对数拟合')
 check(activeJobs[0].out.textContent.includes('大于零')&&!selectedStudy,'invalid log input')
 {
 await accept([new File(['x,y,备注\r\n1,2,"先测,\r\n\r\n再测""A"""\r\n2,4,正常\r\n3,6,正常'],'notes.csv')])
 const multi=activeJobs[0]
 check(multi.rows.length===3&&multi.rows[0][2]==='先测,\n\n再测"A"'&&multi.card.textContent.includes('源行 3 → 文本行 5'),'multiline parsing')
 const multilineOutput=zz.unzipSync(await latestBatch.onclick())
 const mapped=await readExcel(multilineOutput['01/analysis.xlsx'])
 check(mapped.find(t=>t.label==='源行对照').matrix[1].join(',')==='2,2,4','multiline Excel trace')
 await accept([new File([latestBatch.resultBytes],'notes.zip')])
 check(activeJobs[0].layout.ranges[1][0]===5,'multiline restore')
 await accept([new File([zz.zipSync({'说明.exe':zz.strToU8('x')})],'unknown.zip')])
 const earlyError=$('conversation').lastElementChild
 check(earlyError.innerText.includes('没有找到可直接计算的数据表')&&earlyError.previousElementSibling.innerText.includes('已上传')&&earlyError.innerText.includes('重新上传'),'immediate compact ZIP advice '+earlyError.previousElementSibling.innerText.slice(0,100))
 askStudy('分析这个压缩包')
 await fetch('/stage-invalid-archive')
 check($('conversation').lastElementChild.textContent.includes('没有用旧表'),'no stale report after failed import')
 askStudy('这张图怎么看')
 const staleButton=[...$('conversation').lastElementChild.querySelectorAll('button')].find(b=>b.textContent.startsWith('继续使用'))
 check(staleButton&&$('conversation').lastElementChild.innerText.includes('unknown.zip'),'offer old table explicitly')
 check($('conversation').lastElementChild.innerText.includes('没有找到可直接计算的数据表'),'explain unsupported contents')
 await accept([new File([zz.zipSync({'inner.zip':zz.strToU8('x')})],'outer.zip')])
 askStudy('为什么没读到')
 check($('conversation').lastElementChild.innerText.includes('里面的压缩包单独上传'),'explain nested archive')
 askStudy('支持什么格式')
 check($('conversation').lastElementChild.innerText.includes('30 MB')&&staleTable(),'upload help without resuming')
 await accept([new File([''],'empty.csv')])
 check($('conversation').lastElementChild.innerText.includes('0 字节')&&$('conversation').lastElementChild.querySelector('.importTrace')&&!$('conversation').lastElementChild.querySelector('.importTrace').open,'empty CSV immediate single response')
 await fetch('/stage-empty-table')
 askStudy('导出Excel')
 const recovery=$('conversation').lastElementChild
 check(recovery.innerText.includes('empty.csv')&&recovery.innerText.includes('重新上传'),'empty csv blocks old download')
 check(recovery.innerText.includes('0 字节'),'explain empty file')
 staleButton.click()
 check(staleTable()&&$('conversation').lastElementChild.innerText.includes('已变化'),'expired recovery cannot change dataset')
 ;[...recovery.querySelectorAll('button')].find(b=>b.textContent.startsWith('继续使用')).click()
 check(!staleTable()&&$('conversation').lastElementChild.querySelector('.chatPreview'),'explicit resume after bad file')
 const reportsOnly=accept([new File([zz.zipSync({'报告.md':zz.strToU8('实验记录')})],'reports.zip')])
 askStudy('请分析刚才传的压缩包')
 await reportsOnly
 const docReply=$('conversation').lastElementChild
 check(docReply.previousElementSibling.innerText.includes('请分析刚才传的压缩包')&&docReply.innerText.includes('没有用旧表')&&docReply.innerText.includes('打开附件')&&docReply.querySelector('details').open,'preserve queued message and document action '+docReply.innerText.slice(0,180))
 await fetch('/stage-recovered')
 await accept([new File([zz.zipSync({'multi.csv':zz.strToU8('x,y,z\n1,2,4\n2,3,5\n3,4,6')})],'multi.zip')])
 check($('conversation').lastElementChild.querySelector('.primary')&&!$('conversation').lastElementChild.querySelector('.chatPreview'),'no automatic choice of multiple columns')
 const multiReply=$('conversation').lastElementChild,axes=multiReply.querySelectorAll('.chatAxes select')
 axes[1].value='2';axes[1].dispatchEvent(new Event('change'))
 multiReply.querySelector('.chatAxes button').click()
 check(axes[0].value==='2'&&axes[1].value==='0','switch axes in chat')
 multiReply.querySelector('.primary').click()
 check(selectedStudy.source.join(',')==='z,x'&&selectedStudy.data[0].join(',')==='4,1'&&!multiReply.querySelector('details').open,'compute visible axes without settings')
 await accept([new File([zz.zipSync({'samples.csv':zz.strToU8('样品,时长,质量\nA,1,3\nB,2,6\nC,3,9')})],'samples.zip')])
 const sampleReply=$('conversation').lastElementChild,sampleAxis=sampleReply.querySelector('.chatAxes select')
 sampleAxis.value='2';sampleAxis.dispatchEvent(new Event('change'))
 sampleReply.querySelector('.primary').click()
 check(selectedStudy.source.join(',')==='质量,时长'&&selectedStudy.data.length===3&&!sampleReply.querySelector('details').open,'skip text column in chat')
 askStudy('请用时长做横轴、质量做纵轴，画图')
 check(selectedStudy.source.join(',')==='时长,质量'&&$('conversation').lastElementChild.querySelector('.chatPreview'),'named chat axes')
 askStudy('交换横纵轴')
 check(selectedStudy.source.join(',')==='质量,时长','swap chart by chat')
 askStudy('横轴用第2列，纵轴用第3列')
 check(selectedStudy.source.join(',')==='时长,质量','column numbers')
 const priorChart=selectedStudy
 askStudy('样品做横轴，质量做纵轴')
 check(selectedStudy===priorChart&&$('conversation').lastElementChild.innerText.includes('保留原来的选列'),'invalid column retains chart')
 askStudy('这张图怎么看')
 check($('conversation').lastElementChild.innerText.includes('均方根误差'),'follow up after invalid column')
 await accept([new File(['时间(s),温度(℃),温度(K)\n1,20,293\n2,21,294\n3,22,295'],'units.csv')])
 askStudy('用时间做横轴、温度做纵轴')
 check($('conversation').lastElementChild.innerText.includes('无法唯一确定')&&latestBatch.jobs[0].y.value==='1','ambiguous column refused')
 askStudy('横轴用时间，纵轴用温度(K)')
 check(selectedStudy.source.join(',')==='时间(s),温度(K)'&&selectedStudy.data[2][1]===295,'unit disambiguation')
 await accept([new File([zz.zipSync({'left.csv':zz.strToU8('样品,时长,质量\nA,1,3\nB,2,6\nC,3,9'),'right.csv':zz.strToU8('x,y,z\n1,3,5\n2,6,10\n3,9,15')})],'tables.zip')])
 const batchReply=$('conversation').lastElementChild,tablePick=batchReply.querySelector('.axisTable'),pair=batchReply.querySelectorAll('.chatAxes select')
 const pickAxis=(s,k)=>{s.selectedIndex=k;s.dispatchEvent(new Event('change'))}
 check(tablePick.options.length===2&&tablePick.value==='0'&&batchReply.querySelector('.primary').textContent.includes('1 张表'),'flag text column')
 pickAxis(pair[0],2);pickAxis(tablePick,1);pickAxis(pair[1],2);pickAxis(tablePick,0)
 check(pair[0].value==='2'&&pair[1].value==='1'&&batchReply.querySelector('.primary').textContent==='分析全部表格','retain separate axes')
 batchReply.querySelector('.primary').click()
 const batchPlot=$('conversation').lastElementChild.querySelector('.chatPreview select')
 check(selectedStudy.source.join(',')==='质量,时长'&&batchPlot.options.length===2,'both tables plotted')
 pickAxis(batchPlot,1)
 check(selectedStudy.source.join(',')==='x,z'&&selectedStudy.data[2][1]===15,'second chart matches selected columns')
 askStudy('交换横纵轴')
 check(selectedStudy.name==='right.csv'&&selectedStudy.source.join(',')==='z,x'&&latestBatch.jobs[0].x.value==='2','chat swap affects visible table only')
 $('question').value='先别算'
 await accept([new File([zz.zipSync({'hold.csv':zz.strToU8('x,y\n1,3\n2,6\n3,9')})],'hold.zip')])
 check($('question').value==='先别算'&&$('conversation').lastElementChild.querySelector('.primary'),'draft retained without automatic analysis')
 $('question').value=''
 await accept([new File([zz.zipSync({'data.csv':zz.strToU8('x,y\n1,3\n2,6\n3,9')})],'work.zip')])
 const automatic=$('conversation').lastElementChild
 check(automatic.querySelector('.chatPreview')&&automatic.textContent.includes('3 x')&&selectedStudy?.name==='data.csv'&&automatic.previousElementSibling.textContent.includes('自动预览'),'ZIP preview without sending a prompt '+automatic.innerText.slice(0,180))
 const oldDownload=download,downloads=[],oldZip=latestBatch.resultBytes
 download=(name,bytes)=>downloads.push({name,bytes})
 try{
  await [...$('conversation').lastElementChild.querySelectorAll('button')].find(b=>b.textContent==='下载 Word 草稿').onclick()
  $('question').value='帮我导出Excel'
  await form.onsubmit({preventDefault(){}})
  check(downloads.length===2&&zz.unzipSync(downloads[0].bytes)['word/document.xml']&&zz.unzipSync(downloads[1].bytes)['xl/workbook.xml']&&latestBatch.resultBytes===oldZip,'direct files '+$('conversation').lastElementChild.innerText)
 }finally{download=oldDownload}
 }
 if(!cloudAuth){
  const {id}=await api('save',{name:'group demo',state:{data:'x'}})
  await api('organize',{id,name:'spring test',folder:'mechanics',pinned:true})
  await manageVersions.onclick()
  check(organizer.textContent.includes('★ spring test')&&organizer.textContent.includes('mechanics'),'library metadata')
  await api('remove',{id})
  check(!(await api('list')).versions.some(v=>v.id===id),'removed')
  await $('orgBin').onclick()
  check(organizer.textContent.includes('永久删除'),'trash')
  await api('recover',{id})
  check((await api('load',{id})).data==='x','recovered')
  await api('remove',{id});await api('purge',{id})
  check(!localStorage.getItem('lab.project.'+id),'purged')
  organizer.close()
 }
 window.confirm=priorConfirm
 $('data').value='电流(mA),电压(V)\n5,0.5\n10,1\n15,1.5\n20,2\n25,2.5'
 units();source();$('run').click();$('draft').click()
 if(cloudAuth){
  await accountReady
  window.confirm=()=>true
  $('engine').value='platform';$('engine').onchange()
  $('question').value='解释斜率'
  await form.onsubmit({preventDefault(){}})
  const answer=$('conversation').textContent
  check(answer.includes('测试回复')&&answer.includes('计算结果 ·')&&answer.includes('ΔU/ΔI'),answer.slice(-300))
  return fetch('/done',{method:'POST',body:'PASS platform chat'})
 }
 const doc=await wordBytes()
 await fetch('/doc',{method:'POST',body:doc})
 const parsed=await readDocument(new File([doc],'test.docx'))
 check(parsed.includes('拟合电阻'),'word')
 for(const [i,l] of labModes.entries()){
 $('labMode').selectedIndex=i;configureLab();$('pairs').value=i===5?'0,100\n60,60\n120,40':'1,3\n2,2\n3,1'
 if(i===5)ambientField.value='20'
 $('analyzeLab').click()
 check($('labResult').querySelector('svg'),l[0])
 }
 check(Math.abs(regress([[1,1],[2,4],[3,9]],'二次').c-1)<1e-7,'poly')
 check(Math.abs(regress([[1,1],[2,4],[3,9]],'幂律').a-2)<1e-7,'power')
 check(Math.abs(regress([[1,0],[Math.E,2],[Math.E**2,4]],'对数').a-2)<1e-7,'log')
 const pdf=await readDocument(new File([await (await fetch('/fixture')).arrayBuffer()],'test.pdf'))
 check(pdf.includes('LabEvidence'),'pdf')
 const canvas=document.createElement('canvas');canvas.width=680;canvas.height=420
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,680,420);ctx.fillStyle='black';ctx.font='52px Arial'
 for(let j=1;j<5;j++){ctx.fillText(10*j,80,85*j);ctx.fillText(j+'.01',380,85*j)}
 const r=await api('ocr',{image:canvas.toDataURL(),language:'en'})
 check(r.words.length>=6,'ocr '+r.text)
 await fetch('/done',{method:'POST',body:'PASS '+r.text})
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
  return res.end(fs.readFileSync('public-lab/app.js','utf8').replace("path!=='ai'||location.protocol!=='https:'","path!=='ai'||!x||x.key!=='test-only'").replace(/const cloudAuth=.*/,'const cloudAuth=true').replace(/const secure=.*/,'const secure=true').replace('async function accountCall(action,x={},signal){',"async function accountCall(action,x={},signal){return {user:{id:1,email:'mock@example.invalid'},versions:[],spent:0,answer:'测试回复',remaining:19};"))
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
 child=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless','--disable-gpu','--no-first-run',...(process.env.JOURNEY_WIDTH?['--window-size='+Number(process.env.JOURNEY_WIDTH)+',850']:[]),'--user-data-dir='+dir,'http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,stdio:'ignore'})
 setTimeout(()=>{console.error('Browser test timed out');child.kill();process.exit(2)},50000)
})






