// log Gamma at positive integer and half-integer arguments used by F and t.
function logHalfGamma(x){
 let result=0
 while(x>1){x--;result+=Math.log(x)}
 return result+(x===.5?Math.log(Math.PI)/2:0)
}
function fSurvival(f,d1,d2){
 if(!Number.isFinite(f)||f<0||![d1,d2].every(d=>Number.isInteger(d)&&d>0))throw Error('检验量或自由度无效')
 if(f===0)return 1
 let a=d2/2,b=d1/2,x=d2/(d2+d1*f)
 const invert=x>(a+1)/(a+b+2)
 if(invert){[a,b]=[b,a];x=d1*f/(d2+d1*f)}
 const front=Math.exp(logHalfGamma(a+b)-logHalfGamma(a)-logHalfGamma(b)+a*Math.log(x)+b*Math.log1p(-x))/a
 const safe=n=>Math.abs(n)<1e-290?1e-290:n
 let c=1,d=1/safe(1-(a+b)*x/(a+1)),h=d
 for(let m=1;m<=500;m++){
  const k=2*m
  let change=1
  for(const r of [m*(b-m)*x/((a+k-1)*(a+k)),-(a+m)*(a+b+m)*x/((a+k)*(a+k+1))]){
   d=1/safe(1+r*d);c=safe(1+r/c);change=d*c;h*=change
  }
  if(Math.abs(change-1)<1e-13){
   const p=invert?1-front*h:front*h
   if(Number.isFinite(p))return Math.min(1,Math.max(0,p))
   break
  }
 }
 throw Error('概率计算未收敛')
}
const comparisonModes=['Pearson 相关矩阵','配对 t 检验','单因素方差分析','多元线性回归','误差棒 · 样本标准差','误差棒 · 均值标准误','误差棒 · 95% 置信区间']
function repeatPlot(data,cols,start,mode,name){
 const [xs,...ys]=data,n=ys.length
 if(n<2)throw Error('请选择横轴和至少两列重复读数')
 const units=cols.slice(1).map(c=>c.match(/[（(\[]([^()（）\[\]]+)[）)\]]\s*$/)?.[1]?.trim()||'')
 if(new Set(units).size>1)throw Error('重复列的单位标注不同，请核对后统一单位')
 const metric=['sd','se','half'][mode-4]
 const rows=xs.map((x,j)=>{
  const s=describeSeries(ys.map(y=>y[j]))
  const low=s.mean-s[metric],high=s.mean+s[metric]
  if(!Number.isFinite(low)||!Number.isFinite(high))throw Error('误差范围过大，请换算单位')
  return [start+j,x,n,s.mean,s.sd,s.se,s.mean-s.half,s.mean+s.half,low,high]
 })
 const header='源行,X,重复次数,均值,样本标准差,标准误,95%下限,95%上限,误差棒下限,误差棒上限'
 const repeatCsv='\ufeff'+header+'\r\n'+rows.map(r=>r.join(',')).join('\r\n')
 const ax=axis(xs),ay=axis(rows.flatMap(r=>r.slice(8)))
 if([ax,ay].some(a=>!Number.isFinite(a.max-a.min)||a.max<=a.min))throw Error('坐标范围异常，请调整单位')
 const X=x=>105+555*((x-ax.min)/(ax.max-ax.min)),Y=y=>342-276*((y-ay.min)/(ay.max-ay.min))
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
 svg.setAttribute('viewBox','0 0 710 420')
 function draw(tag,attrs,text){
  const node=document.createElementNS(ns,tag)
  for(const [key,val] of Object.entries(attrs))node.setAttribute(key,val)
  if(text!=null)node.textContent=text
  svg.append(node);return node
 }
 const label=(x,y,text,extra={})=>draw('text',{x,y,'text-anchor':'middle','font-size':13,fill:'#223041',...extra},text)
 draw('rect',{width:710,height:420,fill:'white'})
 label(355,32,'重复测量均值与'+comparisonModes[mode],{'font-size':18})
 label(384,397,cols[0].slice(0,55))
 label(0,0,'均值'+(units[0]?' ('+units[0].slice(0,18)+')':''),{transform:'translate(19 203) rotate(-90)'})
 ax.ticks.forEach(v=>label(X(v),365,fmt(v)))
 ay.ticks.forEach(v=>{
  draw('path',{d:'M105 '+Y(v)+'H660',stroke:'#dfe5eb'})
  label(96,Y(v)+4,fmt(v),{'text-anchor':'end'})
 })
 draw('path',{d:'M105 66V342H660',stroke:'#223041',fill:'none'})
 const color=$('sgColor').value
 for(const r of rows){
  const x=X(r[1]),a=Y(r[8]),b=Y(r[9])
  draw('path',{d:'M'+x+' '+a+'V'+b+'M'+(x-4)+' '+a+'h8M'+(x-4)+' '+b+'h8',stroke:color,'stroke-width':1.5})
  const point=draw('circle',{cx:x,cy:Y(r[3]),r:3.5,fill:color})
  const tip=document.createElementNS(ns,'title')
  tip.textContent='源行 '+r[0]+' · 均值 '+fmt(r[3])+' · ['+fmt(r[8])+', '+fmt(r[9])+']'
  point.append(tip)
 }
 const text=[name+' · '+comparisonModes[mode],'横轴 '+cols[0]+' · 重复列 '+cols.slice(1).join('、'),'每行 n = '+n+'，共 '+rows.length+' 组。样本标准差分母为 n−1，标准误 = SD/√n，95% 区间 = 均值 ± t × 标准误。','假定同条件独立重复、单位一致。小样本 t 区间要求近似正态，不包含仪器系统误差。',...rows.slice(0,6).map(r=>'源行 '+r[0]+' · 均值 '+fmt(r[3])+' · 误差棒 ['+fmt(r[8])+', '+fmt(r[9])+']'),rows.length>6?'完整结果见逐行汇总表。':''].join('\n')
 return {text,repeatCsv,rows,label:'逐行均值'+(units[0]?' ('+units[0]+')':''),svg:new XMLSerializer().serializeToString(svg)}
}
function compareColumns(job,indices,mode){
 if(indices.length<2||indices.length>12||new Set(indices).size!==indices.length)throw Error('请选择 2–12 个不同的数值列')
 if(mode===1&&indices.length!==2)throw Error('配对检验需要恰好两列，方向为左列减右列')
 const n=job.rows.length
 if(n<3&&mode<4)throw Error('每列至少需要 3 个完整读数')
 const cols=indices.map(i=>job.cols[i]||'列 '+(i+1))
 const data=indices.map((i,k)=>job.rows.map((row,j)=>{
  const v=row[i]?.trim()
  if(!v||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(v)||!Number.isFinite(+v))throw Error(cols[k]+' 源行 '+(j+job.start)+' 缺失或非数字，未删除任何行。')
  return +v
 }))
 if(mode>=4)return repeatPlot(data,cols,job.start,mode,job.name)
 const stats=data.map(describeSeries)
 const lines=[job.name+' · '+comparisonModes[mode],'记录行 '+job.start+'–'+(job.start+n-1)+' · 每列 n = '+n,...stats.map((s,i)=>cols[i]+' · 均值 '+fmt(s.mean)+' · 样本标准差 '+fmt(s.sd))]
 const result={cols}
 if(mode===3)return multiFit(data,cols,job.start,lines)
 if(mode===0){
  if(stats.some(s=>!s.sd))throw Error('常数列无法计算相关系数，请取消选择该列。')
  result.matrix=data.map((a,i)=>data.map((b,j)=>{
   const r=a.reduce((sum,v,k)=>sum+(v-stats[i].mean)/stats[i].sd*((b[k]-stats[j].mean)/stats[j].sd),0)/(n-1)
   return Math.max(-1,Math.min(1,r))
  }))
  lines.push('按源行对应，衡量线性关联。相关性不能证明因果。','变量\t'+cols.join('\t'),...result.matrix.map((row,i)=>cols[i]+'\t'+row.map(v=>fmt(v)).join('\t')))
 }else{
  if(mode===1){
   const delta=describeSeries(data[0].map((v,i)=>v-data[1][i]))
   if(!delta.se)throw Error('配对差值没有波动，无法估计 t 统计量。')
   const t=delta.mean/delta.se
   result.p=fSurvival(t*t,1,n-1)
   result.t=t
   lines.push('假设各对独立、差值近似正态，且两列单位一致。按行配对，双侧检验均值差是否为零。',cols[0]+' − '+cols[1]+' · 平均差 '+fmt(delta.mean),'均值差 95% 置信区间 ['+fmt(delta.mean-delta.half)+', '+fmt(delta.mean+delta.half)+']','t = 平均差 / 差值标准误 = '+fmt(t)+' · df = '+(n-1))
  }else{
   const k=data.length,mean=stats.reduce((sum,s)=>sum+s.mean/k,0)
   const ssb=stats.reduce((sum,s)=>sum+n*(s.mean-mean)**2,0)
   const ssw=stats.reduce((sum,s)=>sum+(n-1)*s.variance,0)
   if(!ssw)throw Error('组内方差为零，不能进行此检验。')
   const f=(ssb/(k-1))/(ssw/(k*(n-1)))
   result.p=fSurvival(f,k-1,k*(n-1));result.f=f
   lines.push('每列为独立组，假设观测独立、组内近似正态、方差齐且单位一致。重复测量设计不适用。','组间平方和 '+fmt(ssb)+' · 组内平方和 '+fmt(ssw),'F = 组间均方 / 组内均方 = '+fmt(f)+' · df = ('+(k-1)+', '+k*(n-1)+')','η² = '+fmt(ssb/(ssb+ssw)))
  }
  lines.push(result.p<1e-12?'p < 10⁻¹²':'p = '+fmt(result.p),result.p<.05?(mode===1?'在 α = 0.05 下，配对均值差具有统计显著性。':'在 α = 0.05 下，至少两组均值存在显著差异，未确定具体组对。'):'在 α = 0.05 下，证据不足以拒绝原假设，不能据此认定相等。','未自动验证假设，未做多重比较校正。')
 }
 result.text=lines.join('\n')
 return result
}
function installComparison(job){
 const box=el('details','',job.card)
 el('summary','多列对照 · 误差棒、多元回归、相关热图与统计检验',box)
 const method=el('select','',box);method.setAttribute('aria-label','统计方法')
 comparisonModes.forEach(s=>method.add(new Option(s)))
 const target=el('select','',box)
 target.setAttribute('aria-label','因变量')
 job.cols.forEach((c,i)=>target.add(new Option('因变量 · '+c,i)))
 target.selectedIndex=job.cols.length-1
 const choices=el('div','',box)
 const checks=job.cols.map((c,i)=>{
  const label=el('label','',choices);label.style.marginRight='12px'
  const b=el('input','',label);b.type='checkbox';b.checked=i<2;b.style.width='auto'
  label.append(' '+(c||i+1));return b
 })
 const note=el('small','',box)
 const run=el('button','计算对照',box)
 const output=el('div','',box)
 function reset(){
  job.comparison=null;output.replaceChildren()
  if(job.useMean)job.setMean(true)
  target.hidden=method.selectedIndex<3
  const role=method.selectedIndex>=4?'横轴':'因变量'
  target.setAttribute('aria-label',role)
  job.cols.forEach((c,i)=>target.options[i].text=role+' · '+c)
  checks.forEach((c,i)=>c.parentNode.hidden=!target.hidden&&target.selectedIndex===i)
  note.textContent=['各行应一一对应。','仅选择同一对象前后测量的两列，左列减右列。','每列应是一组独立样本，不适合重复测量。','选择因变量，并勾选 2–11 个自变量。仅使用完整数据。'][method.selectedIndex]||'每行一个条件。选择横轴，仅勾选同一物理量、同单位的 2–11 次独立重复读数。'
 }
 function choose(){
  if(method.selectedIndex>=4&&target.getAttribute('aria-label')!=='横轴'){
   target.selectedIndex=job.x.selectedIndex
   checks.forEach((b,k)=>b.checked=k!==target.selectedIndex&&job.cols.length<=12)
   reset()
  }
 }
 method.onchange=choose
 box.onchange=reset;reset()
 run.onclick=()=>{
  reset()
  try{
   const indices=checks.flatMap((c,i)=>c.checked&&!c.parentNode.hidden?[i]:[])
   if(method.selectedIndex>=3)indices.unshift(target.selectedIndex)
   const r=compareColumns(job,indices,method.selectedIndex)
   job.comparison=r
   if(r.repeatCsv){
    r.indices=indices
    r.interval=['样本标准差','均值标准误','95% 置信区间'][method.selectedIndex-4]
    r.origin='逐行算术平均（'+indices.slice(1).map(k=>'第 '+(k+1)+' 列 '+job.cols[k]).join('、')+'）'
    el('button','用每行均值拟合',output).onclick=()=>{
     job.setMean(true)
     box.open=false;deskJump(job.card)
    }
    const plot=new DOMParser().parseFromString(r.svg,'image/svg+xml').documentElement
    plot.style.width='100%';output.append(plot)
    el('button','下载逐行汇总表',output).onclick=()=>download('重复测量.csv',r.repeatCsv)
    el('button','下载误差棒 SVG',output).onclick=()=>download('误差棒.svg',r.svg)
    el('button','高清 PNG',output).onclick=async()=>{
     try{download('误差棒.png',await studyPng(r.svg,3200))}
     catch(e){el('div','图片导出失败 · '+e.message,output)}
    }
   }
   if(r.csv)el('button','下载逐行拟合值和残差',output).onclick=()=>download('regression.csv',r.csv)
   if(r.matrix){
    const wrap=el('div','',output);wrap.style.overflowX='auto'
    const table=el('table','',wrap),header=el('tr','',table)
    el('th','r',header);r.cols.forEach(c=>el('th',c,header))
    r.matrix.forEach((row,i)=>{
     const tr=el('tr','',table);el('th',r.cols[i],tr)
     row.forEach((v,j)=>{
      const cell=el('td',v.toFixed(3),tr)
      cell.title=r.cols[i]+' × '+r.cols[j]+' = '+fmt(v)
      cell.style.cssText='text-align:center;color:#142432;padding:7px;background:hsl('+(v<0?24:198)+' 55% '+(97-35*Math.abs(v))+'%)'
     })
    })
   }
   el('div',r.text.split('\n变量\t')[0],output).style.whiteSpace='pre-wrap'
   el('button','下载对照结果',output).onclick=()=>download('统计对照.txt',r.text)
   return r
  }catch(e){output.textContent=e.message}
 }
 job.compare={box,method,target,checks,run,reset,open(mode){
  if(mode!=null){method.selectedIndex=mode;choose();reset()}
  box.open=true;deskJump(box)
 }}
}
const beforeComparison=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 if(!/^(?:画|绘制|做|计算|查看|进行)?(?:误差棒图?|重复测量误差棒|多元(?:线性)?回归|相关矩阵|相关性分析|相关热图|配对\s*t?\s*检验|单因素方差分析|方差分析|多列对照)$/i.test(q))return beforeComparison(e)
 e.preventDefault();say(q,true);$('question').value=''
 const job=selectedStudy?.job||(activeJobs.length===1?activeJobs[0]:null)
 if(!job?.compare){deskOpen.click();return say('请在文件工作区选择含两列以上数据的表格，点击「多列对照」。')}
 job.compare.open(q.includes('误差棒')?4:q.includes('回归')?3:q.includes('配对')?1:q.includes('方差')?2:0)
}

