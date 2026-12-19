function auditWorkbook(z,records){
 return makeWorkbook(z,add=>addReviewSheets(add,records))
}
function addReviewSheets(add,records){
 const status=[['编号','数据表','报告','核验状态','冲突','待补','人工复核','数值吻合','要求定位']]
 const detail=[['编号','数据表','报告','分类','提取文本行号','原文摘录（最多 180 字）','核验结果及建议']]
 const basis=[['编号','来源及计算依据']]
 for(const {id,name,title,state,review} of records){
  const counts=auditGroups.map(([key])=>review?review.findings.filter(f=>f.group===key).length:'')
  status.push([id,name,title,review?(review.findings.length?'已核验可识别项':'未识别到条目'):state,...counts])
  if(!review)continue
  const lines=review.body.split(/\r?\n/)
  for(const [key,label] of auditGroups)for(const f of review.findings){
   if(f.group!==key)continue
   const quote=f.line?(lines[f.line-1]||''):''
   const excerpt=quote.length>180?quote.slice(0,179)+'…':quote
   const full=f.text.replace(/[\r\n\t]+/g,' · ')
   const ref='清单第 '+(detail.length+1)+' 行'
   const summary=full.length<=240?full:full.slice(0,216)+'…（全文见核验依据 · '+ref+'）'
   detail.push([id,name,title,label,f.line||'',excerpt.replace(/\t/g,' '),summary])
   if(full.length>240)for(const part of full.match(/[\s\S]{1,180}/gu))basis.push([id,ref+' · '+part])
  }
  for(const part of review.basis)for(const line of part.replace(/[\r\n\t]+/g,' · ').match(/[\s\S]{1,180}/gu)||[])basis.push([id,line])
 }
 add('核验概览',status,44)
 if(detail.length>1)add('核验清单',detail,88)
 if(basis.length>1)add('核验依据',basis,76)
}
function makeWorkbook(z,build){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 const pkg='http://schemas.openxmlformats.org/package/2006/'
 const xml=s=>z.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+s)
 const esc=v=>String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
 const column=k=>k<26?String.fromCharCode(65+k):column(Math.floor(k/26)-1)+column(k%26)
 const payload={},sheets=[]
 function add(name,rows,height){
  const width=Math.max(...rows.map(r=>r.length))
  const cols=Array.from({length:width},(_,k)=>{
   const size=Math.min(75,Math.max(14,...rows.slice(0,60).map(row=>String(row[k]??'').replace(/[^\x00-\x7f]/g,'aa').length+3)))
   return '<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+size+'" customWidth="1"/>'
  }).join('')
  const data=rows.map((row,i)=>{
   const values=row.map((v,k)=>{
    const coord=column(k)+(i+1)
    if(typeof v==='number'&&Number.isFinite(v))return '<c r="'+coord+'"><v>'+v+'</v></c>'
    if(String(v).length>32767)throw Error('单元格超出 Excel 文本长度')
    return '<c r="'+coord+'" s="'+(i?2:1)+'" t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>'
   }).join('')
   return '<row r="'+(i+1)+'" ht="'+(!i?26:height||(width===1?56:20))+'" customHeight="1">'+values+'</row>'
  }).join('')
  const range='A1:'+column(width-1)+rows.length
  const bytes=xml('<worksheet xmlns="'+ns+'"><dimension ref="'+range+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+data+'</sheetData>'+(width>1?'<autoFilter ref="'+range+'"/>':'')+'</worksheet>')
  if(bytes.length>8000000)throw Error('工作表超出 8 MB')
  sheets.push(name);payload['xl/worksheets/sheet'+sheets.length+'.xml']=bytes
 }
 build(add)
 const links=items=>xml('<Relationships xmlns="'+pkg+'relationships">'+items.map(([type,path],k)=>'<Relationship Id="rId'+(k+1)+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>').join('')+'</Relationships>')
 payload['_rels/.rels']=links([['officeDocument','xl/workbook.xml']])
 payload['xl/_rels/workbook.xml.rels']=links([...sheets.map((_,k)=>['worksheet','worksheets/sheet'+(k+1)+'.xml']),['styles','styles.xml']])
 payload['xl/workbook.xml']=xml('<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets>'+sheets.map((name,k)=>'<sheet name="'+name+'" sheetId="'+(k+1)+'" r:id="rId'+(k+1)+'"/>').join('')+'</sheets></workbook>')
 payload['xl/styles.xml']=xml('<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF25465A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')
 const content=(path,kind)=>'<Override PartName="/xl/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+kind+'+xml"/>'
 payload['[Content_Types].xml']=xml('<Types xmlns="'+pkg+'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+content('workbook.xml','sheet.main')+content('styles.xml','styles')+sheets.map((_,i)=>content('worksheets/sheet'+(i+1)+'.xml','worksheet')).join('')+'</Types>')
 return z.zipSync(payload,{level:1})
}

function resultWorkbook(z,job,files,dir,record){
 const get=name=>files[dir+name]?z.strFromU8(files[dir+name]).replace(/^\uFEFF/,''):''
 const lines=text=>text.split(/\r?\n/).filter(Boolean).flatMap(s=>s.match(/[\s\S]{1,180}/gu).map(t=>[t]))
 return makeWorkbook(z,add=>{
 if(job.rows.length*(job.cols.length+1)>85000)throw Error('表格超过 85000 个单元格，请拆分导出')
 const original=job.rows.map(r=>r.slice())
 for(const e of job.edits.slice().reverse())original[e.line-job.start][e.column-1]=e.from
 const header=['源行',...job.cols]
 const lineMap=job.layout?.ranges
 add('实验摘要',[['实验有据 · 分析记录'],...lines(job.name),['原始读数为导入解析后、手动修改前的文本。工作数据包含已确认的修正。拟合明细使用换算后的单位。'],...lines(get('summary.txt')||'未生成拟合摘要，请查看统计记录和批次说明。')])
 add('原始读数',[header,...original.map((r,k)=>[job.start+k,...r])])
 if(lineMap)add('源行对照',[['源行','文本起始行','文本结束行'],...lineMap.map((r,i)=>[job.start+i,...r])])
 add('工作数据',[header,...job.rows.map((r,k)=>[job.start+k,...r.map(v=>/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(v)&&Number.isFinite(+v)?+v:v)])])
 if(job.edits.length)add('修改记录',[['源行','源列','原值','修正值','依据','时间'],...job.edits.map(e=>[e.line,e.column,e.from,e.to,e.reason,e.time])])
 for(const [file,title] of [['points.csv','拟合明细'],['gain.csv','幅频响应'],['regression.csv','多元回归'],['repeats.csv','重复测量'],['weights.csv','拟合权重']]){
  const csv=get(file)
  if(csv)add(title,csv.trim().split(/\r?\n/).map((line,i)=>i?line.split(',').map(Number):line.split(',')))
 }
 for(const [file,title] of [['statistics.txt','各列统计'],['comparison.txt','统计对照'],['diagnosis.txt','诊断'],['audit.txt','核验记录']]){
  const text=get(file)
  if(text)add(title,[[title],...lines(text.replace(/\t/g,'  '))])
 }
 if(record?.review)addReviewSheets(add,[record])
 })
}
