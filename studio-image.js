function projectReading(anchors,scale,p){
 const [[ox,oy],[xx,xy],[yx,yy]]=anchors
 const [x0,x1,y0,y1]=scale
 const a=xx-ox,b=xy-oy,c=yx-ox,d=yy-oy,det=a*d-b*c
 if(!scale.every(Number.isFinite)||x0===x1||y0===y1)throw Error('请填入各轴两个不同的刻度值。')
 if(Math.abs(det)<.15*Math.hypot(a,b)*Math.hypot(c,d)||Math.abs(det)<25)throw Error('三个标定点过近或接近共线，请撤销后重新标定。')
 const u=((p[0]-ox)*d-(p[1]-oy)*c)/det,v=(a*(p[1]-oy)-b*(p[0]-ox))/det
 const pair=[x0+u*(x1-x0),y0+v*(y1-y0)]
 if(!pair.every(Number.isFinite))throw Error('坐标超出可计算范围。')
 return pair.map(n=>Number(n.toPrecision(7)))
}
function showUncertainWords(words){
 const panel=$('ocrReview')
 panel.replaceChildren()
 const uncertain=words.filter(w=>/\d/.test(w.text)&&(!Number.isFinite(w.confidence)||w.confidence<80))
 el('small',uncertain.length?'有 '+uncertain.length+' 处数字需要重点核对，橙框标出识别分低于 80 或未知的位置。请在转录框更正。':'请逐个核对数字。识别分不能保证读数正确。',panel)
 if(!uncertain.length)return
 const img=$('largePhoto')
 const canvas=el('canvas','',panel)
 canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0)
 ctx.strokeStyle='#e06421';ctx.lineWidth=Math.max(2,canvas.width/600)
 for(const w of uncertain)ctx.strokeRect(w.x-3,w.y-3,w.w+6,w.h+6)
 el('p',uncertain.slice(0,30).map(w=>w.text).join(' · '),panel)
}
;(()=>{
 const img=$('largePhoto'),pane=$('photoPane')
 const uncertain=el('div','',pane);uncertain.id='ocrReview'
 $('ocrEdit').before(uncertain)
 const toggle=el('button','从曲线图取数',$('ocrActions'))
 const area=el('div','',pane);area.id='digitizer';area.hidden=true
 $('ocrActions').after(area)
 let source=null
 new MutationObserver(()=>{
  if(source!==photo){source=photo;area.replaceChildren();area.hidden=true;uncertain.replaceChildren();toggle.textContent='从曲线图取数'}
 }).observe(img,{attributes:true,attributeFilter:['src']})
 toggle.onclick=async()=>{
  if(!photo)return $('upload').click()
  const target=photo
  await img.decode()
  if(target!==photo)return
  area.hidden=!area.hidden
  toggle.textContent=area.hidden?'从曲线图取数':'收起取数'
  if(area.hidden||area.childElementCount)return
  const anchors=[],points=[]
  el('p','适用于线性坐标图。先填写刻度，再按提示点三个位置。提取值为图上估读，不能替代原始记录。',area)
  const fields=el('div','',area);fields.className='digitFields'
  const scale=['交点 X','横轴刻度','交点 Y','纵轴刻度'].map((name,i)=>{
   const input=el('input','',el('label',name,fields));input.type='number';input.step='any';input.value=i%2?'1':'0';input.oninput=render
   return input
  })
  const info=el('div','',area);info.setAttribute('role','status')
  const frame=el('div','',area);frame.className='digitFrame'
  const canvas=el('canvas','',frame);canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
  const ctx=canvas.getContext('2d')
  const zoom=el('button','放大取点',area)
  zoom.onclick=()=>{canvas.classList.toggle('actual');zoom.textContent=canvas.classList.contains('actual')?'适应宽度':'放大取点';render()}
  const undo=el('button','撤销上一点',area)
  undo.onclick=()=>{(points.length?points:anchors).pop();render()}
  const reset=el('button','重新标定',area)
  reset.onclick=()=>{if(points.length&&!confirm('重新标定将清空本次选点，继续吗？'))return;anchors.length=points.length=0;render()}
  const list=el('div','',area);list.className='digitList'
  const submit=el('button','确认估读并分析',area)
  const save=el('button','下载标定记录',area)
  const values=()=>scale.map(n=>n.valueAsNumber)
  const rows=()=>points.map(p=>projectReading(anchors,values(),p))
  const trace=()=>({image:target.name,size:[canvas.width,canvas.height],method:'线性坐标三点标定 · 图上估读',anchors,scale:values(),pixels:points,readings:rows()})
  save.onclick=()=>download('图上估读记录.json',JSON.stringify(trace(),null,2))
  submit.onclick=async()=>{
   if(target!==photo||points.length<3||uploadingLab)return
   const log=trace(),before=latestBatch
   const csv=['X估读,Y估读',...log.readings.map(p=>p.join(','))].join('\n')
   await accept([new File([csv],'图上估读.csv',{type:'text/csv'})])
   if(latestBatch===before||!latestBatch?.isConnected||target!==photo)return
   const run=latestBatch
   run.jobs[0].imageTrace=log
   run.jobs[0].imagePreview=target.image
   clearPhoto()
   const msg=say('已导入 '+log.readings.length+' 组图上估读值 · '+log.image+'。请保留原图和标定记录。')
   el('button','下载标定记录',msg).onclick=()=>download('图上估读记录.json',JSON.stringify(log,null,2))
   quickAnalyze(run)
  }
  canvas.onclick=e=>{
   const r=canvas.getBoundingClientRect()
   const p=[(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]
   if(anchors.length<3)anchors.push(p)
   else{
    try{projectReading(anchors,values(),p)}catch(err){info.textContent=err.message;return}
    if(points.length>=500){info.textContent='一次最多选 500 个点。';return}
    points.push(p)
   }
   render()
  }
  function render(){
   ctx.drawImage(img,0,0)
   const ratio=canvas.width/(canvas.clientWidth||canvas.width)
   for(const [i,[x,y]] of [...anchors,...points].entries()){
    ctx.beginPath();ctx.arc(x,y,5*ratio,0,2*Math.PI);ctx.fillStyle=i<3?'#116f76':'#c34f13';ctx.fill()
    ctx.strokeStyle='white';ctx.lineWidth=1.5*ratio;ctx.stroke()
    ctx.font='bold '+13*ratio+'px Arial'
    const label=i<3?['O','X','Y'][i]:String(i-2)
    ctx.strokeText(label,x+6*ratio,y-6*ratio);ctx.fillText(label,x+6*ratio,y-6*ratio)
   }
   submit.disabled=save.disabled=true;list.replaceChildren();undo.disabled=!anchors.length
   info.textContent=['第 1 步 · 点击两条坐标轴的交点 O','第 2 步 · 在横轴上点击所填刻度 X','第 3 步 · 在纵轴上点击所填刻度 Y','已标定 · 按顺序点选曲线，至少 3 个点'][anchors.length]
   if(anchors.length!==3)return
   try{
    projectReading(anchors,values(),anchors[0])
    const data=rows()
    if(data.length)info.textContent='已选 '+data.length+' 点 · 最近估读 ('+data.at(-1).join(', ')+')'
    for(const [k,p] of data.entries())el('div',(k+1)+'　X ≈ '+p[0]+'　Y ≈ '+p[1],list)
    list.scrollTop=list.scrollHeight
    save.disabled=!points.length;submit.disabled=points.length<3
   }catch(e){info.textContent=e.message}
  }
  render();area.scrollIntoView({block:'start'})
 }
})()
