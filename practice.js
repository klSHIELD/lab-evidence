function fitScenario(s,skip=-1){
 const pts=s.i===6?coolingPoints(s.data,s.ambient,s.start):s.data.map(([x,y])=>[s.i===3?x*x:x,s.i===1?y*y:y])
 return regress(pts.filter((_,j)=>j!==skip),studyMethod(s),s.weights?.filter((_,j)=>j!==skip))
}
function studyContrast(s){
 const r=fitScenario(s)
 const msg=say('测量点对照 · '+s.name+'\n选择一个源行，查看暂时排除它对拟合的影响。原表与报告不会改变。')
 if(r.rows.length<4){el('div','至少需要 4 个点，排除后才能保留 3 个点拟合。',msg);return}
 const list=el('select','',msg)
 list.setAttribute('aria-label','对照源行')
 let k=0
 r.rows.forEach(([x,y,p,d],j)=>{
  if(Math.abs(d)>Math.abs(r.rows[k][3]))k=j
  list.add(new Option('源行 '+(s.start+j)+' · 残差 '+fmt(d),j))
 })
 list.selectedIndex=k
 const result=el('div','',msg)
 const save=el('button','下载对照记录',msg)
 list.onchange=()=>{
  const j=list.selectedIndex
  save.disabled=true
  try{
   const alt=fitScenario(s,j)
   const tag=coefficientName(s)
   const lines=[s.name+' · '+s.axes.join(' → '),'对照排除源行 '+(s.start+j)+' · 换算后读数 '+s.data[j].map(v=>fmt(v)).join('，'),'原始 '+r.rows.length+' 组 → 对照 '+alt.rows.length+' 组']
   for(const [label,key] of [[tag,'a'],['R²','q'],['RMSE','rm']]){
    const display=v=>v==null?'不可用':fmt(v)
    lines.push(label+'　'+display(r[key])+' → '+display(alt[key]))
   }
   const delta=alt.a-r.a
   lines.push(tag+'变化 '+fmt(delta)+(r.a?'，相对原值变化幅度 '+fmt(100*Math.abs(delta/r.a))+'%':''),'样本集合已改变，不能仅据误差下降删除数据。请检查原始记录和仪器条件。')
   result.textContent=lines.join('\n');save.disabled=false
  }catch(e){result.textContent='无法对照 · '+e.message}
 }
 save.onclick=()=>download('测量点对照.txt',result.textContent)
 list.onchange()
 deskJump(msg)
 return {list,result}
}
function practiceDeck(s){
 const deck=[]
 const num=(q,value,why)=>deck.push({q,value,why})
 const concept=(q,why,topics)=>deck.push({q,why,topics})
 if(s.onlyStats){
  const vals=s.rows.map(r=>r[0]?.trim()?Number(r[0]):NaN)
  if(vals.length<2||!vals.every(Number.isFinite))throw Error('请提供至少两条完整的数值记录')
  const d=describeSeries(vals)
  num('这批 '+s.cols[0]+' 的算术平均值是多少？',d.mean,'源行 '+s.start+' 至 '+(s.start+vals.length-1)+'，共 '+vals.length+' 次，平均值为读数之和除以次数。')
  num('假设同条件独立重复测量，均值的标准误差是多少？',d.se,'样本标准差 '+fmt(d.sd)+' / √'+vals.length+'。')
  concept('为什么增加重复测量次数仍然可能有偏差？','增加独立重复次数能降低均值的随机误差，但无法消除仪器系统偏差。',[['随机误差',/随机|离散/],['系统偏差',/系统|校准|零点/]])
 }else if(s.spectrum){
  const row=s.spectrum.csv.split('\r\n')[1].split(',')
  num('源行 '+row[0]+' 的输入为 '+row[2]+' V，输出为 '+row[3]+' V。增益是多少 dB？',+row[4],'增益 = 20 log₁₀(输出电压 / 输入电压)。')
  num('按实测峰值下降约 3 dB 计算，扫频范围内有几个交点？',s.spectrum.cuts.length,s.spectrum.summary)
  concept('什么情况下这个交点不能代表真正的截止频率？','实测峰值须能代表通带增益，扫频还须覆盖交点附近的频率。',[['通带',/通带|峰值/],['频率覆盖',/范围|扫频|覆盖/]])
 }else{
  const isOhm=s.i===5
  const r=isOhm?{a:s.fit.R,b:s.fit.b,rows:s.fit.p.map(p=>[p.x,p.y,p.x*s.fit.R+s.fit.b,p.y-p.x*s.fit.R-s.fit.b])}:fitScenario(s)
  const k=r.rows.reduce((best,row,j)=>Math.abs(row[3])>Math.abs(r.rows[best][3])?j:best,0)
  const [x,y,p,d]=r.rows[k],line=isOhm?s.fit.p[k].line:s.start+k
  num('本次拟合实际使用了多少组测量值？',r.rows.length,'拟合坐标 '+s.axes.join(' → ')+'。源行示例 '+line+'。')
  const defs=[
   ['拟合直线的斜率是多少？',r.a,'带截距最小二乘斜率为离均差乘积和除以 X 离均差平方和。'],
   ['根据 T² 对 L 的斜率，重力加速度是多少 m/s²？',4*Math.PI**2/r.a,'小角度近似下 g = 4π² / 斜率。'],
   ['弹性范围内，劲度系数是多少 N/m？',r.a,'力对伸长量的拟合斜率就是劲度系数。'],
   ['假设初速为零，重力加速度是多少 m/s²？',2*r.a,'距离对时间平方的斜率为 g/2。'],
   ['放电时间常数是多少秒？',-1/r.a,'无偏置放电模型中 τ = −1 / 指数系数。'],
   ['电阻是多少 Ω？',r.a,'电压对电流的斜率为电阻。'],
   ['冷却时间常数是多少秒？',-1/r.a,'以温差拟合，τ = −1 / 指数系数。']
  ]
  if(!s.i&&studyMethod(s)!=='线性')defs[0]=['本次拟合的'+coefficientName(s)+'是多少？',r.a,'请从'+studyMethod(s)+'拟合方程中读取对应系数。']
  if(s.weights)defs[0]=['加权直线的斜率是多少？',r.a,'权重与各组均值标准误平方成反比，使用加权中心计算。']
  const [q,v,ex]=defs[s.i]
  if(Number.isFinite(v)&&(!s.i||v>0))num(q,v,ex+' 本次系数 '+fmt(r.a)+'。')
  num('源行 '+line+' 的拟合坐标 X = '+x+'，观测 Y = '+y+'，预测值 = '+p+'。残差是多少？',d,'残差 = 观测值 − 预测值。计算使用未舍入的数值。')
  concept('能凭残差大小直接删除源行 '+line+' 吗？为什么？','残差本身不足以判断记录错误。应先复核原始读数和单位，保留原始记录，再做排除前后对照。',[['复核读数',/核对|检查|复核|读数|单位/],['保留原始证据',/保留|对照|比较|原始/]])
 }
 return deck
}
function launchPractice(s){
 let deck
 try{deck=practiceDeck(s)}catch(e){return say(e.message)}
 const msg=say('模拟答辩 · '+s.name+'\n基于启动时的数据，共 '+deck.length+' 题。数值题只填数字，概念题提供关键词提示。')
 const title=el('strong','',msg),answer=el('input','',msg),check=el('button','核对回答',msg),skip=el('button','看解析',msg),next=el('button','下一题',msg),info=el('div','',msg)
 const history=[]
 let index=0
 answer.maxLength=450;answer.setAttribute('aria-label','答辩回答')
 function render(){
  const item=deck[index]
  title.textContent='第 '+(index+1)+' 题 · '+item.q
  answer.value='';answer.disabled=false;answer.placeholder=item.topics?'简述你的理由':'输入数值，可用科学计数法'
  check.disabled=skip.disabled=false;next.disabled=true;info.textContent=''
  next.textContent=index===deck.length-1?'完成练习':'下一题'
  answer.focus()
 }
 function evaluate(reveal){
  const item=deck[index],text=answer.value.trim()
  let feedback
  if(reveal)feedback='已查看解析'
  else if(!text){info.textContent='请先输入回答。';return}
  else if(item.topics){
   const missed=item.topics.filter(([,re])=>!re.test(text)).map(([key])=>key)
   feedback=missed.length?'建议补充 '+missed.join('、'):'已提及关键词，请自行对照逻辑。'
  }else{
   if(!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(text)||!Number.isFinite(+text)){info.textContent='请仅输入有限数字。';return}
   const tolerance=Math.max(1e-12,Math.abs(item.value)*.001)
   feedback=Math.abs(+text-item.value)<=tolerance?'数值符合':'请检查公式、符号和单位'
  }
  if(!item.topics)feedback+=' · 参考值 '+fmt(item.value)+'（容差 0.1%，最低 10⁻¹²）'
  info.textContent=feedback+'\n'+item.why
  history.push([item.q,'回答 '+(reveal?'跳过':text),info.textContent].join('\n'))
  check.disabled=skip.disabled=answer.disabled=true;next.disabled=false
 }
 check.onclick=()=>evaluate(false);skip.onclick=()=>evaluate(true)
 answer.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();check.click()}}
 next.onclick=()=>{
  if(++index<deck.length)return render()
  title.textContent='练习完成 · '+deck.length+' 题'
  for(const el of [check,skip,next,answer])el.hidden=true
  info.textContent=history.join('\n\n')
  el('button','下载答辩复习记录',msg).onclick=()=>download('答辩复习.txt',s.name+'\n'+info.textContent)
  el('button','再练一次',msg).onclick=()=>launchPractice(s)
 }
 render()
 deskJump(msg)
 return {answer,check,next,skip,info}
}
const beforePractice=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 if(!/^(?:请|开始|帮我|来一轮)?(?:模拟答辩|答辩练习|实验答辩|测量点对照|排除对照|异常值对照)[。！!？?]?$/.test(q))return beforePractice(e)
 e.preventDefault();$('question').value='';say(q,true)
 const contrast=q.includes('对照')
 if(selectedStudy)return contrast?studyContrast(selectedStudy):launchPractice(selectedStudy)
 const jobs=activeJobs.filter(j=>j.card.isConnected)
 if(!contrast&&jobs.length===1&&(jobs[0].onlyStats||jobs[0].spectrum))return launchPractice(jobs[0])
 if(!contrast&&!jobs.length&&m&&runId)return launchPractice({name:$('name').value,fit:m,i:5,axes:['电流 A','电压 V']})
 say('请先在文件工作区选择数据表并确认绘图。')
}
el('button','模拟答辩',panes.analysis).onclick=()=>selectedStudy?launchPractice(selectedStudy):say('请先从表格卡片确认绘图。')
el('button','测量点对照',panes.analysis).onclick=()=>selectedStudy?studyContrast(selectedStudy):say('请先从表格卡片确认绘图。')
el('style','#conversation input[aria-label="答辩回答"]{display:block;width:100%;margin:12px 0;padding:10px;border:1px solid var(--edge);background:var(--base);color:var(--ink);border-radius:9px}#conversation input[aria-label="答辩回答"][hidden]{display:none}',document.head)
