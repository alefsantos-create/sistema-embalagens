function normCode(v){return String(v??'').replace(/^\uFEFF/,'').trim()}
function bobinaCandidates(productCode){return materialMap.filter(x=>normCode(x.productCode)===normCode(productCode)&&normCode(x.materialCode)&&String(x.materialDescription||'').trim().toUpperCase().startsWith('EPF'))}
function interfolhaCandidates(productCode){return materialMap.filter(x=>normCode(x.productCode)===normCode(productCode)&&normCode(x.materialCode)&&String(x.materialDescription||'').trim().toUpperCase().startsWith('EPI-FILME.P'))}
function stretchCandidates(itemCode){const code=normCode(itemCode);if(!code)return [];const rows=materialMap.filter(x=>normCode(x.materialCode)===code&&normCode(x.materialCode)&&String(x.materialDescription||'').trim().toUpperCase().startsWith('ES-FILME'));const seen=new Set();return rows.filter(x=>{const k=normCode(x.materialCode)+'|'+String(x.materialDescription||'').trim();if(seen.has(k))return false;seen.add(k);return true})}
function updateBobinaMaterials(){let field=$('bobinaMaterialField'),sel=$('bobinaMaterial'),desc=$('bobinaMaterialDesc');if(!field||!sel||!desc)return;let type=$('requestType')?.value||'',code=normCode($('code')?.value||'');field.classList.toggle('hidden',type!=='bobina');if(type!=='bobina'){sel.innerHTML='<option value="">Selecione o código da bobina</option>';desc.textContent='';return}let rows=bobinaCandidates(code),seen=new Set(),options=[];for(let x of rows){let mc=normCode(x.materialCode);if(!mc||seen.has(mc))continue;seen.add(mc);options.push(x)}sel.innerHTML='<option value="">Selecione o código da bobina</option>'+options.map(x=>`<option value="${escHtml(normCode(x.materialCode))}" data-desc="${escHtml(x.materialDescription||'')}">${escHtml(normCode(x.materialCode))} — ${escHtml(x.materialDescription||'Sem descrição')}</option>`).join('');if(options.length===1){sel.value=normCode(options[0].materialCode)}desc.textContent=options.length?`${options.length} insumo(s) vinculado(s) ao produto. ${options.length===1?'Selecionado automaticamente.':'Selecione a bobina correta.'}`:'Nenhum COD_MPRI / DESC_MPRI vinculado a este COD_PROD_ACUM.';updateBobinaMaterialPreview()}
function updateBobinaMaterialPreview(){let sel=$('bobinaMaterial'),desc=$('bobinaMaterialDesc');if(!sel||!desc)return;let opt=sel.options[sel.selectedIndex];if(sel.value&&opt)desc.textContent='Bobina: '+sel.value+' — '+(opt.dataset.desc||'Sem descrição')}
function updateInterfolhaMaterials(){let field=$('interfolhaMaterialField'),sel=$('interfolhaMaterial'),desc=$('interfolhaMaterialDesc');if(!field||!sel||!desc)return;const type=$('requestType')?.value||'',code=normCode($('code')?.value||'');field.classList.toggle('hidden',type!=='interfolha');if(type!=='interfolha'){sel.innerHTML='<option value="">Digite o código do produto</option>';desc.textContent='';return}const rows=interfolhaCandidates(code),seen=new Set(),options=[];for(const x of rows){const mc=normCode(x.materialCode);if(!mc||seen.has(mc))continue;seen.add(mc);options.push(x)}sel.innerHTML='<option value="">Selecione o tamanho do interfolha</option>'+options.map(x=>`<option value="${escHtml(normCode(x.materialCode))}" data-desc="${escHtml(x.materialDescription||'')}">${escHtml(normCode(x.materialCode))} — ${escHtml(x.materialDescription||'Interfolha')}</option>`).join('');if(options.length===1)sel.value=normCode(options[0].materialCode);desc.textContent=options.length?`${options.length} interfolha(s) encontrado(s) para este produto. ${options.length===1?'Selecionado automaticamente.':'Escolha o tamanho correto.'}`:(code?'Nenhum cadastro EPI-FILME.P/INT vinculado a este produto.':'Digite o código do produto para localizar o interfolha.');updateInterfolhaMaterialPreview()}
function updateInterfolhaMaterialPreview(){let sel=$('interfolhaMaterial'),desc=$('interfolhaMaterialDesc');if(!sel||!desc)return;const opt=sel.options[sel.selectedIndex];if(sel.value&&opt)desc.textContent='Interfolha: '+sel.value+' — '+(opt.dataset.desc||'Sem descrição')}
function lookupProduct(){let c=normCode($('code').value),type=$('requestType')?.value||'';$('code').classList.remove('badcode','goodcode');if(type==='stretch'){const matches=stretchCandidates(c),found=matches[0];$('codeDesc').textContent=found?'Filme Stretch: '+(found.materialDescription||found.materialCode):(c?'Código não localizado em material ES-FILME.':'');if(c)$('code').classList.add(found?'goodcode':'badcode');updateBobinaMaterials();updateInterfolhaMaterials();updateProductRulePreview();return}let p=products.find(x=>normCode(x.code)===c);$('codeDesc').textContent=p&&p.description?p.description:'';if(c&&codeSet.size){if(codeSet.has(c))$('code').classList.add('goodcode');else $('code').classList.add('badcode')}updateBobinaMaterials();updateInterfolhaMaterials();updateProductRulePreview()}
function requestTypeLabel(x){let type=String(x?.requestType||'embalagem').toLowerCase();if(type==='bobina')return 'Bobina';if(type==='interfolha')return 'Interfolha';if(type==='stretch')return 'Filme Stretch';if(type==='sal')return 'Sal';if(type==='etiqueta')return 'Etiqueta';return 'Embalagem'}
function requestUnitForType(type){type=String(type||'').toLowerCase();return type==='sal'?'PCT 25 KG':type==='stretch'?'PALETE':type==='interfolha'?'BOBINA':'UN'}
function updateReprocessDateField(){let isRp=$('isReprocess')?.value==='true',type=$('requestType')?.value||'',field=$('reprocessDateField'),date=$('reprocessDate'),sideField=$('reprocessLabelSideField'),side=$('reprocessLabelSide');if(field)field.classList.toggle('hidden',!isRp);let showSide=isRp&&type==='etiqueta';if(sideField)sideField.classList.toggle('hidden',!showSide);if(!isRp&&date)date.value='';if(!showSide&&side)side.value=''}
function updateRequestQuantityMode(){
    let type=$('requestType')?.value||'',label=$('qtyLabel'),help=$('qtyHelp'),qty=$('qty'),code=$('code'),codeDesc=$('codeDesc');
    if(!label||!help||!qty)return;
    const codeLabel=$('codeLabel');if(codeLabel)codeLabel.textContent=type==='stretch'?'Código do item':'Código do produto';
    if(type==='sal'){
        label.textContent='Quantidade de pacotes de sal';
        help.textContent='Informe quantos pacotes serão solicitados. Cada pacote contém 25 kg.';
        qty.placeholder='Ex.: 4 pacotes de 25 kg';
        if(code){
            code.value='658177';
            code.readOnly=true;
            code.style.background='#eef4f8';
            code.style.fontWeight='900';
            code.classList.remove('badcode');
            code.classList.add('goodcode');
        }
        if(codeDesc)codeDesc.textContent='SAL SEM IODO';
    }else{
        if(code){
            if(code.readOnly&&code.value==='658177')code.value='';
            code.readOnly=false;
            const cl=$('codeLabel');if(cl)cl.textContent=type==='stretch'?'Código do item':type==='interfolha'?'Código do produto':'Código do produto';
            code.placeholder=type==='stretch'?'Digite o código do item ES-FILME':type==='interfolha'?'Digite o código COD_PROD_ACUM':'Digite ou leia o código COD_PROD_ACUM';
            code.style.background='';
            code.style.fontWeight='';
        }
        if(codeDesc&&(!code||!code.value))codeDesc.textContent='';
        if(type==='bobina'){
            label.textContent='Quantidade de bobinas';
            help.textContent='Informe a quantidade de bobinas por unidade. O código da bobina vem de COD_MPRI / DESC_MPRI.';
            qty.placeholder='Ex.: 2 bobinas'
        }else if(type==='interfolha'){
            label.textContent='Quantidade de bobinas de interfolha';help.textContent='Informe quantas bobinas do tamanho selecionado serão solicitadas. O sistema procura os itens EPI-FILME.P/INT vinculados ao produto.';qty.placeholder='Ex.: 1 bobina';
        }else if(type==='stretch'){
            label.textContent='Quantidade de paletes de filme Stretch';help.textContent='Informe quantos paletes de filme Stretch serão retirados.';qty.placeholder='Ex.: 1 palete';
        }else if(type==='embalagem'){
            label.textContent='Quantidade de embalagens';
            help.textContent='Informe a quantidade de embalagens por unidade.';
            qty.placeholder='Ex.: 1000 unidades'
        }else if(type==='etiqueta'){
            label.textContent='Quantidade de etiquetas';
            help.textContent='Informe a quantidade de etiquetas por unidade.';
            qty.placeholder='Ex.: 1000 unidades'
        }else{
            label.textContent='Quantidade';
            help.textContent='Embalagem e Etiqueta são solicitadas por unidade. Sal é solicitado em pacotes de 25 kg. Bobina é solicitada por unidade.';
            qty.placeholder='Selecione o tipo'
        }
        if(code?.value)lookupProduct()
    }
    qty.min='1';qty.step='1';
    let rp=$('isReprocess'),rf=$('reprocessField');
    if(rp){
        let reprocessAllowed=['embalagem','etiqueta'].includes(type);
        rp.disabled=!reprocessAllowed;
        if(!reprocessAllowed)rp.value='false';
        if(rf)rf.style.opacity=reprocessAllowed?'1':'.55'
    }
    updateReprocessDateField();
    updateBobinaMaterials();updateInterfolhaMaterials();updateProductRulePreview();
    
}
async function createReq(){if(requestSubmitBusy)return;requestSubmitBusy=true;let _saveBtn=$('saveRequestBtn');if(_saveBtn){_saveBtn.disabled=true;_saveBtn.textContent='SALVANDO...'};try{let requestType=$('requestType').value;if(requestType&&!currentUserCanRequestType(requestType))return alert('Seu usuário não possui liberação para esse tipo de solicitação. Procure um administrador.');let sourceProductCode=requestType==='sal'?'658177':normCode($('code').value),qty=Number($('qty').value),mat=($('mat').value||'').trim();if(!requestType)return alert('Selecione o tipo de solicitação.');if(!sourceProductCode||!qty)return alert('Preencha o código e a quantidade.');if(!Number.isInteger(qty)||qty<1)return alert('A quantidade deve ser informada com um número inteiro maior que zero.');if(qty>1000)return alert('A quantidade máxima por solicitação é 1000.');if(!mat)return alert('Informe a matrícula do funcionário solicitante.');if(!['sal','stretch'].includes(requestType)&&!codeSet.has(sourceProductCode)){alert('Código de produto não encontrado no ARQ_IN1101_FORM. Verifique o código digitado.');$('code').focus();$('code').classList.add('badcode');return}let p=products.find(x=>normCode(x.code)===sourceProductCode),code=sourceProductCode,productName=requestType==='sal'?'SAL SEM IODO':(p?.description||'');if(requestType==='bobina'){let materialCode=normCode($('bobinaMaterial')?.value||'');if(!materialCode)return alert('Selecione a bobina / insumo vinculado ao produto.');let map=bobinaCandidates(sourceProductCode).find(x=>normCode(x.materialCode)===materialCode);if(!map)return alert('A bobina selecionada não está vinculada a este produto no cadastro importado.');code=materialCode;productName=map.materialDescription||''}if(requestType==='interfolha'){let materialCode=normCode($('interfolhaMaterial')?.value||'');if(!materialCode)return alert('Selecione o tamanho do interfolha vinculado ao produto.');let map=interfolhaCandidates(sourceProductCode).find(x=>normCode(x.materialCode)===materialCode);if(!map)return alert('O interfolha selecionado não está vinculado a este produto.');code=materialCode;productName=map.materialDescription||''}if(requestType==='stretch'){let map=stretchCandidates(sourceProductCode)[0];if(!map)return alert('Informe um código de item cadastrado com descrição iniciada por ES-FILME.');code=normCode(map.materialCode);productName=map.materialDescription||''}let isReprocess=$('isReprocess')?.value==='true',reprocessDate=isReprocess?($('reprocessDate')?.value||''):'',reprocessLabelSide=(isReprocess&&requestType==='etiqueta')?($('reprocessLabelSide')?.value||''):'';if(isReprocess&&!['embalagem','etiqueta'].includes(requestType))return alert('Reprocesso é permitido apenas para Embalagem/Pacote ou Etiqueta.');if(isReprocess){let now=new Date(),mins=now.getHours()*60+now.getMinutes();if(mins>23*60)return alert('Solicitações de reprocesso só podem ser feitas até 23:00. Após esse horário ficam bloqueadas.')}if(isReprocess&&!reprocessDate)return alert('Informe a data do reprocesso.');if(isReprocess&&requestType==='etiqueta'&&!reprocessLabelSide)return alert('Selecione se a etiqueta do reprocesso é da caixa interna ou externa.');let isPriority=$('isPriority')?.value==='true',priorityReason=isPriority?(document.querySelector('input[name=priorityReason]:checked')?.value||''):'',prioritySupervisorMat=isPriority?String($('prioritySupervisorMat')?.value||'').trim():'',priorityPassword=isPriority?($('priorityPassword')?.value||''):'';if(isPriority&&!priorityReason)return alert('Selecione o motivo da prioridade.');if(isPriority&&!prioritySupervisorMat)return alert('Informe a matrícula do encarregado da Produção que está liberando a prioridade.');if(isPriority&&!priorityPassword)return alert('Informe a senha do encarregado da Produção.');let r={requestType,code,productName,sourceProductCode,sourceProductName:p?.description||'',quantity:qty,unit:requestUnitForType(requestType),requesterMatricula:mat,isReprocess,reprocessDate,reprocessLabelSide,isPriority,priorityReason,prioritySupervisorMat,priorityPassword};try{await apiCall('create','POST',r);alert('Solicitação de '+requestTypeLabel(r)+' salva! Quantidade: '+qty+' '+requestUnitForType(requestType)+'.');$('requestType').value='';if($('isReprocess'))$('isReprocess').value='false';if($('reprocessDate'))$('reprocessDate').value='';if($('reprocessLabelSide'))$('reprocessLabelSide').value='';if($('isPriority'))$('isPriority').value='false';updatePriorityField();$('code').value='';$('qty').value='';updateRequestQuantityMode();$('mat').value='';$('code').classList.remove('badcode','goodcode');await refresh();go('nova')}catch(e){alert(e.message)}}finally{requestSubmitBusy=false;if(_saveBtn){_saveBtn.disabled=false;_saveBtn.textContent='SALVAR SOLICITAÇÃO'}}}
async function refresh(){
 if(!me)return;
 const active=[...document.querySelectorAll('.section.active')].map(x=>x.id)[0]||'';
 if(active==='dashboard'&&can('dashboard')){await reloadDashboardData();return}
 if((active==='painel'&&can('painel'))||(active==='painelestoque'&&can('painelestoque'))){await refreshActivePanel();return}
 if(active==='adiantamento'&&can('adiantamento')){await loadAdvances();return}
 if(active==='apontamentos'&&can('apontamentos')){await loadTeamTasks(true);if($('team-task-pane-dashboard')?.classList.contains('active')&&canViewTeamTaskDashboard())await loadTeamTaskDashboard();return}
 if(active==='wms'&&can('wms')){await loadWms(true);return}
 if(active==='lembretes'&&can('lembretes')){await loadReminders(true);return}
 if(active==='cadastro'&&can('cadastro')){await loadProducts();return}
 if(active==='funcionarios'&&can('funcionarios')){await loadEmployees();return}
 
 if(active==='usuarios'&&can('usuarios')){await loadUsers();return}
 // Em telas sem consulta de dados, não busca solicitações/adiantamentos em segundo plano.
}

