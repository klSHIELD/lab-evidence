 // One bounded, read-only investigation per active worksheet.
 const automaticChecks=new WeakMap()
 const investigations=new WeakMap()
 let activeCheck=null
 function sourceOf(chart){
  const j=chart.job,d=studioDrafts.get(j)
  const file=d?.chosen?d.file:j.reports?.[j.report?.selectedIndex-1]
  return {file:file||null,text:file?'':d?.text||''}
 }
 function stillCurrent(t){
  if(!t||current!==t.chart||run!==t.batch||run!==latestBatch||!run?.isConnected||uploadingLab||photo||staleTable()||current.stamp!==planStamp(run))return false
  const source=sourceOf(current)
  return source.file===t.source.file&&source.text===t.source.text
 }
 function taskText(t){
  return [t.chart.name+' · '+t.status,t.question,...t.log.map(r=>r.name+' · '+r.state+'\n'+r.detail),t.summary,'本次仅检查当前表。试算不修改原数据，报告核验仅覆盖可识别的指标。'].join('\n\n')
 }
 function taskPanel(t){
  const box=add(mainPanel,'section','','investigation')
  const title=add(box,'div','','taskHead')
  add(title,'strong','完整检查')
  const status=add(title,'small',t.status);status.setAttribute('role','status')
  if(!stillCurrent(t)){
   add(box,'p','表格、参数或报告已变化，需要按新内容重新检查。')
   act(box,'重新检查',()=>investigate(t.question))
   return
  }
  if(!t.done)act(title,'停止',()=>t.controller.abort())
  else{
   act(title,'重新检查',()=>investigate(t.question))
   act(title,'下载检查记录',()=>download('实验检查记录.txt',taskText(t)))
  }
  add(box,'small',t.chart.name+' · '+t.question,'taskSource')
  if(t.summary)add(box,'p',t.summary,'taskSummary')
  if(t.notice)add(box,'small',t.notice)
  for(const r of t.log){
   const row=add(box,'div','','taskRow')
   const line=add(row,'div','','taskHead')
   add(line,'b',r.name)
   add(line,'small',r.state)
   if(r.dest&&t.done)act(line,r.link||'查看依据',()=>{
    if(!stillCurrent(t))return go('完整检查')
    if(r.dest==='报告核验'&&t.focus)current.reviewFocus=t.focus
    if(['残差图','影响对比'].includes(r.dest))index=r.target??t.worst
    go(r.dest)
   })
   add(row,'div',r.detail)
  }
  add(box,'small','原表未改动。核验只覆盖已识别指标，偏差不能单独证明测量错误。')
 }
 async function investigate(question='完整检查这次实验',localOnly=false,background=false){
  if(background&&(activeCheck||abortModel||!current||run!==latestBatch||uploadingLab||photo||staleTable()))return
  if(abortModel||activeCheck)return say('正在处理上一条任务，请稍候或先停止。')
  if(!current||run!==latestBatch||!run?.isConnected||uploadingLab||photo||staleTable()||current.stamp!==planStamp(run)){
   return say('需要一张已完成分析的测量表。请先确认选列和单位，完成分析后再检查。')
  }
  const chart=current,batch=run,{job,study:s}=chart
  const controller=new AbortController(),engine=$('engine')
  const t={chart,batch,controller,question,source:sourceOf(chart),status:'准备检查',log:[],summary:'',worst:0,done:false}
  const custom=!localOnly&&secure&&engine.selectedIndex===1
  const config=custom?{key:$('secret').value.trim(),url:$('url').value,model:$('model').value,price:$('price').value}:{}
  let rounds=0,online=false
  if(custom&&config.key&&config.model&&config.url){
   online=confirm(config.model+' · '+config.url+'\n允许最多 2 次模型决策？每次按设置预占 ¥'+config.price+'，实际由服务商计费。发送问题和数值摘要（组数、缺口、拟合、残差和冲突计数），不发送原表、文件名、报告或指导书正文。取消则只在本机检查。')
  }
  t.notice=online?'模型辅助决策 · 计算均在本机执行':'本地自动检查 · 不消耗模型额度'
  if(!background){
  activeCheck=t;abortModel=controller;abortBtn.hidden=false;engine.disabled=submit.disabled=true
  investigations.set(job,t)
  body.classList.remove('split','hideAssistant');body.classList.add('inStudio');$('canvas').hidden=true
  go('完整检查')
  }
  const paint=()=>{
   if(background)return
   if(page!=='完整检查'||current!==chart||run!==batch)return
   const scroll=mainPanel.scrollTop
   render();mainPanel.scrollTop=scroll
  }
  let timedOut=false
  const monitor=setInterval(()=>{if(!stillCurrent(t))controller.abort()},250)
  const deadline=setTimeout(()=>{timedOut=true;controller.abort()},70000)
  const guard=()=>{
   controller.signal.throwIfAborted()
   if(!stillCurrent(t))throw Error('材料已变化')
  }
  const withStop=fn=>new Promise((resolve,reject)=>{
   const stop=()=>reject(Error('任务已停止'))
   controller.signal.addEventListener('abort',stop,{once:true})
   Promise.resolve().then(fn).then(resolve,reject).finally(()=>controller.signal.removeEventListener('abort',stop))
  })
  const pause=()=>new Promise(resolve=>setTimeout(resolve,10))
  const facts={n:s.data.length,method:studyMethod(s)},actions=[],alerts=[]
  const append=(name,state,detail,dest,link)=>{t.log.push({name,state,detail,dest,link});paint()}
  const step=async(name,dest,fn,required=false)=>{
   guard()
   const r={name,state:'执行中',detail:'正在检查…',dest}
   t.log.push(r);t.status=name;paint()
   await pause()
   try{
    guard()
    const output=await withStop(fn)
    guard()
    Object.assign(r,{state:'完成'},output)
   }catch(e){
    guard()
    r.state='未完成';r.detail=String(e.message||'工具未返回结果').slice(0,180)
    actions.push('重新检查「'+name+'」')
    if(required)throw Error(name+'未完成')
   }
   paint()
  }
  // A decision can only select an available operation. No generated code or numbers are trusted.
  async function chooseNext(options,fallback){
   if(!online||rounds>=2||options.length<2)return fallback
   guard()
   rounds++
   t.status='根据已完成的检查选择下一步';paint()
   const prompt='你是实验检查调度器。基于请求和真实工具结果，选择最有帮助的一项。仅返回 JSON {"next":"工具名"}，工具名必须来自可选列表。impact 对最大偏差点做临时排除试算，halves 比较前后半段的残差均值，report 核验报告，residual 检查残差，compare 验证不同拟合模型，rank 逐点留一试算斜率稳定性，finish 无需追加分析。'+JSON.stringify({request:question,results:facts,available:options})
   try{
    const response=await api('ai',{...config,intent:true,input:prompt})
    guard()
    const next=JSON.parse(response.answer.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,'')).next
    if(!options.includes(next))throw Error()
    t.notice='模型已参与 '+rounds+' 次决策 · 数值由本机复算'
    append('模型选取下一步','已校验',({impact:'排除对比',halves:'分段偏差',report:'报告核验',residual:'残差检查',compare:'比较拟合模型',rank:'逐点验证稳定性',finish:'结束扩展检查'})[next])
    return next
   }catch(e){
    guard();online=false
    t.notice='模型未返回可用选择，已切换到本地检查，不再重试。'
    return fallback
   }
  }
  let guide,result,special
  const hasReport=!!(t.source.file||t.source.text.trim())
  const noReport=/不(?:用|要|必)?(?:检查|核验|看|分析)?报告|跳过报告/.test(question)
  const noTrial=/不(?:要|用|必)?(?:删除|排除|剔除|去掉|试算)|别(?:删|排除|剔除)/.test(question)
  try{
   await step('核对指导书','处理流程',async()=>{
    guide=await job.getGuide?.()
    const min=Math.max(0,...(guide?.rules||[]).map(r=>Number(r.min)||0))
    facts.missing=Math.max(0,min-facts.n)
    if(facts.missing)actions.push('还差 '+facts.missing+' 组测量，请补测')
    return {state:facts.missing?'未达要求':min?'已核对':guide?'需确认':'未提供',detail:min?'至少 '+min+' 组，当前 '+facts.n+' 组。'+(facts.missing?'还差 '+facts.missing+' 组。':'已达到数量要求。'):guide?'未识别到最低组数，请核对原文。':'未关联指导书，无法判断组数是否满足课程要求。'}
   })
   await step('检查测量表','数据表',async()=>{
    const checks=[...new Set([+job.x.value,+job.y.value])].map(k=>columnIssues(job,k))
    const bad=[...new Set(checks.flatMap(c=>c.missing.concat(c.text)))]
    if(bad.length)throw Error('源行 '+bad.slice(0,8).join('、')+' 的数据缺失或不是数字，请核对后重新分析。')
    facts.duplicates=checks[0].repeat.length
    if(facts.duplicates)actions.push('确认 '+facts.duplicates+' 组重复记录是否为有意复测')
    return {state:facts.duplicates?'需确认':'已检查',detail:s.source.join(' → ')+'，源行 '+s.start+'–'+(s.start+facts.n-1)+'。所选两列无空值或非数字。'+(facts.duplicates?'重复源行 '+checks[0].repeat.slice(0,6).map(p=>p[0]).join('、')+'。':'无整行重复。')}
   },true)
   await step('复算当前方法','分析图',async()=>{
    result=fitScenario(s);special=specialty(s)
    if(!Number.isFinite(result.rm)||result.rows.length!==facts.n)throw Error('无法得到有效拟合，请检查数据和参数。')
    facts.rm=result.rm;facts.r2=result.q
    if(special?.error)actions.push('核对专项分析的采样条件')
    return {state:special?.error?'需复核':'已复算',detail:special?special.title+' · '+(special.error||special.value)+'。'+(special.method||''):studyMethod(s)+'拟合 · '+quickReading(s).headline+'。R² = '+(result.q==null?'无法计算':fmt(result.q))+'，RMSE = '+fmt(result.rm)+'。'}
   },true)
   const residual=async()=>{
    await step('定位偏差','残差图',async()=>{
     const rows=result.rows
     t.worst=rows.reduce((j,r,i)=>Math.abs(r[3])>Math.abs(rows[j][3])?i:j,0)
     const point=rows[t.worst],line=s.start+t.worst
     facts.maxResidual=point[3]
     facts.flagged=rows.filter(r=>result.rm>1e-12&&Math.abs(r[3])>2*result.rm).length
     if(facts.flagged)actions.push('优先核对源行 '+line+' 的读数和单位')
     return {state:facts.flagged?'发现偏差':'已检查',detail:'按拟合纵轴 '+s.axes[1]+' 计算，源行 '+line+' 实测 '+fmt(point[1])+'，预测 '+fmt(point[2])+'，残差 '+fmt(point[3])+'。'+facts.flagged+' 个点的绝对残差超过 2 倍 RMSE。'}
    },true)
   }
   const report=async()=>{
    await step('核验报告','报告核验',async()=>{
     const {file,text}=t.source
     if(file?.size>1e7)throw Error('报告超过 10 MB。')
     const content=file?(/\.(pdf|docx)$/i.test(file.name)?await readDocument(file):await file.text()):text
     guard()
     if(!content.trim()||content.length>200000)throw Error('请提供可读取的报告正文，最多 20 万字。')
     const review={}
     auditStudy(s,file?.name||'粘贴正文',content,true,guide,[],file,review)
     const errors=review.findings.filter(f=>f.group==='error')
     const unresolved=review.findings.filter(f=>!['matched','error'].includes(f.group))
     const first=errors[0]||unresolved[0]
     if(first)t.focus=[first.line,first.offset]
     facts.conflicts=errors.length
     if(errors.length)actions.push('核对报告第 '+first.line+' 行'+(errors.length>1?'等 '+errors.length+' 项冲突':'的数值冲突'))
     if(unresolved.length||!review.findings.length)actions.push(unresolved.length?'另有 '+unresolved.length+' 项报告内容需人工核对':'报告未识别到可核验指标')
     lastChecks.set(job,{stamp:chart.stamp,review})
     return {state:errors.length?'有冲突':unresolved.length||!review.findings.length?'需复核':'已核验',detail:'识别 '+review.findings.length+' 项，冲突 '+errors.length+' 项，待核对 '+unresolved.length+' 项。'+(first?'\n'+first.text:''),link:'定位原文'}
    })
   }
   const queue=[]
   if(special)append('残差适用性','跳过','专项结果不能用通用直线的残差判断，不自动排除测量点。','总览')
   else queue.push('residual')
   if(noReport)append('核验报告','跳过','按本次请求跳过报告。')
   else if(hasReport)queue.push('report')
   else{
    actions.push('请在报告页添加草稿，再点完整检查')
    append('核验报告','待补充','需要核对报告吗？可选择文件或粘贴正文。','报告核验','添加报告')
   }
   while(queue.length){
    const next=rounds>0?queue[0]:await chooseNext(queue,queue[0])
    queue.splice(queue.indexOf(next),1)
    if(next==='report')await report()
    if(next==='residual'){
     await residual()
     if(facts.n>=4&&result.rm>1e-12){
      if(!noTrial&&(facts.flagged||/排除|剔除|影响|试算/.test(question)))queue.push('impact')
      else append('排除试算','跳过',noTrial?'按请求保留全部测量。':'未超过筛查阈值，未自动排除。')
      if(facts.n>=6)queue.push('halves')
     }else append('排除试算','跳过',facts.n<4?'排除后不足 3 组。':'拟合残差接近零，无需排除试算。')
    }
    if(next==='impact')await step('复算最大偏差点的影响','影响对比',async()=>{
     const alt=fitScenario(s,t.worst)
     const unit=s.i===2?' N/m':''
     facts.trialRMSE=alt.rm
     const metric=studyMethod(s)==='线性'?(s.i===2?'劲度系数':'拟合斜率')+'从 '+fmt(result.a)+unit+' 变为 '+fmt(alt.a)+unit+'。':''
     const change='暂时排除源行 '+(s.start+t.worst)+'，'+metric+'RMSE 从 '+fmt(result.rm)+' 变为 '+fmt(alt.rm)+'。'
     alerts.push(change)
     return {detail:change+'报告仍按全部测量核验。'}
    })
    if(next==='halves')await step('比较分段偏差','残差图',async()=>{
     const rows=result.rows,half=Math.floor(rows.length/2)
     const mean=a=>fmt(a.reduce((n,r)=>n+r[3],0)/a.length)
     return {detail:'按表中顺序，前 '+half+' 组平均残差 '+mean(rows.slice(0,half))+'，后 '+(rows.length-half)+' 组 '+mean(rows.slice(half))+'。仅供排查，不能据此确定仪器漂移。'}
    })
   }
   if(!special&&!noTrial&&studyMethod(s)==='线性'&&facts.n>=4&&facts.n<=120&&result.rm>1e-12){
    const requested=background||/稳定|逐点|每个点|影响最大|留一/.test(question)
    const next=requested?'rank':await chooseNext(['rank','finish'],facts.flagged?'rank':'finish')
    if(next==='rank')await step('逐点验证斜率稳定性','影响对比',async()=>{
     const trials=[]
     for(let i=0;i<facts.n;i++){
      if(i%12===0){await pause();guard()}
      try{
       const a=fitScenario(s,i).a
       if(Number.isFinite(a))trials.push({i,a,delta:Math.abs(a-result.a)})
      }catch{}
     }
     if(!trials.length)throw Error('排除单点后无法拟合。')
     trials.sort((a,b)=>b.delta-a.delta)
     t.ranking=trials
     const best=trials[0],unit=s.i===2?' N/m':''
     const detail='逐次仅排除一组，成功 '+trials.length+' / '+facts.n+' 次。'+trials.slice(0,3).map(v=>'源行 '+(s.start+v.i)+' → 斜率 '+fmt(v.a)+unit+'，绝对变化 '+fmt(v.delta)+unit).join('；')
     const conclusion=best.delta<=1e-12?'逐点试算未见明显斜率变化。':'源行 '+(s.start+best.i)+' 对斜率影响最大，绝对变化 '+fmt(best.delta)+unit+'。'
     alerts.push(conclusion+(best.i!==t.worst&&facts.flagged?'偏差大小和斜率影响是两个指标，不能仅据此删点。':''))

     return {detail:detail+'。仅比较斜率变化，不据此删点。',target:best.i,link:'查看首项试算'}
    })
   }
   if(!special&&!noTrial&&facts.n>120&&/逐点|每个点|影响最大|留一/.test(question))append('逐点验证','跳过','当前只对 4 至 120 组的线性拟合执行逐点留一试算。','分析图')
   if(!special&&!s.i&&!s.weights&&facts.n>=6&&!/不(?:用|要)?比较/.test(question)){
    const compare=/拟合方法|换模型|模型比较|比较模型|拟合模型/.test(question)||facts.r2!=null&&facts.r2<0.95
    const next=compare?'compare':await chooseNext(['compare','finish'],'finish')
    if(next==='compare')await step('比较候选模型','处理流程',async()=>({
     detail:studyInsight(s,'比较')+'\n验证误差仅供比较，未更改当前拟合。请根据实验原理选模型。'
    }))
   }
   guard()
   t.status=t.log.some(r=>r.state==='未完成')?'部分完成':actions.length?'检查完成 · 有待办':'检查完成'
   t.summary=[special?(special.value||'专项分析需复核'):quickReading(s).headline,...actions,...alerts].join('\n')||'已完成可用项目，未发现需要自动标记的问题。'
   if(!guide)t.summary+='\n未验证指导书要求。'
  }catch(e){
   t.status=timedOut?'已超时':!stillCurrent(t)?'资料已变化':controller.signal.aborted?'已停止':'检查中断'
   t.summary=t.status==='检查中断'?e.message+'，请查看检查记录。':'未执行剩余步骤。'
   for(const r of t.log)if(r.state==='执行中')r.state='已中止'
  }finally{
   clearTimeout(deadline);clearInterval(monitor);t.done=true
   if(abortModel===controller){abortModel=null;abortBtn.hidden=true;engine.disabled=submit.disabled=false}
   if(background){
    if(stillCurrent(t)&&!investigations.has(job)){
     automaticChecks.set(chart,t)
     t.brief=actions.join('。')||(t.status.startsWith('检查完成')?'暂未发现需要标记的问题。':t.status)
     if(page==='总览')showBrief(t)
     if(page==='影响对比')mainPanel.querySelector('.whatIf')?.dispatchEvent(new CustomEvent('rankready',{detail:t.ranking}))
    }
    return
   }
   activeCheck=null
   paint()
   if(stillCurrent(t)){
    const msg=say(t.status+' · '+chart.name+'\n'+(t.status.startsWith('检查完成')||t.status==='部分完成'?(actions.length?actions.join('。')+'。':'未发现需要自动标记的问题。')+' 详见 '+t.log.length+' 条检查记录。':t.summary))
    act(msg,'查看检查记录',()=>{
     if(investigations.get(job)!==t)return say('已执行更新的检查，请在当前工作台查看最新记录。')
     if(!stillCurrent(t))return say('资料已变化，请重新检查。')
     body.classList.add('inStudio');go('完整检查')
    })
    if(!mobile.matches)revealChatReply(msg)
   }
  }
 }
