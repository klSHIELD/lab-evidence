function standardCurve(out,pts,X,Y){
 const panel=el('div','',out)
 const input=el('input','',el('label','未知样品 · '+Y,panel))
 input.type='number';input.step='any';input.placeholder='输入测量响应'
 const dilution=el('input','',el('label','稀释倍数',panel))
 dilution.type='number';dilution.min='1';dilution.step='any';dilution.value='1'
 const result=el('div','',panel)
 function evaluate(){
  if(input.validity.badInput)return '响应值格式错误'
  if(!input.value)return ''
  const {a,b}=regress(pts,'线性'),response=input.valueAsNumber,factor=dilution.valueAsNumber
  if(!Number.isFinite(factor)||factor<1)return '稀释倍数应不小于 1'
  if(!a)return '斜率为零，无法反算'
  const xs=pts.map(p=>p[0]),lo=Math.min(...xs),hi=Math.max(...xs)
  const c=(response-b)/a
  if(!Number.isFinite(c*factor)||c<lo-1e-12*Math.abs(lo)||c>hi+1e-12*Math.abs(hi))return '超出校准范围 ['+fmt(lo)+', '+fmt(hi)+']，请调整稀释倍数并重新测量，不外推。'
  return Y+' = '+response+'，按 (响应 − 截距) / 斜率反算 '+fmt(c)+'，乘以 '+factor+' 后，原样 '+X+' = '+fmt(c*factor)+'。请确认校准范围内线性成立。'
 }
 input.oninput=dilution.oninput=()=>{try{result.textContent=evaluate()}catch(e){result.textContent=e.message}}
 return evaluate
}
function frequencyStudy(pts,input,X,A,B,start){
 const freq=X.match(/(?:^|[^a-zA-Z])([kKMG]?Hz)\b/)?.[1]
 if(!freq)throw Error('频率表头请注明 Hz、kHz、MHz 或 GHz')
 const scale=({Hz:1,kHz:1e3,KHz:1e3,MHz:1e6,GHz:1e9})[freq]
 function volts(s){
  const unit=s.match(/(?:^|[^a-zA-Z])([mμµu]?V)\b/)?.[1]
  if(!unit)throw Error('输入和输出表头请注明 V、mV 或 μV，且使用相同的幅值定义')
  return unit==='V'?1:unit==='mV'?.001:1e-6
 }
 const si=volts(A),so=volts(B)
 const rows=pts.map(([x,y],j)=>{
  const f=x*scale,a=input[j]*si,b=y*so,g=20*Math.log10(b/a)
  if(!(a>0&&b>0&&f>0&&[a,b,f,g].every(Number.isFinite)))throw Error('源行 '+(j+start)+' 的频率和幅值须为有限正数')
  return {f,a,b,g,line:start+j}
 }).sort((a,b)=>a.f-b.f)
 if(rows.length<3||rows.some((p,j)=>j&&p.f===rows[j-1].f))throw Error('请提供至少三个不同频率，重复频率请先核对')
 const peak=Math.max(...rows.map(t=>t.g)),threshold=peak-10*Math.log10(2)
 const cuts=[]
 rows.forEach((p,j)=>{
  const prev=rows[j-1]
  if(Math.abs(p.g-threshold)<1e-10)cuts.push(p.f)
  else if(j&&Math.abs(prev.g-threshold)>=1e-10&&(p.g-threshold)*(prev.g-threshold)<0)
   cuts.push(10**(Math.log10(prev.f)+(threshold-prev.g)/(p.g-prev.g)*(Math.log10(p.f)-Math.log10(prev.f))))
 })
 const summary='幅频响应 · '+rows.length+' 点 · 增益 20 log₁₀(输出 / 输入)\n实测峰值 '+fmt(peak)+' dB · 相对峰值 −3.0103 dB 交点 '+(cuts.length?cuts.map(v=>fmt(v)+' Hz').join('、'):'未覆盖，请扩大扫频范围')+'\n按对数频率插值。仅在实测峰值代表通带增益时可作截止频率估计。'
 const csv='\ufeff源行,频率(Hz),输入(V),输出(V),增益(dB)\r\n'+rows.map(t=>[t.line,t.f,t.a,t.b,t.g].join(',')).join('\r\n')
 const min=Math.log10(rows[0].f),max=Math.log10(rows.at(-1).f)
 if(max===min)throw Error('频率间距过小')
 const bottom=Math.min(threshold,...rows.map(t=>t.g))-1
 const px=f=>90+510*(Math.log10(f)-min)/(max-min),py=g=>50+235*(peak+1-g)/(peak+1-bottom)
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 350" font-size="13" text-anchor="middle"><rect width="640" height="350" fill="white"/><text x="345" y="26">幅频响应</text><text x="345" y="337">频率 / Hz（对数）</text><text transform="translate(17 168) rotate(-90)">增益 / dB</text>'
 for(let j=0;j<=4;j++){
  const g=peak+1-j*(peak+1-bottom)/4
  svg+='<path stroke="#ddd" d="M90 '+py(g)+'H600"/><text x="55" y="'+(py(g)+4)+'">'+g.toFixed(2)+'</text><text x="'+(90+127.5*j)+'" y="306">'+Number((10**(min+(max-min)*j/4)).toPrecision(3))+'</text>'
 }
 svg+='<path stroke="#a34f32" stroke-dasharray="6 4" d="M90 '+py(threshold)+'H600"/><polyline stroke="#256587" fill="none" stroke-width="2" points="'+rows.map(p=>px(p.f)+','+py(p.g)).join(' ')+'"/>'
 svg+=rows.map(p=>'<circle cx="'+px(p.f)+'" cy="'+py(p.g)+'" r="3" fill="#256587"><title>源行 '+p.line+' · '+fmt(p.f)+' Hz · '+fmt(p.g)+' dB</title></circle>').join('')+'</svg>'
 return {summary,csv,svg,cuts}
}
function renderSpectrum(area,s){
 el('div',s.summary,area).style.whiteSpace='pre-wrap'
 const chart=new DOMParser().parseFromString(s.svg,'image/svg+xml').documentElement
 chart.style.width='100%';area.append(chart)
 el('button','导出增益表',area).onclick=()=>download('gain.csv',s.csv)
 el('button','导出幅频图',area).onclick=()=>download('frequency.svg',s.svg)
}
