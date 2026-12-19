
let messages=[]
const previousSay=say
function decorate(msg,record){
 const copy=el('button','复制',msg)
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(record.text);copy.textContent='已复制'}catch{alert('请选中文字手动复制')}}
 if(!record.user){
 const star=el('button',record.star?'已收藏':'收藏',msg)
 star.onclick=()=>{record.star=!record.star;star.textContent=record.star?'已收藏':'收藏';$('data').dispatchEvent(new Event('labready'))}
 }
}
say=function(text,user=false){
 const msg=previousSay(text,user)
 if(!msg)return
 const record={text:String(text).slice(0,3000),user,star:false}
 messages.push(record)
 if(messages.length>60)messages.shift()
 decorate(msg,record)
 $('conversation').scrollTop=$('conversation').scrollHeight
 return msg
}
const saveOld=state
state=function(){return {...saveOld(),messages:messages.slice(),otherLab:{i:$('labMode').selectedIndex,k:$('regType').selectedIndex,data:$('pairs').value,x:$('xLabel').value,y:$('yLabel').value}}}
const restoreOld=restore
restore=function(s){
 pending='';restoreOld(s);messages=[]
 const other=s.otherLab
 $('labMode').selectedIndex=other?.i||0;configureLab();$('pairs').value=other?.data||''
 if(other){$('regType').selectedIndex=other.k;$('xLabel').value=other.x;$('yLabel').value=other.y}
 for(const item of (s.messages||[]).slice(-60)){
 const record={text:String(item.text),user:item.user===true,star:!!item.star}
 messages.push(record);decorate(previousSay(record.text,record.user),record)
 }
}
const bookmarks=el('button','收藏回答',head);$('recent').before(bookmarks)
navButton(bookmarks,'guide','收藏回答')
bookmarks.onclick=()=>{
 const saved=messages.filter(t=>t.star)
 if(!saved.length)return alert('点击回复下方的收藏，保存版本后可随实验恢复。')
 const d=el('dialog','',document.body);d.className='savedText'
 el('button','关闭',d).onclick=()=>d.close()
 for(const t of saved)el('p',t.text,d)
 d.onclose=()=>d.remove();d.showModal()
}
for(const k of ['pairs','regType','labMode','xLabel','yLabel'])$(k).addEventListener('input',()=>$('data').dispatchEvent(new Event('labready')))
$('analyzeLab').addEventListener('click',()=>$('data').dispatchEvent(new Event('labready')))
$('welcome').querySelector('p').textContent='上传表格、图片、PDF 或 Word，或试试「单摆」「胡克定律」「二次拟合」。'
$('question').placeholder='粘贴数据、上传资料，或告诉我你想做什么…'
const abortBtn=el('button','停止请求',$('toolbar'));abortBtn.type='button';abortBtn.hidden=true
let abortModel
abortBtn.onclick=()=>abortModel?.abort()
const apiWithOCR=api
api=async function(path,x){
 if(path!=='ai'||(x?.intent&&abortModel))return apiWithOCR(path,x)
 abortModel=new AbortController();abortBtn.hidden=false
 try{return await apiWithOCR(path,x)}
 finally{abortBtn.hidden=true;abortModel=null}
}

if(cloudAuth){
 const box=el('details','',$('profileTools'));el('summary','登录安全与账户数据',box)
 const hint=el('p','',box)
 function action(label,op){
 el('button',label,box).onclick=async()=>{try{await op()}catch(e){hint.textContent=e.message}}
 }
 action('查看登录数量',async()=>hint.textContent='当前有效会话 '+(await accountCall('sessions')).active+' 个（含本机）')
 action('退出其他设备',async()=>{await accountCall('revoke');hint.textContent='已撤销其他设备的登录'})
 action('导出全部云端记录',async()=>download('账户实验备份.json',JSON.stringify(await accountCall('archive'))))
 const password=el('input','',box);password.type='password';password.placeholder='注销账户需填写当前密码';password.autocomplete='current-password'
 action('注销账户',async()=>{
 if(!password.value||!confirm('永久删除账户及全部云端实验？建议先下载备份。历史备份最长保留 7 天。'))return
 if(prompt('请输入完整邮箱确认注销')!==member.email)return
 await accountCall('close',{email:member.email,password:password.value})
 window.labPending=false;location.reload()
 })
}


