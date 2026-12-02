function fbProductionDateBounds(key){
 const match=String(key||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!match)return null;
 const y=Number(match[1]),m=Number(match[2])-1,d=Number(match[3]);
 const start=new Date(y,m,d,1,31,0,0),end=new Date(y,m,d+1,1,30,59,999);
 return {start:start.toISOString(),end:end.toISOString()};
}
async function fbQueryRows(query){const snap=await query.once('value'),raw=snap.val()||{};return Object.entries(raw).filter(([,x])=>x&&typeof x==='object').map(([key,x])=>({...x,id:x.id||key}))}
function fbPanelTypeDefaultVisible(user,mode,type){const screen=mode==='stock'||mode==='pce'?'stock':'carimbo',key=String(type||'embalagem').toLowerCase()==='pacote'?'embalagem':String(type||'embalagem').toLowerCase(),username=String(user?.username||'').trim().toLowerCase(),name=String(user?.name||'').trim().toLowerCase();if(screen==='stock')return ['bobina','interfolha','stretch'].includes(key);if(['bobina','interfolha','stretch'].includes(key))return false;if(username==='pce'||name==='pce')return key==='sal';if(username==='etiqueta'||name==='etiqueta')return key==='etiqueta';return ['embalagem','etiqueta','sal'].includes(key)}
function fbPanelTypeAllowed(type,mode='carimbo',user=me||{}){const screen=mode==='stock'||mode==='pce'?'stock':'carimbo',key=String(type||'embalagem').toLowerCase()==='pacote'?'embalagem':String(type||'embalagem').toLowerCase(),map=user?.panelTypeVisibility?.[screen];return map&&Object.prototype.hasOwnProperty.call(map,key)?map[key]!==false:fbPanelTypeDefaultVisible(user,screen,key)}
function fbPanelTypesVisible(mode='carimbo',user=me||{}){return ['embalagem','etiqueta','sal','bobina','interfolha','stretch'].filter(type=>fbPanelTypeAllowed(type,mode,user))}
function fbCompletedTypesVisible(mode='carimbo'){const user=fbPermUser(),visibility=user.completedTypeVisibility||{};if(user.showCompletedRequests===false)return [];return fbPanelTypesVisible(mode,user).filter(type=>visibility[type]!==false)}
function fbPanelActiveTypeKey(row){const status=String(row?.status||'').toLowerCase();if(!['aguardando','em-execucao'].includes(status))return null;const raw=String(row?.requestType||'embalagem').toLowerCase(),type=raw==='pacote'?'embalagem':raw;return status+'|'+type}
function fbPreparePanelRequest(row){const out={...row},key=fbPanelActiveTypeKey(out);if(key)out.panelActiveTypeKey=key;else delete out.panelActiveTypeKey;return out}
function fbAdvancePanelDayTypeKey(row,date){const type=String(row?.type||'embalagem').toLowerCase()==='pacote'?'embalagem':String(row?.type||'embalagem').toLowerCase();return row&&date&&advanceIsPending(row)?String(date)+'|'+type:null}
function fbPreparePanelAdvance(row){const out={...row},key=fbAdvancePanelDayTypeKey(out,out.forDate);if(key)out.advancePanelDayTypeKey=key;else delete out.advancePanelDayTypeKey;return out}
async function fbEnsureAdvancePanelTypeIndex(date){const key=String(date||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(key))return;const marker=FB.ref('request_index_migrations/advancePanelType/'+key),done=await marker.once('value');if(done.val()===true)return;const snap=await FB.ref('advances').orderByChild('forDate').equalTo(key).once('value'),updates={};for(const [id,row] of Object.entries(snap.val()||{})){if(!row)continue;const index=fbAdvancePanelDayTypeKey(row,key);if(index&&row.advancePanelDayTypeKey!==index)updates['advances/'+id+'/advancePanelDayTypeKey']=index}if(Object.keys(updates).length)await FB.ref().update(updates);await marker.set(true)}
async function fbEnsurePanelActiveTypeIndex(){const marker=FB.ref('request_index_migrations/panelActiveType/v1'),done=await marker.once('value');if(done.val()===true)return;const root=FB.ref('requests'),snaps=await Promise.all(['aguardando','em-execucao'].map(status=>root.orderByChild('status').equalTo(status).once('value'))),updates={};for(const snap of snaps)for(const [id,row] of Object.entries(snap.val()||{})){if(!row)continue;const key=fbPanelActiveTypeKey(row);if(key&&row.panelActiveTypeKey!==key)updates['requests/'+id+'/panelActiveTypeKey']=key}if(Object.keys(updates).length)await FB.ref().update(updates);await marker.set(true)}
function fbCanSeeCancelledRequests(){return fbPermUser().showCancelledRequests!==false}
function fbCompletedTypeDayPrefix(date,type){const canonical=String(type||'embalagem').toLowerCase()==='pacote'?'embalagem':String(type||'embalagem').toLowerCase();return String(date)+'|'+canonical+'|'}
function fbCompletedTypeDayKey(row,date){let type=String(row?.requestType||'embalagem').toLowerCase();if(type==='pacote')type='embalagem';return fbCompletedTypeDayPrefix(date,type)+String(Number(row?.number)||0).padStart(12,'0')}
function fbCompletedTypeDayQuery(root,date,type,limit){const prefix=fbCompletedTypeDayPrefix(date,type);return root.orderByChild('completedTypeDayKey').startAt(prefix).endAt(prefix+'\uf8ff').limitToLast(Math.max(1,Number(limit)||12))}
function fbCompletedTypeDayCodePrefix(date,type,code){return fbCompletedTypeDayPrefix(date,type)+fbCode(code)+'|'}
function fbCompletedTypeDayCodeKey(row,date){return fbCompletedTypeDayCodePrefix(date,row?.requestType||'embalagem',row?.code)+String(Number(row?.number)||0).padStart(12,'0')}
function fbCompletedTypeDayCodeQuery(root,date,type,code,limit){const prefix=fbCompletedTypeDayCodePrefix(date,type,code);return root.orderByChild('completedTypeDayCodeKey').startAt(prefix).endAt(prefix+'\uf8ff').limitToLast(Math.max(200,Number(limit)||12))}
function fbPanelDayCodePrefix(date,code){return String(date)+'|'+fbCode(code)+'|'}
function fbPanelDayCodeKey(row,date){return fbPanelDayCodePrefix(date,row?.code)+String(Number(row?.number)||0).padStart(12,'0')}
function fbPanelDayCodeQuery(root,date,code){const prefix=fbPanelDayCodePrefix(date,code);return root.orderByChild('panelDayCodeKey').startAt(prefix).endAt(prefix+'\uf8ff')}
function fbCancelledDayCodePrefix(date,code){return String(date)+'|'+fbCode(code)+'|'}
function fbCancelledDayCodeKey(row,date){return fbCancelledDayCodePrefix(date, row?.code)+String(Number(row?.number)||0).padStart(12,'0')}
function fbCancelledDayCodeQuery(root,date,code){const prefix=fbCancelledDayCodePrefix(date,code);return root.orderByChild('cancelledDayCodeKey').startAt(prefix).endAt(prefix+'\uf8ff').limitToLast(200)}
function fbPickedTypeDayPrefix(date,type){const canonical=String(type||'embalagem').toLowerCase()==='pacote'?'embalagem':String(type||'embalagem').toLowerCase();return String(date)+'|'+canonical+'|'}
function fbPickedTypeDayKey(row,stamp){const date=productionDateKey(stamp||row?.pickedUpAt),type=String(row?.type||'embalagem').toLowerCase()==='pacote'?'embalagem':String(row?.type||'embalagem').toLowerCase();return fbPickedTypeDayPrefix(date,type)+String(Number(row?.number)||0).padStart(12,'0')}
function fbPickedTypeDayQuery(root,date,type,limit){const prefix=fbPickedTypeDayPrefix(date,type);return root.orderByChild('pickedTypeDayKey').startAt(prefix).endAt(prefix+'\uf8ff').limitToLast(Math.max(1,Number(limit)||12))}
function fbPickedTypeDayCodePrefix(date,type,code){return fbPickedTypeDayPrefix(date,type)+fbCode(code)+'|'}
function fbPickedTypeDayCodeKey(row,stamp){return fbPickedTypeDayCodePrefix(productionDateKey(stamp||row?.pickedUpAt),row?.type||'embalagem',row?.code)+String(Number(row?.number)||0).padStart(12,'0')}
function fbPickedTypeDayCodeQuery(root,date,type,code,limit){const prefix=fbPickedTypeDayCodePrefix(date,type,code);return root.orderByChild('pickedTypeDayCodeKey').startAt(prefix).endAt(prefix+'\uf8ff').limitToLast(Math.max(200,Number(limit)||12))}
function fbAdvancePanelDayCodePrefix(date,code){return String(date)+'|'+fbCode(code)+'|'}
function fbAdvancePanelDayCodeKey(row,date){return fbAdvancePanelDayCodePrefix(date,row?.code)+String(Number(row?.number)||0).padStart(12,'0')}
function fbAdvancePanelDayCodeQuery(root,date,code){const prefix=fbAdvancePanelDayCodePrefix(date,code);return root.orderByChild('advancePanelDayCodeKey').startAt(prefix).endAt(prefix+'\uf8ff')}
async function fbEnsureAdvancePanelDayCodeIndex(date){const key=String(date||''),bounds=fbProductionDateBounds(key);if(!bounds)return;const marker=FB.ref('request_index_migrations/advancePanelDayCode/'+key),done=await marker.once('value');if(done.val()===true)return;const root=FB.ref('advances'),[forDateSnap,pickedSnap]=await Promise.all([root.orderByChild('forDate').equalTo(key).once('value'),root.orderByChild('pickedUpAt').startAt(bounds.start).endAt(bounds.end).once('value')]),rows=new Map(),updates={};for(const snap of [forDateSnap,pickedSnap])for(const [id,row] of Object.entries(snap.val()||{}))rows.set(id,row);for(const [id,row] of rows){if(!row)continue;const relevantDate=advanceIsDelivered(row)?productionDateKey(row.pickedUpAt):String(row.forDate||'');if(relevantDate!==key)continue;updates['advances/'+id+'/advancePanelDayCodeKey']=fbAdvancePanelDayCodeKey(row,key)}if(Object.keys(updates).length)await FB.ref().update(updates);await marker.set(true)}
async function fbEnsureCompletedTypeDayIndex(date){
 const key=String(date||''),bounds=fbProductionDateBounds(key);if(!bounds)return;
 const marker=FB.ref('request_index_migrations/completedTypeDay/'+key),done=await marker.once('value');if(done.val()===true)return;
 const snap=await FB.ref('requests').orderByChild('finishedAt').startAt(bounds.start).endAt(bounds.end).once('value'),raw=snap.val()||{},updates={};
 for(const [id,row] of Object.entries(raw)){if(!row||row.status!=='concluido'||row.completedTypeDayKey)continue;updates['requests/'+id+'/completedTypeDayKey']=fbCompletedTypeDayKey(row,key)}
 if(Object.keys(updates).length)await FB.ref().update(updates);
 await marker.set(true);
}
async function fbEnsurePickedTypeDayIndex(date){
 const key=String(date||''),bounds=fbProductionDateBounds(key);if(!bounds)return;
 const marker=FB.ref('request_index_migrations/pickedTypeDay/'+key),done=await marker.once('value');if(done.val()===true)return;
 const snap=await FB.ref('advances').orderByChild('pickedUpAt').startAt(bounds.start).endAt(bounds.end).once('value'),raw=snap.val()||{},updates={};
 for(const [id,row] of Object.entries(raw)){if(!row||!advanceIsDelivered(row)||row.pickedTypeDayKey)continue;updates['advances/'+id+'/pickedTypeDayKey']=fbPickedTypeDayKey(row,row.pickedUpAt)}
 if(Object.keys(updates).length)await FB.ref().update(updates);
 await marker.set(true);
}
async function fbEnsurePickedTypeDayCodeIndex(date){
 const key=String(date||''),bounds=fbProductionDateBounds(key);if(!bounds)return;
 const marker=FB.ref('request_index_migrations/pickedTypeDayCode/'+key),done=await marker.once('value');if(done.val()===true)return;
 const snap=await FB.ref('advances').orderByChild('pickedUpAt').startAt(bounds.start).endAt(bounds.end).once('value'),updates={};
 for(const [id,row] of Object.entries(snap.val()||{})){if(!row||!advanceIsDelivered(row))continue;updates['advances/'+id+'/pickedTypeDayKey']=row.pickedTypeDayKey||fbPickedTypeDayKey(row,row.pickedUpAt);updates['advances/'+id+'/pickedTypeDayCodeKey']=row.pickedTypeDayCodeKey||fbPickedTypeDayCodeKey(row,row.pickedUpAt)}
 if(Object.keys(updates).length)await FB.ref().update(updates);
 await FB.ref('request_index_migrations/pickedTypeDay/'+key).set(true);await marker.set(true);
}
async function fbEnsurePanelDayCodeIndex(date){
 const key=String(date||''),bounds=fbProductionDateBounds(key);if(!bounds)return;
 const marker=FB.ref('request_index_migrations/panelDayCodeV2/'+key),done=await marker.once('value');if(done.val()===true)return;
 const root=FB.ref(),snaps=await Promise.all(['createdAt','finishedAt','cancelledAt'].map(field=>root.child('requests').orderByChild(field).startAt(bounds.start).endAt(bounds.end).once('value'))),updates={},rows=new Map();
 for(const snap of snaps)for(const [id,row] of Object.entries(snap.val()||{}))rows.set(id,row);
 for(const [id,row] of rows){if(!row)continue;let rowDate=row.status==='concluido'?productionDateKey(row.finishedAt):row.status==='cancelado'?productionDateKey(row.cancelledAt):productionDateKey(row.createdAt);if(rowDate!==key)continue;updates['requests/'+id+'/panelDayCodeKey']=fbPanelDayCodeKey(row,key);if(row.status==='concluido'){updates['requests/'+id+'/completedTypeDayKey']=row.completedTypeDayKey||fbCompletedTypeDayKey(row,key);updates['requests/'+id+'/completedTypeDayCodeKey']=row.completedTypeDayCodeKey||fbCompletedTypeDayCodeKey(row,key)}if(row.status==='cancelado')updates['requests/'+id+'/cancelledDayCodeKey']=row.cancelledDayCodeKey||fbCancelledDayCodeKey(row,key)}
 if(Object.keys(updates).length)await root.update(updates);
 await FB.ref('request_index_migrations/completedTypeDay/'+key).set(true);await FB.ref('request_index_migrations/panelDayCode/'+key).set(true);await marker.set(true);
}
async function fbListPanelRequests(params={}){
 const user=fbPermUser(),limit=Math.max(1,Math.min(10000,Number(params.limit)||Number(user.completedRequestsLimit)||12)),date=String(params.date||productionDateKey(new Date())),number=String(params.number||''),code=String(params.code||''),mode=String(params.mode||'carimbo'),typeFilter=String(params.type||'').toLowerCase();
 const root=FB.ref('requests'),jobs=[],visibleTypes=fbPanelTypesVisible(mode,user).filter(type=>!typeFilter||type===typeFilter);
 if(number){jobs.push(fbQueryRows(root.orderByChild('number').equalTo(Number(number))))}
 else if(code){await fbEnsurePanelDayCodeIndex(date);jobs.push(fbQueryRows(fbPanelDayCodeQuery(root,date,code)))}
 else{
  await fbEnsurePanelActiveTypeIndex();for(const type of visibleTypes)for(const status of ['aguardando','em-execucao'])jobs.push(fbQueryRows(root.orderByChild('panelActiveTypeKey').equalTo(status+'|'+type)));
  await fbEnsureCompletedTypeDayIndex(date);
  const bounds=fbProductionDateBounds(date);
  if(bounds){for(const type of fbCompletedTypesVisible(mode).filter(type=>!typeFilter||type===typeFilter))jobs.push(fbQueryRows(fbCompletedTypeDayQuery(root,date,type,limit)));if(fbCanSeeCancelledRequests())jobs.push(fbQueryRows(root.orderByChild('cancelledAt').startAt(bounds.start).endAt(bounds.end).limitToLast(12)))}
 }
 const batches=await Promise.all(jobs),rows=new Map();for(const batch of batches)for(const row of batch)rows.set(String(row.id),row);
 return [...rows.values()].filter(row=>!typeFilter||(String(row.requestType||'embalagem').toLowerCase()==='pacote'?'embalagem':String(row.requestType||'embalagem').toLowerCase())===typeFilter).filter(row=>row.status!=='concluido'||fbCompletedTypesVisible(mode).includes(String(row.requestType||'embalagem').toLowerCase()==='pacote'?'embalagem':String(row.requestType||'embalagem').toLowerCase())).filter(row=>row.status!=='cancelado'||fbCanSeeCancelledRequests());
}
function fbDateRangeBounds(startKey,endKey){const a=fbProductionDateBounds(startKey),b=fbProductionDateBounds(endKey);return a&&b?{start:a.start,end:b.end}:null}
async function fbListDashboardRequests(params={}){
 const bounds=fbDateRangeBounds(String(params.start||''),String(params.end||''));if(!bounds)return [];
 const root=FB.ref('requests'),jobs=['createdAt','finishedAt','cancelledAt'].map(field=>fbQueryRows(root.orderByChild(field).startAt(bounds.start).endAt(bounds.end))),rows=new Map();for(const batch of await Promise.all(jobs))for(const row of batch)rows.set(String(row.id),row);return [...rows.values()];
}
async function fbListDashboardAdvances(params={}){
 const bounds=fbDateRangeBounds(String(params.start||''),String(params.end||''));if(!bounds)return [];
 return fbQueryRows(FB.ref('advances').orderByChild('forDate').startAt(String(params.start)).endAt(String(params.end)));
}
async function fbListReportRequests(params={}){
 const start=String(params.start||''),end=String(params.end||'');if(!start&&!end)return fbArr(await fbRead('requests'));
 const bounds=fbDateRangeBounds(start||'2000-01-01',end||'2100-12-31');if(!bounds)return [];
 const root=FB.ref('requests'),jobs=['createdAt','finishedAt','startedAt','cancelledAt'].map(field=>fbQueryRows(root.orderByChild(field).startAt(bounds.start).endAt(bounds.end))),rows=new Map();for(const batch of await Promise.all(jobs))for(const row of batch)rows.set(String(row.id),row);return [...rows.values()];
}
async function fbListPanelAdvances(params={}){
 const date=String(params.date||productionDateKey(new Date())),historyDate=String(params.historyDate||date),limit=Math.max(1,Math.min(10000,Number(params.limit)||12)),code=String(params.code||''),root=FB.ref('advances'),jobs=[];
 if(code){await fbEnsureAdvancePanelDayCodeIndex(historyDate);jobs.push(fbQueryRows(fbAdvancePanelDayCodeQuery(root,historyDate,code)))}else if(date){await fbEnsureAdvancePanelTypeIndex(date);for(const type of fbPanelTypesVisible('carimbo',fbPermUser()))jobs.push(fbQueryRows(root.orderByChild('advancePanelDayTypeKey').equalTo(date+'|'+type)))}
 if(!code){await fbEnsurePickedTypeDayIndex(historyDate);const bounds=fbProductionDateBounds(historyDate);if(bounds)for(const type of fbCompletedTypesVisible('carimbo'))jobs.push(fbQueryRows(fbPickedTypeDayQuery(root,historyDate,type,limit)))}
 const rows=new Map();for(const batch of await Promise.all(jobs))for(const row of batch)rows.set(String(row.id),row);return [...rows.values()].filter(row=>fbPanelTypeAllowed(row.type,'carimbo',fbPermUser())&&(!advanceIsDelivered(row)||fbCompletedTypesVisible('carimbo').includes(String(row.type||'embalagem').toLowerCase()==='pacote'?'embalagem':String(row.type||'embalagem').toLowerCase())));
}
function panelQueryAction(mode){const date=mode==='stock'?($('stockHistoryDate')?.value||productionDateKey(new Date())):($('panelHistoryDate')?.value||productionDateKey(new Date())),number=mode==='stock'?$('stockRequestNumber')?.value:$('panelRequestNumber')?.value,code=mode==='stock'?$('stockCodeSearch')?.value:$('panelCodeSearch')?.value,type=mode==='carimbo'?$('panelRequestType')?.value||'':'',limit=completedRequestsLimitForCurrentUser();return 'listPanelRequests&mode='+encodeURIComponent(mode)+'&date='+encodeURIComponent(date)+'&number='+encodeURIComponent(String(number||'').replace(/^0+/,''))+'&code='+encodeURIComponent(String(code||''))+'&type='+encodeURIComponent(type)+'&limit='+limit}
function panelAdvanceQueryAction(historyDate=$('panelHistoryDate')?.value||productionDateKey(new Date())){const code=$('panelCodeSearch')?.value||'';return 'listPanelAdvances&date='+encodeURIComponent(advancePanelDate||productionDateKey(new Date()))+'&historyDate='+encodeURIComponent(historyDate)+'&limit='+completedRequestsLimitForCurrentUser()+'&code='+encodeURIComponent(code)}
