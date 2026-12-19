const fs=require('fs'),path=require('path'),os=require('os'),{spawnSync}=require('child_process')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-shots-'))
for(const file of ['app.js','style.css'])fs.copyFileSync('public-lab/'+file,path.join(dir,file))
if(process.argv.includes('settings'))fs.writeFileSync(path.join(dir,'app.js'),fs.readFileSync('public-lab/app.js','utf8').replace(/const secure=.*/,'const secure=true'))
fs.mkdirSync(path.join(dir,'lib'))
fs.copyFileSync('public-lab/lib/index.js',path.join(dir,'lib/index.js'))
const demo=async (view,data)=>{

 await accept([new File(['时间(s),材料A(℃),材料B(℃),材料C(℃)\n0,80,80,80\n10,74,70,77\n20,68,61,74\n30,64,54,71\n40,60,49,68\n50,57,45,65\n60,54,42,62'],'保温对照.csv')])
 document.querySelector('.mwOpen').click()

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
