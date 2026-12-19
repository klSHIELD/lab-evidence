function specialty(s){
 if(s.i||!s.source||s.weights)return
 const [x,y]=s.source.map(v=>v.trim()),p=s.data
 const test=(a,b)=>a.test(x)&&b.test(y)
 const make=(title,calculate)=>{
  try{return {title,...calculate()}}catch(e){return {title,error:e.message}}
 }
 const requireCondition=(ok,why)=>{if(!ok)throw Error(why)}
 const ascending=()=>requireCondition(p.every(([v],i)=>!i||v>p[i-1][0]),'横轴须按测量顺序严格递增，请核对重复或倒序的读数。')
 const unit=(label,list)=>{
  const found=list.filter(([re])=>re.test(label))
  requireCondition(found.length===1,'请核对表头单位「'+label+'」，没有识别到唯一支持的单位。')
  return found[0][1]
 }
 const time=()=>unit(x,[[/\bms\b|毫秒/,0.001],[/\bs\b|(?<!毫)秒/,1]])
 const volt=label=>unit(label,[[/\bmV\b|毫伏/,0.001],[/\bV\b|(?<!毫)伏/,1]])
 const source=(j,k)=>'源行 '+(s.start+j)+'–'+(s.start+k)
 if(test(/体积|滴加|volume/i,/\bpH\b/i))return make('酸碱滴定',()=>{
  ascending()
  const factor=unit(x,[[/\bmL\b|毫升/i,1],[/\bL\b|(?<!毫)升/i,1000]])
  const rates=p.slice(1).map(([v,h],i)=>[(v+p[i][0])*factor/2,(h-p[i][1])/((v-p[i][0])*factor)])
  const max=Math.max(...rates.map(a=>Math.abs(a[1])))
  requireCondition(Number.isFinite(max)&&max>0,'未检测到有效 pH 变化。')
  const hits=rates.flatMap((r,i)=>Math.abs(Math.abs(r[1])-max)<max*1e-9?[i]:[])
  requireCondition(hits.length===1,'多个区间变化率并列最大，无法确定唯一突跃区间。')
  const i=hits[0]
  return {fields:{突跃区间中点:[rates[i][0],'mL']},value:fmt(p[i][0]*factor)+' – '+fmt(p[i+1][0]*factor)+' mL',method:'逐段计算 ΔpH / ΔV，取绝对值最大的区间。',evidence:source(i,i+1)+' · 变化率 '+fmt(rates[i][1])+' /mL，区间中点 '+fmt(rates[i][0])+' mL。',note:'中点只是粗估。请在突跃附近加密测量，不能据此直接认定等当点。',series:rates,axes:['区间中点 (mL)','ΔpH / ΔV (1/mL)']}
 })
 if(test(/时间|^t\b/i,/位移|振动|振幅|displacement/i))return make('机械振动',()=>{
  ascending()
  const scale=time(),peaks=[]
  for(let i=1;i<p.length-1;i++)if(p[i][1]>p[i-1][1]&&p[i][1]>p[i+1][1])peaks.push(i)
  requireCondition(peaks.length>=3,'至少需要三个清晰的局部波峰才能估计两个周期。')
  const periods=peaks.slice(1).map((v,i)=>(p[v][0]-p[peaks[i]][0])*scale)
  const T=periods.reduce((a,b)=>a+b,0)/periods.length
  const values=p.map(a=>a[1])
  requireCondition(T>0&&Number.isFinite(1/T),'时间间隔无法用于估计频率。')
  return {fields:{振动周期:[T,'s'],振动频率:[1/T,'Hz']},value:fmt(T)+' s · '+fmt(1/T)+' Hz',method:'周期 T 取相邻峰间隔的平均值，频率 f = 1/T。',evidence:'波峰源行 '+peaks.slice(0,12).map(i=>i+s.start).join('、')+'（共 '+peaks.length+' 个）。半峰峰值 '+fmt((Math.max(...values)-Math.min(...values))/2)+'，单位同 '+y+'。',note:'仅适用于采样充分、低噪声的近周期信号。局部噪声峰会使频率偏高。',series:p,axes:[x,y]}
 })
 if(test(/频率|frequency|^f\b/i,/截止电压|遏止电压|stopping/i))return make('光电效应',()=>{
  const factor=unit(x,[[/\bTHz\b/,1e12],[/\bHz\b/,1],[/10\^14\s*赫兹/,1e14]])
  requireCondition(!/10\^|10¹|×/.test(x)||/10\^14\s*赫兹/.test(x),'请直接写 Hz 或 THz 并换算数值。')
  const scale=volt(y)
  requireCondition(p.every(([a,b])=>a>0&&b>=0),'请使用正频率以及截止电压的非负大小。')
  const series=p.map(([a,b])=>[a*factor/1e12,b*scale])
  const fit=regress(series,'线性')
  requireCondition(fit.a>0,'斜率非正，请检查极性和频率单位。')
  return {fields:{普朗克常量:[fit.a*1.602176634e-31,'J·s']},value:'h ≈ '+(fit.a*1.602176634e-31).toExponential(5)+' J·s',method:'U = (h/e)ν − W/e。按 THz 拟合，h = 斜率 × 10⁻¹² × e。',evidence:source(0,p.length-1)+' · 斜率 '+fmt(fit.a)+' V/THz，截距 '+fmt(fit.b)+' V。',note:'采用 e = 1.602176634 × 10⁻¹⁹ C。需确认使用同一材料并检查接触电势。',series,axes:['频率 (THz)','截止电压 (V)']}
 })
 if(test(/温度|temperature/i,/电压|输出|电阻|voltage/i))return make('温度传感器标定',()=>{
  requireCondition(/℃|°C|摄氏/.test(x)&&!/℉|°F|开尔文/.test(x),'请使用摄氏温度并标明 ℃。')
  const f=regress(p,'线性'),ts=p.map(a=>a[0])
  requireCondition(f.a!==0,'斜率为零，无法反推温度。')
  return {fields:{标定灵敏度:[f.a,(/电压/.test(y)&&/\bmV\b/.test(y)?'mV/℃':/电压/.test(y)&&/\bV\b/.test(y)?'V/℃':null)]},value:'灵敏度 '+fmt(f.a)+'（输出单位 / ℃）',method:'输出 = a × 温度 + b，温度 = (输出 − b) / a。',evidence:source(0,p.length-1)+' · 截距 '+fmt(f.b)+'，输出列 '+y+'。',note:'请先确认标定范围内的线性关系。仅支持区间内反算。',series:p,axes:[x,y],inverse(v){const t=(v-f.b)/f.a;return t>=Math.min(...ts)&&t<=Math.max(...ts)?fmt(t)+' ℃':'超出标定区间'}}
 })
 if(test(/时间|^t\b/i,/充电电压|电容充电/))return make('RC 充电',()=>{
  ascending()
  const ts=time(),vs=volt(y),first=p[0][1],last=p.at(-1)[1]
  requireCondition(last>first&&p.every((r,i)=>!i||r[1]>=p[i-1][1]),'需单调上升的充电曲线，检查极性与噪声。')
  requireCondition(p.length>=5&&(last-p.at(-2)[1])/(last-first)<0.02,'尚不能确认末端平台，请增加稳态采样。')
  const target=first+(last-first)*(1-Math.exp(-1)),i=p.findIndex(r=>r[1]>=target)
  const [a,u]=p[i-1],[b,v]=p[i]
  const tau=(a+(b-a)*(target-u)/(v-u)-p[0][0])*ts
  return {fields:{τ:[tau,'s']},value:'τ ≈ '+fmt(tau)+' s',method:'以首末读数估计起点与平台，线性插值寻找 63.2% 上升点。',evidence:source(i-1,i)+' · 目标电压 '+fmt(target*vs)+' V。',note:'只有首个点对应充电起始时刻、末值已充分稳定时估计才有意义。',series:p,axes:[x,y]}
 })
}
function specialtyCard(host,s,result,add,act,go){
 const card=add(host,'div','','specialtyCard')
 add(card,'small',result.title+' · 专项分析')
 if(result.error){
  add(card,'p',result.error)
  act(card,'核对原始记录',()=>go('数据表'))
  return
 }
 add(card,'h3',result.value)
 const keys=Object.entries(result.fields).filter(([,v])=>v[1]).map(([name,[,unit]])=>name+' ('+unit+')')
 if(keys.length)add(card,'small','可核验指标 · '+keys.join('、'))
 for(const str of [result.method,result.evidence,result.note])add(card,'p',str)
 if(result.inverse){
  const field=add(card,'input');field.type='number';field.placeholder='输入待测输出值';field.step='any'
  const answer=add(card,'strong')
  field.oninput=()=>answer.textContent=field.value?result.inverse(+field.value):''
 }
 const canvas=add(card,'canvas')
 canvas.width=940;canvas.height=324;canvas.ariaLabel=result.axes.join(' → ')
 const pen=canvas.getContext('2d')
 const cols=[0,1].map(i=>result.series.map(r=>r[i]))
 const span=cols.map(c=>[Math.min(...c),Math.max(...c)])
 const project=(v,i,w)=>{const [a,b]=span[i];return a===b?w/2:(v-a)/(b-a)*w}
 pen.fillStyle='#fff';pen.fillRect(0,0,940,324)
 pen.fillStyle='#30455b';pen.font='18px sans-serif'
 pen.fillText(result.axes[1],12,24,870)
 pen.fillText(result.axes[0],370,310,450)
 pen.strokeStyle='#d0d9e2';pen.strokeRect(122,44,760,215)
 for(let i=0;i<2;i++){
  pen.fillText(fmt(span[1][i]),10,260-i*207,103)
  pen.fillText(fmt(span[0][i]),112+i*706,284,114)
 }
 const dots=result.series.map(([x,y])=>[122+project(x,0,760),259-project(y,1,215)])
 if(['RC 充电','机械振动','酸碱滴定'].includes(result.title)){
  pen.strokeStyle='#336c99';pen.lineWidth=2;pen.beginPath()
  for(const [x,y] of dots)pen.lineTo(x,y)
  pen.stroke()
 }
 pen.fillStyle='#234b6b'
 for(const [x,y] of dots){pen.beginPath();pen.arc(x,y,4,0,7);pen.fill()}
 act(card,'查看原始记录',()=>go('数据表'))
 act(card,'导出专项分析',()=>download(result.title+'.txt',[result.title,s.name,result.value,result.method,result.evidence,result.note,'',result.axes.join('\t'),...result.series.map(row=>row.join('\t'))].join('\n')))
}
