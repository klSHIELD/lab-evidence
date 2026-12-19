function instrumentRows(text,separator){
 const lines=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n')
 if(lines.length>30000)throw Error('文本超过 30000 个物理行，请拆分')
 let end=0
 function parse(line,sep,index,strict){
  if(sep==='space')return line.trim().split(/\s+/)
  const row=[]
  let field='',quoted=false,closed=false
  for(let i=0;i<line.length||quoted&&strict;i++){
   if(i===line.length){
    if(end+1>=lines.length)throw Error('文本第 '+(index+1)+' 行开始的字段引号未闭合，请检查引号和分隔符')
    field+='\n';line=lines[++end];i=-1;continue
   }
   const c=line[i]
   if(quoted){
    if(c!=='"')field+=c
    else if(line[i+1]==='"'){field+='"';i++}
    else{quoted=false;closed=true}
   }else if(c===sep){
    row.push(field.trim());field='';closed=false
    if(row.length>100&&strict)throw Error('列数超过 100 列')
   }else if(c==='"'&&!field.trim()&&!closed){quoted=true;field=''}
   else if(closed&&c.trim()&&strict)throw Error('第 '+(index+1)+' 行引号后存在意外字符')
   else field+=c
  }
  row.push(field.trim())
  return row
 }
 if(!separator){
  const sample=lines.slice(0,120).filter(v=>v.trim())
  let best=0
  separator='\t'
  for(const sep of ['\t',';',',','，','|','space']){
   const widths=new Map()
   for(const [idx,line] of sample.entries()){
    const row=parse(line,sep,idx,false)
    if(row.length<2||row.length>100)continue
    const valid=row.filter(v=>v!==''&&(Number.isFinite(Number(v))||sep!==','&&/^[-+]?\d+,\d+$/.test(v))).length
    const score=(widths.get(row.length)||0)+(valid>=2?4:1)
    widths.set(row.length,score)
    if(score>best&&(sep!=='space'||valid>=2&&score>=4)){separator=sep;best=score}
   }
  }
 }
 const matrix=[],ranges=[]
 for(let i=0;i<lines.length;i=end+1){
  if(matrix.length>=5100)throw Error('请拆分为每表最多 5000 条读数和 100 行说明')
  end=i
  matrix.push(parse(lines[i],separator,i,true))
  ranges.push([i+1,end+1])
 }
 return {matrix,separator,ranges:matrix.length===lines.length?undefined:ranges}
}
function showLineRanges(job){
 const ranges=job.layout?.ranges
 if(!ranges)return
 const box=el('details','',job.card)
 el('summary','含跨行字段 · 源行按表格记录计数，查看原文件行号',box)
 const preview=el('pre','',box)
 preview.style.cssText='max-height:210px;overflow:auto'
 preview.textContent=ranges.map(([a,b],i)=>'源行 '+(job.start+i)+' → 文本行 '+a+(a===b?'':'–'+b)).join('\n')
}
function guessLayout(matrix){
 const numeric=v=>v!==''&&(Number.isFinite(Number(v))||/^[-+]?\d+,\d+$/.test(v))
 const first=matrix.slice(0,101).findIndex(row=>row.filter(numeric).length>=Math.min(2,row.length))
 const width=matrix[Math.max(0,first)].length
 const previous=matrix[first-1]||[]
 const units=first>=2&&previous.length===width&&previous.some(v=>v)&&previous.every(v=>!v||/^[（(\[]?(?:[μµmckMGnu]?(?:A|V|Ω|s|m|g|Hz|N|W|F|H|L|Pa)|℃|°C|%|mg\/L|m\/s²|无量纲|1)[）)\]]?$/.test(v))
 const depth=first===0?0:units?2:1
 const skip=Math.max(0,first-depth)
 const review=first>1||first===0&&matrix[0].some(v=>!numeric(v))||matrix[0].some(v=>!v)||matrix[0].length!==width
 return {skip,depth,review}
}
function shapeInstrument(matrix,skip,depth,decimal){
 if(!Number.isInteger(skip)||skip<0||skip>100||![0,1,2].includes(depth)||skip+depth>=matrix.length)throw Error('请确认表头位置，至少保留一条读数')
 const data=matrix.slice(skip+depth).map(row=>row.map(v=>decimal&&/^[-+]?\d+,\d+(?:e[-+]?\d+)?$/i.test(v)?v.replace(',','.'):v))
 if(!depth)return data
 const head=matrix[skip].slice()
 if(depth===2){
  const sub=matrix[skip+1]
  let last=''
  for(let k=0;k<Math.max(head.length,sub.length);k++){
   if(head[k])last=head[k]
   const child=sub[k]||''
   head[k]=[last,child].filter(Boolean).join(' ')
  }
 }
 return [head,...data]
}
async function importInstrument(name,source,reports,jobs,first=1){
 const raw=typeof source==='string'
 let parsed=raw?instrumentRows(source):{matrix:source}
 const layout=guessLayout(parsed.matrix)
 const comma=parsed.separator!==','&&parsed.matrix.slice(0,120).some(r=>r.some(v=>/^[-+]?\d+,\d+$/.test(v)))
 if(!layout.review&&!comma&&!/^sep=/i.test(parsed.matrix[0][0])){
  studyTable(name,parsed.matrix,reports,jobs,first)
  const job=jobs.at(-1)
  if(parsed.ranges){
   job.layout={separator:parsed.separator,skip:0,headerRows:Number(job.header),decimalComma:false,ranges:parsed.ranges.slice(Number(job.header))}
   showLineRanges(job)
  }
  return
 }
 return new Promise(resolve=>{
  const dialog=el('dialog','',document.body);dialog.className='cleanDialog'
  const headline=el('strong','确认导入 · '+name,dialog)
  headline.style.overflowWrap='anywhere'
  const separator=el('select','',el('label','分隔符',dialog))
  for(const [code,title] of [['\t','制表符'],[',','逗号'],[';','分号'],['，','中文逗号'],['|','竖线'],['space','空格']])separator.add(new Option(title,code))
  separator.value=parsed.separator||'';separator.parentNode.hidden=!raw
  const skip=el('input','',el('label','跳过开头说明行数',dialog));skip.type='number';skip.min=0;skip.max=100;skip.value=layout.skip
  const depth=el('select','',el('label','表头行数',dialog))
  ;['无表头','一行','两行合并（上行空格沿用左侧组名）'].forEach((v,i)=>depth.add(new Option(v,i)))
  depth.value=layout.depth
  const decimal=el('input','',el('label','将数字中的逗号作为小数点',dialog))
  decimal.type='checkbox';decimal.style.width='auto'
  const preview=el('pre','',dialog);preview.style.maxHeight='240px';preview.style.overflow='auto'
  const reason=el('p','',dialog)
  const ok=el('button','确认导入',dialog)
  el('button','跳过此表',dialog).onclick=()=>dialog.close()
  let rows
  function update(){
   try{
    if(raw&&separator.value!==parsed.separator)parsed=instrumentRows(source,separator.value)
    rows=shapeInstrument(parsed.matrix,skip.valueAsNumber,+depth.value,decimal.checked)
    const begin=first+skip.valueAsNumber+Number(depth.value)
    const header=+depth.value?rows[0]:null
    preview.textContent=['原表前 6 行',...parsed.matrix.slice(0,6).map((r,j)=>(first+j)+' │ '+r.join(' │ ').slice(0,250)),'','导入预览',header?header.join(' │ '):'无表头',...rows.slice(header?1:0).slice(0,4).map((r,j)=>(begin+j)+' │ '+r.join(' │ ').slice(0,250))].join('\n')
    reason.textContent='第一条读数来自源行 '+begin+'，共 '+(rows.length-Number(!!header))+' 条。请核对列名和单位。'
    if(parsed.ranges)reason.textContent+=' 含跨行字段，行号按表格记录计数。'
    ok.disabled=false
   }catch(e){ok.disabled=true;reason.textContent=e.message}
  }
  dialog.oninput=update
  ok.onclick=()=>{
   update();if(ok.disabled)return
   try{
    studyTable(name,rows,reports,jobs,first+skip.valueAsNumber+Math.max(0,+depth.value-1),!!+depth.value)
    jobs.at(-1).layout={separator:parsed.separator||'xlsx',skip:skip.valueAsNumber,headerRows:+depth.value,decimalComma:decimal.checked}
    if(parsed.ranges){
     jobs.at(-1).layout.ranges=parsed.ranges.slice(skip.valueAsNumber+Number(depth.value))
     showLineRanges(jobs.at(-1))
    }
    dialog.close()
   }catch(e){reason.textContent=e.message}
  }
  dialog.onclose=()=>{dialog.remove();resolve()}
  update();dialog.showModal()
 })
}
