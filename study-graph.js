const graphEditor=el('details','',panes.analysis)
$('labResult').before(graphEditor)
graphEditor.innerHTML='<summary>绘图设置 · 样式、图例和高清导出</summary><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><label>预设 <select id="sgPreset"><option>Origin</option><option>MATLAB</option><option>论文简洁</option><option>黑白打印</option></select></label><label>曲线 <input type="color" id="sgColor" value="#be3030" style="width:48px"></label><label>线宽 <input type="range" min="1" max="5" id="sgWidth" value="2"></label><label>点径 <input type="range" min="2" max="8" id="sgRadius" value="4"></label><label><input type="checkbox" id="sgHollow"> 空心圆</label><label><input type="checkbox" id="sgGrid"> 网格</label><label>公式 <select id="sgFormula"><option>隐藏</option><option>左上</option><option>右上</option><option>左下</option><option>右下</option></select></label><label>图题 <input id="sgTitle" maxlength="45" placeholder="自动生成"></label></div><small>样式应用于本页所有后续绘图和批量导出。自定义图题仅用于当前图。</small>'
const graphPresets=[['#be3030','#161616','Arial',false,false],['#0072bd','#d95319','Arial',true,true],['#216665','#293445','Georgia',false,false],['#111111','#111111','Times New Roman',false,true]]
let currentGraph
function serializeStudy(kind){
 const node=currentGraph.make(kind)
 return new XMLSerializer().serializeToString(node)
}
async function studyPng(xml,width){
 const img=new Image()
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml.replace('<svg ','<svg width="'+width+'" height="'+Math.round(width*420/710)+'" '))
 await img.decode()
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=Math.round(width*420/710)
 canvas.getContext('2d').drawImage(img,0,0)
 const blob=await new Promise(done=>canvas.toBlob(done))
 if(!blob)throw Error('图片过大，请降低分辨率')
 return new Uint8Array(await blob.arrayBuffer())
}
function styleStudyGraph(svg,r,ax,ay,equation,lab,type,repeats){
 const box=svg.parentNode,original=svg.cloneNode(true)
 const tools=el('div','',box);svg.before(tools)
 const toggle=el('button','查看残差',tools)
 const png=el('button','下载 PNG',tools)
 const resolution=el('select','',tools)
 resolution.add(new Option('1800 px','1800'));resolution.add(new Option('3600 px','3600'))
 resolution.setAttribute('aria-label','导出宽度')
 $('sgTitle').value=''
 let kind='fit'
 const errors=r.rows.map(row=>row[3])
 const max=Math.max(...errors.map(Math.abs))||1
 const ea=axis([-max,max])
 const make=view=>{
  const node=original.cloneNode(true),res=view==='residual'
  const [,ink,font]=graphPresets[$('sgPreset').selectedIndex]
  node.setAttribute('font-family',font)
  node.setAttribute('font-size','14')
  const [frame,line]=node.querySelectorAll('path')
  const labels=[...node.querySelectorAll('text')]
  const title=labels.at(-3)
  title.textContent=res?lab+' · '+type+'拟合残差':$('sgTitle').value||title.textContent
  title.setAttribute('font-size','18')
  title.setAttribute('font-weight','bold')
  const yAxis=res?ea:ay
  const Y=y=>340-280*(y-yAxis.min)/(yAxis.max-yAxis.min)
  if(repeats&&!res){
   title.setAttribute('y',23)
   const legend=title.cloneNode(false)
   legend.setAttribute('y',45);legend.setAttribute('font-size',13)
   legend.setAttribute('font-weight','normal')
   legend.textContent='点 · 均值    误差棒 · '+repeats.interval+'    每组 n = '+repeats.rows[0][2]+'    线 · '+(repeats.weights?'加权拟合':'等权拟合')
   node.append(legend)
  }
  if(res){
   labels.slice(ax.ticks.length,-3).forEach(t=>t.remove())
   labels.at(-1).textContent='残差 · '+labels.at(-1).textContent
   for(const tick of ea.ticks){
    const t=labels[0].cloneNode(false)
    t.setAttribute('x',66);t.setAttribute('y',Y(tick)+5);t.textContent=fmt(tick);node.append(t)
   }
   line.setAttribute('d','M100 '+Y(0)+' H640')
   line.setAttribute('stroke-dasharray','6 4')
  }
  if($('sgGrid').checked){
   const grid=frame.cloneNode(false)
   grid.setAttribute('stroke','#dedede')
   grid.setAttribute('d',ax.ticks.map(x=>'M'+(100+540*(x-ax.min)/(ax.max-ax.min))+' 60V340').concat(yAxis.ticks.map(y=>'M100 '+Y(y)+'H640')).join(' '))
   frame.before(grid)
  }
  line.setAttribute('stroke',$('sgColor').value)
  line.setAttribute('stroke-width',$('sgWidth').value)
  node.querySelectorAll('circle').forEach((point,k)=>{
   const [x,y,p,d]=r.rows[k]
   if(res)point.setAttribute('cy',Y(d))
   point.setAttribute('stroke',ink);point.setAttribute('fill',$('sgHollow').checked?'white':ink)
   point.setAttribute('r',$('sgRadius').value)
   const tip=document.createElementNS(node.namespaceURI,'title')
   tip.textContent='第 '+(k+1)+' 组 · X '+fmt(x)+' · Y '+fmt(y)+' · 预测 '+fmt(p)+' · 残差 '+fmt(d)
   if(repeats&&!res){
    const row=repeats.rows[k],cx=Number(point.getAttribute('cx')),a=Y(row[8]),b=Y(row[9])
    const bar=document.createElementNS(node.namespaceURI,'path')
    bar.setAttribute('data-source-row',row[0])
    bar.setAttribute('stroke',ink);bar.setAttribute('stroke-width',1.4)
    bar.setAttribute('d','M'+cx+' '+a+'V'+b+'M'+(cx-5)+' '+a+'h10M'+(cx-5)+' '+b+'h10')
    point.before(bar)
    if(repeats.weights)tip.textContent+=' · 权重 '+fmt(100*repeats.weights[k])+'%'
    tip.textContent+=' · 源行 '+row[0]+' · '+repeats.interval+' ['+fmt(row[8])+', '+fmt(row[9])+']'
   }
   point.append(tip)
  })
  const pos=$('sgFormula').selectedIndex
  if(pos&&!res){
   const t=title.cloneNode(false)
   t.setAttribute('x',pos%2?112:628);t.setAttribute('y',pos<=2?84:326)
   t.setAttribute('text-anchor',pos%2?'start':'end');t.setAttribute('font-size','13')
   t.setAttribute('paint-order','stroke');t.setAttribute('stroke','white');t.setAttribute('stroke-width',3)
   t.textContent='y = '+equation+'   R² = '+(r.q===null?'—':fmt(r.q));node.append(t)
  }
  return node
 }
 const refresh=()=>{
  const next=make(kind)
  svg.dataset.view=kind
  svg.setAttribute('font-family',next.getAttribute('font-family'));svg.setAttribute('font-size','14')
  svg.replaceChildren(...next.childNodes)
  svg.querySelectorAll('circle').forEach((p,k)=>p.onclick=()=>{
   const t=$('pairs'),lines=t.value.split('\n'),start=lines.slice(0,k).reduce((s,l)=>s+l.length+1,0)
   t.focus();t.setSelectionRange(start,start+lines[k].length)
  })
  toggle.textContent=kind==='fit'?'查看残差':'返回拟合'
 }
 currentGraph={make,refresh,svg,view:v=>{kind=v;refresh()}}
 toggle.onclick=()=>currentGraph.view(kind==='fit'?'residual':'fit')
 png.onclick=async()=>{
  const filename=kind+'.png'
  try{download(filename,await studyPng(serializeStudy(kind),Number(resolution.value)))}catch(e){say(e.message)}
 }
 refresh()
}
graphEditor.oninput=e=>{
 if(e.target.id==='sgTitle'&&selectedStudy)selectedStudy.job.title=e.target.value
 if(e.target.id==='sgPreset'){
  const [color,,,grid,hollow]=graphPresets[e.target.selectedIndex]
  $('sgColor').value=color;$('sgGrid').checked=grid;$('sgHollow').checked=hollow
 }
 currentGraph?.refresh()
}
const graphSubmit=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 if(!currentGraph?.svg.isConnected||!selectedStudy||q.includes('\n')||!/(改成|切换到|去掉网格|显示网格|空心圆|查看残差图|显示残差图|返回拟合图|公式放|线宽调整)/.test(q))return graphSubmit(e)
 const preset=[/origin/i,/matlab/i,/论文简洁/,/黑白打印/].findIndex(re=>re.test(q))
 const color=['红色','蓝色','绿色','黑色'].findIndex(c=>q.includes(c))
 const pos=['左上','右上','左下','右下'].findIndex(p=>q.includes(p))
 const width=q.match(/线宽调整为?([1-5])/)
 if(preset<0&&color<0&&pos<0&&!width&&!/网格|空心圆|实心圆|残差图|返回拟合图/.test(q))return graphSubmit(e)
 e.preventDefault();say(q,true);$('question').value=''
 if(preset>=0){$('sgPreset').selectedIndex=preset;graphEditor.oninput({target:$('sgPreset')})}
 if(color>=0)$('sgColor').value=['#be3030','#0072bd','#216665','#111111'][color]
 if(pos>=0)$('sgFormula').selectedIndex=pos+1
 if(width)$('sgWidth').value=width[1]
 if(/网格/.test(q))$('sgGrid').checked=!/去掉|关闭|隐藏/.test(q)
 if(/空心圆|实心圆/.test(q))$('sgHollow').checked=q.includes('空心圆')
 currentGraph.view(q.includes('残差图')?'residual':'fit')
 openPanel('analysis');graphEditor.open=true;say('已更新 '+selectedStudy.name+' 的图表，计算结果未变。')
}
