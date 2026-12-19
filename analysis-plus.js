
// Independent two-column lab; never sends derived quantities into the resistance verifier.
function precisionWeights(means){
 const errors=means.rows.map(row=>{
  if(!(row[5]>0&&Number.isFinite(row[5])))throw Error('源行 '+row[0]+' 的标准误为零或无效，无法加权。请核对读数或选择等权拟合。')
  return row[5]
 })
 const min=Math.min(...errors),weights=errors.map(e=>(min/e)**2)
 if(weights.some(w=>w<1e-14))throw Error('组间精度差异过大，加权不稳定，请核对读数。')
 const sum=weights.reduce((s,v)=>s+v,0)
 return weights.map(w=>w/sum)
}
function regress(points,type,weights){
 if(points.length<3||points.length>5000||points.some(r=>r.length!==2||!r.every(Number.isFinite)))throw Error('请提供 3–5000 行有效的两列数字')
 const avg=a=>a.reduce((s,n)=>s+n,0)/a.length
 if(weights){
  if(type!=='线性'||weights.length!==points.length||weights.some(w=>!(w>0&&Number.isFinite(w))))throw Error('加权仅支持线性拟合且每行需有有效权重')
  const sum=weights.reduce((s,w)=>s+w,0)
  const weighted=fn=>points.reduce((s,[x,y],j)=>s+weights[j]/sum*fn(x,y),0)
  const mx=weighted(x=>x),my=weighted((x,y)=>y)
  const scale=Math.max(...points.map(([x])=>Math.abs(x-mx)))
  if(!scale)throw Error('自变量没有变化')
  const z=x=>(x-mx)/scale
  const den=weighted(x=>z(x)**2)
  if(!(den>1e-13))throw Error('加权后自变量变化不足，请核对数据')
  const a=weighted((x,y)=>z(x)*(y-my))/den/scale,b=my-a*mx
  const predict=x=>my+a*(x-mx)
  const rows=points.map(([x,y])=>[x,y,predict(x),y-predict(x)])
  const mse=avg(rows.map(r=>r[3]**2)),mean=avg(points.map(r=>r[1])),v=avg(points.map(r=>(r[1]-mean)**2))
  if(![a,b,mse,v].every(Number.isFinite))throw Error('加权计算超出数值范围')
  return {a,b,c:0,rows,predict,q:v?1-mse/v:null,rm:Math.sqrt(mse),se:null}
 }
 const lx=['对数','幂律'].includes(type),ly=['指数','幂律'].includes(type)
 if(points.some(([x,y])=>(lx&&x<=0)||(ly&&y<=0)))throw Error('对数变换要求被变换的数值大于零')
 const X=points.map(r=>lx?Math.log(r[0]):r[0]),Y=points.map(r=>ly?Math.log(r[1]):r[1])
 const mx=avg(X),my=avg(Y),n=points.length
 const scale=Math.max(...X.map(x=>Math.abs(x-mx)))
 if(!scale)throw Error('自变量没有变化')
 const z=X.map(x=>(x-mx)/scale)
 const degree=type==='二次'?2:1
 const A=Array.from({length:degree+1},(_,i)=>Array.from({length:degree+2},(_,j)=>avg(z.map((u,k)=>j===degree+1?u**i*Y[k]:u**(i+j)))))
 for(let i=0;i<=degree;i++){
  const d=A[i][i]
  if(Math.abs(d)<1e-12)throw Error('独立测量值不足，拟合不稳定')
  A[i]=A[i].map(v=>v/d)
  for(let j=0;j<=degree;j++)if(i!==j){const f=A[j][i];A[j]=A[j].map((v,k)=>v-f*A[i][k])}
 }
 const coef=A.map(r=>r.at(-1)),c=(coef[2]||0)/scale**2,a=coef[1]/scale-2*c*mx,b=coef[0]-a*mx-c*mx**2
 const predict=x=>{const u=((lx?Math.log(x):x)-mx)/scale,t=coef[0]+coef[1]*u+(coef[2]||0)*u*u;return ly?Math.exp(t):t}
 const rows=points.map(([x,y])=>[x,y,predict(x),y-predict(x)])
 const mse=avg(rows.map(r=>r[3]**2)),mean=avg(points.map(r=>r[1])),v=avg(points.map(r=>(r[1]-mean)**2))
 if(![mse,v,a,b,c,ly?Math.exp(b):0].every(Number.isFinite))throw Error('数值超出范围')
 return {a,b,c,rows,predict,q:v?1-mse/v:null,rm:Math.sqrt(mse),se:degree===1&&!ly?Math.sqrt(mse/((n-2)*avg(z.map(t=>t*t))))/scale:null}
}
const labModes=[
 ['通用数据','X','Y','1,2.1\n2,4.1\n3,5.9\n4,8.1\n5,10.2','手动填写变量及单位。'],
 ['单摆','摆长 L (m)','周期平方 T² (s²)','0.2,0.897\n0.4,1.269\n0.6,1.554\n0.8,1.795\n1,2.007','输入摆长 (m) 和单次周期 (s)，按小角度近似计算 T²。'],
 ['胡克定律','伸长量 (m)','力 (N)','0.01,0.5\n0.02,1\n0.03,1.5\n0.04,2','输入伸长量 (m) 和力 (N)，仅选用弹性范围内的数据。'],
 ['自由落体','时间平方 (s²)','下落距离 (m)','0.1,0.049\n0.2,0.196\n0.3,0.441\n0.4,0.784','输入时间 (s) 和下落距离 (m)，假设初速为零。'],
 ['RC 放电','时间 (s)','电压 (V)','0,5\n1,3.03265\n2,1.8394\n3,1.11565','输入时间 (s) 和正电压 (V)，假设无偏置。'],
 ['牛顿冷却','时间 (s)','温差 ΔT (℃)','0,100\n60,60\n120,40\n180,30','输入秒和摄氏温度，填写恒定环境温度。样例环境为 20 ℃。以 ΔT = T − 环境温度进行指数拟合。']
]
panes.analysis=el('section','',$('content'));panes.analysis.hidden=true
buttons.analysis=el('button','更多实验',$('tabs'))
$('tabs').prepend(buttons.analysis)
buttons.analysis.onclick=()=>openPanel('analysis')
panes.analysis.innerHTML='<h2>实验分析</h2><select id=labMode></select><select id=regType></select><p id=labTip></p><input id=xLabel maxlength=45 aria-label="横坐标"><input id=yLabel maxlength=45 aria-label="纵坐标"><textarea id=pairs rows=6 placeholder="粘贴两列数字，不含表头"></textarea><button id=demoLab>填入合成样例</button><button id=analyzeLab class=primary>拟合与绘图</button><div id=labResult></div><small>此处独立于伏安法。请单独导出结果，如需核验，请在对话中上传表格和报告。</small>'
labModes.forEach(r=>$('labMode').add(new Option(r[0])))
for(const t of ['线性','二次','指数','对数','幂律'])$('regType').add(new Option(t))
const ambientField=document.createElement('input')
ambientField.type='number';ambientField.step='any';ambientField.placeholder='实测环境温度 (℃)'
ambientField.setAttribute('aria-label',ambientField.placeholder)
$('pairs').before(ambientField)
ambientField.oninput=()=>$('labResult').replaceChildren()
function coolingPoints(input,value,start=1){
 if(value==null||String(value).trim()===''||!Number.isFinite(+value)||+value< -273.15)throw Error('请填写有效的实测环境温度 (℃)')
 return input.map(([x,y],j)=>{
  if(x<0||y<=+value)throw Error('第 '+(start+j)+' 行需要非负时间且温度高于环境温度，请核对数据或改用通用分析')
  return [x,y-value]
 })
}
function configureLab(){
 ambientField.hidden=$('labMode').selectedIndex!==5
 ambientField.value=''
 const i=$('labMode').selectedIndex,r=labModes[i]
 $('labTip').textContent=r[4];$('xLabel').value=r[1];$('yLabel').value=r[2]
 $('xLabel').readOnly=$('yLabel').readOnly=!!i
 $('regType').disabled=!!i;$('regType').selectedIndex=i>=4?2:0
 $('labResult').replaceChildren()
}
$('labMode').onchange=configureLab;configureLab()
for(const id of ['pairs','regType','xLabel','yLabel'])$(id).oninput=()=>$('labResult').replaceChildren()
$('demoLab').onclick=()=>{if(!$('pairs').value||confirm('替换当前两列数据？')){if($('labMode').selectedIndex===5)ambientField.value='20';$('pairs').value=labModes[$('labMode').selectedIndex][3];$('pairs').oninput()}}
$('analyzeLab').onclick=()=>{
 const repeats=$('analyzeLab').repeats
 const box=$('labResult');box.replaceChildren()
 try{
 const i=$('labMode').selectedIndex,type=$('regType').value,lab=labModes[i][0]
 const input=$('pairs').value.trim().split(/\r?\n/).map((s,j)=>{
  const row=s.trim().split(/[,，\t]|\s+/).map(t=>t.trim()?Number(t):NaN)
  if(row.length!==2||!row.every(Number.isFinite))throw Error('请检查第 '+(j+1)+' 行，应为两个数值')
  if((i===1&&row.some(v=>v<=0))||([3,4].includes(i)&&row.some(v=>v<0)))throw Error('请核对第 '+(j+1)+' 行的物理量范围')
  return row
 })
 const r=regress(i===5?coolingPoints(input,ambientField.value):input.map(([x,y])=>[i===3?x*x:x,i===1?y*y:y]),type,repeats?.weights)
 const a=fmt(r.a),b=fmt(r.b)
 const equation=({线性:a+' x + ('+b+')',二次:fmt(r.c)+' x² + ('+a+') x + ('+b+')',指数:fmt(Math.exp(r.b))+' exp('+a+' x)',对数:a+' ln(x) + ('+b+')',幂律:fmt(Math.exp(r.b))+' x^('+a+')'})[type]
 const result=i===5?'环境温度 '+ambientField.value+' ℃，ΔT = T − 环境温度。'+(r.a<0?'时间常数 τ = '+fmt(-1/r.a)+' s，温差减半时间 '+fmt(-Math.LN2/r.a)+' s':'温差未呈指数下降，无法推算冷却时间常数'):(i===4?r.a>=0:i&&r.a<=0)?'斜率方向异常，无法推算物理量':['','g = '+fmt(4*Math.PI**2/r.a)+' m/s²','k = '+a+' N/m','g = '+fmt(2*r.a)+' m/s²','τ = '+fmt(-1/r.a)+' s'][i]
 const summary=[lab+' · '+type+'拟合 · '+input.length+' 组',result,'y = '+equation,'R² = '+(r.q===null?'不可用':fmt(r.q))+'　RMSE = '+fmt(r.rm),r.se!==null?'斜率标准误差 '+fmt(r.se):'',['幂律','指数'].includes(type)?'对数空间拟合，误差指标使用原尺度。':'',repeats?'Y = '+repeats.origin+'。'+(repeats.weights?'逆方差加权线性拟合，权重 ∝ 1/SE²。R² 和 RMSE 按原始残差等权评价。重复次数少时权重可能不稳定。':'每行等权，误差棒不参与加权。')+'\n误差棒表示各组均值对应的'+repeats.interval+'，每组 n = '+repeats.rows[0][2]+'，不表示拟合曲线的置信带。':''].filter(Boolean).join('\n')
 el('p',summary,box).style.whiteSpace='pre-wrap'
 const xs=r.rows.map(v=>v[0]),min=Math.min(...xs),max=Math.max(...xs)
 const curve=Array.from({length:151},(_,j)=>{const x=min+(max-min)*j/150;return [x,r.predict(x)]})
 const extents=repeats?repeats.rows.flatMap(row=>[row[8],row[9]]):[]
 const ax=axis(xs),ay=axis([...r.rows,...curve].map(v=>v[1]).concat(extents))
 const X=x=>100+540*(x-ax.min)/(ax.max-ax.min),Y=y=>340-280*(y-ay.min)/(ay.max-ay.min)
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 710 420')
 function draw(tag,attr,text){const e=document.createElementNS(svg.namespaceURI,tag);for(const k in attr)e.setAttribute(k,attr[k]);if(text)e.textContent=text;svg.append(e)}
 draw('rect',{width:710,height:420,fill:'white'})
 draw('path',{d:'M100 60V340H640V60H100',fill:'none',stroke:'black'})
 draw('path',{d:curve.map(([x,y],j)=>(j?'L':'M')+X(x)+' '+Y(y)).join(''),fill:'none',stroke:'#be3030','stroke-width':2})
 r.rows.forEach(([x,y],j)=>{draw('circle',{cx:X(x),cy:Y(y),r:4});svg.lastChild.onclick=()=>{const t=$('pairs');const pos=t.value.split('\n').slice(0,j).reduce((s,l)=>s+l.length+1,0);t.focus();t.setSelectionRange(pos,pos+t.value.split('\n')[j].length)}})
 const label=(x,y,s)=>draw('text',{x,y,'text-anchor':'middle',fill:'black'},String(s))
 ax.ticks.forEach(t=>label(X(t),364,fmt(t)));ay.ticks.forEach(t=>label(66,Y(t)+5,fmt(t)))
 label(370,30,lab+' · '+type+'拟合');label(370,400,$('xLabel').value);draw('text',{transform:'translate(18 200) rotate(-90)','text-anchor':'middle'},$('yLabel').value)
 box.append(svg)
 styleStudyGraph(svg,r,ax,ay,equation,lab,type,repeats)
 el('button','导出 SVG',box).onclick=()=>download(svg.dataset.view==='residual'?'residual.svg':'curve.svg',new XMLSerializer().serializeToString(svg))
 el('button','下载分析表',box).onclick=()=>download('analysis.csv','\ufeff输入1,输入2,X,Y,拟合,残差\n'+r.rows.map((row,j)=>input[j].concat(row).join(',')).join('\n'))
 el('button','导出结论与公式',box).onclick=()=>download('analysis.md',summary+'\n\n'+$('labTip').textContent+'\n\n![拟合图](curve.svg)')
 }catch(e){box.textContent=e.message}
}
const labEntry=el('button','更多实验',head);$('recent').before(labEntry)
navButton(labEntry,'folder','更多实验')
labEntry.onclick=()=>openPanel('analysis')
const originalRoute=route
route=function(q){
 const idx=labModes.findIndex(r=>q.includes(r[0]))
 if(idx>=0||/通用分析|二次拟合|指数拟合|对数拟合|幂律拟合|更多实验|弹簧|RC放电/.test(q)){
  $('labMode').selectedIndex=idx>=0?idx:q.includes('弹簧')?2:q.includes('RC')?4:0;configureLab()
  if(!$('regType').disabled)for(const o of $('regType').options)if(q.includes(o.text))$('regType').value=o.text
  if(q.includes('\n'))$('pairs').value=q.slice(q.indexOf('\n')+1)
  openPanel('analysis');say($('labTip').textContent+' 核对后点击拟合与绘图。');return
 }
 return originalRoute(q)
}

