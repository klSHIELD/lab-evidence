// Recipes contain column labels and controls only. Measurements never enter a recipe.
let sessionRecipe=null
function captureRecipe(j){
 if(!j.header||!j.mode)throw Error('请选择带表头的多列表格。')
 const c=j.compare
 const recipe={format:'lab-recipe-1',mode:j.mode.value,x:j.cols[j.x.selectedIndex],y:j.cols[j.y.selectedIndex],style:styleIds.map(id=>readDeskField($(id)))}
 if(j.mode.value==='通用数据')recipe.fitType=j.method.value
 if(j.mode.value==='幅频响应')recipe.input=j.cols[j.out.querySelector('select')?.selectedIndex]
 if(j.useMean){
  if(j.meanPending||!j.comparison?.repeatCsv)throw Error('请先确认重复读数列')
  recipe.useMean=true;recipe.weighting=j.weighting.value
 }
 if(j.comparison){
  recipe.method=c.method.selectedIndex
  recipe.variables=c.checks.flatMap((b,i)=>b.checked&&!b.parentNode.hidden?[j.cols[i]]:[])
  if(recipe.method>=3)recipe.target=j.cols[c.target.selectedIndex]
 }
 mapRecipe(recipe,j)
 return recipe
}
function mapRecipe(r,j){
 if(!j.header||!j.mode)throw Error('新表需要有明确列名，不能按位置猜测。')
 if(!r||r.format!=='lab-recipe-1'||!Array.isArray(r.style)||r.style.length!==styleIds.length||!r.style.every(v=>typeof v==='boolean'||typeof v==='string'&&v.length<100)||![...j.mode.options].some(o=>o.value===r.mode))throw Error('模板格式或实验方法不支持。')
 if(r.fitType!==undefined&&!fitChoices.includes(r.fitType))throw Error('模板拟合方法无效')
 const col=key=>{
  if(typeof key!=='string'||!key.trim())throw Error('请先选好所有变量。')
  const matches=j.cols.flatMap((s,i)=>s.trim()===key.trim()?[i]:[])
  if(matches.length!==1)throw Error('列「'+key+'」'+(matches.length?'重名':'缺失或单位不同')+'，未应用模板。')
  return matches[0]
 }
 const x=col(r.x),y=col(r.y)
 if(x===y)throw Error('横纵轴不能使用同一列。')
 const input=r.mode==='幅频响应'?col(r.input):null
 if(input===x||input===y)throw Error('输入幅值必须为独立列。')
 let indices=[]
 if(r.method!==undefined){
  if(![0,1,2,3,4,5,6].includes(r.method)||!Array.isArray(r.variables)||r.variables.length>12||r.variables.length<2)throw Error('统计方法参数无效。')
  indices=r.variables.map(col)
  if(r.method>=3)indices.unshift(col(r.target))
  if(r.method===1&&indices[0]>indices[1])throw Error('配对列顺序相反，会改变差值方向，请先调整表格列序。')
  compareColumns(j,indices,r.method)
 }
 if(r.useMean&&(!(r.method>=4)||r.mode!=='通用数据'||indices[0]!==x))throw Error('均值拟合模板缺少横轴或重复列')
 return {x,y,input,indices}
}
function applyRecipe(r,j){
 const {x,y,input,indices}=mapRecipe(r,j)
 if(deskGroups.some(g=>g.run.disabled))throw Error('请先等待批量处理结束。')
 const group=deskGroups.find(g=>g.jobs.includes(j))
 if(!group||!j.card.isConnected)throw Error('工作区已切换，请重新选择表格。')
 if(j.useMean)j.setMean(false)
 j.x.selectedIndex=x;j.y.selectedIndex=y;j.method.value=r.fitType||'线性';j.mode.value=r.mode;j.mode.onchange()
 styleIds.forEach((id,i)=>applyDeskField($(id),r.style[i]))
 const c=j.compare
 c.reset()
 if(indices.length){
  c.method.selectedIndex=r.method
  if(r.method>=3)c.target.selectedIndex=indices[0]
  c.checks.forEach((b,k)=>b.checked=indices.includes(k))
  c.run.onclick();c.box.open=true
  if(r.useMean){applyDeskField(j.weighting,r.weighting);j.setMean(true)}
 }
 group.run.resultBytes=null
 if(group.archive)group.archive.result=null
 group.run.parentNode.querySelector('button[data-zip]')?.remove()
 group.run.batchStatus.textContent='模板已应用，请重新生成结果包。'
 if(group.persist)$('data').dispatchEvent(new Event('labready'))
 if(input!=null){
  const s=j.out.querySelector('select')
  if(s){s.selectedIndex=input;s.onchange()}
 }
 refreshDesk()
 if(j.spectrum)return j.spectrum.summary
 if(j.run&&j.out.contains(j.audit)&&!j.audit.disabled)return j.run().study.summary
 return '已更新列映射，请核对原表提示。'+j.out.textContent.slice(0,150)
}
function recipeDialog(j){
 const d=el('dialog','',document.body);d.className='cleanDialog'
 const header=el('div','',d)
 el('strong','复用分析方法',header)
 el('button','关闭',header).onclick=()=>d.close()
 d.onclose=()=>d.remove()
 el('p','当前表 · '+j.name,d)
 el('small','只保存列名、单位、实验模式、已计算的多列统计方法和绘图设置。不保存原始读数、样品参数或附件。',d)
 const actions=el('div','',d)
 const remember=el('button','记住本表设置',actions)
 const save=el('button','下载模板',actions)
 const load=el('button','打开模板',actions)
 const file=el('input','',d);file.type='file';file.accept='.labrecipe';file.hidden=true
 const status=el('p','',d);status.setAttribute('role','status')
 const apply=el('button','确认套用并重新计算',d)
 let recipe=sessionRecipe
 function preview(){
  apply.disabled=true
  if(!recipe){status.textContent='先在完成分析的表格上记住设置，或选择本地模板。';return}
  try{
   const map=mapRecipe(recipe,j)
   status.textContent=recipe.mode+' · X → 第 '+(map.x+1)+' 列 '+recipe.x+'，Y → 第 '+(map.y+1)+' 列 '+recipe.y+(map.input!=null?'，输入 '+recipe.input:'')+(map.indices.length?'\n'+comparisonModes[recipe.method]+' · '+map.indices.map(k=>j.cols[k]).join('、'):'')+'\n将替换本表选列与统计配置、重置样品输入，并更新本页绘图样式。原始读数保持不变。'
   apply.disabled=false
  }catch(e){status.textContent=e.message}
 }
 remember.onclick=()=>{try{sessionRecipe=recipe=captureRecipe(j);preview();status.textContent='已在本页记住，可打开另一张表的「复用方法」。\n'+status.textContent}catch(e){status.textContent=e.message}}
 save.onclick=()=>{try{download('实验方法.labrecipe',JSON.stringify(captureRecipe(j),null,2))}catch(e){status.textContent=e.message}}
 load.onclick=()=>file.click()
 file.onchange=async()=>{
  try{
   if(!file.files[0]||file.files[0].size>32000)throw Error('请选择 32 KB 以内的实验方法模板。')
   recipe=JSON.parse(await file.files[0].text());preview()
  }catch(e){apply.disabled=true;status.textContent=e.message}
  finally{file.value=''}
 }
 apply.onclick=()=>{try{const result=applyRecipe(recipe,j);sessionRecipe=recipe;d.close();say(j.name+' · 已复用方法\n'+result+(j.comparison?'\n'+j.comparison.text:''))}catch(e){status.textContent=e.message}}
 preview();d.showModal()
}
const restoreRecipe=restore
restore=function(s){sessionRecipe=null;return restoreRecipe(s)}
const priorRecipeSubmit=form.onsubmit
form.onsubmit=e=>{
 if(!/^(复用方法|复用分析方法|保存实验模板|套用模板)$/.test($('question').value.trim()))return priorRecipeSubmit(e)
 e.preventDefault();$('question').value=''
 const job=selectedStudy?.job||(activeJobs.length===1?activeJobs[0]:null)
 if(job?.mode)return recipeDialog(job)
 deskOpen.click();say('在目标数据表下点击「复用方法」。')
}
