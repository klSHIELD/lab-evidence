// For Student t, substituting t=sqrt(df)*tan(theta) gives density proportional to cos(theta)^(df-1).
const tCache=new Map()
function tCritical95(df){
 if(tCache.has(df))return tCache.get(df)
 function integral(a){
  let u=a,v=Math.sin(a),power=Math.cos(a)
  const c=power
  for(let n=2;n<df;n++){
   const next=((n-1)*u+Math.sin(a)*power)/n
   u=v;v=next;power*=c
  }
  return df===1?u:v
 }
 const target=.95*integral(Math.PI/2)
 let lo=0,hi=Math.PI/2
 for(let j=0;j<45;j++){
  const mid=(lo+hi)/2
  if(integral(mid)<target)lo=mid;else hi=mid
 }
 const result=Math.sqrt(df)*Math.tan((lo+hi)/2)
 tCache.set(df,result);return result
}
function describeSeries(values){
 const n=values.length
 const sorted=values.slice().sort((a,b)=>a-b)
 const mean=values.reduce((s,v)=>s+v/n,0)
 const median=sorted[Math.floor((n-1)/2)]/2+sorted[Math.floor(n/2)]/2
 const variance=n>1?values.reduce((s,v)=>s+(v-mean)**2,0)/(n-1):null
 if(!Number.isFinite(mean)||variance!==null&&!Number.isFinite(variance))throw Error('数值超出可计算范围')
 const sd=n>1?Math.sqrt(variance):null,se=n>1?sd/Math.sqrt(n):null
 const half=n>1?se*tCritical95(n-1):null
 return {mean,median,variance,sd,se,half,min:sorted[0],max:sorted.at(-1)}
}
function columnWorkbench(card,cols,rows,numeric,start){
 const box=el('details','',card)
 el('summary','各列统计 · 直方图与不确定度',box)
 const select=el('select','',box)
 select.setAttribute('aria-label','统计变量')
 cols.forEach((c,i)=>select.add(new Option(c||'列 '+(i+1),i)))
 const summary=el('div','',box)
 const hist=el('div','',box)
 const label=el('label','仪器误差限 ±（同列单位）',box)
 const limit=el('input','',label)
 limit.type='number';limit.min=0;limit.step='any';limit.placeholder='可选，矩形分布'
 const info=el('div','',box)
 el('small','均值区间假设独立同分布正态测量。合成时假设仪器误差与重复性独立。',box)
 const cache=new Map()
 function calc(i){
  if(cache.has(i))return cache.get(i)
  const bad=[],v=[]
  rows.forEach((r,k)=>numeric(r[i])&&Number.isFinite(+r[i])?v.push(+r[i]):bad.push(k+start))
  const lines=[(cols[i]||'列 '+(i+1))+' · '+rows.length+' 行']
  let stats
  if(bad.length)lines.push('未计算，缺失或非数字 '+bad.length+' 项，源行 '+bad.slice(0,10).join('、')+(bad.length>10?' 等':''))
  else try{
   stats=describeSeries(v)
   const {mean,median,min,max,variance,sd,se,half}=stats
   lines.push('平均值 '+fmt(mean)+' · 中位数 '+fmt(median),'范围 '+fmt(min)+' 至 '+fmt(max))
   if(v.length>1)lines.push('样本方差 '+fmt(variance)+' · 标准差 '+fmt(sd),'标准误差 uA = '+fmt(se),'均值 95% 置信区间 ['+fmt(mean-half)+', '+fmt(mean+half)+']')
   else lines.push('仅一次测量，无法估计样本方差或区间')
  }catch(e){lines.push(e.message)}
  const result={lines,stats,v}
  cache.set(i,result);return result
 }
 function uncertainty(s){
  if(limit.validity.badInput||limit.value&&Number(limit.value)<0)return '请输入非负误差限'
  if(!limit.value||s?.se==null)return ''
  const b=Number(limit.value)/Math.sqrt(3),u=Math.hypot(s.se,b)
  return 'uB = Δ/√3 = '+fmt(b)+' · 合成标准不确定度 uc = '+fmt(u)+' · 扩展不确定度 U = '+fmt(2*u)+'（k = 2）'
 }
 function report(){
  return cols.map((_,i)=>{
   const c=calc(i)
   return [...c.lines,i===select.selectedIndex?uncertainty(c.stats):''].join('\n')
  }).join('\n')+'\n区间采用双侧 Student t，假设独立同分布正态测量。'
 }
 function draw(){
  const {stats,lines,v}=calc(select.selectedIndex)
  summary.textContent=lines.join('\n');summary.style.whiteSpace='pre-wrap'
  hist.replaceChildren();info.textContent=uncertainty(stats)
  limit.disabled=stats?.se==null
  if(!stats)return
  const {min,max}=stats
  const count=max===min?1:Math.min(16,Math.ceil(Math.log2(v.length)+1))
  const bins=Array(count).fill(0),width=(max-min)/count
  for(const x of v)bins[width?Math.min(count-1,Math.floor((x-min)/width)):0]++
  el('small','频数直方图 · 悬停查看分组',hist)
  const bars=el('div','',hist)
  bars.style.cssText='display:flex;align-items:flex-end;height:105px;gap:2px;border-bottom:1px solid currentColor;margin-bottom:8px'
  bins.forEach((n,k)=>{
   const b=el('div',String(n),bars)
   b.title='['+fmt(min+k*width)+', '+fmt(min+(k+1)*width)+(k===count-1?']':')')+' · '+n+' 次'
   b.style.cssText='flex:1;text-align:center;font-size:11px;line-height:16px;border-bottom:'+80*n/Math.max(...bins)+'px solid #59889a'
  })
 }
 select.onchange=()=>{limit.value='';draw()}
 limit.oninput=()=>info.textContent=uncertainty(calc(select.selectedIndex).stats)
 box.ontoggle=()=>{if(box.open)draw()}
 el('button','导出各列统计',box).onclick=()=>download('statistics.txt',report())
 return {box,report,describe:calc,invalidate(){cache.clear();if(box.open)draw()},show(){box.open=true;draw()}}
}
