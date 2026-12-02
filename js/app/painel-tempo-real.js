function lateAlertSeconds(){return Math.max(60,Number(appSettings.lateAlertMinutes||30)*60)}
function executionAlertSeconds(){return Math.max(60,Number(appSettings.executionAlertMinutes||30)*60)}
function updateTimeLabels(){let m=Number(appSettings.lateAlertMinutes||30),e=Number(appSettings.executionAlertMinutes||30),s=Math.max(60,Number(appSettings.panelRefreshSeconds||60));if($('panelRefreshInfo'))$('panelRefreshInfo').textContent=s;if($('panelWaitAlertInfo'))$('panelWaitAlertInfo').textContent=m;if($('panelExecutionAlertInfo'))$('panelExecutionAlertInfo').textContent=e;}
function dashboardRefreshMs(){return appSettings.dashboardRefreshMode==='realtime'?0:Math.max(1,Number(appSettings.dashboardRefreshMinutes)||30)*60000}
function updateDashboardRefreshFields(){$('dashboardRefreshMinutesField')?.classList.toggle('hidden',$('dashboardRefreshMode')?.value==='realtime')}
function renderDashboardRefreshSettings(){
 const box=$('dashboardRefreshSettings');if(!box)return;box.classList.toggle('hidden',me?.role!=='admin');
 $('dashboardRefreshMode').value=appSettings.dashboardRefreshMode==='realtime'?'realtime':'interval';
 $('dashboardRefreshMinutes').value=Number(appSettings.dashboardRefreshMinutes)||30;updateDashboardRefreshFields();
}
async function saveDashboardRefreshSettings(){
 if(me?.role!=='admin')return alert('Somente o administrador pode alterar a atualização dos gráficos.');
 const mode=$('dashboardRefreshMode').value,minutes=Number($('dashboardRefreshMinutes').value);
 if(!['interval','realtime'].includes(mode)||!Number.isInteger(minutes)||minutes<1||minutes>1440)return alert('Informe um intervalo inteiro entre 1 e 1440 minutos.');
 try{const result=await apiCall('saveSettings','POST',{dashboardRefreshMode:mode,dashboardRefreshMinutes:minutes});appSettings={...appSettings,...result};dashboardLastDraw=0;renderDashboardRefreshSettings();$('dashboardRefreshSettingsInfo').textContent='Configuração salva.';}catch(e){alert(e.message)}
}
let dashboardLastDraw=0,dashboardLastSignature='';
function dashboardShouldUpdate(signature,force=false,now=Date.now()){
 if(!force&&signature===dashboardLastSignature&&now-dashboardLastDraw<dashboardRefreshMs())return false;
 dashboardLastDraw=now;dashboardLastSignature=signature;return true;
}
function renderTimeSettings(){renderDashboardRefreshSettings();if($('settingsRefresh'))$('settingsRefresh').value=appSettings.panelRefreshSeconds;if($('settingsLate'))$('settingsLate').value=appSettings.lateAlertMinutes;if($('settingsExecution'))$('settingsExecution').value=appSettings.executionAlertMinutes;if($('settingsReminderVisible'))$('settingsReminderVisible').value=appSettings.reminderVisibleMinutes||1;if($('settingsReminderRepeat'))$('settingsReminderRepeat').value=appSettings.reminderRepeatMinutes||5;if($('settingsTeamAlertVisible'))$('settingsTeamAlertVisible').value=appSettings.teamAlertVisibleSeconds||60;if($('settingsTeamAlertRepeat'))$('settingsTeamAlertRepeat').value=appSettings.teamAlertRepeatMinutes||5;if($('settingsReadyAlertVisible'))$('settingsReadyAlertVisible').value=appSettings.readyAlertVisibleSeconds||30;if($('settingsLabelRequestAlertVisible'))$('settingsLabelRequestAlertVisible').value=appSettings.labelRequestAlertVisibleSeconds||30;if($('settingsFifo'))$('settingsFifo').value=appSettings.carimboFifoEnabled===false?'false':'true';if($('settingsHidePackageQuantity'))$('settingsHidePackageQuantity').value=appSettings.hidePackageQuantityUntilStart===false?'false':'true';updateTimeLabels()}
let panelAutoRefreshBusy=false,panelLastSignature='',panelLastRenderAt=0,panelLiveRefs=[],panelLiveMode='',panelLiveReady=false,panelLiveError=false,panelLiveGeneration=0,panelLiveBootstrapping=false,panelLiveMaps={},panelLiveQueryMaps={};
function stopPanelDataListeners(resetError=true){
 panelLiveGeneration++;panelLiveRefs.forEach(({ref,handlers})=>Object.entries(handlers).forEach(([event,handler])=>ref.off(event,handler)));panelLiveRefs=[];panelLiveMode='';panelLiveReady=false;if(resetError)panelLiveError=false;
}
function panelRowsForQueries(path){const merged=new Map();for(const [queryKey,rows] of Object.entries(panelLiveQueryMaps)){if(!queryKey.startsWith(path+'|'))continue;for(const [id,row] of rows)merged.set(id,row)}return [...merged.values()]}
function panelRequestQueries(mode){
 const root=FB.ref('requests'),date=mode==='stock'?($('stockHistoryDate')?.value||productionDateKey(new Date())):($('panelHistoryDate')?.value||productionDateKey(new Date())),number=mode==='stock'?$('stockRequestNumber')?.value:$('panelRequestNumber')?.value,code=mode==='stock'?$('stockCodeSearch')?.value:$('panelCodeSearch')?.value,typeFilter=mode==='carimbo'?String($('panelRequestType')?.value||'').toLowerCase():'',limit=completedRequestsLimitForCurrentUser(),queries=[];
 const queryMode=mode==='stock'||mode==='pce'?'stock':'carimbo',visibleTypes=fbPanelTypesVisible(queryMode,me||{}).filter(type=>!typeFilter||type===typeFilter);
 if(number)queries.push(['number',root.orderByChild('number').equalTo(Number(String(number).replace(/^0+/,'')))]);
 else if(code)queries.push(['date-code',fbPanelDayCodeQuery(root,date,code)]);
 else{for(const type of visibleTypes)for(const status of ['aguardando','em-execucao'])queries.push(['active-'+status+'-'+type,root.orderByChild('panelActiveTypeKey').equalTo(status+'|'+type)]);const bounds=fbProductionDateBounds(date);if(bounds){for(const type of fbCompletedTypesVisible(queryMode).filter(type=>!typeFilter||type===typeFilter))queries.push(['completed-'+type,fbCompletedTypeDayQuery(root,date,type,limit)]);if(fbCanSeeCancelledRequests())queries.push(['cancelled',root.orderByChild('cancelledAt').startAt(bounds.start).endAt(bounds.end).limitToLast(12)])}}
 return queries.map(([key,query])=>({key,path:'requests',query}));
}
function panelAdvanceQueries(){const root=FB.ref('advances'),date=advancePanelDate||$('panelHistoryDate')?.value||productionDateKey(new Date()),historyDate=$('panelHistoryDate')?.value||productionDateKey(new Date()),code=$('panelCodeSearch')?.value||'',limit=completedRequestsLimitForCurrentUser(),queries=[];if(code)queries.push(['date-code',fbAdvancePanelDayCodeQuery(root,historyDate,code)]);else{if(date)for(const type of fbPanelTypesVisible('carimbo',me||{}))queries.push(['pending-'+type,root.orderByChild('advancePanelDayTypeKey').equalTo(date+'|'+type)]);const bounds=fbProductionDateBounds(historyDate);if(bounds)for(const type of fbCompletedTypesVisible('carimbo'))queries.push(['picked-'+type,fbPickedTypeDayQuery(root,historyDate,type,limit)])}return queries.map(([key,query])=>({key,path:'advances',query}));}
async function readPanelCollectionLive(path,queryKey,query,onChange,generation){
 const ref=query,rows=new Map(),pending=[];let initializing=true;
 const apply=(event,key,value)=>{if(event==='child_removed'){rows.delete(String(key));return}if(value&&typeof value==='object')rows.set(String(key),{...value,id:value.id||key});else rows.set(String(key),value)};
 const handlers={};['child_added','child_changed','child_removed'].forEach(event=>{handlers[event]=snapshot=>{apply(event,snapshot.key,snapshot.val());if(initializing||panelLiveBootstrapping)pending.push([event,snapshot.key,snapshot.val()]);else if(generation===panelLiveGeneration)onChange(panelRowsForQueries(path))};ref.on(event,handlers[event],error=>{console.error('Atualização do painel:',error);if(generation===panelLiveGeneration){panelLiveError=true;stopPanelDataListeners(false);scheduleAutoRefresh()}})});
 panelLiveRefs.push({ref,handlers});const snapshot=await ref.once('value');if(generation!==panelLiveGeneration)return [];
 rows.clear();const initial=snapshot.val()||{};Object.entries(initial).forEach(([key,value])=>{if(value&&typeof value==='object')rows.set(String(key),{...value,id:value.id||key})});panelLiveQueryMaps[path+'|'+queryKey]=rows;
 pending.splice(0).forEach(([event,key,value])=>apply(event,key,value));initializing=false;pending.splice(0).forEach(([event,key,value])=>apply(event,key,value));return [...rows.values()];
}
function panelCollectionChanged(path,rows){
 if(path==='requests'){requests=rows;detectNewRequests(rows)}else if(path==='advances'){advances=rows;renderAdvanceList()}
 const carimbo=$('painel')?.classList.contains('active'),pce=$('painelestoque')?.classList.contains('active');
 if(carimbo){render();checkLate()}if(pce)renderStock();renderReadyItemAlert();
}
async function startPanelDataListeners(mode){
 stopPanelDataListeners();panelLiveMode=mode;panelLiveBootstrapping=true;panelLiveMaps={};panelLiveQueryMaps={};const generation=panelLiveGeneration,date=mode==='stock'?($('stockHistoryDate')?.value||productionDateKey(new Date())):($('panelHistoryDate')?.value||productionDateKey(new Date())),code=mode==='stock'?$('stockCodeSearch')?.value:$('panelCodeSearch')?.value;if(code)await fbEnsurePanelDayCodeIndex(date);else{await fbEnsurePanelActiveTypeIndex();await fbEnsureCompletedTypeDayIndex(date)}if(mode==='carimbo'){if(code)await fbEnsureAdvancePanelDayCodeIndex($('panelHistoryDate')?.value||date);else{await fbEnsureAdvancePanelTypeIndex(advancePanelDate||productionDateKey(new Date()));await fbEnsurePickedTypeDayIndex($('panelHistoryDate')?.value||date)}}if(generation!==panelLiveGeneration)return;const defs=panelRequestQueries(mode);if(mode==='carimbo')defs.push(...panelAdvanceQueries());
 await Promise.all(defs.map(def=>readPanelCollectionLive(def.path,def.key,def.query,rows=>panelCollectionChanged(def.path,rows),generation)));
 if(generation!==panelLiveGeneration)return;
 requests=panelRowsForQueries('requests');if(mode==='carimbo')advances=panelRowsForQueries('advances');panelLiveBootstrapping=false;detectNewRequests(requests);panelLiveReady=true;panelLiveError=false;scheduleAutoRefresh();
}
let panelQueryDebounce=null;function reloadPanelQuery(){if(panelQueryDebounce)clearTimeout(panelQueryDebounce);panelQueryDebounce=setTimeout(()=>{stopPanelDataListeners();panelLiveError=false;refreshActivePanel().catch(()=>{})},300)}
async function refreshActivePanel(){
 if(!me||document.hidden||panelAutoRefreshBusy)return;
 const carimbo=$('painel')?.classList.contains('active'),pce=$('painelestoque')?.classList.contains('active');if(!carimbo&&!pce)return;
 const mode=carimbo?'carimbo':'pce';
 if(panelLiveError){panelAutoRefreshBusy=true;try{const jobs=[apiCall(panelQueryAction(carimbo?'carimbo':'stock'))];if(carimbo)jobs.push(apiCall(panelAdvanceQueryAction()));const values=await Promise.all(jobs);detectNewRequests(values[0]);requests=values[0]||[];if(carimbo)advances=values[1]||[];if(carimbo){render();checkLate()}else renderStock();renderReadyItemAlert()}finally{panelAutoRefreshBusy=false}return;}
 if(panelLiveReady&&panelLiveMode===mode){if(carimbo){render();checkLate()}else renderStock();return;}
 panelAutoRefreshBusy=true;
 try{
  try{await startPanelDataListeners(mode)}catch(error){console.warn('Atualização em tempo real indisponível; usando consulta espaçada.',error);panelLiveError=true;stopPanelDataListeners(false);const jobs=[apiCall(panelQueryAction(carimbo?'carimbo':'stock'))];if(carimbo)jobs.push(apiCall(panelAdvanceQueryAction()));const values=await Promise.all(jobs);detectNewRequests(values[0]);requests=values[0]||[];if(carimbo)advances=values[1]||[];}
  if(carimbo&&$('painel')?.classList.contains('active')){render();checkLate()}if(pce&&$('painelestoque')?.classList.contains('active'))renderStock();renderReadyItemAlert();
 }finally{panelAutoRefreshBusy=false;}
}
function scheduleAutoRefresh(){if(autoRefreshTimer)clearInterval(autoRefreshTimer);if(panelLiveReady){autoRefreshTimer=null;updateTimeLabels();return;}let seconds=Math.max(60,Number(appSettings.panelRefreshSeconds||60));autoRefreshTimer=setInterval(()=>{refreshActivePanel().catch(()=>{})},seconds*1000);updateTimeLabels()}

