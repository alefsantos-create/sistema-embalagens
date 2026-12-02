function unlockRequestSound(){try{let AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;if(!soundContext)soundContext=new AudioCtx();if(soundContext.state==='suspended')soundContext.resume()}catch(e){}}
function playNewRequestSound(offset=0){
 try{
   unlockRequestSound();
   if(!soundContext||soundContext.state!=='running')return;

   // Alerta mais longo e mais perceptível para nova solicitação:
   // 2 blocos de 4 tons, com volume maior e duração total aproximada de 3 segundos.
   const notes=[
     {t:0.00,f:880,d:.28,v:.42},
     {t:.34,f:1040,d:.28,v:.46},
     {t:.68,f:1180,d:.32,v:.50},
     {t:1.08,f:1040,d:.36,v:.46},
     {t:1.58,f:880,d:.28,v:.42},
     {t:1.92,f:1040,d:.28,v:.46},
     {t:2.26,f:1180,d:.32,v:.50},
     {t:2.66,f:1320,d:.42,v:.54}
   ];

   notes.forEach(n=>{
     let oscillator=soundContext.createOscillator(),
         gain=soundContext.createGain(),
         start=soundContext.currentTime+offset+n.t,
         end=start+n.d;

     oscillator.type='square';
     oscillator.frequency.setValueAtTime(n.f,start);

     gain.gain.setValueAtTime(.0001,start);
     gain.gain.exponentialRampToValueAtTime(n.v,start+.025);
     gain.gain.setValueAtTime(n.v,end-.06);
     gain.gain.exponentialRampToValueAtTime(.0001,end);

     oscillator.connect(gain);
     gain.connect(soundContext.destination);
     oscillator.start(start);
     oscillator.stop(end+.02);
   })
 }catch(e){}
}
function playSpecialRequestSound(type,offset=0){
 try{
   unlockRequestSound();if(!soundContext||soundContext.state!=='running')return;
   const patterns={
     etiqueta:{wave:'square',notes:[[0,1175,.13],[.19,1568,.14],[.40,1175,.13],[.62,1760,.24]]},
     sal:{wave:'triangle',notes:[[0,440,.22],[.30,554,.20],[.58,440,.34]]},
     bobina:{wave:'sine',notes:[[0,659,.14],[.20,880,.14],[.42,1318,.30]]}
   };
   const pattern=patterns[type];if(!pattern)return;
   pattern.notes.forEach(([delay,freq,duration])=>{
     const oscillator=soundContext.createOscillator(),gain=soundContext.createGain(),start=soundContext.currentTime+offset+delay,end=start+duration;
     oscillator.type=pattern.wave;oscillator.frequency.setValueAtTime(freq,start);
     gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.20,start+.025);gain.gain.setValueAtTime(.20,end-.045);gain.gain.exponentialRampToValueAtTime(.0001,end);
     oscillator.connect(gain);gain.connect(soundContext.destination);oscillator.start(start);oscillator.stop(end+.02)
   });
 }catch(e){}
}
function playIncomingRequestSounds(items){
 const types=[...new Set((items||[]).map(x=>String(x.requestType||'embalagem').toLowerCase()))];if(!types.length)return;
 if(types.length===1&& !['sal','bobina','etiqueta'].includes(types[0])){playNewRequestSound();return}
 let offset=0;
 types.forEach(type=>{
   if(type==='sal'||type==='bobina'||type==='etiqueta'){
     playSpecialRequestSound(type,offset);offset+=.95;
   }else{
     playNewRequestSound(offset);offset+=3.35;
   }
 });
}
function playLateRequestSound(){try{unlockRequestSound();if(!soundContext||soundContext.state!=='running')return;[0,.3,.6,.9].forEach((delay,i)=>{let oscillator=soundContext.createOscillator(),gain=soundContext.createGain(),start=soundContext.currentTime+delay;oscillator.type='square';oscillator.frequency.setValueAtTime(i%2===0?740:520,start);gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.18,start+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+.22);oscillator.connect(gain);gain.connect(soundContext.destination);oscillator.start(start);oscillator.stop(start+.24)})}catch(e){}}
function notificationsMayDisplay(){return !!me&&!document.hidden&&!$('nova')?.classList.contains('active')&&!$('modal')?.classList.contains('show')}
function canReceiveLabelRequestAlerts(user=me){return user?.receiveLabelRequestAlerts!==false}
function seedReadyNotificationsSeen(source=requests){let currentUser=String(me?.username||'').toLowerCase(),done=(source||[]).filter(x=>x.status==='concluido'&&x.requestedByUser&&String(x.requestedByUser).toLowerCase()===currentUser),seen=readySeenSet();done.forEach(x=>seen.add(String(x.id)));saveReadySeen(seen)}
function hideNotificationsForRequestForm(){hideLabelRequestAlert();hideReadyItemAlert();hideTeamTaskPersistentAlert();hidePersistentReminderNotice();if(!$('eventAlert')?.classList.contains('hidden'))hideSpecialAlert(false);let sig=teamTaskOverdue.map(x=>x.date+'|'+x.shift).join(',');if(sig){teamAlertMutedSignature=sig;teamAlertSignature=sig;teamAlertVisibleUntil=0;teamAlertHiddenUntil=0}}
function suppressNotificationBacklog(latest){knownRequestIds=new Set((latest||[]).map(x=>String(x.id)));seedReadyNotificationsSeen(latest);hideLabelRequestAlert();hideReadyItemAlert()}
function releaseDeferredRequestNotifications(){if(!deferredNewRequests.length||!notificationsMayDisplay())return;let items=deferredNewRequests;deferredNewRequests=[];const soundItems=items.filter(x=>String(x.requestType||'').toLowerCase()!=='etiqueta'||canReceiveLabelRequestAlerts());if(soundItems.length&&me&&hasExplicitPerm('solicitacaoalerta')&&(can('painel')||can('painelestoque')))playIncomingRequestSounds(soundItems);let labels=items.filter(x=>String(x.requestType||'').toLowerCase()==='etiqueta');if(labels.length&&canReceiveLabelRequestAlerts())showLabelRequestAlert(labels)}
document.addEventListener('visibilitychange',()=>{if(document.hidden){notificationsNeedBaseline=true;teamAlertBaselinePending=true;specialReminderBaselinePending=true;hideNotificationsForRequestForm()}else{notificationWindowStartedAt=Date.now();notificationsNeedBaseline=true;setTimeout(()=>{if($('painel')?.classList.contains('active')||$('painelestoque')?.classList.contains('active'))refreshActivePanel().catch(()=>{});else refresh().catch(()=>{})},120)}});
function hideLabelRequestAlert(){
 let b=$('labelRequestAlert');if(b)b.classList.add('hidden');
 if(labelRequestAlertTimer){clearTimeout(labelRequestAlertTimer);labelRequestAlertTimer=null}
}
function openLabelRequestsFromAlert(){
 hideLabelRequestAlert();
 if(can('painel')){filter='etiquetas';go('painel');render()}
}
function showLabelRequestAlert(items){
 if(!me||!canReceiveLabelRequestAlerts()||!hasExplicitPerm('solicitacaoalerta')||!can('painel')||!items?.length||!notificationsMayDisplay())return;
 let b=$('labelRequestAlert');if(!b)return;
 let x=items[items.length-1],count=items.length;
 b.innerHTML=`<div><b>🏷️ ${count===1?'Nova etiqueta solicitada':count+' novas etiquetas solicitadas'}</b><span>#${String(x.number||0).padStart(4,'0')} • ${escHtml(x.code||'')} — ${escHtml(x.productName||'')}</span><small>${shouldHidePackageQuantity(x)?'Quantidade oculta até iniciar':escHtml(x.quantity||0)+' '+escHtml(x.unit||'UN')} • solicitante ${escHtml(x.requesterMatricula||'-')}${x.requesterName?' — '+escHtml(x.requesterName):''}</small></div><button class="btn" onclick="openLabelRequestsFromAlert()">VER ETIQUETAS</button>`;
 b.classList.remove('hidden');
 if(labelRequestAlertTimer)clearTimeout(labelRequestAlertTimer);
 labelRequestAlertTimer=setTimeout(hideLabelRequestAlert,Math.max(5,Number(appSettings.labelRequestAlertVisibleSeconds||30))*1000)
}
function detectNewRequests(latest){
 let ids=new Set((latest||[]).map(x=>String(x.id)));
 if(knownRequestIds===null||notificationsNeedBaseline||document.hidden){suppressNotificationBacklog(latest);if(!document.hidden)notificationsNeedBaseline=false;return}
 let newWaiting=(latest||[]).filter(x=>x.status==='aguardando'&&!knownRequestIds.has(String(x.id)));
 let newLabels=newWaiting.filter(x=>String(x.requestType||'').toLowerCase()==='etiqueta');
 knownRequestIds=ids;
 if(!notificationsMayDisplay()){if(newWaiting.length)deferredNewRequests.push(...newWaiting);return}
 const soundItems=newWaiting.filter(x=>String(x.requestType||'').toLowerCase()!=='etiqueta'||canReceiveLabelRequestAlerts());
 if(soundItems.length&&me&&hasExplicitPerm('solicitacaoalerta')&&(can('painel')||can('painelestoque')))playIncomingRequestSounds(soundItems);
 if(newLabels.length&&canReceiveLabelRequestAlerts())showLabelRequestAlert(newLabels)
}
document.addEventListener('pointerdown',unlockRequestSound);document.addEventListener('keydown',unlockRequestSound);
document.addEventListener('visibilitychange',()=>{if(document.hidden){notificationsNeedBaseline=true;stopPanelDataListeners()}else if($('painel')?.classList.contains('active')||$('painelestoque')?.classList.contains('active'))refreshActivePanel().catch(()=>{})});