// Center and scale predictors, then use twice-orthogonalized QR instead of normal equations.
function multiFit(data,cols,start,lines){
 const [y,...xs]=data,n=y.length,p=xs.length,df=n-p-1
 if(p<2||df<1)throw Error('请指定一个因变量、至少两个自变量，行数至少为自变量个数加 2。')
 const stats=data.map(describeSeries)
 if(stats.some(s=>!s.sd))throw Error('存在常数列，请调整回归变量。')
 const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0)
 const Q=[],R=xs.map(()=>Array(p).fill(0))
 xs.forEach((x,j)=>{
  const s=stats[j+1],v=x.map(t=>(t-s.mean)/s.sd)
  for(let pass=0;pass<2;pass++)Q.forEach((q,i)=>{
   const projection=dot(q,v)
   R[i][j]+=projection
   for(let k=0;k<n;k++)v[k]-=projection*q[k]
  })
  R[j][j]=Math.sqrt(dot(v,v))
  if(R[j][j]<1e-9*Math.sqrt(n))throw Error('自变量存在完全或接近完全共线性，请移除重复或可线性推导的列。')
  Q.push(v.map(t=>t/R[j][j]))
 })
 function solve(b){
  const a=b.slice()
  for(let i=p-1;i>=0;i--){
   for(let j=i+1;j<p;j++)a[i]-=R[i][j]*a[j]
   a[i]/=R[i][i]
  }
  return a.map((v,i)=>v/stats[i+1].sd)
 }
 const centered=y.map(t=>t-stats[0].mean)
 const beta=solve(Q.map(q=>dot(q,centered)))
 const means=stats.slice(1).map(s=>s.mean)
 const intercept=stats[0].mean-dot(beta,means)
 const rows=y.map((t,i)=>{
  const fitted=stats[0].mean+dot(beta,xs.map((x,j)=>x[i]-means[j]))
  return [start+i,t,fitted,t-fitted]
 })
 const sse=rows.reduce((sum,row)=>sum+row[3]**2,0),mse=sse/df
 const q=1-sse/dot(centered,centered)
 const inverse=Q.map((_,i)=>solve(Q.map((_,j)=>Number(i===j))))
 const variance=[1/n+inverse.reduce((s,c)=>s+dot(c,means)**2,0),...beta.map((_,i)=>inverse.reduce((s,c)=>s+c[i]**2,0))]
 const coef=[intercept,...beta],se=variance.map(v=>Math.sqrt(v*mse))
 if(![q,sse,...coef,...se].every(Number.isFinite))throw Error('数值超出范围，请调整单位')
 lines.push('因变量 Y = '+cols[0]+' · 自由度 '+df,'R² = '+fmt(q)+' · 调整 R² = '+fmt(1-(1-q)*(n-1)/df)+' · RMSE = '+fmt(Math.sqrt(sse/n)),'系数 · 标准误 · 95% 置信区间')
 coef.forEach((v,i)=>{
  const h=tCritical95(df)*se[i]
  lines.push((i?cols[i]:'截距')+'　'+fmt(v)+' · '+fmt(se[i])+' · ['+fmt(v-h)+', '+fmt(v+h)+']')
 })
 lines.push('含截距普通最小二乘。系数描述其他自变量不变时的线性关联，不代表因果。区间假设线性模型成立、误差独立同方差且近似正态。')
 const csv='\ufeff源行,观测值,拟合值,残差\r\n'+rows.map(r=>r.join(',')).join('\r\n')
 return {coef,q,se,csv,text:lines.join('\n')}
}
