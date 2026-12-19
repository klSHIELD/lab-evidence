
if(cloudAuth){
 const entry=el('button','账户',$('foot'));entry.id='member'
 const dialog=el('dialog','',document.body);dialog.id='userPanel'
 dialog.innerHTML='<div class=sTitle>个人中心<button id=exitUser>×</button></div><div class=uBody><div id=accountInfo></div><form id=credentials><label>邮箱<input id=mail type=email maxlength=200 autocomplete=username required></label><label>密码<input id=pass type=password minlength=12 maxlength=128 autocomplete=current-password required placeholder="12 至 128 位"></label><label><input type=checkbox id=remember> 保持登录 7 天</label><p>邮箱仅用作账号名，暂不验证归属或提供邮件找回。请使用独立密码。登录后自动保存到服务器，游客记录不会自动上传。</p><button class=primary>登录</button><button value=register>注册并登录</button></form><div id=profileTools hidden><label>昵称<input id=nickname maxlength=30></label><button id=rename>保存昵称</button><button id=sync>刷新云端记录</button><details><summary>修改密码</summary><input id=oldPwd type=password autocomplete=current-password placeholder="当前密码"><input id=newPwd type=password autocomplete=new-password placeholder="新密码，至少 12 位"><button id=changePwd>更改并退出所有设备</button></details><button id=signOut>退出登录</button></div><p id=authError role=status></p></div>'
 $('exitUser').onclick=()=>dialog.close()
 dialog.onclose=()=>{for(const k of ['pass','oldPwd','newPwd'])$(k).value=''}
 entry.onclick=()=>dialog.showModal()
 accountReady.then(ok=>{
 entry.textContent=member?'◉　'+member.name:'◎　登录 / 注册'
 $('credentials').hidden=!!member
 if(!ok)$('authError').textContent='账户服务暂不可用，请稍后刷新'
 if(!member)return
 $('nickname').value=member.name;$('profileTools').hidden=false
 $('accountInfo').textContent=member.email+' · 免费账户'
 $('mode').textContent='个人云空间 · 20 个手动版本和 1 个自动快照'
 $('hint').textContent='已登录 · 编辑会保存到云端，请勿输入敏感信息'
 $('badge').textContent='云端存档'
 $('eraseLocal').hidden=true
 document.querySelector('#prefBody .prefPage p').textContent='当前账户启用云端存档。设备间通过保存版本与刷新同步，重要资料请下载备份。'
 })
 async function execute(action,data){
 if(window.labPending||$('data').value||$('report').value||$('guide').value){
 if(!confirm('操作成功后刷新页面，未保存的内容将丢失。已保存或导出了吗？'))return
 }
 try{
 await accountCall(action,data);window.labPending=false;location.reload()
 }catch(e){$('authError').textContent=e.message}
 }
 $('credentials').onsubmit=e=>{e.preventDefault();execute(e.submitter?.value==='register'?'register':'login',{email:$('mail').value,password:$('pass').value,remember:$('remember').checked})}
 $('rename').onclick=()=>execute('profile',{name:$('nickname').value})
 $('signOut').onclick=()=>execute('logout',{})
 $('changePwd').onclick=()=>execute('password',{password:$('oldPwd').value,next:$('newPwd').value})
 $('sync').onclick=async()=>{try{await refresh();dialog.close();openPanel('projects')}catch(e){$('authError').textContent=e.message}}
}