const importAny=accept
accept=async files=>{
 if(showing==='analysis'&&files.length===1&&/\.(csv|xlsx)$/i.test(files[0].name)){
  const f=files[0]
  if(f.size>5000000)return say('分析表格上限为 5 MB')
  try{
   const text=/\.xlsx$/i.test(f.name)?await excel(f):await f.text()
   if($('pairs').value&&!confirm('替换当前实验的分析表？'))return
   $('pairs').value=text;$('pairs').dispatchEvent(new Event('input'))
   say('已载入 '+f.name+'。请删除表头、核对单位后拟合。')
  }catch(e){say(e.message)}
  return
 }
 if(files.filter(f=>f.type.startsWith('image/')).length>1)return say('一次请核对一张图片。')
 return importAny(files)
}
const prevEntry=route
route=function(q){
 if(showing==='analysis'&&q.includes('\n')&&/^[\s\d.eE,+，\t-]+$/.test(q)){
 $('pairs').value=q;$('pairs').dispatchEvent(new Event('input'));say('请核对单位后拟合。');return
 }
 if(showing==='analysis'&&/^(开始|确定|确认|执行)?(拟合|计算|绘图|分析)$/.test(q.trim())){
 $('analyzeLab').click();return
 }
 if(/重复测量|不确定度/.test(q)){openPanel('tools');$('uncert').open=true;$('uncert').scrollIntoView();return}
 return prevEntry(q)
}
add('tools','<details id=uncert><summary>重复测量 · 标准不确定度</summary><p>仅输入同一物理量、相同条件的独立重复测量值。所有输入须使用相同单位。</p><textarea id=repeatValues rows=3 placeholder="例如 10.01, 10.02, 9.99"></textarea><input type=number id=halfWidth step=any min=0 placeholder="仪器误差半宽"><button id=uncertRun>计算</button><p id=uncertOut></p></details>','afterbegin')
$('uncertRun').onclick=()=>{
 const nums=$('repeatValues').value.trim().split(/[\s，,]+/).map(Number),half=$('halfWidth').valueAsNumber
 if(nums.length<2||nums.some(x=>!Number.isFinite(x))||half<0)return $('uncertOut').textContent='需要至少两次有效测量，半宽不能为负。'
 const avg=nums.reduce((s,x)=>s+x,0)/nums.length
 const ua=Math.sqrt(nums.reduce((s,x)=>s+(x-avg)**2,0)/(nums.length*(nums.length-1)))
 const ub=half/Math.sqrt(3)
 $('uncertOut').textContent='平均值 '+fmt(avg)+' · A 类 uA = s/√n = '+fmt(ua)+(Number.isFinite(half)?' · 假设仪器误差均匀分布，B 类 uB = a/√3 = '+fmt(ub)+' · 两项独立时合成标准不确定度 '+fmt(Math.hypot(ua,ub)):' · 未提供仪器半宽，暂不合成')
}
for(const id of ['repeatValues','halfWidth'])$(id).oninput=()=>$('uncertOut').textContent=''
const visual=slots[0][1]
el('h3','文字大小',visual)
const sizeSelect=el('select','',visual)
for(const n of ['标准','大字','特大'])sizeSelect.add(new Option(n))
function applySize(){document.body.style.fontSize=['15px','17px','19px'][sizeSelect.selectedIndex]}
sizeSelect.onchange=()=>{applySize();localStorage.labFont=sizeSelect.selectedIndex}
if(['0','1','2'].includes(localStorage.labFont))sizeSelect.selectedIndex=Number(localStorage.labFont)
applySize()
el('h3','新实验绘图风格',visual)
const graphSelect=el('select','',visual)
themes.forEach(t=>graphSelect.add(new Option(t.title)))
graphSelect.onchange=()=>{localStorage.labGraph=graphSelect.selectedIndex;pick(graphSelect.selectedIndex);redraw()}
if(['0','1','2','3'].includes(localStorage.labGraph)){graphSelect.selectedIndex=Number(localStorage.labGraph);pick(graphSelect.selectedIndex)}
el('p','对话最多保存最近 60 条，随实验版本恢复。云端版本含对话、分析数据、指导书与报告。不要在对话里填写密钥。',privacy)
$('newChat').addEventListener('click',()=>{if(!hasStarted){$('pairs').value='';$('repeatValues').value='';$('uncertOut').textContent='';pick(graphSelect.selectedIndex)}})
$('plot').addEventListener('click',e=>{
 const tip=e.target.querySelector('title')?.textContent.match(/源行 (\d+)/)
 if(!tip)return
 const n=Number(tip[1]),editor=$('data')
 const lines=editor.value.split('\n'),pos=lines.slice(0,n-1).reduce((s,v)=>s+v.length+1,0)
 openPanel('data');editor.focus();editor.setSelectionRange(pos,pos+lines[n-1].length)
})