function requestQueueRank(x){return x?.isReturnReplacement===true?0:x?.isPriority===true?1:2}
function oldestWaitingCarimbo(){return requests.filter(x=>x.status==='aguardando'&&String(x.requestType||'embalagem').toLowerCase()==='embalagem'&&x.isReprocess!==true).sort((a,b)=>{let rank=requestQueueRank(a)-requestQueueRank(b);if(rank)return rank;let da=new Date(a.createdAt||0)-new Date(b.createdAt||0);return da||Number(a.number||0)-Number(b.number||0)})[0]||null}
function carimboStartAllowed(x){if(!x||x.status!=='aguardando'||String(x.requestType||'embalagem').toLowerCase()!=='embalagem'||x.isReprocess===true||appSettings.carimboFifoEnabled===false)return true;let first=oldestWaitingCarimbo();return !first||String(first.id)===String(x.id)}
function carimboQueueMessage(x){if(carimboStartAllowed(x))return '';let first=oldestWaitingCarimbo();if(!first)return 'Aguardando o pacote anterior ser iniciado.';return first.isReturnReplacement===true?`Existe uma reposição de devolução aguardando. Inicie primeiro a solicitação #${String(first.number).padStart(4,'0')}.`:first.isPriority===true?`Existe uma prioridade aguardando. Inicie primeiro a solicitação #${String(first.number).padStart(4,'0')}.`:`Aguardando a solicitação de pacote #${String(first.number).padStart(4,'0')} ser iniciada.`}

