async function firebaseApiCall(rawAction,method='GET',body=null){
 let [action,...qp]=String(rawAction||'').split('&'), params={};
 qp.forEach(p=>{let i=p.indexOf('=');params[decodeURIComponent(i<0?p:p.slice(0,i))]=decodeURIComponent(i<0?'':p.slice(i+1))});
 if(action==='apiVersion')return {ok:true,version:'23.8',dadosFinalizacao:true,security:'firebase'};
 if(action==='login'){
   let username=fbNorm(body?.username),pass=String(body?.password||'');
   if(!username||!pass)throw new Error('Informe usuário e senha.');
   fbSystemUser=null;
   await fbSignIn(username,pass);
   let profile=await fbLoadProfile(FBA.currentUser.uid);
   if(!profile){await FBA.signOut();throw new Error('Este acesso ainda não tem perfil no sistema. Procure um administrador.')}
   if(profile.active===false){await FBA.signOut();throw new Error('Este usuário está inativo. Procure um administrador.')}
   fbSystemUser=profile;
   await fbAudit('login',{username:profile.username});
   return {ok:true,user:fbPermUser()};
 }
 if(action==='logout'){try{await FBA.signOut()}finally{fbSystemUser=null}return {ok:true}}
 if(action==='me'){
   const cu=FBA.currentUser;
   if(!cu){const e=new Error('Sessão encerrada.');e.silent=true;throw e}
   if(cu.isAnonymous){await FBA.signOut();const e=new Error('Sessão antiga encerrada. Entre novamente.');e.silent=true;throw e}
   let u=await fbResolveSystemUser();
   if(!u){await FBA.signOut();const e=new Error('Faça login no sistema.');e.silent=true;throw e}
   return {ok:true,user:u};
 }
 if(!FBA.currentUser)throw new Error('Faça login no Firebase.');

 if(action==='listPanelRequests')return await fbListPanelRequests(params);
 if(action==='listPanelAdvances')return await fbListPanelAdvances(params);
 if(action==='listDashboardRequests')return await fbListDashboardRequests(params);
 if(action==='listDashboardAdvances')return await fbListDashboardAdvances(params);
 if(action==='listReportRequests')return await fbListReportRequests(params);
 
 if(action==='listTeamTasks'){
   const root=FB.ref('team_tasks'),date=String(params.date||'').trim();
   const query=date?root.orderByChild('date').equalTo(date):root.orderByChild('date').limitToLast(10);
   const records=await fbQueryRows(query);
   return {records,overdue:[],duplicates:[],dashboard:null};
 }
 if(action==='listTeamTaskDashboard'){
   if(!fbCanViewTeamTaskDashboard(fbPermUser()))throw new Error('Seu usuário não tem acesso aos dashboards de Itens apontados.');
   const start=String(params.start||''),end=String(params.end||'');
   if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end))return {records:[]};
   const records=await fbQueryRows(FB.ref('team_tasks').orderByChild('date').startAt(start).endAt(end));
   return {records};
 }
 if(action==='listUsers')return await fbProfileEntries();
 if(FBMAP[action]){
   let val=await fbRead(FBMAP[action]);
   if(action==='listWms')return fbWmsRows(val);
   if(action==='getSettings')return fbObj(val);
   if(action==='staffMeta')return fbArr(val).map(e=>({matricula:e.matricula,badge:e.badge,sector:e.sector,function:e.function||'CARIMBO',shift:e.shift,responsible:e.responsible}));
   if(action==='listPersonalReminders'){let me=fbPermUser(),a=fbArr(val);return a.filter(x=>!x.user||x.user===me.username||x.username===me.username)}
   if(action==='employeeDirectory'||action==='listEmployees')return fbEmployeeRows(val,action==='listEmployees'?'cadastro':'importado');
   return fbArr(val);
 }
 if(action==='lookupEmployeeMatricula'){let e=await fbLookupEmployee(params.matricula);return e?{found:true,...e}:{found:false}}
 if(action==='securityStatus')return {ok:true,mode:'firebase',sessions:[],currentSession:'firebase',backupAvailable:true};
 if(action==='terminateSession')return {ok:true};
 if(action==='createBackup'){if(fbPermUser().role!=='admin')throw new Error('Somente o administrador pode criar backups.');let paths=['requests','advances','employees','employee_directory','profiles','products','codes','material_map','wms','wms_structure','trainings','birthdays','reminders','team_tasks','pcp','settings'];let snap={createdAt:fbNow()};for(let p of paths)snap[p]=await fbRead(p);let id=new Date().toISOString().replace(/[:.]/g,'-');await fbWrite('backups/'+id,snap);return {ok:true,id}}
 if(action==='saveSettings'){if(('dashboardRefreshMode' in body||'dashboardRefreshMinutes' in body)&&fbPermUser()?.role!=='admin')throw new Error('Somente o administrador pode alterar a atualização dos gráficos.');await fbWrite('settings',{...(await fbRead('settings')||{}),...body});await fbAudit(action,body);return await fbRead('settings')}
 if(action==='saveSessionLimit'){
   let actor=fbPermUser();if(actor.role!=='admin'&&!(actor.permissions||[]).includes('usuarios'))throw new Error('Sem permissão para alterar usuários.');
   let all=await fbProfileEntries(),hit=all.find(x=>String(x.username)===String(body?.username));
   if(!hit)throw new Error('Usuário não encontrado.');
   await fbWrite('profiles/'+hit.uid+'/maxSessions',Number(body?.maxSessions||0));return {ok:true};
 }
 if(action==='saveUser'){
   let actor=fbPermUser();
   if(actor.role!=='admin'&&!(actor.permissions||[]).includes('usuarios'))throw new Error('Sem permissão para cadastrar usuários.');
   return await fbSaveUser(body,actor);
 }
 if(action==='saveEmployee'){
   let all=fbArr(await fbRead('employees')), original=body?.originalMatricula||body?.matricula, i=all.findIndex(x=>String(x.matricula)===String(original));
   let row={...(i>=0?all[i]:{}),...body};delete row.originalMatricula;{const typed=String(body?.password||''),legacy=String((i>=0?all[i]?.password:'')||''),plain=typed||legacy;delete row.password;if(plain)row.passwordHash=await fbHashPassword(plain)}if(i>=0)all[i]=row;else all.push(row);await fbWrite('employees',all);await fbAudit(action,row);return {ok:true}
 }
 if(action==='saveProduct'){
   let all=fbArr(await fbRead('products')),code=fbCode(body?.code),i=all.findIndex(x=>fbCode(x.code)===code),row={...(i>=0?all[i]:{}),...body,code};
   if(i>=0)all[i]=row;else all.push(row);await fbWrite('products',all);return {ok:true}
 }
 if(action==='create'){
   let mat=fbNorm(body?.requesterMatricula),emp=await fbEmployee(mat);if(!emp)throw new Error('Matrícula do funcionário solicitante não encontrada.');
   let type=String(body?.requestType||'').toLowerCase();if(type==='pacote')type='embalagem';const requestUser=fbPermUser();if(requestUser.role!=='admin'&&Array.isArray(requestUser.allowedRequestTypes)&&!requestUser.allowedRequestTypes.includes(type))throw new Error('Seu usuário não possui liberação para solicitar '+({embalagem:'Embalagem',etiqueta:'Etiqueta',sal:'Sal',bobina:'Bobina',interfolha:'Interfolha',stretch:'Filme Stretch'}[type]||'este tipo')+'. Procure um administrador.');
   let qty=Number(body?.quantity||0);if(!Number.isInteger(qty)||qty<1||qty>1000)throw new Error('Quantidade deve ser inteira entre 1 e 10000.');
   if(type==='embalagem'&&body?.isReturnReplacement!==true&&body?.isReprocess!==true){
     // Etiqueta pode gerar solicitações ilimitadas e em qualquer ordem, mesmo com outros pedidos ou adiantamentos pendentes.
     // A trava de saldo de adiantamento permanece somente para Embalagem/Pacote.
     // Reprocesso também é independente: não deve ser bloqueado por adiantamentos pendentes.
     const matchingAdvances=await fbQueryRows(FB.ref('advances').orderByChild('code').equalTo(fbNorm(body?.code)));const pending=advanceRequestPending(matchingAdvances,body?.code,type,new Date(),'');
     if(pending.length){
       const balance=pending.reduce((sum,x)=>sum+advanceRemainingQty(x),0);
       throw new Error('Pedido bloqueado: existe adiantamento do item '+fbCode(body?.code)+' ('+(type==='etiqueta'?'Etiqueta':'Pacote')+') com saldo de '+balance+' UN para o turno atual. Retire todo o saldo antes de solicitar um novo pedido normal.');
     }
   }
    let savedRule=null;if(['embalagem','etiqueta'].includes(type)){const key=fbCode(body?.code);try{savedRule=await fbRead('product_rules/'+key)}catch(e){savedRule=productRules[key]||null}}
    const selection=labelApplicationForType(savedRule,type);
    if(selection.configured&&!selection.allowed)throw new Error('Produto '+fbCode(body?.code)+': '+(type==='embalagem'?'a etiqueta no PACOTE não foi habilitada':'a etiqueta na CAIXA não foi habilitada')+' em Regras por Produto. Selecione o tipo permitido.');
    let number=await fbNextNumber(),id=(crypto.randomUUID?.()||String(Date.now())).replaceAll('-','');
 let sys=requestUser,createdAt=fbNow();
 const applyLabel=selection.configured&&selection.allowed;
 let row={...body,id,number,requestType:type,processMethod:applyLabel?'etiqueta_aplicada':'carimbo',labelOnBox:!!(applyLabel&&type==='etiqueta'),labelOnPackage:!!(applyLabel&&type==='embalagem'),labelApplication:applyLabel?selection.target:'',requesterName:emp.name||'',requestedByUser:sys.username||'',requestedByUserName:sys.name||sys.username||'',createdAt,status:'aguardando',panelActiveTypeKey:'aguardando|'+type,startedAt:null,finishedAt:null,panelDayCodeKey:fbPanelDayCodeKey({...body,number},productionDateKey(createdAt))};
   delete row.priorityPassword;await fbWrite('requests/'+id,row);await fbAudit(action,row);return {ok:true,request:row}
 }
 if(action==='start'){
   let [f,emp]=await Promise.all([fbFind('requests',body?.id),fbEmployee(body?.matricula)]);if(!f)throw new Error('Solicitação não encontrada.');if(f.row.status!=='aguardando')throw new Error('Esta solicitação não está aguardando.');
   if(!emp)throw new Error('Executor não encontrado na base de funcionários.');
   await acquireCarimboExecutorLock(emp.matricula,f.key,emp);
   let tx;
   try{
    tx=await FB.ref('requests/'+f.key).transaction(current=>{
     if(!current||current.status!=='aguardando')return;
     const row={...current,status:'em-execucao',panelActiveTypeKey:'em-execucao|'+String(current.requestType||'embalagem').toLowerCase(),executorMatricula:emp.matricula,executorBadge:emp.badge||'',executorName:emp.name||'',executorShift:emp.shift||'',executorResponsible:emp.responsible||'',startedAt:fbNow()};
     return fbPreparePanelRequest(row);
    },undefined,false);
   }catch(error){await releaseCarimboExecutorLock(emp.matricula,f.key);throw error}
   if(!tx.committed){
    const latest=tx.snapshot?.val();
    if(latest?.status==='em-execucao'&&fbCode(latest.executorMatricula)===fbCode(emp.matricula))return {ok:true,request:latest};
    await releaseCarimboExecutorLock(emp.matricula,f.key);
    throw new Error('Esta solicitação não está mais aguardando. Atualize o Painel Carimbo e tente novamente.');
   }
   const row=tx.snapshot.val();await fbAudit(action,{id:row?.id||f.key,matricula:emp.matricula});return {ok:true,request:row}
 }
 if(action==='finish'){
   let [f,emp]=await Promise.all([fbFind('requests',body?.id),fbEmployee(body?.matricula)]);if(!f)throw new Error('Solicitação não encontrada.');if(!emp)throw new Error('Funcionário finalizador não encontrado.');
   let type=String(f.row.requestType||'').toLowerCase();if(['embalagem','etiqueta','sal'].includes(type)&&!fbNorm(body?.lot))throw new Error('Informe o lote antes de finalizar.');
   if(type==='sal'&&!validSaltLot(body?.lot))throw new Error('Informe o lote do sal com uma data válida em DDMMAA: 6 números, por exemplo 161026.');
   let finishedAt=fbNow(),completedDate=productionDateKey(finishedAt),completedBase={...f.row,...body,requestType:type,number:f.row.number},row={...completedBase,status:'concluido',panelActiveTypeKey:null,finishedAt,panelDayCodeKey:fbPanelDayCodeKey(completedBase,completedDate),completedTypeDayKey:fbCompletedTypeDayKey(completedBase,completedDate),completedTypeDayCodeKey:fbCompletedTypeDayCodeKey(completedBase,completedDate),finalizerMatricula:emp.matricula,finalizerBadge:emp.badge||'',finalizerName:emp.name||'',finalizerShift:emp.shift||'',finalizerResponsible:emp.responsible||''};
   if(type==='sal')row.supplier='REFISA';delete row.id;row.id=f.row.id;await fbWrite('requests/'+f.key,row);if(f.row.executorMatricula)await releaseCarimboExecutorLock(f.row.executorMatricula,f.key);await fbAudit(action,body);return {ok:true,request:row}
 }
 if(action==='cancel'){
   let f=await fbFind('requests',body?.id);if(!f)throw new Error('Solicitação não encontrada.');let emp=await fbEmployee(body?.matricula);if(!emp)throw new Error('Matrícula de cancelamento não encontrada.');
   let cancelledAt=fbNow(),cancelDate=productionDateKey(cancelledAt),row={...f.row,status:'cancelado',panelActiveTypeKey:null,cancelReason:body?.reason||'',cancelledAt,panelDayCodeKey:fbPanelDayCodeKey(f.row,cancelDate),cancelledDayCodeKey:fbCancelledDayCodeKey(f.row,cancelDate),cancelledPreviousStatus:f.row.status,cancelledDuringExecution:f.row.status==='em-execucao',cancelledByName:emp.name||'',cancelledByMatricula:emp.matricula,cancelDiscardedQuantity:body?.discardedQuantity??null,cancelDiscardLocation:body?.discardLocation||''};
   await fbWrite('requests/'+f.key,row);if(f.row.status==='em-execucao'&&f.row.executorMatricula)await releaseCarimboExecutorLock(f.row.executorMatricula,f.key);await fbAudit(action,body);return {ok:true}
 }
 
 if(action==='createAdvance'||action==='saveAdvance'){
   // Adiantamento usa a mesma sequência numérica das solicitações normais.
   // Também grava os campos operacionais necessários para aparecer no painel por data/turno.
   let number=Number(body?.number||0);if(!number)number=await fbNextNumber();
   let id=body?.id||(crypto.randomUUID?.()||String(Date.now())).replaceAll('-','');
   let ident=fbNorm(body?.matricula||body?.preparedByMatricula||'');
   let emp=ident?await fbEmployee(ident):null;
   if(ident&&!emp)throw new Error('Funcionário que fez o adiantamento não encontrado na base.');
   let qty=Number(body?.quantity||0);if(!Number.isInteger(qty)||qty<=0)throw new Error('Informe uma quantidade válida.');
   let shift=advanceShiftKey(body?.shift);if(!shift)throw new Error('Informe o turno do adiantamento.');
   let forDate=advanceDateKey(body?.forDate);if(!forDate)throw new Error('Informe a data do adiantamento.');
   let type=String(body?.type||'embalagem').toLowerCase();if(type==='pacote')type='embalagem';
   if(!['embalagem','etiqueta'].includes(type))throw new Error('Escolha Pacote/Embalagem ou Etiqueta.');
   let savedRule=null;const productCode=fbCode(body?.code);
   try{savedRule=await fbRead('product_rules/'+productCode)}catch(e){savedRule=productRules[productCode]||null}
   const selection=labelApplicationForType(savedRule,type);
   if(selection.configured&&!selection.allowed)throw new Error('O produto '+productCode+' não permite '+(type==='embalagem'?'etiqueta no PACOTE':'etiqueta na CAIXA')+'. Corrija o tipo do adiantamento.');
   let row={...body,id,number,type,shift,forDate,processMethod:selection.configured?'etiqueta_aplicada':'carimbo',labelOnBox:selection.configured&&type==='etiqueta',labelOnPackage:selection.configured&&type==='embalagem',labelApplication:selection.configured?selection.target:'',status:body?.status||'programado',createdAt:body?.createdAt||fbNow(),remainingQuantity:body?.remainingQuantity??qty,withdrawnQuantity:body?.withdrawnQuantity??0,discardedQuantity:body?.discardedQuantity??0,preparedByMatricula:emp?.matricula||ident||'',preparedByBadge:emp?.badge||'',preparedByName:emp?.name||'',preparedByShift:emp?.shift||'',preparedByResponsible:emp?.responsible||'',advancePanelDayCodeKey:fbAdvancePanelDayCodeKey({...body,number},forDate)};
   row.advancePanelDayTypeKey=fbAdvancePanelDayTypeKey(row,forDate);
   await fbWrite('advances/'+id,row);await fbAudit(action,row);
   // Compatibilidade com a tela: o número precisa existir no nível principal da resposta.
   return {ok:true,number,advance:row}
 }
 if(['authorizeAdvance','prepareAdvance','pickupAdvance','markAdvanceAsWithdrawnLegacy','withdrawAdvance','discardAdvanceBalance','cancelAdvance','editAdvanceType','editAdvanceLot'].includes(action)){
   let f=await fbFind('advances',body?.id);if(!f)throw new Error('Adiantamento não encontrado.');let row={...f.row,...body};
   if(action==='authorizeAdvance'){
     let remaining=advanceRemainingQty(f.row),qty=Number(body?.quantity||0),mat=fbNorm(body?.matricula||'');
     if(!Number.isInteger(qty)||qty<1||qty>remaining)throw new Error('Quantidade solicitada inválida. Saldo disponível: '+remaining+' UN.');
     if(!mat)throw new Error('Informe a matrícula de quem veio retirar.');
     row={...f.row,status:'solicitado',requestedQuantity:qty,authorizedByMatricula:mat,withdrawalRequestedByMatricula:mat,requestedAt:fbNow()};
   }
   if(action==='prepareAdvance'){
     let remaining=advanceRemainingQty(f.row),requested=advanceRequestedQty(f.row);
     if(!requested||requested>remaining)throw new Error('A quantidade solicitada para retirada não é válida. Solicite novamente a quantidade.');
     let deliveryIdent=fbNorm(body?.deliveryMatricula||body?.matricula||'');
     if(!deliveryIdent)throw new Error('Informe a matrícula de quem está entregando no Carimbo.');
     let deliveryEmp=await fbEmployee(deliveryIdent);if(!deliveryEmp)throw new Error('Funcionário do Carimbo não encontrado no cadastro.');
     let withdrawn=advanceWithdrawnQty(f.row)+requested,newRemaining=Math.max(0,remaining-requested),now=fbNow();
     let hist=Array.isArray(f.row.withdrawals)?[...f.row.withdrawals]:[];
     hist.push({quantity:requested,at:now,pickedUpByMatricula:f.row.withdrawalRequestedByMatricula||f.row.authorizedByMatricula||'',matricula:f.row.withdrawalRequestedByMatricula||f.row.authorizedByMatricula||'',deliveredByMatricula:deliveryEmp.matricula||deliveryIdent,deliveredByName:deliveryEmp.name||''});
     row={...f.row,status:newRemaining>0?'parcial':'retirado',withdrawnQuantity:withdrawn,remainingQuantity:newRemaining,requestedQuantity:0,withdrawals:hist,pickedUpByMatricula:f.row.withdrawalRequestedByMatricula||f.row.authorizedByMatricula||'',pickedUpAt:now,pickedTypeDayKey:newRemaining<=0?fbPickedTypeDayKey(f.row,now):null,pickedTypeDayCodeKey:newRemaining<=0?fbPickedTypeDayCodeKey(f.row,now):null,deliveredByMatricula:deliveryEmp.matricula||deliveryIdent,deliveredByName:deliveryEmp.name||'',deliveredByUsername:deliveryEmp.name||'',deliveredAt:now};
   }
   if(action==='pickupAdvance'||action==='markAdvanceAsWithdrawnLegacy'||action==='withdrawAdvance'){let now=fbNow(),stamp=row.pickedUpAt||now,deliveryMatricula=fbNorm(body?.deliveryMatricula||body?.matricula||'');if(action==='pickupAdvance'){if(!deliveryMatricula)throw new Error('Informe a matrícula de quem está entregando.');let deliveryEmp=await fbEmployee(deliveryMatricula);if(!deliveryEmp)throw new Error('Funcionário que está entregando não encontrado no cadastro.');row.deliveredByMatricula=deliveryEmp.matricula;row.deliveredByName=deliveryEmp.name||'';}row={...row,status:'retirado',pickedUpAt:stamp,pickedTypeDayKey:fbPickedTypeDayKey(row,stamp),pickedTypeDayCodeKey:fbPickedTypeDayCodeKey(row,stamp)}}
   if(action==='cancelAdvance'){
     const currentUser=fbPermUser();if(currentUser.role!=='admin'&&!currentUser.permissions?.includes('cancelaradiantamento'))throw new Error('Seu usuário não possui liberação para cancelar adiantamentos.');
     const currentStatus=String(f.row.status||'programado').toLowerCase();
     if(['retirado','cancelado','descartado'].includes(currentStatus))throw new Error('Este adiantamento já está encerrado e não pode ser cancelado.');
     const cancelMatricula=fbNorm(body?.matricula||''),cancelReason=String(body?.reason||'').trim();
     if(!cancelMatricula)throw new Error('Informe a matrícula de quem está cancelando.');
     if(!cancelReason)throw new Error('Selecione o motivo do cancelamento.');
     row={...f.row,status:'cancelado',requestedQuantity:0,cancelReason,cancelDetails:String(body?.details||''),cancelledByMatricula:cancelMatricula,cancelledAt:fbNow()};
   }
   if(action==='discardAdvanceBalance'){
     const currentUser=fbPermUser();if(currentUser.role!=='admin'&&!currentUser.permissions?.includes('descartaradiantamento'))throw new Error('Seu usuário não possui liberação para descartar saldo de adiantamentos.');
     const currentStatus=String(f.row.status||'programado').toLowerCase(),remaining=advanceRemainingQty(f.row),discardMatricula=fbNorm(body?.matricula||'');
     if(['retirado','cancelado','descartado'].includes(currentStatus)||remaining<=0)throw new Error('Este adiantamento não possui saldo pendente para descarte.');
     if(!discardMatricula)throw new Error('Informe a matrícula de quem está registrando o descarte.');
     row={...f.row,status:'descartado',requestedQuantity:0,remainingQuantity:0,discardedQuantity:remaining,discardedAt:fbNow(),discardedByMatricula:discardMatricula};
   }
   if(action==='editAdvanceType'){
      const newType=String(body?.type||body?.newType||row.type).toLowerCase();
      if(!['embalagem','etiqueta'].includes(newType))throw new Error('Selecione Pacote ou Etiqueta.');
      let savedRule=null;const productCode=fbCode(row.code);
      try{savedRule=await fbRead('product_rules/'+productCode)}catch(e){savedRule=productRules[productCode]||null}
      const selection=labelApplicationForType(savedRule,newType);
      if(selection.configured&&!selection.allowed)throw new Error('O produto '+productCode+' não permite '+(newType==='embalagem'?'etiqueta no PACOTE':'etiqueta na CAIXA')+'.');
      row.type=newType;row.processMethod=selection.configured?'etiqueta_aplicada':'carimbo';
      row.labelOnBox=selection.configured&&newType==='etiqueta';row.labelOnPackage=selection.configured&&newType==='embalagem';row.labelApplication=selection.configured?selection.target:'';
      if(advanceIsDelivered(row)){row.pickedTypeDayKey=fbPickedTypeDayKey(row,row.pickedUpAt);row.pickedTypeDayCodeKey=fbPickedTypeDayCodeKey(row,row.pickedUpAt)}
    }
   if(action==='editAdvanceLot')row.lot=body?.lot||row.lot;
   let panelDate=advanceIsDelivered(row)?productionDateKey(row.pickedUpAt):String(row.forDate||'');if(panelDate)row.advancePanelDayCodeKey=fbAdvancePanelDayCodeKey(row,panelDate);row.advancePanelDayTypeKey=fbAdvancePanelDayTypeKey(row,row.forDate);await fbWrite('advances/'+f.key,row);await fbAudit(action,body);return {ok:true}
 }
 if(action==='editRequestLot'){let f=await fbFind('requests',body?.id);if(!f)throw new Error('Solicitação não encontrada.');if(String(f.row.requestType||'').toLowerCase()==='sal'&&!validSaltLot(body?.lot))throw new Error('Lote do sal inválido. Use DDMMAA com 6 números, por exemplo 161026.');f.row.lot=body?.lot||'';await fbWrite('requests/'+f.key,f.row);return {ok:true}}
 if(action==='saveWms'){
   let loc=String(body?.location||'').trim().toUpperCase();
   wmsStructure=await fbRead('wms_structure')||defaultWmsStructure();
   if(!wmsPositionConfig(loc))throw new Error('Localização fora do mapa configurado.');
   let maxHeight=wmsHeightCapacity(loc),maxDepth=wmsDepthCapacity(loc),capacity=wmsLocationCapacity(loc);
   let incoming=Array.isArray(body?.slots)?body.slots:[],slots=[],seenSlot=new Set();
   for(let raw of incoming){
     if(!raw)continue;
     let palletBar=fbNorm(raw.palletBar??raw.barraPalete),itemCode=fbCode(raw.itemCode??raw.codigoItem),height=Number(raw.height??raw.altura),depth=Number(raw.depth??raw.profundidade);
     if(!palletBar&&!itemCode)continue;
     if(!palletBar||!itemCode)throw new Error('Todos os paletes devem possuir barra palete e código do item.');
     if(!Number.isInteger(height)||!Number.isInteger(depth)||height<1||height>maxHeight||depth<1||depth>maxDepth)throw new Error('Endereço inválido em '+loc+': H'+height+'-P'+depth+'.');
     let sk=height+'-'+depth;if(seenSlot.has(sk))throw new Error('Endereço duplicado em '+loc+': H'+height+'-P'+depth+'.');seenSlot.add(sk);
     slots.push({height,depth,palletBar,itemCode});
   }
   if(slots.length>capacity)throw new Error('A posição '+loc+' comporta no máximo '+capacity+' paletes.');
   let all=fbWmsRows(await fbRead('wms'));
   // Uma mesma barra pode ocupar vários slots da MESMA localização (ex.: Bloco A), mas nunca duas localizações.
   let barsHere=new Set(slots.map(x=>x.palletBar.toLowerCase()));
   for(let rec of all){
     let otherLoc=String(rec?.location||'').trim().toUpperCase();if(!otherLoc||otherLoc===loc)continue;
     for(let sl of (Array.isArray(rec?.slots)?rec.slots:[])){
       let b=fbNorm(sl?.palletBar??sl?.barraPalete).toLowerCase();
       if(b&&barsHere.has(b))throw new Error('A barra palete '+fbNorm(sl?.palletBar??sl?.barraPalete)+' já está cadastrada na localização '+otherLoc+'.');
     }
   }
   let old=all.find(x=>String(x?.location||'').trim().toUpperCase()===loc)||null;
   if(Object.prototype.hasOwnProperty.call(body,'expectedUpdatedAt')&&(old?.updatedAt||null)!==body.expectedUpdatedAt)throw new Error('Esta posição foi alterada por outro usuário. Atualize o WMS antes de salvar.');
   const datedSlots=fbWmsDateSlots(slots,old?.slots||[]),now=fbNow();
   const row=datedSlots.length?{...(old||{}),location:loc,slots:datedSlots,updatedAt:now,createdAt:old?.createdAt||now}:null;
   await fbWmsWriteLocation(loc,row,old);
   await fbPush('wms_history/'+loc,{action:'save',createdAt:now,before:old?.slots||[],after:datedSlots});
   return {ok:true,location:loc,slots:datedSlots.length,record:row};
 }
 const saveMap={saveTraining:'trainings',saveBirthday:'birthdays',saveReminder:'reminders',saveTeamTask:'team_tasks',};
 if(saveMap[action]){
   let path=saveMap[action],all=fbArr(await fbRead(path)),id=body?.id||crypto.randomUUID?.()||String(Date.now()),i=all.findIndex(x=>String(x.id)===String(id)),row={...(i>=0?all[i]:{}),...body,id,updatedAt:fbNow()};if(i<0){row.createdAt=fbNow();row.createdBy=fbPermUser().username||'';}if(action==='saveReminder'){row.user=row.user||fbPermUser().username||'';row.status=row.status||'pendente';}if(i>=0)all[i]=row;else all.push(row);await fbWrite(path,all);await fbAudit(action,row);return {ok:true,id}
 }
 const delMap={deleteTraining:'trainings',deleteBirthday:'birthdays',deleteReminder:'reminders',deleteTeamTask:'team_tasks',};
 if(delMap[action]){let path=delMap[action],all=fbArr(await fbRead(path)),id=body?.id||params.id;all=all.filter(x=>String(x.id)!==String(id));await fbWrite(path,all);return {ok:true}}
 if(action==='completeReminder'||action==='reopenReminder'){let all=fbArr(await fbRead('reminders')),i=all.findIndex(x=>String(x.id)===String(body?.id));if(i>=0){let done=action==='completeReminder';all[i].completed=done;all[i].status=done?'concluido':'pendente';all[i].completedAt=done?fbNow():null;all[i].completedBy=done?(fbPermUser().name||fbPermUser().username||''):null;await fbWrite('reminders',all);await fbAudit(action,{id:body?.id});}return {ok:true}}
 if(action==='reportTrainings')return fbArr(await fbRead('trainings'));
 if(action==='savePcp'){await fbWrite('pcp',body||{});return {ok:true}}
 if(action==='lookupWmsBar'){
 const bar=fbNorm(body?.palletBar);if(!bar)throw new Error('Informe a barra palete.');const all=fbWmsRows(await fbRead('wms')),matches=[];
 for(const rec of all)for(const slot of rec.slots||[])if(fbNorm(slot.palletBar??slot.barraPalete).toLowerCase()===bar.toLowerCase())matches.push({location:String(rec.location||'').toUpperCase(),slot});
 if(!matches.length)throw new Error('Barra palete '+bar+' não encontrada no WMS.');const locations=[...new Set(matches.map(x=>x.location))];if(locations.length!==1)throw new Error('Barra cadastrada em mais de uma localização. Corrija o cadastro antes da baixa.');
 return {ok:true,palletBar:bar,location:locations[0],available:matches.length,isCardboard:wmsIsCardboardLocation(locations[0])};
 }
 if(action==='removeWmsByBar'){
   let all=fbWmsRows(await fbRead('wms')),bar=fbNorm(body?.palletBar);if(!bar)throw new Error('Informe a barra palete.');
   let matches=[];
   all.forEach((rec,ri)=>(Array.isArray(rec?.slots)?rec.slots:[]).forEach((sl,si)=>{if(fbNorm(sl?.palletBar??sl?.barraPalete).toLowerCase()===bar.toLowerCase())matches.push({ri,si,location:String(rec.location||'').toUpperCase(),slot:sl})}));
   if(!matches.length)throw new Error('Barra palete '+bar+' não encontrada no WMS.');
   let locations=[...new Set(matches.map(x=>x.location))];if(locations.length>1)throw new Error('A barra '+bar+' está cadastrada em mais de uma localização ('+locations.join(', ')+'). Corrija o cadastro antes da baixa.');
   let targetLoc=locations[0],removedSlots=[],newAll=[],removeQuantity=matches.length;
   if(wmsIsCardboardLocation(targetLoc)){removeQuantity=Number(body?.quantity);if(!Number.isInteger(removeQuantity)||removeQuantity<1||removeQuantity>matches.length)throw new Error('Informe quantos paletes retirar: de 1 a '+matches.length+'.');if(body?.expectedAvailable!==undefined&&Number(body.expectedAvailable)!==matches.length)throw new Error('O saldo desta barra mudou. Leia a barra novamente e confira a quantidade.');}
   for(let rec of all){
     let loc=String(rec?.location||'').trim().toUpperCase();if(loc!==targetLoc){newAll.push(rec);continue;}
     let kept=[];(Array.isArray(rec?.slots)?rec.slots:[]).forEach(sl=>{if(fbNorm(sl?.palletBar??sl?.barraPalete).toLowerCase()===bar.toLowerCase()&&removedSlots.length<removeQuantity)removedSlots.push(sl);else kept.push(sl)});
     kept=compactWmsSlotsByHeight(kept.map(sl=>({...sl,height:Number(sl.height??sl.altura),depth:Number(sl.depth??sl.profundidade)})));
     if(kept.length)newAll.push({...rec,slots:kept,updatedAt:fbNow(),updatedBy:fbPermUser().username||''});
   }
   const before=all.find(r=>String(r.location||'').toUpperCase()===targetLoc),record=newAll.find(r=>String(r.location||'').toUpperCase()===targetLoc)||null;await fbWmsWriteLocation(targetLoc,record,before);await fbPush('wms_history/'+targetLoc,{action:'withdraw',palletBar:bar,quantity:removedSlots.length,remaining:matches.length-removedSlots.length,createdAt:fbNow(),before:before?.slots||[],after:record?.slots||[]});
   let itemCodes=[...new Set(removedSlots.map(x=>fbCode(x?.itemCode??x?.codigoItem)).filter(Boolean))];let addresses=removedSlots.map(x=>targetLoc+'-H'+Number(x.height??x.altura)+'-P'+Number(x.depth??x.profundidade));
   await fbAudit('removeWmsByBar',{palletBar:bar,location:targetLoc,removedSlots,itemCodes,addresses});return {ok:true,palletBar:bar,location:targetLoc,removedSlots:removedSlots.length,remaining:matches.length-removedSlots.length,itemCodes,addresses,record};
 }
 if(action==='clearWmsMany'){let all=fbWmsRows(await fbRead('wms'));for(const loc of body?.locations||[]){const old=all.find(r=>r.location===loc);if(old)await fbWmsWriteLocation(loc,null,old);}return {ok:true}}
 if(['importEmployeeDirectory','importCodes','importPcp'].includes(action))throw new Error('Esta importação ainda usa o arquivo local. Na versão Firebase, use a tela de migração/importação dedicada antes de publicar.');
 console.warn('Firebase action fallback:',action,body); return {ok:true};
}
