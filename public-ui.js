const secure=location.protocol==='https:'
const prefs=el('dialog','',document.body);prefs.id='cloudOptions'
prefs.innerHTML='<h2>工作区设置</h2><p>免费使用数据计算、绘图、模板和规则核验。实验内容在当前浏览器处理，自动快照单独保存，手动版本达到 20 个时需主动清理，重要资料请下载证据包。</p><h3>在线模型 · 自备密钥</h3><p>模型服务商按用量向你收费。70 元预占只在当前浏览器记账，不能代替供应商限额。仅支持允许浏览器跨域调用的接口。</p><button id=setupAI>配置模型</button><button id=forget>清除本页密钥</button><button id=eraseLocal>清除浏览器项目</button><button id=exitPrefs>完成</button>'
el('button','设置',$('foot')).id='cloudSettings'
$('exitPrefs').onclick=()=>prefs.close()
$('forget').onclick=()=>{$('secret').value='';historyAI=[];prefs.close()}
$('eraseLocal').onclick=()=>{if(confirm('删除此浏览器中的实验存档？请先下载备份。')){for(const k of Object.keys(localStorage))if(k.startsWith('lab.project.')||k==='labList'||k==='lab.auto')localStorage.removeItem(k);window.labPending=false;location.reload()}}
$('setupAI').onclick=()=>{prefs.close();openPanel('projects');settings.open=true;settings.scrollIntoView()}
for(const id of ['readText','readTable','textOCR','tableOCR'])$(id).hidden=true
if(!secure){
 for(const id of ['secret','url','ask','model','price','vision','engine','setupAI'])$(id).disabled=true
 $('setupAI').textContent='需要 HTTPS 才能使用模型'
 $('badge').textContent='公开预览 · 请用样例'
 settings.hidden=true
}