function isPackageRequest(x){const type=String(x?.requestType||'embalagem').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();return ['embalagem','embalagens','pacote','pacotes','package','packages'].includes(type)}
function shouldHidePackageQuantity(x){return $('painel')?.classList.contains('active')&&me?.role!=='admin'&&isPackageRequest(x)&&(!x?.startedAt||x?.status==='aguardando')}

function dateKeyLocal(d){
    let y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');
    return `${y}-${m}-${day}`
}
function productionDateKey(value){
    if(value===null||value===undefined||value==='')return '';
    if(typeof value==='string'){let raw=value.trim();if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw}
    let d=value instanceof Date?new Date(value.getTime()):new Date(value);
    if(!Number.isFinite(d.getTime()))return '';
    if(d.getHours()*60+d.getMinutes()<=90)d.setDate(d.getDate()-1);
    return dateKeyLocal(d)
}
function addDaysKey(key,days){
    let [y,m,d]=String(key).split('-').map(Number),dt=new Date(y,m-1,d);
    dt.setDate(dt.getDate()+days);
    return dateKeyLocal(dt)
}
function advanceShiftWindow(now=new Date()){
    let minutes=now.getHours()*60+now.getMinutes(),today=dateKeyLocal(now);
    if(minutes>=180&&minutes<=855)return {shift:'1',forDate:today,label:'1º turno • 03:00 às 14:15'};
    if(minutes>=856)return {shift:'2',forDate:today,label:'2º turno • 14:16 às 01:30'};
    if(minutes<=90)return {shift:'2',forDate:addDaysKey(today,-1),label:'2º turno • 14:16 às 01:30'};
    return {shift:'',forDate:'',label:'Fora do horário dos turnos'}
}
function advanceShiftKey(v){let m=String(v??'').match(/[12]/);return m?m[0]:''}
function advanceDateKey(v){let s=String(v??'').trim();if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);let m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:''}
function advanceWithdrawnQty(x){return Math.max(0,Number(x.withdrawnQuantity||0))}
function advanceDiscardedQty(x){return Math.max(0,Number(x.discardedQuantity||0))}
function advanceRemainingQty(x){
 let explicit=Number(x.remainingQuantity);
 if(Number.isFinite(explicit)&&explicit>=0)return explicit;
 return Math.max(0,Number(x.quantity||0)-advanceWithdrawnQty(x)-advanceDiscardedQty(x))
}
function advanceRequestPending(records,code,type,now=new Date(),referenceDate=''){
 const window=advanceShiftWindow(now);
 if(!window.shift)return [];
 const targetDate=advanceDateKey(referenceDate)||window.forDate;
 const normalizeType=v=>String(v||'embalagem').toLowerCase()==='pacote'?'embalagem':String(v||'embalagem').toLowerCase();
 return records.filter(x=>advanceShiftKey(x.shift)===window.shift&&advanceDateKey(x.forDate)===targetDate&&fbCode(x.code)===fbCode(code)&&normalizeType(x.type)===normalizeType(type)&&!['retirado','cancelado','descartado'].includes(String(x.status||'programado').toLowerCase())&&advanceRemainingQty(x)>0);
}
function advanceRequestedQty(x){return Math.max(0,Number(x.requestedQuantity||0))}
function advanceIsPending(x){
 let status=String(x?.status||'programado').toLowerCase();
 if(['cancelado','descartado'].includes(status))return false;
 return advanceRemainingQty(x)>0;
}
function advanceIsDelivered(x){
 let status=String(x?.status||'').toLowerCase();
 return status==='retirado'||(advanceRemainingQty(x)<=0&&advanceWithdrawnQty(x)>0&&status!=='cancelado'&&status!=='descartado');
}
function advanceCompletedAt(x){
 let w=Array.isArray(x?.withdrawals)?x.withdrawals:[];
 let last=w.length?w[w.length-1]:null;
 return x.pickedUpAt||last?.at||last?.pickedUpAt||last?.createdAt||x.preparedAt||x.createdAt||'';
}

