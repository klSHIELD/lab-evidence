function reportNumber(raw){
 const match=raw.match(/^([+−-]?(?:\d+\.?\d*|\.\d+))(?:(?:[eE]|\s*[×xX*]\s*10\s*\^\s*)([+−-]?\d+)|\s*[×xX*]\s*10([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))?$/)
 if(!match)return null
 const mantissa=match[1].replace('−','-')
 const power=Number((match[2]||match[3]||'0').replace('−','-').replace(/[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>'-+0123456789'['⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)]))
 const digits=(mantissa.split('.')[1]||'').length
 const value=Number(mantissa+'e'+power)
 if(!Number.isFinite(value)||Math.abs(power)>308||power-digits< -307||!Number.isFinite(+mantissa))return null
 return {value,power,digits,tolerance:.5*10**(power-digits)}
}
function reportUnitFactor(unit,target){
 const normalized=unit.replace('/s^2','/s²').replace('/s2','/s²').replace(/^(cm|m)·s⁻²$/,'$1/s²').replace(/^N·(cm|m)⁻¹$/,'N/$1')
 return normalized===target?1:({'cm/s²:m/s²':.01,'ms:s':.001,'min:s':60,'N/cm:N/m':100})[normalized+':'+target]
}
function reviewInterval(text,key,expected,target,formula){
 text=text.slice(0,512)
 const number='[+−-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+−-]?\\d+|\\s*[×x*]\\s*10(?:\\s*\\^\\s*[+−-]?\\d+|[⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))?'
 const unit='[a-zA-Zμ·/^⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺\\d%]*'
 const grouped=text.startsWith('(')||text.startsWith('（')
 const match=grouped
  ?text.match(new RegExp('^[（(]\\s*('+number+')\\s*±\\s*('+number+')\\s*[）)]\\s*([×x*]\\s*10(?:\\s*\\^\\s*[+−-]?\\d+|[⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))?\\s*('+unit+')','i'))
  :text.match(new RegExp('^('+number+')\\s*('+unit+')\\s*±\\s*('+number+')\\s*('+unit+')','i'))
 const unknown='暂时无法判断 · 复合表达式请人工复核'
 if(!match||match[0].length>=512)return {result:unknown}
 const quote=match[0].trimEnd()
 if(!/^(?:$|[，。；;,、)）\r]|[ \t]+[\u4e00-\u9fff])/.test(text.slice(quote.length).trimEnd())||/^[,，]\d/.test(text.slice(quote.length)))return {quote,result:unknown}
 if(!Number.isFinite(expected)||key==='样本量')return {quote,result:'暂时无法判断 · 本指标不支持区间核验'}
 const center=reportNumber(match[1]),spread=reportNumber(match[grouped?2:3])
 const multiplier=grouped&&match[3]?reportNumber('1'+match[3])?.value:1
 const displayedUnit=match[4]||''
 const u=grouped?displayedUnit:match[2]||displayedUnit
 if(target&&(!u||!displayedUnit))return {quote,result:'依据不足 · 请注明中心值与不确定度的单位'}
 const factor=reportUnitFactor(u,target),scale=reportUnitFactor(displayedUnit,target)
 if(!center||!spread||!multiplier||!factor||!scale||spread.value<0)return {quote,result:'暂时无法判断 · 请核对单位、指数和非负的不确定度'}
 const v=center.value*multiplier*factor,h=spread.value*multiplier*scale
 const low=v-h,high=v+h,tolerance=center.tolerance*multiplier*factor
 if(![v,h,low,high,tolerance].every(Number.isFinite)||!tolerance||spread.value&&h===0)return {quote,result:unknown}
 const epsilon=Number.EPSILON*Math.max(Math.abs(expected),Math.abs(v))*8
 const consistent=Math.abs(v-expected)<=tolerance+epsilon
 const inside=expected>=low-epsilon&&expected<=high+epsilon
 const result=(consistent?'需要人工复核 · 中心值按末位精度吻合':'数值不符 · 中心值与复算值不符')+'。'+formula+' = '+fmt(expected)+' '+target+'，复算值'+(inside?'位于':'不在')+'报告区间 ['+fmt(low)+', '+fmt(high)+'] '+target+' 内。仅核对数值范围，未验证 ± 项来源、覆盖因子或置信水平。'
 return {quote,result}
}
function correctedNumber(value,raw,key){
 if(!Number.isFinite(value))return null
 if(key==='样本量')return String(value)
 if(/[×xX*]/.test(raw)){
  const parsed=reportNumber(raw)
  if(!parsed||parsed.digits>12)return null
  const [base,exp]=value.toExponential(Math.max(3,parsed.digits)).split('e')
  const joiner=raw.match(/\s*[×xX*]\s*10/)[0]
  const suffix=raw.includes('^')?'^'+Number(exp):String(Number(exp)).replace(/[-\d]/g,c=>'⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)])
  return base+joiner+suffix
 }
 const digits=(raw.split(/[eE]/)[0].split('.')[1]||'').length
 if(digits>12)return null
 if(/[eE]/.test(raw))return value.toExponential(Math.max(digits,3))
 const candidate=value.toFixed(digits)
 if(value!==0&&Math.abs(+candidate-value)>Math.abs(value)*0.001)return String(+value.toPrecision(6))
 return candidate
}
function reviseText(body,edits){
 let end=body.length
 for(const e of edits.slice().sort((a,b)=>b.offset-a.offset)){
  if(e.offset<0||e.offset+e.old.length>end||body.slice(e.offset,e.offset+e.old.length)!==e.old)throw Error('报告位置已变化，请重新核验')
  body=body.slice(0,e.offset)+e.value+body.slice(e.offset+e.old.length)
  end=e.offset
 }
 return body
}
function revisionPanel(parent,study,title,body,guide,edits,file){
 const box=el('div','',parent);box.className='revisionBox'
 el('strong','逐项修订 · '+edits.length+' 条候选',box)
 el('small','仅更改选中的数字，保留原单位。请确认它们对应本次实验。PDF 仅导出提取文字。',box)
 const choices=edits.map(edit=>{
  const label=el('label','',box)
  const control=el('input','',label);control.type='checkbox'
  el('span','第 '+edit.line+' 行 · '+edit.key+'　'+edit.old+' → '+edit.value+' '+edit.unit,label)
  el('small',edit.context+'\n'+edit.reason,label)
  return control
 })
 const actions=el('div','',box)
 const preview=el('button','预览并复核',actions)
 const exportText=el('button','下载修订副本',actions)
 const exportTrace=el('button','下载修订记录',actions)
 const docx=file&&/\.docx$/i.test(file.name)?el('button','导出修订 Word',actions):null
 const status=el('p','',box);status.setAttribute('role','status')
 const pane=el('details','',box)
 el('summary','展开修订后全文及核验结果',pane)
 const output=el('pre','',pane)
 let result=null
 const clear=()=>{
  result=null;output.textContent='';pane.hidden=true
  const count=choices.filter(c=>c.checked).length
  preview.disabled=!count
  status.textContent='已选择 '+count+' 条 · 原稿保留'
  exportText.disabled=exportTrace.disabled=true
  if(docx)docx.disabled=true
 }
 choices.forEach(c=>c.onchange=clear);clear()
 preview.onclick=()=>{
  const chosen=edits.filter((_,j)=>choices[j].checked)
  if(!chosen.length)return
  const revised=reviseText(body,chosen)
  const check=auditStudy(study,'修订副本 · '+title,revised,true,guide)
  const trace=['原文件 · '+title,'复算数据 · '+study.name,...chosen.map(e=>'第 '+e.line+' 行 '+e.key+' · '+e.old+' → '+e.value+' '+e.unit+'\n'+e.reason),check].join('\n\n')
  result={revised,trace,chosen}
  if(docx)docx.disabled=false
  output.textContent=revised+'\n\n'+trace
  pane.hidden=false;pane.open=true
  status.textContent='已按原核验时的数据复算 · 仍有 '+(check.match(/\n数值不符/g)||[]).length+' 项数值不符。请另查单位及证据提醒。'
  exportText.disabled=exportTrace.disabled=false
  return result
 }
 exportText.onclick=()=>{if(result)download('实验报告-修订副本.'+(/\.md$/i.test(title)||title==='当前草稿'?'md':'txt'),result.revised)}
 exportTrace.onclick=()=>{if(result)download('修订与复核记录.txt',result.trace)}
 if(docx)docx.onclick=async()=>{
  const saved=result
  if(!saved)return
  docx.disabled=true
  try{
   const bytes=await reviseWord(file,body,saved.chosen)
   if(saved!==result||!box.isConnected)return
   download('实验报告-修订副本.docx',bytes)
   status.textContent='Word 正文复读一致，请用 Word 检查分页和格式。原稿未更改。'
  }catch(e){if(saved===result)status.textContent='未生成 Word · '+e.message+'。仍可下载文字副本。'}
  finally{if(saved===result)docx.disabled=false}
 }
 return box
}
el('style',`
.revisionBox{margin-top:16px;padding:14px;border:1px solid var(--edge);border-radius:12px;white-space:normal}
.revisionBox label{display:block;padding:10px 0;border-bottom:1px solid var(--edge);cursor:pointer}
.revisionBox small{display:block;white-space:pre-wrap;color:var(--muted);line-height:1.6}
.revisionBox input[type=checkbox]{width:16px;height:16px;margin-right:8px;vertical-align:middle}
.revisionBox pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:320px;overflow:auto}
.revisionBox button:disabled{opacity:.5}
`,document.head)
const priorRevisionSubmit=form.onsubmit
form.onsubmit=e=>{
 const q=$('question').value.trim()
 if(!/^(?:帮我|请)?(?:修订报告|修改报告数值|查看修改建议|修正报告数值)[。！!]?$/.test(q))return priorRevisionSubmit(e)
 e.preventDefault();say(q,true);$('question').value=''
 if(selectedStudy?.job.audit?.isConnected)return selectedStudy.job.audit.onclick()
 const candidates=activeJobs.filter(j=>j.audit?.isConnected&&!j.audit.disabled)
 if(candidates.length===1)return candidates[0].audit.onclick()
 say('请先选中要核验的数据表，点击「绘图并核验」，再逐条选择改动。')
}

async function wordSource(file){
 const parts=await unpackLab(file,true)
 const main=parts.filter(f=>f.name==='word/document.xml')
 if(main.length!==1||main[0].size>5000000)throw Error('正文缺失、重复或超过 5 MB')
 const source=await main[0].text()
 if(/<!DOCTYPE/i.test(source))throw Error('不支持带文档类型声明的正文')
 const doc=new DOMParser().parseFromString(source,'application/xml')
 if(doc.querySelector('parsererror')||doc.documentElement.localName!=='document')throw Error('Word 正文无法解析')
 const ns=doc.documentElement.namespaceURI
 const spans=[],chunks=[]
 let offset=0,paragraphs=0
 function add(s){chunks.push(s);offset+=s.length}
 for(const p of doc.getElementsByTagNameNS(ns,'p')){
  if(paragraphs++)add('\n')
  const locked=['fldChar','fldSimple','instrText','ins','del'].some(k=>p.getElementsByTagNameNS(ns,k).length)
  for(const node of p.getElementsByTagNameNS(ns,'*')){
   if(!['t','br','tab','cr'].includes(node.localName))continue
   let ancestor=node.parentNode,protectedText=locked
   while(ancestor&&ancestor!==p){
    if(ancestor.localName==='p')break
    if(['hyperlink','sdt','moveFrom','moveTo'].includes(ancestor.localName))protectedText=true
    ancestor=ancestor.parentNode
   }
   if(ancestor!==p)continue
   if(node.localName!=='t'){add(node.localName==='tab'?'\t':'\n');continue}
   const run=node.parentNode
   const vertical=run.localName==='r'&&[...run.children].find(c=>c.localName==='rPr')?.getElementsByTagNameNS(ns,'vertAlign')[0]
   const superscript=vertical?.getAttributeNS(ns,'val')==='superscript'
   const value=superscript?node.textContent.replace(/[+−\d-]/g,c=>'⁺⁻⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['+−-0123456789'.indexOf(c)]):node.textContent
   if(superscript)protectedText=true
   if(value)spans.push({node,start:offset,end:offset+value.length,protectedText})
   add(value)
  }
 }
 return {doc,parts,spans,text:chunks.join('')}
}
async function reviseWord(file,body,edits){
 const expected=reviseText(body,edits)
 const {doc,parts,spans,text}=await wordSource(file)
 if(text!==body)throw Error('当前文件与核验文本不一致')
 const output=Object.create(null)
 for(const part of parts){
  if(/vbaProject|embeddings|activex|_xmlsignatures|^(__proto__|constructor|prototype)$/i.test(part.name)||Object.hasOwn(output,part.name))throw Error('不支持含宏、嵌入对象、数字签名或重复部件的文档')
  output[part.name]=new Uint8Array(await part.arrayBuffer())
 }
 for(const e of edits.slice().sort((a,b)=>b.offset-a.offset)){
  const end=e.offset+e.old.length
  const affected=spans.filter(s=>s.start<end&&s.end>e.offset)
  if(!affected.length||affected.some(s=>s.protectedText))throw Error('选中数字涉及格式上标、域、链接或修订内容，请手动核对或导出文字副本')
  let used=0
  affected.forEach((s,i)=>{
   const value=s.node.textContent
   const a=Math.max(0,e.offset-s.start),b=Math.min(s.end,end)-s.start
   const next=i===affected.length-1?e.value.length:Math.min(used+b-a,e.value.length)
   s.node.textContent=value.slice(0,a)+e.value.slice(used,next)+value.slice(b)
   used=next
   if(/^\s|\s$/.test(s.node.textContent))s.node.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve')
  })
 }
 const z=await scriptLoad('index.js','fflate')
 output['word/document.xml']=z.strToU8(new XMLSerializer().serializeToString(doc))
 const bytes=z.zipSync(output,{level:1})
 const checked=await wordSource(new File([bytes],'review.docx'))
 if(checked.text!==expected)throw Error('导出后复核不一致')
 return bytes
}
