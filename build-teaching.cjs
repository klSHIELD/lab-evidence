const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process')
const r=name=>fs.readFileSync('public-lab/'+name,'utf8')
const script=text=>'<script>'+text.replace(/<\/script/gi,'<\\/script')+'</script>'
const app=r('app.js').replace('HTTP 预览 · 仅使用公开资料，勿录入真实个人资料或密钥','课堂离线版 · 使用 CSV、XLSX、TXT、MD、ZIP。在线模型、PDF 解析和自动图片识别请用正式网站。')
const page=r('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+r('style.css')+'</style>').replace('<script src="app.js"></script>',()=>'<!-- '+r('lib/fflate-LICENSE.txt')+' -->'+script(r('lib/index.js'))+script(app))
fs.writeFileSync('teacher-demo/离线工作台.html',page)
if(!process.argv.includes('--test'))process.exit(0)
const verify=async (encoded,teacher,custom)=>{
 try{
  if(document.querySelector('.chatPreview')||!document.querySelector('.studioDrop'))throw Error('home')
  const dt=new DataTransfer()
  dt.items.add(new File([Uint8Array.from(atob(encoded),v=>v.charCodeAt(0))],'弹簧实验.zip'))
  $('upload').files=dt.files
  await $('upload').onchange()
  const tab=name=>[...document.querySelectorAll('.studioTabs button')].find(b=>b.textContent===name).click()
  const button=text=>[...document.querySelectorAll('.studioMain button')].find(b=>b.innerText.includes(text)).click()
  for(let n=0;n<60&&!document.querySelector('.healthList .conflict');n++)await new Promise(done=>setTimeout(done,25))
  const overview=document.querySelector('.healthList')?.textContent
  if(!overview?.includes('150 N/m')||!overview.includes('还差 2 组'))throw Error('overview '+(overview||$('conversation').textContent).slice(-310))
  const more=name=>{
   const menu=document.querySelectorAll('#studio .labMenu')[1]
   menu.querySelector('summary').click()
   ;[...menu.querySelectorAll('button')].find(b=>b.textContent===name).click()
  }
  more('答辩练习')
  button('参考思路')
  if(!document.querySelector('.oralBox').innerText.includes('0.695'))throw Error('oral')
  tab('总览')
  button('排除后对比')
  if(Math.abs(fitScenario(selectedStudy).a-100.95238095)>1e-6)throw Error('fit')

  if(!document.querySelector('.contrastGrid').innerText.includes('100'))throw Error('compare')
  tab('报告')
  for(let n=0;n<60&&!document.querySelector('.studioEvidence');n++)await new Promise(done=>setTimeout(done,25))
  if(!document.querySelector('.studioEvidence')?.innerText.includes('100.95238')||!document.querySelector('.studioPaper [data-kind=error]')?.innerText.includes('150 N/m'))throw Error('audit')
  const original=download
  let data
  download=(name,bytes)=>data=bytes
  await [...document.querySelectorAll('.studioReview button')].find(b=>b.textContent==='下载清单 Excel').onclick()
  download=original
  if(!fflate.unzipSync(data)['xl/workbook.xml'])throw Error('export')
  const loadZip=async (raw,name)=>accept([new File([Uint8Array.from(atob(raw),v=>v.charCodeAt(0))],name+'.zip')])
  await loadZip(teacher,'教师批量核验')
  button('教师批量核验')
  const grade=()=>[...document.querySelectorAll('.classReview button')].find(b=>b.textContent==='确认配对并核验').onclick()
  await grade()
  const list=document.querySelector('.classResults')
  if(!list.innerText.includes('已核验 2 / 3')||!list.innerText.includes('1 份含冲突'))throw Error('class batch')
  const picker=[...document.querySelectorAll('.classReview details select')].find(n=>!n.value)
  picker.value=[...picker.options].find(o=>o.text.includes('甲组')).value;picker.onchange()
  await grade();button('对照修订')
  if(!document.querySelector('.classEvidence').innerText.includes('由不符变为吻合'))throw Error('class revision')
  await loadZip(custom,'自定义计算')
  more('自定义实验')
  for(let n=0;n<50&&!document.querySelector('.customDesk').textContent.includes('填入候选公式');n++)await new Promise(resolve=>setTimeout(resolve,20))
  button('填入候选公式')
  const unit=document.querySelector('[aria-label="结果单位"]')
  unit.value='V/s';unit.oninput()
  button('确认公式并计算')
  if(!document.querySelector('.customDesk').textContent.includes('均值 5'))throw Error('custom')
  document.title='PASS-OFFLINE'
 }catch(e){document.title='ERROR '+e.message}
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'offline-teaching-'))
const file=path.join(dir,'check.html')
const payload=['弹簧实验','教师批量核验','自定义计算'].map(name=>fs.readFileSync('teacher-demo/'+name+'.zip').toString('base64'))
fs.writeFileSync(file,page.replace('</html>',()=>script('('+verify.toString()+')(...'+JSON.stringify(payload)+')')+'</html>'))
const result=spawnSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless','--disable-gpu','--no-first-run','--user-data-dir='+path.join(dir,'profile'),'--window-size=1366,850','--virtual-time-budget=7000','--dump-dom',require('node:url').pathToFileURL(file).href],{windowsHide:true,encoding:'utf8',maxBuffer:12e6,timeout:25000})
const title=result.stdout?.match(/<title>(.*?)<\/title>/)?.[1]
console.log(title)
if(title!=='PASS-OFFLINE')process.exit(1)