function advanceMatches(x,date,shift){return advanceDateKey(x.forDate)===date&&advanceShiftKey(x.shift)===String(shift)}
function advanceVisibleNow(x,now=new Date()){let w=advanceShiftWindow(now);return !!w.shift&&advanceMatches(x,w.forDate,w.shift)}
function panelTypeMatches(record,selected,isAdvance=false){
 if(!selected)return true;
 let type=String(isAdvance?record?.type:record?.requestType||'embalagem').toLowerCase();
 if(type==='pacote')type='embalagem';
 return type===selected;
}
function completedTypeKey(type){let t=String(type||'embalagem').toLowerCase();return t==='pacote'?'embalagem':t}
function canViewCompletedType(type){return me?.completedTypeVisibility?.[completedTypeKey(type)]!==false}
function completedRequestsLimitForCurrentUser(){let n=Number(me?.completedRequestsLimit);return Number.isFinite(n)?Math.max(1,Math.min(10000,Math.floor(n))):12}
function panelDoneRows(rows,number,code){return number||code?rows:rows.slice(0,completedRequestsLimitForCurrentUser())}
function panelCompletedRows(rows,date,number,code){return number||code||(date&&date!==productionDateKey(new Date()))?rows:rows.slice(0,12)}
function panelHistoryDay(stamp){return stamp?localDateKey(new Date(stamp)):''}
function canViewRequestStatusForCurrentUser(status){if(status==='concluido')return me?.showCompletedRequests!==false;if(status==='cancelado')return me?.showCancelledRequests!==false;return true}
function isPceUser(){return [me?.username,me?.name].some(v=>String(v||'').trim().toLowerCase()==='pce')}
function carimboRequestTypeAllowed(type){return fbPanelTypeAllowed(type,'carimbo',me||{})}function stockRequestTypeAllowed(type){return fbPanelTypeAllowed(type,'stock',me||{})}
function panelFilterAllowed(key){if(isPceUser()&&['reprocess','labels','advances'].includes(key))return false;return me?.panelFilterVisibility?.[key]!==false}
function canViewPanelRequest(x){if(isEtiquetaUser()&&x.processMethod==='etiqueta_aplicada'&&String(x.requestType||'').toLowerCase()!=='etiqueta')return false;if(!canViewRequestStatusForCurrentUser(x.status))return false;let st=String(x.status||'');if(st==='aguardando'&&!panelFilterAllowed('waiting'))return false;if(st==='em-execucao'&&!panelFilterAllowed('executing'))return false;if(x.isReprocess===true&&!panelFilterAllowed('reprocess'))return false;if(String(x.requestType||'').toLowerCase()==='etiqueta'&&!panelFilterAllowed('labels'))return false;return true}
function applyRequestStatusVisibility(){const typeSelect=$('panelRequestType');if(typeSelect){[...typeSelect.options].forEach(o=>{if(!o.value)return;o.hidden=!fbPanelTypeAllowed(o.value,'carimbo',me||{})});if(typeSelect.selectedOptions[0]?.hidden){const first=[...typeSelect.options].find(o=>o.value&&!o.hidden);typeSelect.value=first?.value||''}}const pairs=[['panelShowCompleted','showCompletedRequests'],['stockShowCompleted','showCompletedRequests'],['panelShowCancelled','showCancelledRequests'],['stockShowCancelled','showCancelledRequests'],['panelFilterActive','active'],['stockFilterActive','active'],['panelFilterWaiting','waiting'],['stockFilterWaiting','waiting'],['panelFilterExecuting','executing'],['stockFilterExecuting','executing'],['panelFilterReprocess','reprocess'],['panelFilterLabels','labels'],['panelFilterAdvances','advances']];pairs.forEach(([id,key])=>{const el=$(id);if(el)el.style.display=(key==='showCompletedRequests'||key==='showCancelledRequests'?me?.[key]===false:!panelFilterAllowed(key))?'none':''});if(!canViewRequestStatusForCurrentUser('concluido')){if(filter==='concluido')filter='ativos';if(stockFilter==='concluido')stockFilter='ativos'}if(!canViewRequestStatusForCurrentUser('cancelado')){if(filter==='cancelado')filter='ativos';if(stockFilter==='cancelado')stockFilter='ativos'}if(!panelFilterAllowed('active')&&filter==='ativos')filter=panelFilterAllowed('waiting')?'aguardando':panelFilterAllowed('executing')?'em-execucao':panelFilterAllowed('reprocess')?'reprocesso':panelFilterAllowed('labels')?'etiquetas':'ativos';if(!panelFilterAllowed('active')&&stockFilter==='ativos')stockFilter=panelFilterAllowed('waiting')?'aguardando':panelFilterAllowed('executing')?'em-execucao':'ativos';if(!panelFilterAllowed('waiting')&&filter==='aguardando')filter='ativos';if(!panelFilterAllowed('executing')&&filter==='em-execucao')filter='ativos';if(!panelFilterAllowed('reprocess')&&filter==='reprocesso')filter='ativos';if(!panelFilterAllowed('labels')&&filter==='etiquetas')filter='ativos';if(!panelFilterAllowed('advances')&&filter==='adiantados')filter='ativos';if(!panelFilterAllowed('waiting')&&stockFilter==='aguardando')stockFilter='ativos';if(!panelFilterAllowed('executing')&&stockFilter==='em-execucao')stockFilter='ativos'}
