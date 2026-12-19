
function scriptLoad(src,key){
 if(window[key])return Promise.resolve(window[key])
 return new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src='lib/'+src;tag.onload=()=>resolve(window[key]);tag.onerror=()=>reject(Error('资源加载失败，请检查连接后重试'));document.head.append(tag)})
}
async function readDocument(file){
 if(file.size>12000000)throw Error('文档上限 12 MB')
 if(/\.pdf$/i.test(file.name)){
 const pdf=await import('./lib/pdf.min.js')
 pdf.GlobalWorkerOptions.workerSrc=new URL('lib/pdf.worker.min.js',location.href).href
 const doc=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true}).promise
 try{
 if(doc.numPages>60)throw Error('请拆分为不超过 60 页的 PDF')
 const pages=[]
 for(let i=1;i<=doc.numPages;i++){
 const page=await doc.getPage(i),content=await page.getTextContent()
 pages.push(content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join(''));page.cleanup()
 }
 return pages.join('\n')
 }finally{await doc.destroy()}
 }
 return (await wordSource(file)).text
}
$('upload').accept+=',.pdf,.docx'
const importBase=accept
accept=async files=>{
 for(const f of files){
 if(!/\.(docx|pdf)$/i.test(f.name)){await importBase([f]);continue}
 try{
 const text=(await readDocument(f)).trim()
 if(!text)throw Error('没有可提取的文字，扫描件请截取图片后识别')
 if(text.length>200000)throw Error('正文超过 20 万字符，请拆分')
 await importBase([new File([text],f.name+'.txt',{type:'text/plain'})])
 }catch(e){say('文档导入失败 · '+e.message)}
 }
}
for(const k of ['readTable','readText','tableOCR','textOCR'])$(k).hidden=false
$('photoHelp').textContent='浏览器本地识别 · 首次使用下载识别模型，图片留在当前设备。仅适用于清晰印刷体。'
const desktopApi=api
api=async function(path,x){
 if(path!=='ocr')return desktopApi(path,x)
 const ocr=await scriptLoad('tesseract.min.js','Tesseract')
 const base=new URL('lib/',location.href).href
 const worker=await ocr.createWorker(x.language==='zh'?'chi_sim':'eng',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base,logger:e=>{$('ocrNote').textContent='本机识别 · '+Math.round(e.progress*100)+'%'}})
 try{
 const {data}=await worker.recognize(x.image,{}, {blocks:true,text:true})
 const result={text:data.text,words:(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines.flatMap(l=>l.words.map(({text,confidence,bbox:b})=>({text,confidence,x:b.x0,y:b.y0,w:b.x1-b.x0,h:b.y1-b.y0})))))}
 if(photo?.image===x.image)showUncertainWords(result.words)
 return result
 }finally{await worker.terminate()}
}
const rotate=el('button','顺时针旋转',$('ocrActions'))
rotate.onclick=async()=>{
 if(!photo)return
 const image=$('largePhoto');await image.decode()
 const c=document.createElement('canvas');c.width=image.naturalHeight;c.height=image.naturalWidth
 const ctx=c.getContext('2d');ctx.translate(c.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(image,0,0)
 await loadPhoto(new File([await new Promise(done=>c.toBlob(done))],'旋转.png',{type:'image/png'}))
}
async function wordBytes(study){
 if(!study&&(!m||!$('report').value.trim()))throw Error('请先计算并填写报告')
 if(!study)findings()
 const z=await scriptLoad('index.js','fflate')
 const xml=t=>z.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+t)
 const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')
 const para=s=>'<w:p><w:r><w:rPr>'+(s.startsWith('#')?'<w:b/><w:sz w:val="30"/>':'<w:sz w:val="22"/>')+'</w:rPr><w:t xml:space="preserve">'+escape(s.replace(/^#+ /,''))+'</w:t></w:r></w:p>'
 const run=runId,text=study?.text??$('report').value,warning=$('warnings').textContent
 const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent((study?.svg??picture(true)).replace('<svg ','<svg width="1600" height="1060" '))
 await image.decode()
 const c=document.createElement('canvas');c.width=1600;c.height=1060;c.getContext('2d').drawImage(image,0,0)
 const png=new Uint8Array(await (await new Promise(done=>c.toBlob(done))).arrayBuffer())
 if(!study&&(runId!==run||text!==$('report').value))throw Error('结果已更新，请重新导出')
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 const link=(type,target)=>xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>')
 let contents=study?'':para('# '+$('name').value+' · 草稿')+para('运行 '+run+' '+warning),table=false,figure=0
 for(const line of text.split('\n')){
 if(/^\|.*\|$/.test(line)){
 if(!table)contents+='<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/></w:tblPr>'
 table=true
 if(!/^\|[-:| ]+\|$/.test(line))contents+='<w:tr>'+line.slice(1,-1).split('|').map(t=>'<w:tc>'+para(t.trim())+'</w:tc>').join('')+'</w:tr>'
 continue
 }
 if(table){contents+='</w:tbl>';table=false}
 contents+=line.includes('](fit.svg)')?'<w:p><w:r><w:drawing><wp:inline><wp:extent cx="5400000" cy="3577500"/><wp:docPr id="'+(++figure)+'" name="Fit"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="fit.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="5400000" cy="3577500"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>':para(line)
 }
 if(table)contents+='</w:tbl>'
 return z.zipSync({'[Content_Types].xml':xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),'_rels/.rels':link('officeDocument','word/document.xml'),'word/_rels/document.xml.rels':link('image','media/fit.png'),'word/media/fit.png':png,'word/document.xml':xml('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="'+rel+'" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>'+contents+'</w:body></w:document>')})
}
const word=el('button','导出 Word',panes.writing),printReport=el('button','打印 / PDF',panes.writing)
$('bundle').after(word,printReport)
word.onclick=async()=>{try{download('实验报告.docx',await wordBytes())}catch(e){alert(e.message)}}
printReport.onclick=()=>{
 if(!m||!$('report').value.trim())return alert('请先完成计算与报告')
 findings()
 const paper=el('div','',document.body);paper.id='paper'
 el('h2',$('name').value+' · 草稿',paper);el('small',runId+' '+$('warnings').textContent,paper)
 for(const line of $('report').value.split('\n'))if(line.includes('](fit.svg)'))paper.insertAdjacentHTML('beforeend',picture(true));else el('div',line,paper)
 window.print();paper.remove()
}
const extendedRoute=route
route=function(q){
 if(/导出.*(word|docx)|打印|导出.*pdf/i.test(q)){openPanel('writing');(/pdf|打印/i.test(q)?printReport:word).click();return}
 extendedRoute(q)
}

