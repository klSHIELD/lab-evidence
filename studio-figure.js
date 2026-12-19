const figureStyles=[
 ['论文简洁','#116e70','#203340','Georgia',2,4,false,170],
 ['Origin 风格','#c53432','#171717','Arial',2,4,false,150],
 ['MATLAB 风格','#0072bd','#d95319','Arial',2,4,true,150],
 ['Nature 风格','#00766c','#1a2435','Arial',2,3,false,89],
 ['IEEE 风格','#174994','#111111','Times New Roman',2,4,true,89],
 ['黑白打印','#141414','#141414','Times New Roman',2,4,true,150],
 ['答辩展示','#155698','#c75722','Arial',4,6,false,180]
]
const figureChoices=new WeakMap()
function pngResolution(bytes,dpi){
 // Replace any browser pHYs chunk. PNG stores pixels per metre, big endian.
 const chunk=new Uint8Array(21),v=new DataView(chunk.buffer)
 v.setUint32(0,9);chunk.set([112,72,89,115],4)
 for(const i of [8,12])v.setUint32(i,Math.round(dpi/.0254))
 chunk[16]=1
 let crc=-1
 for(const b of chunk.subarray(4,17)){
  crc^=b
  for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
 }
 v.setUint32(17,~crc)
 const input=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const parts=[bytes.subarray(0,33),chunk]
 for(let i=33;i<bytes.length;){
  const end=i+12+input.getUint32(i)
  if(end>bytes.length)throw Error('PNG 结构异常')
  if(input.getUint32(i+4)!==0x70485973)parts.push(bytes.subarray(i,end))
  i=end
 }
 return new Blob(parts,{type:'image/png'})
}
function studyTableTex(s){
 const escape=v=>String(v).replace(/[\\{}%$&#_^~]/g,c=>({'\\':'\\textbackslash{}','^':'\\textasciicircum{}','~':'\\textasciitilde{}'}[c]||'\\'+c))
 const f=fitScenario(s)
 const line=items=>items.map(escape).join(' & ')+' '+String.fromCharCode(92,92)
 return ['% XeLaTeX + ctex + booktabs + longtable','% '+escape(s.name).replace(/[\r\n]/g,' '),'\\begin{longtable}{rrrrr}','\\toprule',line(['源行',...s.axes,'预测值','残差']),'\\midrule','\\endhead',...f.rows.map((r,i)=>line([i+s.start,...r.map(v=>fmt(v))])),'\\bottomrule','\\end{longtable}'].join('\n')
}
function studioFigure(host,chart,batch){
 const s=chart.study,box=el('div','',host);box.className='figureBoard'
 const top=el('div','',box);top.className='figureTools'
 const canvas=el('div','',box);canvas.className='studioPlot'
 const note=el('small','',box)
 const fields=el('div','',box);fields.className='figureTools'
 const actions=el('div','',box);actions.className='figureTools'
 const status=el('div','',box);status.setAttribute('role','status')
 const opts=figureChoices.get(chart.job)||{preset:0,residual:0,dpi:300,title:'',font:'Arial'}
 figureChoices.set(chart.job,opts)
 function field(parent,key,label,type,values){
  const wrap=el('label',label,parent)
  const control=el(values?'select':'input','',wrap)
  control.ariaLabel=label
  if(values)values.forEach((v,i)=>control.add(new Option(v,type==='index'?i:v)))
  else control.type=type
  control.oninput=()=>{opts[key]=['index','number','range'].includes(type)?Number(control.value):control.value;if(key==='preset')preset();draw()}
  return control
 }
 const style=field(top,'preset','出图样式','index',figureStyles.map(a=>a[0]))
 const kind=field(top,'residual','图形','index',['拟合图','残差图'])
 const size=field(top,'mm','图宽 mm','number');size.min=70;size.max=210
 const dpi=field(top,'dpi','分辨率 DPI','number',[300,600])
 const title=field(fields,'title','图题','text');title.maxLength=44;title.placeholder='保留原标题'
 const font=field(fields,'font','字体','text',['Arial','Georgia','Times New Roman','宋体','微软雅黑'])
 const stroke=field(fields,'stroke','曲线','color'),ink=field(fields,'ink','数据点','color')
 const width=field(fields,'width','线宽','range');width.min=1;width.max=5
 const radius=field(fields,'radius','点径','range');radius.min=2;radius.max=8
 const hollow=field(fields,'hollow','标记','index',['实心','空心'])
 opts.legend??=1
 const legend=field(fields,'legend','图例','index',['隐藏','标题下方'])
 function preset(){
  const [,stroke,ink,font,width,radius,hollow,mm]=figureStyles[opts.preset]
  Object.assign(opts,{stroke,ink,font,width,radius,hollow:Number(hollow),mm})
  sync()
 }
 function sync(){
  legend.value=opts.legend
  for(const [n,k] of [[style,'preset'],[kind,'residual'],[size,'mm'],[dpi,'dpi'],[title,'title'],[font,'font'],[stroke,'stroke'],[ink,'ink'],[width,'width'],[radius,'radius'],[hollow,'hollow']])n.value=opts[k]
 }
 if(!opts.mm)preset();else sync()
 let svg,px
 function draw(){
  status.textContent=''
  const xml=opts.residual?chart.residual:chart.svg
  svg=new DOMParser().parseFromString(xml,'image/svg+xml').documentElement
  svg.removeAttribute('width');svg.removeAttribute('height')
  svg.setAttribute('font-family',opts.font+', SimSun, sans-serif')
  const curve=[...svg.querySelectorAll('path')].find(p=>p.hasAttribute('stroke-width')&&!p.hasAttribute('data-source-row'))
  if(curve){curve.setAttribute('stroke',opts.stroke);curve.setAttribute('stroke-width',opts.width)}
  svg.querySelectorAll('circle').forEach(c=>{c.setAttribute('stroke',opts.ink);c.setAttribute('fill',opts.hollow?'white':opts.ink);c.setAttribute('r',opts.radius)})
  const heading=svg.querySelector('text[font-size="18"]')
  if(heading&&opts.title.trim())heading.textContent=opts.title.trim()
  if(heading&&opts.legend&&!chart.job.useMean){
   heading.setAttribute('y',22)
   const label=heading.cloneNode(false)
   label.setAttribute('font-size',14);label.setAttribute('font-weight','normal');label.setAttribute('y',44)
   label.textContent=opts.residual?'点 · 实测值减预测值     虚线 · 零残差':'点 · 实测值     线 · '+studyMethod(s)+'拟合     n = '+s.data.length
   svg.append(label)
  }
  if(opts.preset===5&&curve&&!opts.residual)curve.setAttribute('stroke-dasharray','8 3')
  const paper=document.createElementNS(svg.namespaceURI,'rect')
  for(const [k,v] of Object.entries({width:710,height:420,fill:'white'}))paper.setAttribute(k,v)
  svg.prepend(paper);canvas.replaceChildren(svg)
  if(heading&&heading.getComputedTextLength()>665){heading.setAttribute('textLength',665);heading.setAttribute('lengthAdjust','spacingAndGlyphs')}
  px=Math.round(opts.mm*opts.dpi/25.4)
  note.textContent=opts.mm<70||opts.mm>210?'图宽应为 70–210 毫米':px+' × '+Math.round(px*420/710)+' px · '+opts.dpi+' DPI · 仅应用于本页出图，期刊风格供排版参考。'
 }
 draw()
 const btn=(name,fn)=>{
  const b=el('button',name,actions)
  b.onclick=async()=>{
   if(batch!==latestBatch||batch.disabled||planStamp(batch)!==chart.stamp){status.textContent='分析已变化，请重新分析。';return}
   if(!size.checkValidity()||!size.value){size.reportValidity();status.textContent='请填写 70–210 毫米的整数宽度。';return}
   b.disabled=true
   const name=s.name.replace(/[^\w\u4e00-\u9fff.-]/g,'_')+(opts.residual?'_残差':'_拟合')
   try{await fn(name,svg.cloneNode(true),{...opts})}
   catch(e){status.textContent='导出失败 · '+e.message}
   finally{b.disabled=false}
  }
 }
 btn('矢量 SVG',(name,node,o)=>{
  node.setAttribute('width',o.mm+'mm');node.setAttribute('height',o.mm*420/710+'mm')
  download(name+'.svg',new XMLSerializer().serializeToString(node))
 })
 btn('高清 PNG',async(name,node,o)=>{
  const bytes=await studyPng(new XMLSerializer().serializeToString(node),px)
  const result=pngResolution(bytes,o.dpi)
  download(name+'_'+o.dpi+'dpi.png',new Uint8Array(await result.arrayBuffer()))
 })
 btn('打印 / 存为 PDF',(name,node,o)=>{
  const page=el('div','',document.body);page.id='studioPrint'
  node.style.cssText='width:'+o.mm+'mm;max-width:100%;height:auto'
  page.append(node)
  const done=()=>page.remove()
  window.addEventListener('afterprint',done,{once:true})
  try{window.print()}catch(e){done();throw e}
 })
 btn('LaTeX 三线表',()=>download('拟合结果.tex',studyTableTex(s)))
}
