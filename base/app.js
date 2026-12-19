const el=(tag,text,parent)=>{let e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
function add(id,html,where='beforeend'){$(id).insertAdjacentHTML(where,html)}
const online=location.origin==='http://127.0.0.1:8716'
document.querySelector('nav').remove()
document.querySelector('header').insertAdjacentHTML('beforeend','<nav>'+['projects','edit','metrics','figures','custom','tools','writing','assistant'].map((k,i)=>'<a href="#'+k+'">'+['项目与版本','测量数据','拟合结果','科学绘图','公式计算','统计与对比','报告与核验','实验助手'][i]+'</a>').join('')+'</nav><button id="theme">切换明暗</button>')
$('theme').onclick=()=>document.body.classList.toggle('dark')
add('snapshot','<section id="projects"><h2>实验项目　<small id=mode></small></h2><input id=name maxlength=80 value="伏安法测电阻"><button id=fresh>新建</button><button id=version class=primary>保存版本</button><select id=versions></select><button id=reopen>打开历史版本</button><div id=message></div><details><summary>实验指导书 · Markdown</summary><input id=md type=file accept=".md,.txt"><textarea id=guide rows=5 placeholder="粘贴实验目的、仪器与步骤要求"></textarea><div id=guideInfo></div></details></section>','beforebegin')
$('mode').textContent=online?'本机数据库':'文件模式 · 启动服务可用多项目和模型'
$('snapshot').hidden=online
if(online)$('snapshot').style.display='none'
for(const k of ['versions','version','reopen'])$(k).disabled=!online
$('md').onchange=async()=>{const f=$('md').files[0];if(f&&f.size<200000){$('guide').value=await f.text();$('guide').oninput()}else alert('请选择 200 KB 以内的文本')}
function guideInfo(){
 $('guideInfo').textContent=$('guide').value.split('\n').map((t,i)=>/目的|仪器|步骤|原理|误差|要求/.test(t)?'L'+(i+1)+' '+t:'').filter(Boolean).join('\n')
}
$('guide').oninput=()=>{guideInfo();$('report').oninput()}
add('data','<div id=edit><button id=sheetBtn>表格编辑</button><button id=undo>撤销</button><button id=original>恢复导入值</button><button id=map>选择列</button><div id=sheet></div></div>','beforebegin')
let overlay=null
let original=$('data').value,undo=[],runId='',generated={},historyAI=[]
function remember(){undo.push($('data').value);if(undo.length>25)undo.shift()}
function source(){original=$('data').value;undo=[];$('sheet').replaceChildren()}
$('data').addEventListener('beforeinput',remember)
$('data').addEventListener('input',()=>{$('sheet').replaceChildren();if(!undo.length||!undo.at(-1))original=$('data').value})
function replaceText(t){$('data').value=t;units();renderSheet()}
$('original').onclick=()=>{remember();replaceText(original)}
$('undo').onclick=()=>{if(undo.length)replaceText(undo.pop())}
$('map').onclick=()=>{
 const rows=$('data').value.split('\n').map(s=>s.split(/[,，\t]/))
 const spec=prompt('电流和电压的列序号（从 1 开始）\n'+rows[0].join(' | '),'1,2')
 if(!spec)return
 const [a,b]=spec.split(',').map(Number)
 if(![a,b].every(n=>Number.isInteger(n)&&n>0&&n<=rows[0].length)||a===b)return alert('列序号无效')
 columnNames=[a,b];remember();replaceText(rows.map(r=>[r[a-1],r[b-1]].join('\t')).join('\n'))
}
$('sheetBtn').onclick=()=> $('sheet').childElementCount?$('sheet').replaceChildren():renderSheet()
function renderSheet(){
 const box=$('sheet');box.replaceChildren()
 const rows=$('data').value.split('\n').map(s=>s.split(/[,，\t]/))
 if(rows.length>5001||rows.some(r=>r.length>26))return alert('最多 5001 行、26 列')
 const n=Math.max(2,...rows.map(r=>r.length))
 function commit(){remember();$('data').value=rows.map(r=>r.join('\t')).join('\n');reset();renderSheet()}
 const plus=el('button','＋ 行',box);plus.onclick=()=>{if(rows.length<5001){rows.push(['','']);commit();box.scrollTop=box.scrollHeight}}
 el('button','＋ 列',box).onclick=()=>{if(n<26){rows.forEach(r=>r[n]='');commit()}}
 const grid=el('table','',box)
 rows.forEach((r,i)=>{
  const tr=el('tr','',grid);el('td',i+1,tr)
  for(let j=0;j<n;j++){
   const cell=el('input','',el('td','',tr));cell.value=r[j]||''
   if((i||!isNaN(rows[0][0]))&&(!cell.value.trim()||!Number.isFinite(+cell.value)))cell.className='bad'
   cell.onchange=()=>{remember();r[j]=cell.value;$('data').value=rows.map(t=>t.join('\t')).join('\n');reset();cell.className=cell.value.trim()&&Number.isFinite(+cell.value)?'':'bad'}
  }
  el('button','删除',el('td','',tr)).onclick=()=>{rows.splice(i,1);commit()}
 })
}
add('info','<details id=figures open><summary>科学绘图</summary><select id=kind><option>拟合曲线</option><option>残差图</option><option>散点图</option><option>折线图</option><option>柱状图</option><option>理论对比</option></select><input type=color aria-label="线条颜色" title="线条颜色" id=color value="#dd7532"><label><input id=grid type=checkbox checked>网格</label><button id=png>高清 PNG</button><div id=legend></div></details>','afterend')
const themes=[
 {title:'Origin 经典',match:/origin|经典/i,ink:'#181818',dot:'#191919',line:'#d02a32',box:true,square:true},
 {title:'Prism 简洁',match:/prism|简洁/i,ink:'#16191d',dot:'#1976c4',line:'#12528c',offset:true},
 {title:'MATLAB 工程',match:/matlab|工程/i,ink:'#39414a',dot:'#0072bd',line:'#d95319',box:true,grid:true},
 {title:'黑白论文',match:/黑白|论文|印刷/,ink:'#111111',dot:'#111111',line:'#111111',mono:true}
]
let themeIndex=0
add('plot','<div id=styles aria-label="绘图风格"></div>','beforebegin')
add('legend','<label><input type=checkbox id=equation checked>方程与 R²</label> <label><input type=checkbox id=caption checked>图标题</label> <label>数据点 <input type=color id=marker></label>','beforebegin')
for(const [i,t] of themes.entries()){
 const btn=el('button','',$('styles'))
 btn.innerHTML='<svg viewBox="0 0 64 34" aria-hidden="true">'+(t.grid?'<path d="M8 12H59M8 20H59M24 4V28M42 4V28" stroke="#dde3ea"/>':'')+'<path d="M8 4V28H59'+(t.box?'V4H8':'')+'" fill="none" stroke="'+t.ink+'" stroke-width="'+(t.offset?2:1)+'"/><path d="M12 26L55 6" stroke="'+t.line+'" stroke-width="1.6"/>'+[0,1,2,3].map(j=>'<circle cx="'+(16+11*j)+'" cy="'+(23-5*j)+'" r="2.3" stroke="'+t.dot+'" fill="'+(t.mono?'white':t.dot)+'"/>').join('')+'</svg>'+t.title
 btn.onclick=()=>{pick(i);redraw()}
}
function pick(i,opts={}){
 themeIndex=i
 const t=themes[i]
 $('grid').checked=opts.grid??!!t.grid
 $('color').value=opts.line||t.line
 $('marker').value=opts.dot||t.dot
 $('equation').checked=opts.equation??true
 $('caption').checked=opts.caption??true
 Array.from($('styles').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
}
pick(0)
function chartSettings(){
 return {themeIndex,grid:$('grid').checked,line:$('color').value,dot:$('marker').value,equation:$('equation').checked,caption:$('caption').checked,kind:$('kind').selectedIndex}
}
function axis(values,includeZero=false){
 let lo=Math.min(...values),hi=Math.max(...values)
 if(includeZero){lo=Math.min(0,lo);hi=Math.max(0,hi)}
 if(lo===hi){let pad=Math.abs(lo)*.1||1;lo-=pad;hi+=pad}
 const step0=(hi-lo)/5,base=10**Math.floor(Math.log10(step0))
 const step=([1,2,2.5,5,10].find(x=>x*base>=step0*.86)||10)*base
 const first=Math.floor(lo/step+1e-10),last=Math.ceil(hi/step-1e-10)
 const ticks=Array.from({length:Math.min(10,Math.max(1,last-first+1))},(_,i)=>(first+i)*step)
 const pad=step*.18
 return {min:Math.min(lo,first*step)-pad,max:Math.max(hi,last*step)+pad,ticks}
}
function picture(report=false){
 if(!m)return ''
 const t=themes[themeIndex],ink=t.ink,dot=$('marker').value,line=$('color').value
 let k=report?0:$('kind').selectedIndex
 if(k===5&&!$('ref').value){$('kind').selectedIndex=0;k=0;alert('请先填写参考电阻并重新计算')}
 const p=m.p,other=!report&&overlay&&k===0?overlay.p:[],ref=Number($('ref').value)
 const xx=[...p,...other].map(r=>r.x),val=r=>k===1?r.e:r.y
 const low=Math.min(...p.map(r=>r.x)),high=Math.max(...p.map(r=>r.x))
 const pred=x=>k===5?ref*x:m.R*x+m.b
 const yvals=[...p.map(val),...other.map(val)]
 if(k===0||k===5)yvals.push(pred(low),pred(high))
 const ax=axis(xx),ay=axis(yvals,k===1||k===4)
 const L=120,B=442,T=($('caption').checked?99:66)+(k===0&&$('equation').checked?32:0),H=B-T,W=638,R=L+W
 const X=x=>L+W*(x-ax.min)/(ax.max-ax.min),Y=y=>B-H*(y-ay.min)/(ay.max-ay.min)
 const font=t.mono?'Times New Roman,SimSun,serif':'Arial,Microsoft YaHei,sans-serif'
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 530" font-family="'+font+'" font-size="17" fill="'+ink+'"><rect width="800" height="530" fill="white"/>'
 const path=(d,c=ink,w=1.6,more='')=>svg+='<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" '+more+'/>'
 const text=(x,y,s,a='middle',opts='')=>svg+='<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" '+opts+'>'+s+'</text>'
 const marker=(x,y,alt=false,title='')=>{
  const c=alt?(t.mono?ink:'#8950b0'):dot
  const shape=alt?'path d="M'+x+' '+(y-6)+'l6 11h-12Z"':t.square?'rect x="'+(x-4)+'" y="'+(y-4)+'" width="8" height="8"':'circle cx="'+x+'" cy="'+y+'" r="'+(t.offset?5:4.3)+'"'
  svg+='<'+shape+' fill="'+(t.mono||alt?'white':c)+'" stroke="'+c+'" stroke-width="1.7"><title>'+title+'</title></'+shape.split(' ')[0]+'>'
 }
 const label=n=>n!==0&&(Math.abs(n)<.0001||Math.abs(n)>=1e5)?n.toExponential(2):Number(n.toPrecision(9))
 const name=$('kind').options[k].text
 const equation='U = '+fmt(m.R)+' I '+(m.b<0?'−':'+')+' '+fmt(Math.abs(m.b))+'    R² = '+m.q
 if($('caption').checked)text(420,31,'伏安特性 · '+name,'middle','font-size="22" font-weight="bold"')
 const top=$('caption').checked?71:38
 if(k!==4)marker(L+6,top-5)
 text(L+(k===4?0:20),top,(k===1?'残差':'测量值')+' (n = '+p.length+')','start')
 if([0,1,5].includes(k)){
  path('M310 '+(top-5)+'h36',line,2.6)
  text(355,top,k===1?'零残差线':k===5?'参考电阻 '+ref+' Ω':'线性拟合','start')
 }
 if(other.length){marker(563,top-5,true);text(578,top,'对比版本 v'+Number(overlay.id),'start')}
 const shift=t.offset?9:0,dir=t.box?1:-1
 for(const horizontal of [true,false]){
  const ticks=(horizontal?ax:ay).ticks
  ticks.forEach((n,i)=>{
   const z=horizontal?X(n):Y(n)
   if($('grid').checked)path(horizontal?'M'+z+' '+T+'V'+B:'M'+L+' '+z+'H'+R,'#d8dce2',1)
   text(horizontal?z:L-17-shift,horizontal?B+30+shift:z+6,label(n),horizontal?'middle':'end')
   for(let j=0;j<(t.square&&i<ticks.length-1?5:1);j++){
    const pos=j?(horizontal?X:Y)(n+(ticks[i+1]-n)*j/5):z,len=(j?4:8)*dir
    path(horizontal?'M'+pos+' '+(B+shift)+'v'+(-len):'M'+(L-shift)+' '+pos+'h'+len,ink,j?1:1.6)
    if(t.square)path(horizontal?'M'+pos+' '+T+'v'+len:'M'+R+' '+pos+'h'+(-len),ink,j?1:1.6)
   }
  })
 }
 path('M'+(L-shift)+' '+T+'V'+B+'M'+L+' '+(B+shift)+'H'+R+(t.box?'V'+T+'H'+L:''),ink,t.offset?3:1.7)
 text(440,516,'电流 I (A)','middle','font-weight="bold" font-size="20"')
 text(0,0,k===1?'残差 ΔU (V)':'电压 U (V)','middle','transform="translate(25 '+((B+T)/2)+') rotate(-90)" font-weight="bold" font-size="20"')
 if(k===0||k===5)path('M'+X(low)+' '+Y(pred(low))+'L'+X(high)+' '+Y(pred(high)),line,2.5)
 if(k===1)path('M'+L+' '+Y(0)+'H'+R,line,2,'stroke-dasharray="8 5"')
 if(k===3)path('M'+p.map(r=>X(r.x)+' '+Y(r.y)).join('L'),line,2)
 for(const r of p){
  if(k===4)path('M'+X(r.x)+' '+Y(0)+'V'+Y(r.y),dot,Math.min(16,W*.55/p.length))
  else marker(X(r.x),Y(val(r)),false,'源行 '+r.line+' · '+fmt(val(r))+' V')
 }
 for(const r of other)marker(X(r.x),Y(r.y),true)
 if(k===0&&$('equation').checked){
  const y=T-19
  const size=Math.min(17,560/(equation.length*.59))

  text(440,y,equation,'middle','font-size="'+size+'"')
 }
 if(!report)$('legend').textContent=themes[themeIndex].title+' · '+(k===0?equation:name)+(other.length?' · 历史组不参与拟合':'')
 return svg+'</svg>'
}
function redraw(){if(m){$('plot').innerHTML=picture();live()}}
for(const id of ['marker','caption','equation'])$(id).onchange=redraw
for(const id of ['kind','color','grid'])$(id).onchange=redraw
$('svg').onclick=()=>download($('kind').selectedIndex?'plot.svg':'fit.svg',picture())
$('png').onclick=()=>{
 if(!m)return
 const img=new Image(),canvas=document.createElement('canvas')
 canvas.width=3200;canvas.height=2120
 img.onload=()=>{canvas.getContext('2d').drawImage(img,0,0,3200,2120);canvas.toBlob(blob=>download('plot.png',blob))}
 img.onerror=()=>alert("PNG 渲染失败，请改用 SVG");img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(picture().replace("<svg ","<svg width=\"3200\" height=\"2120\" "))
}

add('report','<button id=bundle>导出证据 ZIP</button><div id=warnings></div>','beforebegin')
add('report','<details open><summary>报告预览</summary><div id=live></div></details>','afterend')
function live(){
 const box=$('live');box.replaceChildren()
 let grid=null
 for(const line of $('report').value.split('\n').slice(0,1000)){
  if(/^\|.*\|$/.test(line)){
   if(/^\|[-:| ]+\|$/.test(line))continue
   const first=!grid
   if(first)grid=el('table','',box)
   const row=el('tr','',grid)
   line.slice(1,-1).split('|').forEach(t=>el(first?'th':'td',t.trim(),row))
   continue
  }
  grid=null
  if(line.includes('](fit.svg)')&&m)box.insertAdjacentHTML('beforeend',picture(true))
  else el(/^#{1,3} /.test(line)?'h3':'div',line.replace(/^#{1,3} /,''),box)
 }
 const stale=Object.keys(generated).filter(k=>generated[k]!==runId&&$('report').value.split('\n').includes('## '+k))
 $('warnings').textContent=stale.length?'待复核旧章节 · '+stale.join('、'):''
 $('bundle').disabled=$('save').disabled||!m
}
const oldReset=reset
reset=function(){oldReset();runId='';overlay=null;historyAI=[];$('legend').textContent='';live()}
const run=$('run').onclick
$('run').onclick=()=>{
 run()
 if($('csv').disabled)m=null
 if(m){runId=crypto.randomUUID();redraw();$('legend').textContent+=' · 运行 '+runId.slice(0,8)}
 live()
}
const onedit=$('report').oninput
$('report').oninput=()=>{onedit();live()}
const draft=$('draft').onclick
$('draft').onclick=()=>{
 if(!runId)return
 draft()
 for(const s of sections().slice(2)){
  if($('report').value.includes(['## '+s[0],...s.slice(1)].join('\n')))generated[s[0]]=runId
 }
 live()
}
function inspectReport(text,fit,reference,run,versions,guide,method){
 const rows=new Map(fit.p.map(r=>[r.line,r])),out=[]
 const ref=reference.trim()?Number(reference):null
 const delta=ref===null?null:Math.abs(fit.R-ref)
 const metrics={
  '斜率':[fit.R,'Ω',method==='origin'?'ΣIU / ΣI²':'Σ[(I−Ī)(U−Ū)] / Σ(I−Ī)²'],
  '截距':[fit.b,'V',method==='origin'?'固定为 0':'Ū − RĪ'],
  'R²':[fit.q,'','1 − Σe² / Σ(U−Ū)²'],
  RMSE:[fit.rm,'V','√(Σe²/n)'],
  '参考电阻':[ref,'Ω','用户填写的参考值'],
  '绝对误差':[delta,'Ω','|R − 参考值|'],
  '相对误差':[ref?100*delta/Math.abs(ref):null,'%','|R − 参考值| / |参考值| × 100%'],
  '样本量':[fit.p.length,'组','参与拟合的行数']
 }
 const scales={'Ω':['Ω',1],'欧姆':['Ω',1],'kΩ':['Ω',1000],'MΩ':['Ω',1e6],'mΩ':['Ω',.001],V:['V',1],mV:['V',.001],'%':['%',1],'％':['%',1],'组':['组',1],'':['',1]}
 let section='',offset=0,inTable=false
 const lines=text.split('\n')
 lines.forEach((line,i)=>{
  const heading=line.match(/^#{1,2}\s+(.+)/)
  if(heading){section=heading[1].trim();inTable=false}
  const stale=Object.hasOwn(versions,section)&&versions[section]!==run
  function add(status,reason,match,detail={}){
   const quote=match?match[0]:line,start=offset+(match?match.index:0)
   out.push({run,line:i+1,section,quote,start,end:start+quote.length,status,reason,...detail})
  }
  if(stale&&heading)add('版本过期','本节来自其他运行，请预览更新或保留原文并人工复核。',null,{previous:versions[section]})
  if(!stale){
   for(const hit of line.matchAll(/(拟合电阻|测得电阻|电阻值|斜率|截距|R²|R\^2|RMSE|参考电阻|绝对误差|相对误差|共)\s*(?:为|是|=|:|：|约为)?\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(kΩ|mΩ|MΩ|Ω|欧姆|mV|V|mA|A|W|%|％|组)?/g)){
    const [,name,value,unit='']=hit
    if(name==='共'&&unit!=='组')continue
    const key=name==='共'?'样本量':name==='R^2'?'R²':Object.hasOwn(metrics,name)?name:'斜率'
    const [expected,target,formula]=metrics[key]
    const meta={metric:key,expected,unit:target,formula}
    if(typeof expected!=='number'||!Number.isFinite(expected)){add('依据不足','本次运行没有可用的'+key+'，请核对参考值或数据范围。',hit,meta);continue}
    if(!unit&&target){add('暂时无法判断','缺少单位，期望 '+target,hit,meta);continue}
    if(scales[unit]?.[0]!==target){add('单位错误','期望 '+(target||'无量纲'),hit,meta);continue}
    const scale=scales[unit][1],actual=Number(value)*scale
    const [decimal,exponent]=value.toLowerCase().split('e')
    const precision=(decimal.split('.')[1]||'').length
    const tolerance=key==='样本量'?0:0.5*scale*10**(Number(exponent||0)-precision)+1e-12*Math.max(1,Math.abs(expected))
    const ok=Number.isFinite(actual)&&Number.isFinite(tolerance)&&Math.abs(expected-actual)<=tolerance
    const reason='计算值 '+fmt(expected)+' '+target+(scale!==1?'，原文换算后为 '+fmt(actual)+' '+target:'')
    add(ok?'一致':'计算错误',reason,hit,{...meta,scale,actual,tolerance,replacement:ok?null:name+hit[0].slice(name.length).replace(value,String(fmt(expected/scale)))})
   }
   for(const hit of line.matchAll(/图\s*(\d+)/g))add(+hit[1]===1?'图号存在':'依据不足','仅登记图 1（fit.svg），未验证外部图片内容。',hit)
   for(const hit of line.matchAll(/拟合(?:直)?线(?:呈|趋势为)?(下降|上升)/g)){
    const ok=hit[1]==='下降'?fit.R<0:fit.R>0
    add(ok?'一致':'与数据矛盾','拟合斜率 '+fmt(fit.R)+' Ω',hit)
   }
   for(const hit of line.matchAll(/\bR\s*=\s*U\s*[*×]\s*I\b/g))add('公式错误','逐行电阻应为 U/I，电流须非零。',hit,{replacement:'R = U/I'})
   if(line.includes('| 源行 | I (A) | U (V) |'))inTable=true
   else if(!line.startsWith('|'))inTable=false
   const row=inTable&&line.match(/^\|\s*(\d+)\s*\|\s*([^|]+)\|\s*([^|]+)\|/)
   if(row){
    const r=rows.get(+row[1])
    if(!r||!row[2].trim()||!row[3].trim()||+row[2]!==r.x||+row[3]!==r.y)add('与数据矛盾',r?'源行 '+r.line+' 应为 '+r.x+' A、'+r.y+' V':'源行未参与本次拟合',row,{sourceLine:+row[1]})
   }
  }
  offset+=line.length+1
 })
 for(const k of ['目的','仪器','原理','步骤','误差','结论'])if(guide.includes(k)&&!text.includes(k))out.push({status:'依据不足',run,reason:'指导书提及「'+k+'」，请核对是否遗漏。',guideLine:guide.split('\n').findIndex(l=>l.includes(k))+1})
 return out
}
let audit=[]
function findings(){
 const editor=$('report'),text=editor.value,box=$('checks')
 box.replaceChildren()
 if(!text.trim()){box.textContent='请先粘贴或生成报告。';$('save').disabled=true;live();return}
 audit=inspectReport(text,m,$('ref').value,runId,generated,$('guide').value,$('zero').checked?'origin':'ols')
 const pass=r=>['一致','图号存在'].includes(r.status)
 const issues=audit.filter(r=>!pass(r)).length
 el('h3','核验 '+audit.length+' 项 · '+issues+' 项需复核',box)
 const missing=sections().filter(s=>!text.includes(s[0])).map(s=>s[0])
 el('small','模板缺少章节 · '+(missing.join('、')||'无')+'。仅核验支持的表达，未匹配的文字需人工复查。',box)
 const list=el('div','',box)
 const ok=el('details','',box)
 el('summary','一致或图号存在 · '+(audit.length-issues)+' 项',ok)
 for(const item of audit){
  const card=el('div','',pass(item)?ok:list);card.className='finding'
  el('strong',item.status+' · '+(item.line?'报告第 '+item.line+' 行':'指导书第 '+item.guideLine+' 行'),card)
  if(item.quote)el('div',item.quote,card)
  el('p',item.reason,card)
  if(item.formula)el('small',item.formula+' · '+m.p.length+' 个测量点 · '+(item.tolerance!=null?'容差 '+fmt(item.tolerance)+' '+item.unit:''),card)
  const controls=el('div','',card)
  el('button','定位原文',controls).onclick=()=>{
   if(!item.line){openPanel('projects');$('guide').parentElement.open=true;$('guide').focus();return}
   editor.focus();editor.setSelectionRange(item.start,item.end);editor.scrollIntoView({block:'center'})
  }
  if(item.replacement)el('button','预览修改',controls).onclick=()=>{
   if(text!==editor.value||item.run!==runId)return
   if(!confirm(item.quote+'\n→ '+item.replacement))return
   editor.setRangeText(item.replacement,item.start,item.end,'select')
   editor.dispatchEvent(new Event('input',{bubbles:true}));findings()
  }
  if(item.previous&&sections().some(s=>s[0]===item.section))el('button','更新本节',controls).onclick=()=>{
   const idx=sections().findIndex(s=>s[0]===item.section)
   if(idx<0)return
   $('chapter').selectedIndex=idx+1;$('draft').click();findings()
  }
 }
 const evidence=el('button','查看依据 · '+runId.slice(0,8)+' · '+m.p.length+' 行 · U = RI + b',box)
 evidence.onclick=()=>{$('rows').parentElement.open=true}
 $('save').disabled=false;live()
}
$('verify').onclick=findings
function auditText(){
 return audit.map(r=>[r.status,r.line?'L'+r.line:'指导书 L'+r.guideLine,r.quote,r.reason,r.formula].filter(Boolean).join(' · ')).join('\n')
}
$('save').onclick=()=>download('草稿.md','草稿 · '+runId+' '+$('warnings').textContent+'\n\n'+$('report').value+'\n\n## 核验记录\n'+auditText().split('\n').map(t=>'    '+t).join('\n'))
function state(){
 return Object.assign(Object.fromEntries(fields.map(k=>[k,k==='zero'?$(k).checked:$(k).value])),{original,generated,guide:$('guide').value,runId,fit:m,formula:$('expression').value})
}
async function api(path,obj={}){
 const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)})
 const data=await r.json()
 if(data.error)throw Error(data.error)
 return data
}
async function refresh(){
 const result=await api('list')
 $('versions').replaceChildren(...result.versions.map(v=>new Option(v.name+' · v'+v.id+' · '+new Date(v.stamp).toLocaleString(),v.id)))
 $('cost').textContent='累计预占 ¥'+result.spent.toFixed(2)+' / 70'
}
async function saveVersion(){
 if(!$('name').value.trim())throw Error('请填写项目名')
 const {id}=await api('save',{name:$('name').value.trim(),state:state()})
 $('message').textContent='已保存版本 v'+id
 await refresh()
}
function error(e){$('message').textContent=e.message}
$('version').onclick=()=>saveVersion().catch(error)
function restore(s){
 for(const k of [...fields,'guide'])$(k)[k==='zero'?'checked':'value']=s[k]??''
 original=s.original||'';generated=s.generated||{};undo=[];$('sheet').replaceChildren()
 $('expression').value=s.formula||'';guideInfo();reset()
 if(s.runId){$('run').click();if(m){runId=s.runId;$('status').textContent='历史运行 · '+runId.slice(0,8);live()}}
 $('message').textContent='请核验后再导出'
}
$('reopen').onclick=async()=>{
 const id=Number($('versions').value)
 if(!id||!confirm('打开历史版本会替换当前未保存的工作，继续？'))return
 try{const s=await api('load',{id});$('name').value=$('versions').selectedOptions[0].text.split(' · v')[0];restore(s);$('conversation').replaceChildren();pending='';openPanel(m?'plot':'data');say('已打开版本 v'+id)}catch(e){error(e)}
}
$('fresh').onclick=()=>{if(confirm('新建实验会清空当前未保存的工作，继续？')){$('name').value='新实验';restore({})}}
function zip(files){
 const chunks=[],central=[],enc=new TextEncoder()
 let pos=0
 function header(len,...items){
 const a=new Uint8Array(len),v=new DataView(a.buffer)
 for(const [i,n,b] of items)b?v.setUint32(i,n,true):v.setUint16(i,n,true)
 return a
 }
 for(const [name,text] of Object.entries(files)){
 const n=enc.encode(name),data=enc.encode(text),size=data.length
 let c=-1
 for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}
 const common=[[4,20],[12,33],[14,~c,1],[18,size,1],[22,size,1],[26,n.length]]
 chunks.push(header(30,[0,0x04034b50,1],...common),n,data)
 central.push(header(46,[0,0x02014b50,1],[4,20],...common.map(([i,...r])=>[i+2,...r]),[42,pos,1]),n)
 pos+=30+n.length+size
 }
 const count=central.length/2
 return new Blob([...chunks,...central,header(22,[0,0x06054b50,1],[8,count],[10,count],[12,central.reduce((s,a)=>s+a.length,0),1],[16,pos,1])])
}
$('bundle').onclick=()=>{
 if(!m||$('save').disabled)return
 const id=runId,warning=$('warnings').textContent
 const csv=processed()
 download('LabEvidence-'+id.slice(0,8)+'.zip',zip({'report.md':'草稿 · '+id+' '+warning+'\n\n'+$('report').value,'verification.txt':auditText(),'fit.svg':picture(true),'view.svg':picture(),'analysis.csv':'\ufeff'+csv,'evidence.json':JSON.stringify({...state(),overlay,warning,audit,checks:auditText(),sourceLines:m.p.map(r=>r.line),auditOffsets:'UTF-16, zero based, end exclusive, relative to report'},null,2)}))
}