async function loadTimeSettings(){try{let s=await apiCall('getSettings');appSettings={panelRefreshSeconds:Math.max(60,Number(s.panelRefreshSeconds)||60),lateAlertMinutes:Number(s.lateAlertMinutes)||30,executionAlertMinutes:Number(s.executionAlertMinutes)||30,reminderVisibleMinutes:Number(s.reminderVisibleMinutes)||1,reminderRepeatMinutes:Number(s.reminderRepeatMinutes)||5,teamAlertVisibleSeconds:Number(s.teamAlertVisibleSeconds)||60,teamAlertRepeatMinutes:Number(s.teamAlertRepeatMinutes)||5,readyAlertVisibleSeconds:Number(s.readyAlertVisibleSeconds)||30,labelRequestAlertVisibleSeconds:Number(s.labelRequestAlertVisibleSeconds)||30,carimboFifoEnabled:s.carimboFifoEnabled!==false,hidePackageQuantityUntilStart:s.hidePackageQuantityUntilStart!==false,dashboardRefreshMode:s.dashboardRefreshMode==='realtime'?'realtime':'interval',dashboardRefreshMinutes:Number(s.dashboardRefreshMinutes)||30}}catch(e){appSettings={panelRefreshSeconds:60,lateAlertMinutes:30,executionAlertMinutes:30,reminderVisibleMinutes:1,reminderRepeatMinutes:5,teamAlertVisibleSeconds:60,teamAlertRepeatMinutes:5,readyAlertVisibleSeconds:30,labelRequestAlertVisibleSeconds:30,carimboFifoEnabled:true,hidePackageQuantityUntilStart:true}}renderTimeSettings();scheduleAutoRefresh()}
async function saveTimeSettings(){
 let panelRefreshSeconds=Number($('settingsRefresh').value),
     lateAlertMinutes=Number($('settingsLate').value),
     executionAlertMinutes=Number($('settingsExecution').value),
     reminderVisibleMinutes=Number(appSettings.reminderVisibleMinutes||1),
     reminderRepeatMinutes=Number(appSettings.reminderRepeatMinutes||5),
     teamAlertVisibleSeconds=Number($('settingsTeamAlertVisible').value),
     teamAlertRepeatMinutes=Number($('settingsTeamAlertRepeat').value),
     readyAlertVisibleSeconds=Number($('settingsReadyAlertVisible').value),
     labelRequestAlertVisibleSeconds=Number($('settingsLabelRequestAlertVisible').value),
     carimboFifoEnabled=$('settingsFifo')?.value!=='false',
     hidePackageQuantityUntilStart=$('settingsHidePackageQuantity')?.value!=='false';
 if(!Number.isInteger(panelRefreshSeconds)||panelRefreshSeconds<60||panelRefreshSeconds>300)return alert('A consulta de segurança deve ficar entre 60 e 300 segundos.');
 if(!Number.isInteger(lateAlertMinutes)||lateAlertMinutes<1||lateAlertMinutes>240)return alert('Limite de espera inválido.');
 if(!Number.isInteger(executionAlertMinutes)||executionAlertMinutes<1||executionAlertMinutes>240)return alert('Limite de execução inválido.');
 if(!Number.isInteger(reminderVisibleMinutes)||reminderVisibleMinutes<1||reminderVisibleMinutes>60)return alert('Tempo visível do lembrete inválido.');
 if(!Number.isInteger(reminderRepeatMinutes)||reminderRepeatMinutes<1||reminderRepeatMinutes>240)return alert('Intervalo do lembrete inválido.');
 if(!Number.isInteger(teamAlertVisibleSeconds)||teamAlertVisibleSeconds<5||teamAlertVisibleSeconds>600)return alert('Tempo da rotina atrasada deve ficar entre 5 e 600 segundos.');
 if(!Number.isInteger(teamAlertRepeatMinutes)||teamAlertRepeatMinutes<1||teamAlertRepeatMinutes>240)return alert('Repetição da rotina atrasada deve ficar entre 1 e 240 minutos.');
 if(!Number.isInteger(readyAlertVisibleSeconds)||readyAlertVisibleSeconds<5||readyAlertVisibleSeconds>600)return alert('Tempo do aviso de item pronto deve ficar entre 5 e 600 segundos.');
 if(!Number.isInteger(labelRequestAlertVisibleSeconds)||labelRequestAlertVisibleSeconds<5||labelRequestAlertVisibleSeconds>600)return alert('Tempo do aviso de etiqueta solicitada deve ficar entre 5 e 600 segundos.');
 try{
   let s=await apiCall('saveSettings','POST',{panelRefreshSeconds,lateAlertMinutes,executionAlertMinutes,reminderVisibleMinutes,reminderRepeatMinutes,teamAlertVisibleSeconds,teamAlertRepeatMinutes,readyAlertVisibleSeconds,labelRequestAlertVisibleSeconds,carimboFifoEnabled,hidePackageQuantityUntilStart});
   appSettings={...appSettings,...s};renderTimeSettings();scheduleAutoRefresh();hidePersistentReminderNotice(true);renderPersistentReminderNotice();resetTeamAlertCycle();renderTeamTaskPersistentAlert();$('settingsMsg').textContent='Configurações salvas com sucesso.'
 }catch(e){alert(e.message)}
}