const transfer=el('div','',prefs)
el('h3','换设备继续实验',transfer)
el('p','导出当前数据、单位、参考值、指导书和草稿。在另一台设备导入后重新确认计算。文件不含密钥和原图，保留排除理由、原始表和绘图风格，不含历史和核验状态。',transfer)
el('button','下载项目副本',transfer).onclick=()=>{
 const data={format:'lab-transfer-2',original,excluded:exclusions,style:chartSettings()}
 for(const k of ['name','data','guide','report','amp','volt','ref'])data[k]=$(k).value
 data.zero=$('zero').checked
 download('实验有据.json',JSON.stringify(data,null,2))
}
const picker=el('input','',transfer);picker.type='file';picker.accept='.json';picker.hidden=true
el('button','导入项目副本',transfer).onclick=()=>picker.click()
picker.onchange=async()=>{
 const file=picker.files[0];picker.value=''
 if(!file)return
 try{
 if(file.size>6000000)throw Error()
 const p=JSON.parse(await file.text())
 if(!['lab-transfer-1','lab-transfer-2'].includes(p.format)||!['','A','mA'].includes(p.amp)||!['','V','mV'].includes(p.volt)||!['name','data','guide','report','amp','volt','ref'].every(k=>typeof p[k]==='string')||typeof p.zero!=='boolean')throw Error()
 let excluded=[],style=null
 if(p.format==='lab-transfer-2'){
  if(typeof p.original!=='string'||!Array.isArray(p.excluded))throw Error()
  const n=p.data.split('\n').length
  excluded=p.excluded.map(x=>{
   if(!Number.isInteger(x.line)||x.line<1||x.line>n||typeof x.reason!=='string'||!x.reason.trim())throw Error()
   return {line:x.line,reason:x.reason}
  })
  const t=p.style
  if(![0,1,2,3].includes(t.themeIndex)||![0,1,2,3,4,5].includes(t.kind)||![t.dot,t.line].every(x=>/^#[0-9a-f]{6}$/i.test(x)))throw Error()
  style={themeIndex:t.themeIndex,kind:t.kind,line:t.line,dot:t.dot,grid:!!t.grid,caption:!!t.caption,equation:!!t.equation}
 }
 if(!confirm('替换当前编辑内容？导入后请重新核对单位及排除行。'))return
 clearPhoto();pending='';$('conversation').replaceChildren()
 $('name').value=p.name.slice(0,80)
 restore({data:p.data,excluded,plotStyle:style,original:p.format==="lab-transfer-2"?p.original:p.data,guide:p.guide,report:p.report,amp:p.amp,volt:p.volt,ref:p.ref,zero:p.zero})
 prefs.close();displayExclusions();ready();if(excluded.length)say('导入了 '+excluded.length+' 条排除记录，请在统计对比中复查理由。')
 }catch{alert('请选择 6 MB 以内的实验有据项目副本。')}
}
$('toolbar').insertAdjacentHTML('beforeend','<button type="button" id="mobileTransfer">换设备</button>')
$('mobileTransfer').onclick=()=>{prefs.showModal();transfer.scrollIntoView()}

const statusPill=el('button','保存',$('topbar'))
statusPill.id='saveNow'
statusPill.onclick=()=>$('version').click()
new MutationObserver(()=>{
 const msg=$('message').textContent
 statusPill.title=msg
 statusPill.textContent=msg.includes('失败')||msg.includes('已满')?'保存失败':msg.includes('即将')?'待保存':msg.includes('已保存')?'已保存':'保存'
 if(statusPill.textContent==='保存失败'){openPanel('projects');say(msg+'。请先通过换设备下载副本。')}
}).observe($('message'),{childList:true})
window.addEventListener('beforeunload',e=>{if(window.labPending){e.preventDefault();e.returnValue=''}})
const removeVersion=el('button','删除所选版本',panes.projects)
$('reopen').after(removeVersion)
removeVersion.onclick=async()=>{
 const id=Number($('versions').value)
 if(!id||!confirm('仅删除此浏览器中所选版本，无法撤销。是否继续？'))return
 if(id===-1)localStorage.removeItem('lab.auto')
 else{
  localStorage.labList=JSON.stringify(JSON.parse(localStorage.labList||'[]').filter(v=>v.id!==id))
  localStorage.removeItem('lab.project.'+id)
 }
 await refresh()
}
const help=el('dialog','',document.body);help.id='helpBox'
help.innerHTML='<small>LABEVIDENCE　/　使用指南</small><h2>三步完成一次实验</h2><p>① 导入两列测量值，电流在前、电压在后。确认单位，检查空行和异常点。</p><p>② 查看斜率和残差，比较异常点的影响。切换风格不会改变计算。</p><p>③ 生成报告草稿，补充实际操作，点击核验。下载 ZIP 备份结果。</p><button id=blankFile>下载 CSV 模板</button><button id=closeGuide>关闭</button>'
const showHelp=el('button','使用指南',$('foot'));showHelp.onclick=()=>help.showModal()
$('closeGuide').onclick=()=>help.close()
$('blankFile').onclick=()=>download('实验模板.csv','\ufeff电流(mA),电压(V)\r\n')
const privacy=el('div','',prefs)
privacy.innerHTML='<h3>隐私与使用边界</h3><p>存档仅限当前浏览器，同一设备使用者可能看到记录。共享设备请及时清理。核验只覆盖部分表达，结论仍需本人复核。</p>'
if(!secure){
 $('hint').textContent='HTTP 预览 · 仅使用公开样例，勿录入真实个人资料或密钥'
 $('mobileTransfer').textContent='迁移'
}
$('attach').title='导入 Excel、CSV、Markdown、图片或项目副本 JSON'
$('upload').accept+=',.json'
const readUploads=accept
accept=async files=>{
 const one=files.find(f=>f.name.toLowerCase().endsWith('.json'))
 if(!one)return readUploads(files)
 if(files.length!==1)return say('请单独导入一个项目副本。')
 const dt=new DataTransfer();dt.items.add(one);picker.files=dt.files;await picker.onchange()
}


