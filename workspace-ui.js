
const glyph={
 plus:'M12 5v14M5 12h14',folder:'M3 6h7l2 2h9v12H3zM3 6V4h7l2 2h8v2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 guide:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.01',
 gear:'M10 2h4l.6 2.5 2 .9 2.3-1.1 2.4 3.4-1.8 2 .3 2.2 2.2 1.5-1.3 4-2.7-.1-1.6 1.4-.1 2.6-4.3.7-1.3-2.3-2-.6-2.2 1.2-2.8-3 1.2-2.4-.7-2.2L2 11l.8-4 2.7-.3 1.6-1.5L7.4 3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 collapse:'M3 4h18v16H3zM9 4v16',transfer:'M3 8h17l-5-5M21 16H4l5 5'
}
function navButton(b,k,label){b.innerHTML=icon(glyph[k])+'<span>'+label+'</span>';b.title=label;b.setAttribute('aria-label',label)}
navButton($('newChat'),'plus','新建实验')
navButton($('library'),'folder','我的实验')
navButton(showHelp,'guide','使用指南')
const findBtn=el('button','',head)
navButton(findBtn,'search','搜索实验')
$('library').before(findBtn)
const collapse=el('button','',head.querySelector('.brand'))
navButton(collapse,'collapse','收起侧栏');collapse.id='collapse'
const swap=$('mobileTransfer')
navButton(swap,'transfer','跨设备迁移')
$('recent').before(swap)
const gear=$('cloudSettings')
navButton(gear,'gear','设置')
$('foot').replaceChildren(showHelp,gear)
const drawerShade=el('button','',document.body);drawerShade.id='shade';drawerShade.ariaLabel='关闭侧栏'
function closeMenu(){document.body.classList.remove('menuOpen')}
drawerShade.onclick=closeMenu
head.addEventListener('click',e=>{if(e.target.closest('button'))closeMenu()})
const narrow=matchMedia('(max-width: 900px)')
collapse.onclick=()=>{if(!narrow.matches)document.body.classList.toggle('compact')}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeMenu()
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();findBtn.click()}
})
const searchBox=el('dialog','',document.body)
searchBox.id='finder'
searchBox.innerHTML='<div class="sTitle">搜索实验<button aria-label="关闭">×</button></div><input type=search placeholder="输入项目名或保存日期" aria-label="搜索实验"><div id=matches></div>'
searchBox.querySelector('button').onclick=()=>searchBox.close()
const searchField=searchBox.querySelector('input')
function matchSaved(){
 $('matches').replaceChildren()
 for(const o of $('versions').options){
  if(!o.text.toLowerCase().includes(searchField.value.trim().toLowerCase()))continue
  const btn=el('button',o.text,$('matches'))
  btn.onclick=()=>{searchBox.close();$('versions').value=o.value;$('reopen').click()}
 }
 if(!$('matches').childElementCount)el('p',$('versions').length?'没有匹配记录。':'这里会显示你在此浏览器保存的实验。',$('matches'))
}
findBtn.onclick=()=>{searchField.value='';matchSaved();searchBox.showModal();searchField.focus()}
searchField.oninput=matchSaved
function recentNames(){
 for(const b of $('recent').querySelectorAll('button')){
 const o=Array.from($('versions').options).find(x=>x.text===b.title)
 if(!o)continue
 const name=o.text.split(' · v')[0]
 b.textContent=name;el('small',new Date(Number(o.value)>0?Number(o.value):Date.now()).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}),b)
 }
}
new MutationObserver(recentNames).observe($('versions'),{childList:true});recentNames()
const [about,model]=prefs.querySelectorAll(':scope > p')
const done=$('exitPrefs'),setup=$('setupAI'),forget=$('forget'),erase=$('eraseLocal')
prefs.replaceChildren()
const title=el('div','设置',prefs);title.className='sTitle';title.append(done);done.textContent='×';done.ariaLabel='关闭设置'
const inner=el('div','',prefs);inner.id='prefBody'
const tabs=el('div','',inner);tabs.id='prefTabs'
const slots=[]
function selectSetting(index){
 slots.forEach(([tab,panel],i)=>{panel.hidden=i!==index;tab.classList.toggle('on',i===index)})
 if(!prefs.open)prefs.showModal()
}
for(const label of ['常规','模型与费用','数据管理','隐私说明']){
 const tab=el('button',label,tabs),panel=el('div','',inner),i=slots.length
 panel.className='prefPage';tab.onclick=()=>selectSetting(i);slots.push([tab,panel])
}
const [,general]=slots[0]
el('h3','外观',general)
const appearance=el('select','',general);appearance.ariaLabel='外观'
for(const value of ['浅色','深色','跟随系统'])appearance.add(new Option(value))
const night=matchMedia('(prefers-color-scheme: dark)')
function paint(){document.body.classList.toggle('dark',appearance.selectedIndex===1||appearance.selectedIndex===2&&night.matches)}
try{appearance.value=localStorage.labAppearance||'浅色'}catch{}
appearance.onchange=()=>{paint();localStorage.labAppearance=appearance.value}
night.onchange=paint;paint()
el('h3','对话输入',general)
const enterKey=el('select','',general);enterKey.ariaLabel='发送方式'
enterKey.add(new Option('Enter 发送，Shift + Enter 换行'))
enterKey.add(new Option('Ctrl / ⌘ + Enter 发送'))
try{enterKey.selectedIndex=Number(localStorage.labEnter||0)}catch{}
enterKey.onchange=()=>localStorage.labEnter=enterKey.selectedIndex
$('question').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&(enterKey.selectedIndex?e.ctrlKey||e.metaKey:!e.shiftKey)){e.preventDefault();form.requestSubmit()}}
el('h3','工作区',general);general.append(about)
el('h3',secure?'自备模型密钥':'本地模式 · 不产生模型费用',slots[1][1])
slots[1][1].append(model,setup,forget)
slots[2][1].append(transfer,erase)
slots[3][1].append(privacy)
el('p','导出项目会包含测量数据、指导书和报告文字，请检查后再分享。',privacy)
gear.onclick=()=>selectSetting(0)
swap.onclick=()=>selectSetting(2)
for(const dialog of [prefs,searchBox,help])dialog.addEventListener('click',e=>{
 const b=dialog.getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()
})

