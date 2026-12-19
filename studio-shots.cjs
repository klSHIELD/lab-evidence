const fs=require('fs'),path=require('path'),os=require('os'),{spawnSync}=require('child_process')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-shots-'))
for(const file of ['app.js','style.css'])fs.copyFileSync('public-lab/'+file,path.join(dir,file))
if(process.argv.includes('settings'))fs.writeFileSync(path.join(dir,'app.js'),fs.readFileSync('public-lab/app.js','utf8').replace(/const secure=.*/,'const secure=true'))
fs.mkdirSync(path.join(dir,'lib'))
fs.copyFileSync('public-lab/lib/index.js',path.join(dir,'lib/index.js'))
const demo=async (view,data)=>{
 if(view==='home')return
 if(view==='settings'){selectSetting(1);return}
 if(view==='menu'){await accept([new File(['伸长量(cm),力(N)\n1,1\n2,2\n3,3\n4,4'],'弹簧.csv')]);document.querySelector('#studio .labMenu').open=true;return}
 if(data){
  const bin=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  await accept([new File([bin],'演示.zip')])
  if(view==='对比')document.querySelector('.studioNote button').click()
  if(view==='完整检查')await document.querySelector('.runCheck').onclick()
  if(view==='教师核验'){
   const b=name=>[...document.querySelectorAll('#studio button')].find(n=>n.textContent===name)
   b('教师批量核验 →').click();await b('确认配对并核验').onclick()
  }
  return
 }
 await accept([new File(['伸长量(cm),力(N)\n1,1\n2,2\n3,3\n4,4\n5,5.8\n6,6\n7,7\n8,8'],'弹簧测量.csv'),new File(['实验结论\n本次测得劲度系数为 150 N/m。\n样本量为 8。'],'弹簧测量.md')])
 quickAnalyze(latestBatch)
 if(view!=='plot')[...document.querySelectorAll('.studioTabs button')].find(b=>b.textContent===view)?.click()
}
for(const view of process.argv.slice(2)){
 const data=['教师核验','实验体检','完整检查','对比'].includes(view)?fs.readFileSync('teacher-demo/'+(view==='教师核验'?'教师批量核验':'弹簧实验')+'.zip').toString('base64'):''
 const html=fs.readFileSync('public-lab/index.html','utf8').replace('</html>','<script>('+demo.toString()+')('+JSON.stringify(view)+','+JSON.stringify(data)+')</script></html>')
 fs.writeFileSync(path.join(dir,'view.html'),html)
 const shot=path.resolve('studio-'+view+'.png')
 const result=spawnSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless','--disable-gpu','--no-first-run','--user-data-dir='+path.join(dir,'profile'),'--window-size=1366,850','--virtual-time-budget=4000','--screenshot='+shot,require('url').pathToFileURL(path.join(dir,'view.html')).href],{windowsHide:true,timeout:25000})
 if(result.status!==0)throw Error(result.stderr.toString().slice(-300))
 console.log(shot)
}