if(online){
 add('figures','<button id=overlay>叠加顶部所选历史版本</button><button id=unplot>取消叠加</button>')
 $('overlay').onclick=async()=>{
  const id=Number($('versions').value),before=runId
  if(!m||!id)return alert('请先计算并选择已保存的版本')
  try{
   const s=await api('load',{id})
   if(!s.fit||!s.runId)return alert('该版本没有计算结果')
   if(before!==runId)return
   overlay={id,p:s.fit.p};$('kind').selectedIndex=0;redraw()
  }catch(e){error(e)}
 }
 $('unplot').onclick=()=>{overlay=null;redraw()}
 add('assistant','<details><summary>在线模型 · 可选</summary><small>使用兼容 Chat Completions 的 HTTPS 完整地址。只填可信服务，密钥仅在本页有效。</small><input id=url placeholder="https://…/v1/chat/completions"><input id=model placeholder="模型名称"><input id=secret type=password autocomplete=off placeholder="API Key"><input type=number id=price min=0.01 step=0.01 placeholder="已核实的单次费用上限（元）"><div id=cost></div><label><input type=checkbox id=share>附带指导书</label><label><input type=checkbox id=shareDraft>附带报告草稿</label><button id=ask>发送输入框问题至模型</button></details>')
 refresh().catch(error)
 $('ask').onclick=async()=>{
 const q=$('question').value.trim()
 if($('ask').disabled)return
 if(!q||!$('secret').value||!$('model').value||!$('price').value)return alert('请填写问题、模型设置和单次费用上限')
 const input=JSON.stringify({question:q,history:historyAI.slice(-4),metrics:runId&&m?{method:$('zero').checked?'过原点':'带截距',reference:$('ref').value||null,R:m.R,b:m.b,rmse:m.rm,R2:m.q,n:m.p.length}:null,guide:$('share').checked?$('guide').value:undefined,draft:$('shareDraft').checked?$('report').value:undefined})
 if(input.length>8000)return alert('发送内容超过 8000 字符，请缩短问题或取消附带资料')
 if(!confirm((photo?'将发送完整图片 '+photo.name+'（'+photo.size+'），请确认图片已脱敏且预算包含图片费用。\n':'')+'向 '+$('url').value+' 发送以下内容？本次预占 ¥'+$('price').value+'，失败也保留预占。请先确认供应商费用上限。\n'+input))return
 const contextStamp=()=>JSON.stringify([photoSeq,runId,$("guide").value,$("report").value,$("share").checked,$("shareDraft").checked,$("url").value,$("model").value]);const before=contextStamp()
 $('ask').disabled=true
 try{
 const r=await api('ai',{input,image:photo?.image,url:$('url').value,model:$('model').value,key:$('secret').value,price:$('price').value})
 if(before!==contextStamp())return alert('数据已变更，回复已丢弃')
 if(!photo)historyAI.push([q,r.answer.slice(0,600)])
 const div=say('在线建议 · '+(r.tokens?r.tokens+' tokens':'用量未知')+' · 内容待复核\n'+r.answer)
 if(photo&&r.transcription)el('button','预览图片转录文本',div).onclick=()=>{if(before!==contextStamp())return alert('图片或上下文已变化');if($('ocrEdit').value&&!confirm('替换当前转录？'))return;openPanel('photo');$('ocrEdit').value=r.transcription;$('ocrNote').textContent='在线模型转录，请逐行核对。'}
 renderSources(div,r.citations||[])
 if(r.rejected)el('p','已过滤 '+r.rejected+' 条无法匹配原文的引用。',div)
 taskPlan(div,r.steps||[])
 if(r.paragraph&&m&&runId){
  const values={R:fmt(m.R)+' Ω',b:fmt(m.b)+' V',R2:String(m.q),RMSE:fmt(m.rm)+' V',n:m.p.length+' 组'}
  const plain=r.paragraph.replace(/\{\{(R|b|R2|RMSE|n)\}\}/g,'')
  if(/[0-9０-９{}<>\[\]#]/.test(plain)||!runId)el('p','草稿含未验证的数字或标记，未提供插入操作。',div)
  else{
   const paragraph=r.paragraph.replace(/\{\{(R|b|R2|RMSE|n)\}\}/g,(_,k)=>values[k])
   el('p','讨论草稿 · 使用运行 '+runId.slice(0,8)+'\n'+paragraph,div)
   const apply=el('button','预览并附加讨论',div)
   apply.onclick=()=>{
    if(before!==contextStamp())return alert('上下文已改变，请重新生成。')
    if(!confirm('附加到报告末尾？请人工复核推测和解释。\n\n'+paragraph))return
    const title='讨论草稿（待核对） '+runId.slice(0,8)
    generated[title]=runId
    $('report').value+='\n\n## '+title+'\n'+paragraph
    $('report').dispatchEvent(new Event('input',{bubbles:true}));openPanel('writing');apply.disabled=true
   }
  }
 }
 $('conversation').scrollTop=$('conversation').scrollHeight
 }catch(e){alert(e.message+' 可继续使用本地指令。')}finally{$('ask').disabled=false;refresh().catch(error)}
 }
}
live()

/* Derived columns stay tied to the active calculation. */
const columns=new Map()
const oldCalc=calculate
calculate=function(){
 const message=oldCalc()
 if(extra){
  columns.set(extra[0],extra)
  $('feedback').textContent+= ' 已保留 '+columns.size+' 列。'
  listColumns()
 }
 return message
}
function listColumns(){
 $('derived').replaceChildren()
 for(const [name,col] of columns){
  const b=el('button',name+' ×',$('derived'))
  b.onclick=()=>{columns.delete(name);if(extra===col)dropColumn();listColumns()}
 }
}
add('values','<div id=derived></div>','beforebegin')
function processed(){
 return table.map((r,i)=>[...r,...Array.from(columns.values(),col=>col[i])].join(',')).join('\n')
}
$('csv').onclick=()=>download('分析.csv','\ufeff'+processed())
$('removeColumn').textContent='清除所有计算列'
$('removeColumn').onclick=()=>{columns.clear();listColumns();dropColumn();$('expression').value=''}
const baseReset=reset
reset=function(){if(runId)for(const msg of $('conversation').children)if(!msg.classList.contains('mine'))msg.classList.add('archived');columns.clear();listColumns();baseReset()}
const oldState=state
state=function(){return {...oldState(),plotStyle:chartSettings(),derived:[...columns.keys()],excluded:exclusions,method:$('zero').checked?'origin':'ols',columns:columnNames}}
let exclusions=[],columnNames=null
add('comparison','<button id=exclude>确认排除此行</button><button id=include>恢复全部行</button><div id=excluded></div>','afterend')
function displayExclusions(){
 $('excluded').textContent=exclusions.map(x=>'第 '+x.line+' 行 · '+x.reason).join(' | ')
}
function activeData(){
 const lines=new Set(exclusions.map(x=>x.line))
 return $('data').value.split('\n').map((s,i)=>lines.has(i+1)?'':s).join('\n')
}
$('exclude').onclick=()=>{
 if(!m)return
 const line=Number($('line').value)
 if(m.p.length<=3)return alert('至少保留三组测量')
 const reason=prompt('将保留原始数据。请填写排除第 '+line+' 行的依据')
 if(!reason?.trim())return
 exclusions.push({line,reason:reason.trim()});displayExclusions();reset()
}
$('include').onclick=()=>{exclusions=[];displayExclusions();reset()}
const oldUnits=units
units=function(){exclusions=[];displayExclusions();oldUnits()}
const baseRestore=restore
restore=function(s){
 exclusions=s.excluded||[];columnNames=s.columns;displayExclusions()
 if(s.plotStyle){pick(s.plotStyle.themeIndex,s.plotStyle);$("kind").selectedIndex=s.plotStyle.kind}
 baseRestore(s)
 if(m)for(const label of s.derived||[]){$('expression').value=label.slice(3,label.lastIndexOf(' ('));calculate()}
}
function invalidateExclusions(){exclusions=[];displayExclusions()}
$('sheet').addEventListener('change',invalidateExclusions,true)
$('sheet').addEventListener('click',e=>{if(e.target.tagName==='BUTTON')invalidateExclusions()},true)
const oldSections=sections
sections=function(){
 const arr=oldSections()
 const data=arr[2]
 if(exclusions.length)data.push('排除记录：'+$('excluded').textContent)
 if(m.p.length<=100)data.push('','| 源行 | I (A) | U (V) |','|---:|---:|---:|',...m.p.map(r=>'| '+r.line+' | '+r.x+' | '+r.y+' |'))
 else data.push('完整测量明细见 analysis.csv。')
 return arr
}
if(online){
 let timer,seq=0
 function dirty(){
  clearTimeout(timer)
  const id=++seq
  $('message').textContent='有修改 · 即将保存快照'
  timer=setTimeout(async()=>{
   if(id!==seq||!$('name').value.trim())return
   try{await saveVersion()}catch(e){error(e)}
  },3000)
 }
 for(const id of ['data','amp','volt','zero','ref','report','guide','name','sheet'])$(id).addEventListener('input',dirty)
 for(const id of ['run','draft','exclude','include','undo','original','map','sheet','verify'])$(id).addEventListener('click',dirty)
 for(const id of ['reopen','fresh','version'])$(id).addEventListener('click',()=>{clearTimeout(timer);seq++},true)
}


// Conversation first. Reuse the existing editors and calculation controls.
const assistant=$('assistant'),head=document.querySelector('header'),main=document.querySelector('main')
const panes={projects:$('projects'),data:$('data').closest('section'),plot:$('metrics').closest('section'),tools:$('tools'),custom:$('custom'),writing:$('writing')}
const labels={projects:'项目与资料',data:'测量数据',plot:'分析图表',tools:'统计对比',custom:'计算列',writing:'实验报告'}
const settings=assistant.querySelector('details'),theme=$('theme')
head.replaceChildren()
const icon=path=>'<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
const logo=icon('M2 14h4l4-10 4 16 4-10h4')
head.innerHTML='<div class=brand>'+logo+' 实验有据</div><button id=newChat>＋　新建实验</button><button id=library>项目与记录</button><div id=recent></div><div id=foot></div>'
$('foot').append(theme)
const snapshotBar=$('snapshot');main.replaceChildren()
main.innerHTML='<div id=topbar><button id=menu aria-label="项目菜单">☰</button><strong id=experiment>伏安法测电阻</strong><span id=badge>本地模式</span><button id=showResult hidden>查看结果</button></div><div id=desk><div id=room></div><div id=canvas hidden><div id=tabs></div><div id=content></div></div></div>'
$('room').append(assistant)
assistant.querySelector('h2').remove()
assistant.insertAdjacentHTML('afterbegin','<div id=welcome><span>'+logo+'</span><h1>今天想分析什么？</h1><p>上传伏安法实验数据，或直接粘贴表格。我来帮你计算、绘图和核验报告。</p></div>')
$('chat').insertAdjacentHTML('afterend','<div id=ideas></div><small id=hint>本地计算 · 仅在你确认后发送在线请求</small>')
const form=$('chat'),submit=form.querySelector('button')
$('question').outerHTML='<textarea id=question rows=2 maxlength=1000000 aria-label="实验任务" placeholder="描述你的任务，或将 Excel 表格粘贴到这里…"></textarea>'
submit.innerHTML=icon('M12 20V4M5 11l7-7 7 7')
submit.title='发送 (Enter)';submit.setAttribute('aria-label','发送')
form.insertAdjacentHTML('beforeend','<div id=toolbar><button type=button id=attach>'+icon('M20 11l-9 9a5 5 0 0 1-7-7L15 2a4 4 0 0 1 6 6L10 19a3 3 0 0 1-4-4L16 5')+' 添加文件</button><input id=upload type=file hidden accept=".csv,.xlsx,.md,.txt,image/png,image/jpeg,image/webp" multiple><span id=modeLabel>本地助手</span></div>')
$('toolbar').append(submit)
if(settings){
 $('foot').append(settings)
 $('ask').textContent='将输入框问题发给模型'
 $('modeLabel').outerHTML='<select id=engine aria-label="助手模式"><option>本地助手</option><option>在线模型</option></select>'
 $('engine').onchange=()=>{$('badge').textContent=$('engine').selectedIndex?'在线 · 发送前确认':'本地模式';if($('engine').selectedIndex&&!$('secret').value){openPanel('projects');settings.open=true;settings.scrollIntoView()}}
 panes.projects.prepend(settings)
}
$('foot').insertAdjacentHTML('beforeend','<small>LabEvidence · 本机工作区</small>')
$('content').append(...Object.values(panes))
if(!online)panes.projects.append(snapshotBar)
const buttons={}
let showing='projects',pending='',hasStarted=false
for(const k in panes){
 const b=buttons[k]=el('button',labels[k],$('tabs'));b.onclick=()=>openPanel(k)
}
el('button','×',$('tabs')).onclick=()=>{ $('canvas').hidden=true;document.body.classList.remove('split');$('showResult').hidden=false }
function openPanel(k){
 showing=k
 document.body.classList.remove('menuOpen');document.body.classList.add('split')
 $('canvas').hidden=false;$('showResult').hidden=true
 for(const t in panes){panes[t].hidden=t!==k;buttons[t].classList.toggle('chosen',t===k)}
 $('content').scrollTop=0
 $('experiment').textContent=$('name').value
}
$('menu').onclick=()=>document.body.classList.toggle('menuOpen')
$('showResult').onclick=()=>openPanel(showing)
$('library').onclick=()=>openPanel('projects')
$('newChat').onclick=()=>{
 $('fresh').click()
}
$('fresh').onclick=()=>{
 if(($('data').value||$('report').value||$('guide').value)&&!confirm('新建实验会离开当前工作，请确认已保存。'))return
 $('name').value='伏安法测电阻';restore({});$('conversation').replaceChildren();$('question').value=''
 $('experiment').textContent=$('name').value
 $('canvas').hidden=true;$('showResult').hidden=true;pending='';hasStarted=false
 document.body.classList.remove('split','started','menuOpen')
}
function say(text,user=false){
 if(!text)return
 hasStarted=true;document.body.classList.add('started')
 const box=$('conversation'),msg=el('div',text,box)
 msg.className=user?'mine':'answer'
 box.scrollTop=box.scrollHeight
 return msg
}
function offer(text,choices){
 const msg=say(text)
 for(const item of choices){el('button',item,msg).onclick=()=>route(item)}
 $('conversation').scrollTop=$('conversation').scrollHeight
}
const askData=()=>offer('请添加 CSV、XLSX 或粘贴电流和电压两列数据。也可以先试用合成样例。',['载入样例','手动录入'])
function ready(){
 openPanel('data')
 offer('已读取 '+$('data').value.split('\n').filter(Boolean).length+' 行（含可能的表头）。请核对列顺序和单位，再确认计算。',['确认计算'])
}
function route(q){
 q=q.trim()
 if(!q)return
 if(/^#.+\n/.test(q)){if($('report').value&&!confirm('替换已有草稿？'))return;$('report').value=q;$('report').dispatchEvent(new Event('input',{bubbles:true}));openPanel('writing');offer('已载入 Markdown 草稿。',['核验报告']);return}
 if(/图片|照片|截图/.test(q)){openPanel('photo');if(!photo)$('upload').click();return}
 if(q.includes('\n')&&q.split('\n').some(s=>/^\s*[-+.\d]+\s*[,，\t]\s*[-+.\d]+/.test(s))){
  const lines=q.split('\n');if(!/[,，\t]/.test(lines[0]))pending=lines.shift();q=lines.join('\n')
  if($('data').value&&!confirm('替换当前测量数据？'))return
  say('粘贴测量表',true);$('data').value=q;units();source();ready();return
 }
 say(q,true)
 if(/载入样例|体验样例/.test(q)){
  if($('data').value&&$('data').value!==sample()&&!confirm('切换到合成样例？'))return
  $('data').value=sample();$('zero').checked=false;$('ref').value='';units();source();$('run').click();return
 }
 if(/手动录入|编辑数据/.test(q)){openPanel('data');return say('请输入电流和电压两列，或点击表格编辑。')}
 if(/确认计算|重新计算/.test(q)){if(!$('data').value)return askData();$('run').click();return}
 if(/提取要求|分析指导书|规划任务|规划实验|解读指导书/.test(q))return localPlan()
 if(/指导书|项目|历史|设置/.test(q)){openPanel('projects');panes.projects.querySelector('details:last-of-type').open=true;return say('可以查看项目版本或导入 Markdown 指导书。')}
 if(!m||!runId){
  pending=q
  if(/报告/.test(q)&&!$('report').value){openPanel('writing');say('可以先粘贴报告，核验前还需要对应的测量数据。')}
  return $('data').value?ready():askData()
 }
 let hit=false
 const style=themes.findIndex(t=>t.match.test(q))
 if(style>=0)pick(style)
 if(style>=0||/分析|拟合|绘图|画|曲线|残差|散点|折线|柱状|理论对比|网格|蓝色/.test(q)){
  const idx=['拟合曲线','残差','散点','折线','柱状','理论对比'].findIndex(t=>q.includes(t))
  if(idx>=0)$('kind').selectedIndex=idx
  if(q.includes('蓝色'))$('color').value='#3264cc'
  if(q.includes('网格'))$('grid').checked=!/去掉|关闭|隐藏/.test(q)
  openPanel('plot');redraw();say($('kind').value+' · '+$('legend').textContent);hit=true
 }
 if(/异常|比较|统计|对比/.test(q)&&!q.includes('理论对比')){
  openPanel('tools')
  const line=q.match(/第\s*(\d+)\s*(行|组)/)
  const no=line&&(line[2]==='组'?m.p[+line[1]-1]?.line:line[1])
  say(line&&!no?'找不到该组。':q.includes('统计')?'已展示两列测量值的统计结果。':respond(line?'比较第 '+no+' 行':'比较异常点'));hit=true
 }
 if(/功率|计算电阻|计算\s*[UI(]|公式计算/.test(q)){
  openPanel('custom')
  const f=q.match(/计算\s*([UI(0-9][UI0-9.+*/^()\s-]*)/)
  say(respond(q.includes('功率')?'计算功率':f?'计算 '+f[1]:'计算电阻'));hit=true
 }
 if(/解释|斜率/.test(q)){say(respond('解释斜率'));hit=true}
 if(/报告|草稿|核验|误差分析|结果段|章节/.test(q)){
  openPanel('writing')
  if(/生成|撰写|写|更新|起草/.test(q)){
   $('chapter').selectedIndex=q.includes('误差分析')?4:q.includes('结果段')?3:0
   $('draft').click();offer('请检查报告内容，补充实际仪器、操作和现象。',['核验报告']);hit=true
  }
  if(/核验|检查|校对/.test(q)){
   if(!$('report').value.trim())offer('请粘贴报告或添加 Markdown 文件。',['生成报告'])
   else{$('verify').click();say($('checks').innerText.slice(0,480));$('checks').scrollIntoView({block:'nearest'})}
   hit=true
  }
  if(!hit)say('已打开报告编辑区。');hit=true
 }
 if(/导出|下载/.test(q)){
  if(/CSV|表格/i.test(q))$('csv').click()
  else if(/PNG|图片|高清/i.test(q))$('png').click()
  else if(/SVG/i.test(q))$('svg').click()
  else if(!$('bundle').disabled)$('bundle').click()
  else offer('请先生成并核验草稿，再导出证据包。',['生成报告','核验报告'])
  hit=true
 }
 if(!hit)offer('本地助手暂时无法理解这句话。可以试试下面的操作，或切换到在线模型。',['比较异常点','生成报告','解释斜率'])
}
$('run').addEventListener('click',()=>{
 if(!m){openPanel('data');say($('msg').textContent||'请检查数据与单位。');return}
 openPanel('plot')
 offer(($('data').value===sample()?'合成样例 · ':'')+m.p.length+' 组测量 · 电阻 '+fmt(m.R)+' Ω，R² = '+m.q+'。'+(m.w[0]||''),['比较异常点','画残差图','生成报告'])
 if(pending){const next=pending;pending='';route(next)}
})

form.onsubmit=async e=>{
 e.preventDefault()
 const q=$('question').value.trim()
 if(photo&&(!online||!$('engine').selectedIndex)){if(/趋势|曲线|解读/.test(q)){openPanel('photo');say('图表解读需使用在线视觉模型。点击「在线解读图片」可准备问题。');return}await localPhoto(!/文字|中文|报告|指导书/.test(q));return}
 if(!q){if(photo){$('vision').click();return}$('upload').click();return}
 if(online&&$('engine').selectedIndex&&(photo||!q.includes('\n'))){
  if(!$('secret').value){openPanel('projects');settings.open=true;return}
  say(q,true);await $('ask').onclick();$('conversation').scrollTop=$('conversation').scrollHeight;return
 }
 $('question').value='';route(q)
}
$('question').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}}
$('attach').onclick=()=>$('upload').click()
async function accept(files){
 if(files.filter(f=>f.type.startsWith('image/')).length>1)return say('请一次选择一张图片。')
 for(const f of files){
  if(f.type.startsWith('image/')){await loadPhoto(f);continue}
  if(!/\.(csv|xlsx|md|txt)$/i.test(f.name)||f.size>5000000){say('仅支持 5 MB 以内的 CSV、XLSX、MD 和 TXT。');continue}
  try{
   if(/\.(md|txt)$/i.test(f.name)){
    const text=await f.text(),guide=/指导|guide/i.test(f.name)||confirm('将 '+f.name+' 用作实验指导书？取消则作为报告草稿。')
    const field=guide?'guide':'report'
    if($(field).value&&!confirm('替换原有文字？'))continue
    $(field).value=text;$(field).dispatchEvent(new Event('input',{bubbles:true}))
    openPanel(guide?'projects':'writing')
    if(guide)panes.projects.querySelector('details:last-of-type').open=true
    offer('已添加'+(guide?'指导书':'报告')+' · '+f.name,[guide?'分析指导书':'核验报告'])
   }else{
    const text=/\.xlsx$/i.test(f.name)?await excel(f):await f.text()
    if($('data').value&&$('data').value!==sample()&&!confirm('替换当前测量表？'))continue
    $('data').value=text;units();source();say(f.name,true);ready()
   }
  }catch(e){say('读取失败：'+e.message)}
 }
}
$('upload').onchange=async()=>{await accept([...$('upload').files]);$('upload').value=''}
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>{e.preventDefault();accept([...e.dataTransfer.files])})
for(const [title,desc,path] of [
 ['体验样例','用 20 组数据试一次','M3 20h18M5 16l5-6 4 3 6-9'],
 ['分析数据','导入 CSV 或 Excel','M4 3h16v18H4zM4 9h16M4 15h16M10 3v18'],
 ['核验报告','检查数值与实验依据','M5 3h14v18H5zM8 8h8M8 14l3 3 5-6']]){
 const b=el('button','',$('ideas'));b.innerHTML=icon(path)+'<span>'+title+'<small>'+desc+'</small></span>'
 b.onclick=()=>title==='分析数据'?$('upload').click():route(title)
}
if(online){
 function recents(){
  $('recent').replaceChildren()
  if(!$('versions').length)return
  el('small','最近保存',$('recent'))
  for(const o of Array.from($('versions').options).slice(0,5)){
   const b=el('button',o.text.split(' · ')[0]+' · v'+o.value,$('recent'));b.title=o.text
   b.onclick=()=>{$('versions').value=o.value;$('reopen').click()}
  }
 }
 new MutationObserver(recents).observe($('versions'),{childList:true});recents()
}
$('options').onclick=e=>{if(e.target.tagName==='BUTTON')route(e.target.textContent)}
$('question').focus()

$('name').addEventListener('input',()=>$('experiment').textContent=$('name').value)
$('checks').addEventListener('click',e=>{if(e.target.textContent.startsWith('查看依据')){openPanel('plot');$('rows').scrollIntoView()}})


if(online){
 const clearShare=()=>{historyAI=[];$('share').checked=false;$('shareDraft').checked=false}
 $('fresh').addEventListener('click',clearShare)
 $('reopen').addEventListener('click',clearShare)
}
function guideReview(){
 const guide=$('guide').value
 const requirements=guide.split('\n').flatMap((s,i)=>{
  const quote=s.trim()
  if(!quote||!/(目的|仪器|步骤|原理|误差|要求|拟合|电流|电压|电阻|结论|图表|残差|作图|绘制|计算)/.test(quote))return []
  return [{source:'guide',line:i+1,quote,note:'指导书原文 · 请确认适用性'}]
 })
 return requirements
}
function jumpSource(item){
 const target=$(item.source==='guide'?'guide':'report')
 const rows=target.value.split('\n'),line=rows[item.line-1]
 if(!line?.includes(item.quote))return alert('引用内容已变更，请重新分析')
 openPanel(item.source==='guide'?'projects':'writing')
 if(item.source==='guide')target.parentElement.open=true
 const start=rows.slice(0,item.line-1).reduce((n,s)=>n+s.length+1,0)+line.indexOf(item.quote)
 target.focus();target.setSelectionRange(start,start+item.quote.length)
 target.scrollIntoView({block:'center'})
}
function renderSources(parent,items){
 for(const item of items){
  const block=el('div','',parent)
  block.className='sourceNote'
  el('small',item.note,block)
  const b=el('button',(item.source==='guide'?'指导书':'报告')+' L'+item.line+' · '+item.quote,block)
  b.onclick=()=>jumpSource(item)
 }
}
function taskPlan(parent,steps){
 const actions={
  compare:['比较异常点','tools',()=>respond('比较异常点')],
  power:['计算功率','custom',()=>respond('计算功率')],
  verify:['核验报告','writing',()=>respond('核验报告')],
  blue:['绘制蓝色曲线','plot',()=>{$('color').value='#2872cd';$('kind').selectedIndex=0;redraw()}],
  residual:['绘制残差图','plot',()=>{$('kind').selectedIndex=1;redraw()}],
  plot:['展示拟合曲线','plot',()=>{$('kind').selectedIndex=0;redraw()}],
  draft:['生成报告草稿','writing',()=>{$('chapter').selectedIndex=0;$('draft').click()}],
  errors:['生成误差分析','writing',()=>{$('chapter').selectedIndex=4;$('draft').click()}]
 }
 const plan=steps.filter(k=>Object.hasOwn(actions,k))
 if(!plan.length)return
 if(!m||!runId){el('p','请先导入数据并确认计算，再请求任务规划。',parent);return}
 let snapshot=JSON.stringify(state())
 const group=el('div','',parent);group.className='steps'
 el('small','建议顺序 · 点击单步执行',group)
 plan.forEach((key,i)=>{
  const [title,panel,action]=actions[key]
  const button=el('button',(i+1)+'　'+title,group)
  button.onclick=()=>{
   if(!runId||snapshot!==JSON.stringify(state()))return alert('任务依据已变化，请重新规划。')
   openPanel(panel)
   if(key==='verify'&&!$('report').value.trim())return say('请先填写报告或生成草稿，再点核验。')
   const old=$('report').value
   const result=action()
   snapshot=JSON.stringify(state())
   if(['draft','errors'].includes(key)&&old===$('report').value)return say('原稿未改变。')
   button.textContent='✓　'+title;button.disabled=true
   if(result)say(String(result).slice(0,500))
  }
 })
}
function localPlan(){
 const items=guideReview()
 if(!items.length){openPanel('projects');$('guide').parentElement.open=true;return say('请粘贴或导入含实验要求的指导书。')}
 const box=say('找到 '+items.length+' 行相关原文。以下是关键词筛选的候选要求，点击可以回看。')
 renderSources(box,items.slice(0,8))
 const text=items.map(x=>x.quote).join('\n')
 const steps=['plot']
 if(/残差/.test(text))steps.push('residual')
 if(/异常/.test(text))steps.push('compare')
 if(/功率/.test(text))steps.push('power')
 steps.push('draft','verify')
 taskPlan(box,steps)
 if(/过原点/.test(text))el('p','指导书提到了过原点条件，请核对拟合选项。助手不会自行修改方法。',box)
 $('conversation').scrollTop=$('conversation').scrollHeight
}

if(online){for(const id of ['share','shareDraft','url','model'])$(id).addEventListener('change',()=>{historyAI=[]})}


let photo=null,photoSeq=0
add('question','<div id=photoCard hidden><img id=thumb alt="待分析图片"><div><strong id=photoTitle></strong><small id=photoSize></small></div><button type=button id=detach>移除</button></div>','beforebegin')
add('toolbar','<div id=photoActions hidden><button type=button id=reviewPhoto>查看与识别</button><button type=button id=tableOCR>识别表格</button><button type=button id=textOCR>提取中文</button></div>','beforebegin')
panes.photo=el('section','',$('content'))
panes.photo.id='photoPane'
panes.photo.hidden=true
buttons.photo=el('button','图片',$('tabs'))
$('tabs').insertBefore(buttons.photo,$('tabs').children[$('tabs').children.length-2])
buttons.photo.onclick=()=>openPanel('photo')
panes.photo.innerHTML='<h2>图片分析</h2><p id=photoHelp></p><button id=chooseImage>选择图片</button><button id=zoomPhoto>放大 / 适应</button><div id=photoView><img id=largePhoto alt="图片预览" hidden></div><div id=ocrActions><button id=readTable>识别数值表格</button><button id=readText>提取中文文字</button><button id=vision>在线解读图片</button></div><div role=status id=ocrNote></div><textarea id=ocrEdit placeholder="识别结果可编辑。核对每个读数、单位和缺失行后再导入。" rows=7></textarea><button id=asTable>核对并导入数据</button><button id=asGuide>作为指导书</button><button id=asReport>作为报告草稿</button>'
$('photoHelp').textContent=online?'本机 OCR 适合清晰印刷体。图表趋势解读需配置支持图片的在线模型。':'当前为文件模式，可预览并手工录入。请双击「启动实验有据.bat」使用本机 OCR 或在线分析。'
$('chooseImage').onclick=()=>$('upload').click()
$('zoomPhoto').onclick=()=>$('largePhoto').classList.toggle('zoom')
$('reviewPhoto').onclick=()=>openPanel('photo')
$('question').placeholder='描述任务，粘贴 Excel 表格或截图…'
$('attach').title='支持 JPG、PNG、WebP、Excel、CSV、MD、TXT'
$('welcome').querySelector('p').textContent='上传实验记录照片、截图或表格，我来帮你识别数据、绘图和核验报告。'
function clearPhoto(){
 photo=null;photoSeq++
 $('photoCard').hidden=$('photoActions').hidden=$('largePhoto').hidden=true
 for(const id of ['thumb','largePhoto'])$(id).removeAttribute('src')
 $('ocrNote').textContent='';$('ocrEdit').value='';$('largePhoto').classList.remove('zoom')
}
$('detach').onclick=clearPhoto
for(const k of ['fresh','reopen',...(online?[]:['restore'])])$(k).addEventListener('click',clearPhoto)
async function loadPhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12000000)return say('请选择 12 MB 以内的 JPG、PNG 或 WebP 图片。')
 if(photo&&!confirm('替换当前图片和未导入的识别结果？'))return
 const seq=++photoSeq
 try{
  const bitmap=await createImageBitmap(file)
  const canvas=document.createElement('canvas')
  const ratio=Math.min(1,2400/Math.max(bitmap.width,bitmap.height))
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
  let image=canvas.toDataURL('image/jpeg',.94)
  if(image.length>6400000)image=canvas.toDataURL('image/jpeg',.8)
  if(image.length>6400000)throw Error()
  if(seq!==photoSeq)return
  clearPhoto()
  photo={image,name:file.name||'粘贴截图',size:canvas.width+' × '+canvas.height}
  $('photoTitle').textContent=photo.name;$('photoSize').textContent=photo.size+' · 仅当前会话'
  $('photoCard').hidden=$('photoActions').hidden=$('largePhoto').hidden=false
  $('thumb').src=$('largePhoto').src=image
  openPanel('photo');$('question').focus()
 }catch{say('图片无法解码，请换用清晰的 PNG 或 JPG。')}
}
let pasteTask=null;document.addEventListener('paste',e=>{
 const f=[...e.clipboardData.files].find(x=>x.type.startsWith('image/'))
 if(f&&!e.clipboardData.getData('text/plain')){e.preventDefault();pasteTask=loadPhoto(f)}
})
function numericRows(words){
 const rows=[]
 for(const w of words.slice().sort((a,b)=>a.y+a.h/2-b.y-b.h/2)){
  const mid=w.y+w.h/2
  let row=rows.at(-1)
  if(!row||Math.abs(row.mid-mid)>Math.max(w.h,row.h)*.65){
   row={mid,h:w.h,parts:[]};rows.push(row)
  }
  row.parts.push(w)
 }
 return rows.map(r=>r.parts.sort((a,b)=>a.x-b.x).map(w=>w.text).join('\t')).join('\n')
}
async function localPhoto(tableMode){
 openPanel('photo')
 if(!photo)return $('upload').click()
 if(!online)return $('ocrNote').textContent='请使用一键启动版启用本机识别。'
 if($('ocrEdit').value&&!confirm('替换现有识别文本？'))return
 const target=photo
 $('ocrNote').textContent='正在本机识别，请稍候…'
 try{
  const result=await api('ocr',{image:target.image,language:tableMode?'en':'zh'})
  if(target!==photo)return
  $('ocrEdit').value=tableMode?numericRows(result.words):result.text
  $('ocrNote').textContent=$('ocrEdit').value?'请逐行与原图比对，尤其注意小数点、负号、单位和漏行。识别结果尚未参与计算。':'未识别到文字，请裁剪或换用更清晰的图片。'
 }catch(e){if(target===photo)$('ocrNote').textContent=e.message}
}
$('readTable').onclick=$('tableOCR').onclick=()=>localPhoto(true)
$('readText').onclick=$('textOCR').onclick=()=>localPhoto(false)
$('vision').onclick=()=>{
 if(!photo)return $('upload').click()
 if(!online)return $('ocrNote').textContent='请在一键启动版中配置支持视觉的模型。'
 $('engine').selectedIndex=1;$('engine').onchange()
 if(!$('question').value.trim())$('question').value='分析这张实验图片，指出可见的变量、单位、趋势和不确定之处。'
 $('question').focus()
}
function usePhoto(field){
 const value=$('ocrEdit').value.trim()
 if(!value)return alert('请先识别或填写文本')
 if(!confirm('已对照原图检查内容和单位？确认后替换当前'+({data:'测量表',guide:'指导书',report:'报告草稿'})[field]+'，原图片不会保存。'))return
 $(field).value=value
 $(field).dispatchEvent(new Event('input',{bubbles:true}))
 clearPhoto()
 if(field==='data'){source();$('amp').value='';$('volt').value='';ready()}
 else{openPanel(field==='guide'?'projects':'writing');if(field==='guide')$('guide').parentElement.open=true;offer('已导入经你确认的文字。',[field==='guide'?'分析指导书':'核验报告'])}
}
$('asTable').onclick=()=>usePhoto('data')
$('asGuide').onclick=()=>usePhoto('guide')
$('asReport').onclick=()=>usePhoto('report')


