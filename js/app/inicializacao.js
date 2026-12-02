$('rStart').value=nowDate();$('rEnd').value=nowDate();changeReportType();setInterval(clock,1000);clock();let chartResizeTimer;window.addEventListener('resize',()=>{clearTimeout(chartResizeTimer);chartResizeTimer=setTimeout(()=>{if(me&&$('dashboard').classList.contains('active')&&can('dashboard'))dashboard();},180)});

async function restoreLoginSession(){
 try{
  await new Promise((resolve,reject)=>{let unsubscribe;const done=()=>{if(unsubscribe)unsubscribe();else queueMicrotask(()=>unsubscribe?.())};unsubscribe=FBA.onAuthStateChanged(user=>{done();resolve(user)},error=>{done();reject(error)});});
  if(!FBA.currentUser)return;
  const j=await apiCall('me');if(j.ok&&j.user){me=j.user;await afterLogin();}
 }catch(e){if(e&&e.silent)return;console.error('Não foi possível restaurar a sessão',e);$('loginMsg').textContent='Não foi possível restaurar a sessão. Entre novamente: '+(e.message||'erro de conexão');}
}
restoreLoginSession();
