const studioSteps=new WeakMap()
function studioFlow(parent,chart,batch,go,recalc){
 const {study:s,job:j,stamp}=chart
 const box=el('div','',parent);box.className='flowBoard'
 const button=(p,label,fn)=>{const b=el('button',label,p);b.type='button';b.onclick=fn;return b}
 const step=(name,label)=>{
  const panel=el('div','',box);panel.className='flowStep'
  el('b',name,panel);el('small',label,panel)
  return panel
 }
 const config=()=>[j.x.selectedIndex,j.y.selectedIndex,j.method.value]
 const describe=([x,y,m])=>j.cols[x]+' → '+j.cols[y]+' · '+m+'拟合'
 const fresh=()=>box.isConnected&&batch===latestBatch&&batch.isConnected&&!batch.disabled&&stamp===planStamp(batch)
 const generic=j.mode.value==='通用数据'&&!j.useMean
 const signature=JSON.stringify([j.mode.value,j.useMean,j.edits,j.cols])
 let state=studioSteps.get(j)
 if(!state||signature!==state.signature||JSON.stringify(state.current)!==JSON.stringify(config())){
  state={past:[],future:[],current:config(),signature}
  studioSteps.set(j,state)
 }
 const actions=el('div','',box);actions.className='studioHead'
 el('b','处理流程 · '+j.name,actions)
 const notice=el('div','',box);notice.setAttribute('role','status')
 const set=([x,y,m])=>{j.x.selectedIndex=x;j.y.selectedIndex=y;j.method.value=m;j.method.onchange()}
 function apply(next,kind='edit'){
  if(!fresh()||!generic){notice.textContent='请等待任务完成或重新分析当前表。';return}
  const before=config()
  if(JSON.stringify(next)===JSON.stringify(before)){notice.textContent='设置没有变化。';return}
  const oldStudy=selectedStudy
  try{
   set(next)
   if(!fitReady(j))throw Error(j.out.textContent.slice(0,160))
   j.run(true)
  }catch(e){
   set(before);selectedStudy=oldStudy
   notice.textContent='未应用修改 · '+e.message
   return
  }
  if(kind==='undo'){state.past.pop();state.future.push(before)}
  else{
   state.past.push(before);if(state.past.length>30)state.past.shift()
   if(kind==='redo')state.future.pop()
   else state.future=[]
  }
  state.current=next
  batch.invalidateAttachments()
  batch.batchStatus.textContent='已更新分析参数，请重新导出。'
  recalc()
 }
 if(generic){
  button(actions,'撤销',()=>apply(state.past.at(-1),'undo')).disabled=!state.past.length
  button(actions,'重做',()=>apply(state.future.at(-1),'redo')).disabled=!state.future.length
  const h=el('details','',box);el('summary','当前表的选列和拟合记录 · '+state.past.length+' 次修改',h)
  for(const [k,cfg] of [...state.past,state.current].entries())el('div',(k+1)+' · '+describe(cfg),h)
 }
 const guideStep=step('01　实验要求','正在读取已关联的指导书…')
 const hint=guideStep.querySelector('small')
 const plan=el('div','',guideStep)
 Promise.resolve().then(()=>j.getGuide?.()).then(g=>{
  if(!box.isConnected)return
  studioPlan(plan,chart,batch,g,go,fresh)
  if(!g){hint.textContent='未关联指导书。按当前数据和分析方法列出步骤。';return}
  hint.textContent=g.name+' · 本地规则识别 '+g.rules.length+' 条要求，请核对原文。'
  for(const rule of g.rules){
   const item=el('div','',guideStep)
   const dest=({'残差图':'残差图','拟合曲线':'分析图','拟合方程':'分析图','决定系数':'分析图','原始数据':'数据表'})[rule.name]||'报告核验'
   const title=rule.min?(s.data.length<rule.min?'还需核对 '+(rule.min-s.data.length)+' 组数据':'已达到行数要求，需确认独立性'):rule.name
   button(item,title,()=>go(rule.min?'数据表':dest))
   el('small',rule.ref,item)
  }
 }).catch(e=>{hint.textContent=e.message;button(guideStep,'选择指导书',()=>revealBatch(batch))})
 const input=step('02　数据与单位',s.data.length+' 组 · '+s.source[0]+' × '+s.sx+' → '+s.source[1]+' × '+s.sy)
 button(input,'查看原始记录',()=>go('数据表'))
 button(input,'检查数据',()=>go('数据体检'))
 const model=step('03　拟合与复算',s.summary)
 if(generic){
  const fields=el('div','',model);fields.className='flowFields'
  const pick=(label,choices,i)=>{
   const sel=el('select','',fields);sel.ariaLabel=label
   choices.forEach((c,k)=>sel.add(new Option(label+' · '+c,String(k))))
   sel.selectedIndex=i;return sel
  }
  const x=pick('横轴',j.cols,j.x.selectedIndex),y=pick('纵轴',j.cols,j.y.selectedIndex),method=pick('模型',fitChoices,fitChoices.indexOf(j.method.value))
  button(fields,'应用并重算',()=>apply([x.selectedIndex,y.selectedIndex,fitChoices[method.selectedIndex]]))
  const compare=el('details','',model)
  el('summary','比较五种拟合方法',compare)
  compare.ontoggle=()=>{
   if(!compare.open||compare.querySelector('table'))return
   const results=el('table','',compare)
   const head=el('tr','',results)
   for(const v of ['模型','R²','训练误差','验证误差','操作'])el('th',v,head)
   const candidates=[]
   for(const name of fitChoices){
    const row=el('tr','',results);el('td',name,row)
    let r
    try{r=regress(s.data,name)}
    catch(e){el('td',e.message,row).colSpan=4;continue}
    el('td',r.q==null?'—':fmt(r.q),row);el('td',fmt(r.rm),row)
    let validation='数据不足'
    if(s.data.length>=6)try{
     let error=0
     for(let fold=0;fold<3;fold++){
      const partial=regress(s.data.filter((_,i)=>i%3!==fold),name)
      s.data.forEach(([a,b],i)=>{if(i%3===fold)error+=(partial.predict(a)-b)**2})
     }
     const score=Math.sqrt(error/s.data.length)
     if(!Number.isFinite(score))throw Error()
     candidates.push({name,score})
     validation=fmt(score)
    }catch{validation='无法验证'}
    el('td',validation,row)
    button(el('td','',row),name===j.method.value?'当前':'采用',()=>apply([j.x.selectedIndex,j.y.selectedIndex,name])).disabled=name===j.method.value
   }
   if(candidates.length>=2){
    candidates.sort((a,b)=>a.score-b.score)
    const best=candidates[0]
    const close=candidates.filter(c=>c.score<=best.score*1.05+Number.EPSILON*Math.max(1,...s.data.map(d=>Math.abs(d[1])))*64)
    el('p',close.length>1?'验证误差接近的模型有 '+close.map(c=>c.name).join('、')+'，优先考虑符合实验原理的简单模型。':best.name+'的验证误差最低，请先核对物理关系和残差。',compare)
   }
   el('small','误差为原纵轴尺度的 RMSE。按行号轮流分为三组，每次保留一组验证，其余两组拟合。至少需要 6 行。该比较用于探索，不代表因果关系或未来预测能力。',compare)
  }
 }else el('small','专用实验或重复测量按对应公式计算。',model)
 button(model,'检查残差',()=>go('残差图'))
 button(model,'对比测量点',()=>go('影响对比'))
 const review=step('04　核对报告',studioDrafts.get(j)?.file?.name||j.report?.selectedOptions[0]?.text||'可选择报告或粘贴正文')
 button(review,'打开报告核验',()=>go('报告核验'))
}