let platformSubmit=form.onsubmit
if(cloudAuth)accountReady.then(()=>{
 const engine=$('engine'),input=$('question'),originalSubmit=platformSubmit,change=engine.onchange
 engine.options[1].text='自备模型'
 engine.add(new Option(member?'平台 AI · Qwen':'平台 AI · 请登录','platform'))
 const note='平台 AI 使用本站服务器上的 Qwen2.5 0.5B，每个账号每天 20 次。发送当前问题和拟合摘要。多实验问答还会附上坐标名称及本次计算最近两轮平台问答节选，不发送附件或图片。回复可能有误，请以计算结果为准。'
 el('p',note,privacy)
 engine.onchange=()=>{
  if(engine.value!=='platform')return change()
  if(!member){engine.selectedIndex=0;change();$('userPanel').showModal();return}
  $('badge').textContent='平台 AI · 文本'
 }
 if(member&&localStorage.labPlatform==='yes'){engine.value='platform';engine.onchange()}
 engine.addEventListener('change',()=>{if(engine.value!=='platform')localStorage.removeItem('labPlatform')})
 let accepted=false
 platformSubmit=async e=>{
  e.preventDefault()
  if(abortModel)return
  const q=input.value.trim()
  if(engine.value!=='platform'||!q&&!photo)return originalSubmit(e)
  if(photo){openPanel('photo');say('平台模型仅支持文本。请先识别表格并移除图片，或切换自备视觉模型。');return}
  if(/^#.+\n/.test(q)||/\n\s*[-+.\d]+\s*[,，\t]\s*[-+.\d]+/.test(q)||/^(请|帮我)?(载入样例|体验样例|手动录入|编辑数据|确认计算|重新计算|提取要求|规划实验|分析指导书|核验报告|生成报告|生成草稿|绘图|画图|画出|导出|拟合曲线|比较异常点|分析数据|统计数据)/.test(q)){
   input.value='';return route(q)
  }
  if(q.length>500)return say('平台问答最多 500 字，请分段发送。')
  if(!accepted&&!confirm(note+'\n本页后续提问不再提示。继续发送吗？'))return
  accepted=true;localStorage.labPlatform='yes'
  const stamp=runId,thread=messages
  const study=selectedStudy
  const metrics=!study&&runId&&m?{R:m.R,b:m.b,n:m.p.length,q:m.q,rm:m.rm,zero:$('zero').checked}:null
  say(q,true);input.value=''
  const wait=previousSay('Qwen 正在思考…')
  const controller=abortModel=new AbortController()
  abortBtn.hidden=false;submit.disabled=true;engine.disabled=true;$('ask').disabled=true
  try{
   const context=study?[study.summary,'坐标 '+study.axes.join(' → ').slice(0,90),...study.turns].join('\n').replaceAll('<|','＜｜').slice(0,600):undefined
   const r=await accountCall('model',{question:q,metrics,study:context},AbortSignal.any([controller.signal,AbortSignal.timeout(52000)]))
   if(study!==selectedStudy)return
   if(!wait.isConnected||messages!==thread)return
   if(runId!==stamp)return say('实验已发生变化，已忽略旧回复。请重新提问。')
   if(study)study.turns=[...study.turns.slice(-1),'前问 '+q.slice(0,40)+' 前答 '+r.answer.slice(0,80)]
   const evidence=metrics?'计算结果 · '+metrics.n+' 组数据，R = '+fmt(metrics.R)+' Ω，b = '+fmt(metrics.b)+' V\n':''
   const formula=!study&&/斜率/.test(q)?'公式说明 · U = RI + b。横轴为电流 I，纵轴为电压 U，拟合直线的斜率 ΔU/ΔI 就是电阻，单位 V/A = Ω。\n':''
   say(r.tool?formula+r.answer+'\n\n公式查询 · 不扣次数':evidence+formula+'\n'+r.answer+'\n\nQwen 0.5B · '+(study?study.name:stamp?'运行 '+stamp.slice(0,8):'未附计算结果')+' · 今日剩余 '+r.remaining+' 次 · 仅供参考')
  }catch(err){
   if(wait.isConnected&&messages===thread){
    say(controller.signal.aborted?'已停止等待，服务器完成的请求仍会计次。':err.name==='TypeError'||err.name==='TimeoutError'?'连接中断或超时，请重试。':err.message)
    if(!input.value)input.value=q
   }
  }finally{
   wait.remove();abortBtn.hidden=true;abortModel=null;submit.disabled=false;engine.disabled=false;$('ask').disabled=false
   $('data').dispatchEvent(new Event('labready'))
  }
 }
})

