function updateAdvanceRulePreview(){
 const hint=$('advanceRuleHint');if(!hint)return;
 const code=ruleCode($('advCode')?.value||''),type=$('advType')?.value||'';
 const msg=labelSelectionWarning(code?currentProductRule(code):null,type);
 hint.classList.toggle('hidden',!msg);hint.textContent=msg;
}
function lookupAdvanceProduct(){let code=String($('advCode')?.value||'').trim(),p=products.find(x=>String(x.code)===code&&x.active!==false);$('advDesc').textContent=p?p.description:(code?'Código não encontrado no cadastro.':'');updateAdvanceRulePreview()}
let advanceProductsLoaded=false;
async function loadAdvanceProducts(){const input=$('advCode'),desc=$('advDesc');if(input)input.disabled=true;if(desc)desc.textContent='Carregando cadastro de produtos...';try{products=await apiCall('listProducts');advanceProductsLoaded=true}catch(e){products=[];advanceProductsLoaded=false;if(desc)desc.textContent='Não foi possível carregar o cadastro. Tente abrir a tela novamente.'}finally{if(input)input.disabled=false;if(advanceProductsLoaded)lookupAdvanceProduct()}}
async function loadAdvances(){try{advances=await apiCall('listAdvances')}catch(e){advances=[]}renderAdvanceList();if($('painel')?.classList.contains('active'))render()}
function clearAdvanceFilters(){if($('advanceFilterType'))$('advanceFilterType').value='';if($('advanceFilterCode'))$('advanceFilterCode').value='';if($('advanceFilterDate'))$('advanceFilterDate').value='';renderAdvanceList()}
function advanceTomorrowKey(now=new Date()){const next=new Date(now);next.setDate(next.getDate()+1);return localDateKey(next)}
function advanceScheduledTomorrow(x,date){return advanceDateKey(x.forDate)===date&&String(x.status||'programado').toLowerCase()==='programado'}
function renderAdvanceList(){
 let box=$('advanceList');if(!box)return;
 let type=$('advanceFilterType')?.value||'',code=String($('advanceFilterCode')?.value||'').trim(),date=advanceTomorrowKey();
 if($('advanceFilterDate'))$('advanceFilterDate').value=date;
 let a=advances.filter(x=>{if(!advanceScheduledTomorrow(x,date))return false;let xt=String(x.type||'').toLowerCase();if(isEtiquetaUser()&&xt!=='etiqueta')return false;if(type&&xt!==type)return false;if(code&&!String(x.code||'').includes(code))return false;if(date&&advanceDateKey(x.forDate)!==date)return false;return true}).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
 let summary=$('advanceFilterSummary');if(summary){let f=[];if(type)f.push(type==='etiqueta'?'Etiqueta':'Pacote');if(code)f.push('Código '+code);if(date)f.push('Data '+formatDateOnly(date));summary.innerHTML=`<b>${a.length}</b> adiantamento(s) encontrado(s)${f.length?' • '+f.join(' • '):''}`}
 box.innerHTML=a.length?`<div class="tablewrap"><table class="table advance-history-table"><thead><tr><th>Nº Solicitação</th><th>Ação</th><th>Para o dia</th><th>Turno</th><th>Tipo</th><th>Código</th><th>Produto</th><th>Total</th><th>Retirado</th><th>Saldo</th><th>Lote</th><th>Perda</th><th>Feito por</th><th>Status</th></tr></thead><tbody>${a.map(x=>{
   let status=x.status||'programado',remaining=advanceRemainingQty(x),withdrawn=advanceWithdrawnQty(x),
       legacyPickupEvidence=!!(x.pickedUpAt||x.pickedUpByMatricula||x.deliveredByMatricula||x.deliveredByName);
   let statusHtml=status==='retirado'?'<span class="green">Retirado</span>':status==='descartado'?'<span class="advance-discarded-status">Descartado</span>':status==='cancelado'?`<span class="advance-cancelled-status">Cancelado</span>${x.cancelReason?`<small class="advance-cancel-reason">${escHtml(x.cancelReason)}</small>`:''}`:status==='parcial'?`<span class="advance-partial-status">Parcial • ${remaining} restante</span>`:status==='solicitado'?`<span class="advance-separate-status">Separar ${advanceRequestedQty(x)||remaining}</span>`:'<span class="blue">Programado</span>';
   let actions=`<div class="advance-table-actions">${status!=='cancelado'&&hasExplicitPerm('editarlote')?`<button class="btn advance-edit-lot-btn" onclick="event.stopPropagation();openAdvanceLotEdit('${x.id}')">EDITAR LOTE</button>`:''}${!['retirado','cancelado','descartado'].includes(status)?`<button class="btn advance-edit-type-btn" onclick="event.stopPropagation();openAdvanceTypeEdit('${x.id}')">ALTERAR TIPO</button>`:''}${legacyPickupEvidence&&!['retirado','cancelado','descartado'].includes(status)?`<button class="btn advance-repair-btn" onclick="event.stopPropagation();repairLegacyAdvance('${x.id}')">CORRIGIR COMO RETIRADO</button>`:''}${!['retirado','cancelado','descartado'].includes(status)?`<button class="btn btn-danger advance-cancel-btn" onclick="event.stopPropagation();openAdvanceCancel('${x.id}')">CANCELAR</button>`:''}</div>`;
   return `<tr class="${status==='cancelado'?'advance-row-cancelled':status==='parcial'?'advance-row-partial':''}"><td><b>#${String(Number(x.number||0)).padStart(4,'0')}</b></td><td>${actions}</td><td>${escHtml(formatDateOnly(advanceDateKey(x.forDate)||x.forDate))}</td><td>${escHtml(advanceShiftKey(x.shift)||x.shift)}º</td><td>${escHtml(x.type==='etiqueta'?'Etiqueta':'Pacote')}${requestProcessBadge(x)}</td><td><b>${escHtml(x.code)}</b></td><td>${escHtml(x.productName||'-')}</td><td>${escHtml(x.quantity)} UN</td><td>${withdrawn} UN</td><td><b>${remaining} UN</b></td><td>${escHtml(x.lot)}</td><td>${escHtml(x.lostQuantity)}</td><td>${escHtml(x.preparedByName||x.preparedByMatricula||'-')}</td><td>${statusHtml}</td></tr>`
 }).join('')}</tbody></table></div>`:'<div class="advance-filter-empty">Nenhum adiantamento programado para amanhã com esses filtros.</div>'
}
async function repairLegacyAdvance(id){
 if(!confirm('Marcar este adiantamento antigo como totalmente retirado? Use somente se a retirada já aconteceu.'))return;
 try{await apiCall('markAdvanceAsWithdrawnLegacy','POST',{id});await loadAdvances();renderAdvanceList();render();alert('Adiantamento corrigido como retirado.')}catch(e){alert(e.message)}
}
function openAdvanceLotEdit(id){
 if(!hasExplicitPerm('editarlote'))return alert('Você não possui liberação para editar lote.');
 let x=advances.find(a=>a.id===id);if(!x)return;currentId=id;
 $('mtitle').textContent='Editar lote do adiantamento';
 $('mbody').innerHTML=`<div class="card"><b>#${String(Number(x.number||0)).padStart(4,'0')} • ${escHtml(x.code)} — ${escHtml(x.productName||'-')}</b><br>Lote atual: <b>${escHtml(x.lot||'-')}</b></div><div class="field"><label>Novo lote</label><input id="advanceNewLot" value="${escHtml(x.lot||'')}" autocomplete="off"></div><button class="btn primary" style="width:100%" onclick="confirmAdvanceLotEdit()">SALVAR NOVO LOTE</button>`;
 $('modal').classList.add('show','request-modal')
}
async function confirmAdvanceLotEdit(){
 let lot=String($('advanceNewLot')?.value||'').trim();if(!lot)return alert('Informe o novo lote.');
 try{await apiCall('editAdvanceLot','POST',{id:currentId,lot});closeModal();await loadAdvances();renderAdvanceList();render();alert('Lote do adiantamento atualizado.')}catch(e){alert(e.message)}
}

function openAdvanceTypeEdit(id){
 let x=advances.find(a=>a.id===id);if(!x)return;
 if(['retirado','cancelado','descartado'].includes(String(x.status||'')))return alert('Este adiantamento já está encerrado e não pode ter o tipo alterado.');
 currentId=id;
 $('mtitle').textContent='Alterar tipo do adiantamento';
 $('mbody').innerHTML=`<div class="card"><b>#${String(Number(x.number||0)).padStart(4,'0')} • ${escHtml(x.code)} — ${escHtml(x.productName||'-')}</b><br>Tipo atual: <b>${x.type==='etiqueta'?'Etiqueta':'Pacote'}</b></div>
 <div class="field"><label>Novo tipo / destino da etiqueta</label><select id="advanceNewType" class="select-modern" onchange="updateAdvanceEditRulePreview()"><option value="embalagem" ${x.type!=='etiqueta'?'selected':''}>📦 Embalagem — pacote</option><option value="etiqueta" ${x.type==='etiqueta'?'selected':''}>🏷️ Etiqueta — caixa</option></select></div><div id="advanceEditRuleHint" class="product-rule-hint hidden" role="status"></div>
 <div class="hr-info-note">A alteração vale para este adiantamento e será registrada no histórico de auditoria.</div>
 <button class="btn primary" style="width:100%;margin-top:12px" onclick="confirmAdvanceTypeEdit()">SALVAR NOVO TIPO</button>`;
 $('modal').classList.add('show','request-modal');updateAdvanceEditRulePreview();
}
function updateAdvanceEditRulePreview(){
 const box=$('advanceEditRuleHint');if(!box)return;const adv=advances.find(a=>a.id===currentId);
 const msg=labelSelectionWarning(currentProductRule(adv?.code||''),$('advanceNewType')?.value||'');
 box.classList.toggle('hidden',!msg);box.textContent=msg;
}
async function confirmAdvanceTypeEdit(){
 let type=String($('advanceNewType')?.value||'').trim();
 if(!['embalagem','etiqueta'].includes(type))return alert('Selecione Pacote ou Etiqueta.');
 try{
   await apiCall('editAdvanceType','POST',{id:currentId,type});
   closeModal();await loadAdvances();renderAdvanceList();render();dashboard();
   alert('Tipo do adiantamento atualizado com sucesso.');
 }catch(e){alert(e.message)}
}

function openAdvanceCancel(id){
 if(!canCancelAdvance())return alert('Você não possui liberação para cancelar adiantamentos.');
 let x=advances.find(a=>a.id===id);if(!x)return;
 let status=String(x.status||'programado').toLowerCase();
 if(status==='retirado')return alert('Este adiantamento já foi totalmente retirado e não pode ser cancelado.');
 if(status==='cancelado')return alert('Este adiantamento já está cancelado.');
 if(status==='descartado')return alert('Este adiantamento já foi encerrado por descarte e não pode ser cancelado.');
 currentId=id;
 const withdrawn=advanceWithdrawnQty(x),remaining=advanceRemainingQty(x);
 $('mtitle').textContent='Cancelar adiantamento';
 $('mbody').innerHTML=`<div class="card advance-cancel-summary">
   <b>Solicitação #${String(Number(x.number||0)).padStart(4,'0')}</b>
   <div><b>${escHtml(x.code)} — ${escHtml(x.productName||'-')}</b></div>
   <div>${x.type==='etiqueta'?'Etiqueta':'Pacote'} • Total adiantado: ${escHtml(x.quantity)} UN • Turno ${escHtml(advanceShiftKey(x.shift)||x.shift)}º</div>
   <div>Já retirado: <b>${withdrawn} UN</b></div>
   <div class="advance-date-highlight"><small>📅 Para o dia</small><strong>${formatDateOnly(advanceDateKey(x.forDate)||x.forDate)}</strong></div>
   <div class="advance-balance-highlight"><small>SALDO QUE SERÁ CANCELADO</small><strong>${remaining} UN</strong></div>
 </div>
 <div class="advance-cancel-warning">⚠️ O cancelamento encerra este adiantamento e retira o saldo restante da lista de pendentes. ${withdrawn>0?'A quantidade que já foi retirada continuará registrada no histórico.':'Use se a data estiver incorreta ou se a Produção não precisar mais do material.'}</div>
 <div class="field"><label>Motivo do cancelamento</label>
   <select id="advanceCancelReason" class="select-modern" onchange="toggleAdvanceCancelOther()">
     <option value="">Selecione</option>
     <option value="Data do adiantamento incorreta">Data do adiantamento incorreta</option>
     <option value="Volume maior que precisa">Volume maior que precisa</option>
     <option value="Solicitação duplicada">Solicitação duplicada</option>
     <option value="Não será mais necessário">Não será mais necessário</option>
     <option value="Outro">Outro</option>
   </select>
 </div>
 <div id="advanceCancelOtherWrap" class="field hidden"><label>Justificativa</label><textarea id="advanceCancelDetails" rows="3" placeholder="Explique o motivo do cancelamento"></textarea></div>
 <div class="field"><label>Matrícula de quem está cancelando</label><input id="advanceCancelMat" inputmode="numeric" autocomplete="off" oninput="this.value=this.value.replace(/[^0-9]/g,'')" placeholder="Digite a matrícula"></div>
 <div class="advance-cancel-warning">O cancelamento ficará registrado no histórico com o motivo, matrícula, data e hora.</div>
 <button class="btn btn-danger advance-cancel-confirm" style="width:100%" onclick="confirmAdvanceCancel()">CONFIRMAR CANCELAMENTO</button>`;
 $('modal').classList.add('show','request-modal')
}
function toggleAdvanceCancelOther(){
 let wrap=$('advanceCancelOtherWrap'),reason=$('advanceCancelReason')?.value||'';
 if(wrap)wrap.classList.toggle('hidden',reason!=='Outro')
}
async function confirmAdvanceCancel(){
 if(!canCancelAdvance())return alert('Você não possui liberação para cancelar adiantamentos.');
 let reason=$('advanceCancelReason')?.value||'',
     details=String($('advanceCancelDetails')?.value||'').trim(),
     matricula=String($('advanceCancelMat')?.value||'').trim();
 if(!reason)return alert('Selecione o motivo do cancelamento.');
 if(reason==='Outro'&&!details)return alert('Informe a justificativa do cancelamento.');
 if(!matricula)return alert('Informe a matrícula.');
 const x=advances.find(a=>a.id===currentId),remaining=x?advanceRemainingQty(x):0;
 if(!confirm('Confirma o cancelamento do adiantamento? O saldo restante de '+remaining+' UN será encerrado e não ficará mais disponível para retirada.'))return;
 try{
   await apiCall('cancelAdvance','POST',{id:currentId,reason,details,matricula});
   closeModal();await loadAdvances();render();dashboard();
   alert('Adiantamento cancelado com sucesso.')
 }catch(e){alert(e.message)}
}
function formatDateOnly(v){if(!v)return '-';let p=String(v).slice(0,10).split('-');return p.length===3?`${p[2]}/${p[1]}/${p[0]}`:v}
async function saveAdvance(){if(isEtiquetaUser()&&$('advType'))$('advType').value='etiqueta';let code=String($('advCode').value||'').trim(),qty=Number($('advQty').value),lost=Number($('advLost').value),cred=carimboIdentifier('advBadge','advMatriculaAlt'),p=products.find(x=>String(x.code)===code&&x.active!==false);if(!p)return alert('Informe um código de produto válido.');if(!Number.isInteger(qty)||qty<=0)return alert('Informe uma quantidade válida.');if(!Number.isInteger(lost)||lost<0)return alert('Quantidade perdida deve ser 0 ou maior.');if(!$('advLot').value.trim())return alert('Informe o lote.');if(!$('advForDate').value)return alert('Informe para qual dia foi adiantado.');if(!cred.identifier)return alert('Informe a matrícula de quem fez o adiantamento.');try{let saved=await apiCall('createAdvance','POST',{type:$('advType').value,code,productName:p.description,quantity:qty,shift:$('advShift').value,lot:$('advLot').value.trim(),lostQuantity:lost,forDate:$('advForDate').value,matricula:cred.identifier});$('advCode').value='';$('advQty').value='';$('advLot').value='';$('advLost').value='0';$('advDesc').textContent='';updateAdvanceRulePreview();if($('saveAdvanceBtn'))$('saveAdvanceBtn').disabled=true;if($('advMatriculaAlt'))$('advMatriculaAlt').value='';await loadAdvances();alert('Adiantamento salvo com sucesso. Nº da solicitação: #'+String(saved.number||0).padStart(4,'0'));}catch(e){alert(e.message)}}
async function refreshAdvancePanel(){
 if(advanceLoading)return;
 advanceLoading=true;
 try{advances=await apiCall('listAdvances')}catch(e){alert('Erro ao atualizar adiantamentos: '+e.message)}
 finally{advanceLoading=false}
 renderTodayAdvances()
}
async function setAdvancePanelShift(v){
 advancePanelShift=String(v);
 await refreshAdvancePanel()
}
async function setAdvancePanelDate(v){
 advancePanelDate=v||localDateKey();
 await refreshAdvancePanel()
}
async function useCurrentAdvanceShift(){
 let w=advanceShiftWindow(new Date());
 advancePanelDate=w.forDate||localDateKey();
 advancePanelShift=w.shift||'1';
 filter='adiantados';
 await refreshAdvancePanel()
}
async function openCurrentAdvances(){
 filter='adiantados';
 let w=advanceShiftWindow(new Date());
 advancePanelDate=w.forDate||localDateKey();
 advancePanelShift=w.shift||'1';
 await refreshAdvancePanel()
}
function renderTodayAdvances(){
 let box=$('requests');if(!box)return;
 let w=advanceShiftWindow(new Date()),today=localDateKey();
 if(!advancePanelDate)advancePanelDate=w.forDate||today;
 if(!advancePanelShift)advancePanelShift=w.shift||'1';

 let date=advancePanelDate,shift=advancePanelShift;
 let day=panelFilterAllowed('advances')?advances.filter(x=>advanceDateKey(x.forDate)===date&&fbPanelTypeAllowed(x.type,'carimbo',me||{})&&(!isEtiquetaUser()||String(x.type||'').toLowerCase()==='etiqueta')):[];
 let pendingDay=day.filter(advanceIsPending);
 let allDayS1=day.filter(x=>advanceShiftKey(x.shift)==='1');
 let allDayS2=day.filter(x=>advanceShiftKey(x.shift)==='2');
 let s1=pendingDay.filter(x=>advanceShiftKey(x.shift)==='1');
 let s2=pendingDay.filter(x=>advanceShiftKey(x.shift)==='2');
 let all=pendingDay.filter(x=>advanceShiftKey(x.shift)===shift)
   .sort((a,b)=>Number(a.number||0)-Number(b.number||0));

 let carimbo=can('adiantamento'),isCurrent=w.shift===shift&&w.forDate===date;
 let partialCount=all.filter(x=>x.status==='parcial').length;

 let header=`<div class="advance-turn-view">
   <div class="advance-turn-view-head">
     <div>
       <b>📅 Adiantamentos programados</b>
       <span>Exibindo ${formatDateOnly(date)}. O 1º e o 2º turno são carregados diretamente dos registros pendentes dessa data.</span>
     </div>
     <div class="advance-turn-date"><label>Data</label><input type="date" value="${escHtml(date)}" onchange="setAdvancePanelDate(this.value)"></div>
   </div>
   <div class="advance-turn-tabs">
     <button class="${shift==='1'?'active':''}" onclick="setAdvancePanelShift('1')">1º TURNO <b>${s1.length}</b></button>
     <button class="${shift==='2'?'active':''}" onclick="setAdvancePanelShift('2')">2º TURNO <b>${s2.length}</b></button>
     <button class="current" onclick="useCurrentAdvanceShift()">AGORA • ${w.shift?w.shift+'º TURNO':'FORA DO TURNO'}</button>
     <button class="advance-refresh-btn" onclick="refreshAdvancePanel()">🔄 ATUALIZAR</button>
   </div>
   <div class="advance-turn-summary">
     <span>Data: <b>${formatDateOnly(date)}</b></span>
     <span>1º turno: <b>${s1.length}</b> pendente(s) / ${allDayS1.length} cadastrado(s)</span>
     <span>2º turno: <b>${s2.length}</b> pendente(s) / ${allDayS2.length} cadastrado(s)</span>
     <span>Exibindo: <b>${all.length}</b></span>
     <span class="${partialCount?'advance-summary-partial':''}">Parciais: <b>${partialCount}</b></span>
     ${isCurrent?'<span class="advance-current-badge">● TURNO ATUAL</span>':''}
   </div>
 </div>`;

 if(!all.length){
   let other=shift==='1'?s2:s1,registered=shift==='1'?allDayS1:allDayS2;
   let closed=registered.filter(x=>!advanceIsPending(x));
   box.innerHTML=header+`<div class="card advance-empty-turn">
      <b>⚠️ Nenhum adiantamento PENDENTE para ${formatDateOnly(date)} • ${shift}º turno.</b>
      ${registered.length?`<span>Existem <b>${registered.length}</b> registro(s) cadastrados neste turno, porém ${closed.length} já estão encerrados/sem saldo.</span>`:'<span>Nenhum registro foi encontrado para esse turno nessa data.</span>'}
      ${other.length?`<span>Há <b>${other.length}</b> pendente(s) no ${shift==='1'?'2º':'1º'} turno desta mesma data.</span>`:''}
   </div>`;
   return
 }

 box.innerHTML=header+all.map(x=>{
   let status=String(x.status||'programado').toLowerCase(),
       remaining=advanceRemainingQty(x),
       withdrawn=advanceWithdrawnQty(x),
       requested=advanceRequestedQty(x),
       cls=status==='solicitado'?' advance-separate':status==='parcial'?' advance-partial':' advance-programmed';
   let productionCancelButton=canCancelAdvance()&&!['retirado','cancelado','descartado'].includes(status)
      ?`<button type="button" class="btn advance-production-cancel" onclick="event.stopPropagation();openAdvanceCancel('${x.id}')">CANCELAR ADIANTAMENTO</button>`:'';
   let carimboDiscardButton=canDiscardAdvance()&&remaining>0&&!['retirado','cancelado','descartado'].includes(status)
      ?`<button type="button" class="btn btn-danger advance-discard-button" onclick="event.stopPropagation();openAdvanceDiscard('${x.id}')">🗑️ DESCARTAR SALDO (${remaining} UN)</button>`:'';

   let statusText=status==='solicitado'
      ?(carimbo?`<span class="advance-separate-status">🟣 SEPARAR ${requested||remaining} UN</span>`:'<span class="advance-wait-auth">⏳ Aguardando separação</span>')
      :status==='parcial'
        ?`<span class="advance-partial-status">🟡 PARCIAL • ${withdrawn} retirado • ${remaining} restante</span>`
        :'<span class="advance-request-auth">🔐 Solicitar retirada</span>';

   let click=status==='solicitado'
      ?(carimbo?`openAdvancePrepare('${x.id}')`:`openAdvanceWaiting('${x.id}')`)
      :`openAdvanceAuthorization('${x.id}')`;

   return `<div class="request advance-row${cls}" onclick="${click}">
      <b class="request-number">#${String(Number(x.number||0)).padStart(4,'0')}</b>
      <div class="request-product">
        <b>${escHtml(x.code)}</b> <span class="info-chip">${x.type==='etiqueta'?'Etiqueta':'Pacote'}</span>${requestProcessBadge(x)}
        <div class="muted">${escHtml(x.productName||'-')} • Total ${escHtml(x.quantity)} UN • Turno ${escHtml(advanceShiftKey(x.shift)||x.shift)}º</div>
      </div>
      <div class="request-status">${statusText}</div>
      <div class="request-requester">${x.authorizedByMatricula?`Retirada solicitada por: <b>${escHtml(x.authorizedByMatricula)}</b>`:''}</div>
      <div class="request-time"><div class="advance-time-meta">Saldo: <b>${remaining} UN</b><br>Para: <b>${formatDateOnly(x.forDate)}</b></div><div class="advance-row-actions">${productionCancelButton}${carimboDiscardButton}</div></div>
   </div>`
 }).join('')
}
function openAdvanceCompleted(id){
 let x=advances.find(a=>a.id===id);if(!x)return;
 let withdrawals=Array.isArray(x.withdrawals)?x.withdrawals:[];
 $('mtitle').textContent='Adiantamento concluído';
 $('mbody').innerHTML=`<div class="card">
   <b>Solicitação #${String(Number(x.number||0)).padStart(4,'0')}</b><br>
   <b>${escHtml(x.code)} — ${escHtml(x.productName||'-')}</b><br>
   <span class="info-chip">${x.type==='etiqueta'?'Etiqueta':'Pacote'}</span>
   <div class="advance-completed-grid">
    <div><small>ADIANTADO PARA</small><b>${formatDateOnly(advanceDateKey(x.forDate)||x.forDate)}</b></div>
    <div><small>TURNO</small><b>${escHtml(advanceShiftKey(x.shift)||x.shift)}º</b></div>
    <div><small>QUANTIDADE</small><b>${escHtml(x.quantity)} UN</b></div>
    <div><small>ENTREGUE</small><b>${advanceWithdrawnQty(x)} UN</b></div>
    <div><small>LOTE</small><b>${escHtml(x.lot||'-')}</b></div>
    <div><small>CONCLUÍDO EM</small><b>${fmt(advanceCompletedAt(x))}</b></div>
    <div><small>FEITO POR</small><b>${escHtml(x.preparedByName||x.preparedByMatricula||'-')}</b></div>
    <div><small>ENTREGUE POR</small><b>${escHtml(x.deliveredByName||x.deliveredByUsername||'-')}</b></div>
    <div><small>MATRÍCULA DA RETIRADA</small><b>${escHtml(x.pickedUpByMatricula||'-')}</b></div>
   </div>
   ${withdrawals.length?`<div class="advance-withdrawal-history"><b>Retiradas</b>${withdrawals.map(w=>`<div>${fmt(w.at||w.pickedUpAt||w.createdAt)} • ${escHtml(w.quantity||0)} UN • Matrícula ${escHtml(w.matricula||w.pickedUpByMatricula||'-')}</div>`).join('')}</div>`:''}
 </div>`;
 $('modal').classList.add('show','request-modal')
}
function openAdvanceAuthorization(id){
 let x=advances.find(a=>a.id===id);if(!x)return;currentId=id;
 let remaining=advanceRemainingQty(x);
 if(remaining<=0)return alert('Este adiantamento não possui saldo disponível.');
 $('mtitle').textContent=x.status==='parcial'?'Retirar saldo do adiantamento':'Solicitar retirada do adiantamento';
 let discardButton='';
 $('mbody').innerHTML=`<div class="card advance-auth-summary"><b>Solicitação #${String(Number(x.number||0)).padStart(4,'0')}</b><br><b>${escHtml(x.code)} — ${escHtml(x.productName||'-')}</b><br>${x.type==='etiqueta'?'Etiqueta':'Pacote'} • Total: ${escHtml(x.quantity)} UN • Já retirado: ${advanceWithdrawnQty(x)} UN<div class="advance-balance-highlight"><small>SALDO DISPONÍVEL</small><strong>${remaining} UN</strong></div><div class="advance-date-highlight"><small>📅 ADIANTADO PARA</small><strong>${formatDateOnly(x.forDate)}</strong></div></div>
 <div class="field"><label>Quanto deseja retirar agora?</label><input id="advanceAuthQty" type="number" min="1" max="${remaining}" step="1" inputmode="numeric" value="${remaining}"><small class="muted">Pode retirar apenas uma parte. O restante continuará pendente em amarelo.</small></div>
 <div class="field"><label>Matrícula da pessoa que veio retirar</label><input id="advanceAuthMat" inputmode="numeric" autocomplete="off" oninput="this.value=this.value.replace(/[^0-9]/g,'')" placeholder="Digite a matrícula"><small class="muted">Nesta etapa a matrícula é apenas registrada e não precisa estar cadastrada no sistema.</small></div>
 <button class="btn primary" style="width:100%" onclick="confirmAdvanceAuthorization()">SOLICITAR SEPARAÇÃO</button>${discardButton}`;
 $('modal').classList.add('show','request-modal')
}
async function confirmAdvanceAuthorization(){
 let x=advances.find(a=>a.id===currentId),remaining=x?advanceRemainingQty(x):0,
     quantity=Number($('advanceAuthQty')?.value||0),
     matricula=String($('advanceAuthMat')?.value||'').trim();
 if(!Number.isInteger(quantity)||quantity<1||quantity>remaining)return alert('Informe uma quantidade entre 1 e '+remaining+'.');
 if(!matricula)return alert('Informe a matrícula da pessoa que veio retirar.');
 try{await apiCall('authorizeAdvance','POST',{id:currentId,matricula,quantity});closeModal();await loadAdvances();render();alert('Solicitação de '+quantity+' UN enviada ao Carimbo para separação.')}catch(e){alert(e.message)}
}
function openAdvanceDiscard(id){
 if(!canDiscardAdvance())return alert('Você não possui liberação para descartar saldo de adiantamentos.');
 let x=advances.find(a=>a.id===id);if(!x)return;currentId=id;let remaining=advanceRemainingQty(x);
 if(remaining<=0||['retirado','cancelado','descartado'].includes(String(x.status||'').toLowerCase()))return alert('Este adiantamento não possui saldo pendente para descarte.');
 $('mtitle').textContent='Descartar saldo do adiantamento';
 $('mbody').innerHTML=`<div class="card advance-discard-card"><b>${x.type==='etiqueta'?'🏷️ Etiqueta':'📦 Pacote'} • ${escHtml(x.code)} — ${escHtml(x.productName||'-')}</b><br>Saldo pendente a descartar: <b>${remaining} UN</b><br>Já retirado: <b>${advanceWithdrawnQty(x)} UN</b><br>Lote: <b>${escHtml(x.lot||'-')}</b><br>Adiantado para: <b>${formatDateOnly(x.forDate)}</b></div><div class="advance-cancel-warning">⚠️ Confirme somente quando a Produção informar que não retirará mais esse material. O descarte encerra o saldo pendente do adiantamento e ficará registrado no histórico.</div><div class="field"><label>Matrícula da pessoa do Carimbo que realizou o descarte</label><input id="advanceDiscardMat" inputmode="numeric" oninput="this.value=this.value.replace(/[^0-9]/g,'')" placeholder="Digite a matrícula"></div><button class="btn btn-danger" style="width:100%" onclick="confirmAdvanceDiscard()">CONFIRMAR DESCARTE DE ${remaining} UN</button>`;
 $('modal').classList.add('show','request-modal')
}
async function confirmAdvanceDiscard(){
 if(!canDiscardAdvance())return alert('Você não possui liberação para descartar saldo de adiantamentos.');
 let x=advances.find(a=>a.id===currentId),remaining=x?advanceRemainingQty(x):0,mat=String($('advanceDiscardMat')?.value||'').trim();
 if(!mat)return alert('Informe a matrícula da pessoa do Carimbo.');
 if(!remaining)return alert('Este adiantamento não possui saldo pendente.');
 if(!confirm('Confirma o descarte de '+remaining+' UN restantes deste adiantamento?'))return;
 try{await apiCall('discardAdvanceBalance','POST',{id:currentId,matricula:mat});closeModal();await loadAdvances();render();dashboard();alert('Descarte de '+remaining+' UN registrado. O saldo foi encerrado.')}catch(e){alert(e.message)}
}
function openAdvanceWaiting(id){
 let x=advances.find(a=>a.id===id);if(!x)return;
 $('mtitle').textContent='Adiantamento aguardando separação';
 $('mbody').innerHTML=`<div class="card advance-auth-summary"><b>Solicitação #${String(Number(x.number||0)).padStart(4,'0')}</b><br><b>${escHtml(x.code)} — ${escHtml(x.productName||'-')}</b><br>${x.type==='etiqueta'?'Etiqueta':'Pacote'} • ${escHtml(x.quantity)} UN • Turno ${escHtml(x.shift)}º<div class="advance-date-highlight"><small>📅 Adiantado para</small><strong>${formatDateOnly(x.forDate)}</strong></div></div><div class="advance-wait-message">⏳ A solicitação de separação já foi enviada ao Carimbo. Quando o material for marcado como <b>pronto</b>, clique novamente para registrar a retirada/entrega.</div><button class="btn" style="width:100%;margin-top:12px" onclick="closeModal()">FECHAR</button>`;
 $('modal').classList.add('show','request-modal')
}
async function openAdvancePrepare(id){
 let x=advances.find(a=>a.id===id);if(!x)return;currentId=id;
 let requested=advanceRequestedQty(x)||advanceRemainingQty(x),remaining=advanceRemainingQty(x);
 let withdrawalMat=x.withdrawalRequestedByMatricula||x.authorizedByMatricula||'';
 let withdrawalName=x.withdrawalRequestedByName||x.authorizedByName||'';
 if(withdrawalMat&&!withdrawalName){
   try{let info=await getMatriculaInfo(withdrawalMat);if(info?.found)withdrawalName=info.name||''}catch(e){}
 }
 $('mtitle').textContent='Separar adiantamento';
 $('mbody').innerHTML=`<div class="card advance-separate-modal"><div class="advance-separate-title">🟣 ADIANTAMENTO SOLICITADO</div><b>Solicitação #${String(Number(x.number||0)).padStart(4,'0')}</b><br><b>${escHtml(x.code)} — ${escHtml(x.productName||'-')}</b><div class="advance-requested-qty"><small>PRODUÇÃO VAI LEVAR AGORA</small><strong>${requested} UN</strong></div>Quantidade total adiantada: <b>${escHtml(x.quantity)} UN</b><br>Saldo antes desta retirada: <b>${remaining} UN</b><br>Lote: <b>${escHtml(x.lot)}</b><br><div class="advance-pickup-person"><span>Matrícula de quem veio retirar</span><b>${escHtml(withdrawalMat||'-')}</b>${withdrawalName?`<strong>${escHtml(withdrawalName)}</strong>`:'<small>Nome não localizado</small>'}</div><div class="advance-date-highlight"><small>📅 Para o dia</small><strong>${formatDateOnly(x.forDate)}</strong></div></div><div class="advance-auto-delivery-note">✅ Ao confirmar, serão baixadas somente <b>${requested} UN</b>. Se sobrar quantidade, o adiantamento ficará <b>amarelo / parcial</b> até nova retirada ou descarte.</div><div class="field"><label>Matrícula de quem está entregando no Carimbo</label><input id="advanceDeliveryMat" inputmode="numeric" autocomplete="off" oninput="this.value=this.value.replace(/[^0-9]/g,'')" placeholder="Digite a matrícula do Carimbo"></div><button class="btn primary advance-prepare-button" style="width:100%" onclick="confirmAdvancePrepared()">MARCAR ${requested} UN COMO SEPARADO E ENTREGUE</button>`;
 $('modal').classList.add('show','request-modal')
}
async function confirmAdvancePrepared(){
 let deliveryMatricula=String($('advanceDeliveryMat')?.value||'').trim();
 if(!deliveryMatricula)return alert('Informe a matrícula de quem está entregando no Carimbo.');
 try{let r=await apiCall('prepareAdvance','POST',{id:currentId,deliveryMatricula});closeModal();await loadAdvances();let x=advances.find(a=>a.id===currentId),rest=x?advanceRemainingQty(x):0;render();dashboard();alert(rest>0?'Retirada registrada. Restam '+rest+' UN no adiantamento.':'Adiantamento totalmente retirado.')}catch(e){alert(e.message)}
}
function openAdvancePickup(id){let x=advances.find(a=>a.id===id);if(!x)return;if(x.status==='retirado'){alert(`Material já retirado por matrícula ${x.pickedUpByMatricula||'-'} em ${fmt(x.pickedUpAt)}.`);return}if(x.status!=='pronto'){alert('O material ainda não foi separado pelo Carimbo.');return}currentId=id;$('mtitle').textContent='Retirada de material adiantado';$('mbody').innerHTML=`<div class="card"><b>Solicitação #${String(Number(x.number||0)).padStart(4,'0')}</b><br><b>${escHtml(x.code)} — ${escHtml(x.productName||'-')}</b><br>Tipo: ${x.type==='etiqueta'?'Etiqueta':'Pacote'}<br>Quantidade: ${escHtml(x.quantity)} UN<br>Lote: ${escHtml(x.lot)}<br>Turno: ${escHtml(x.shift)}º<div class="advance-date-highlight"><small>📅 Adiantado para</small><strong>${formatDateOnly(x.forDate)}</strong></div></div><div class="field"><label>Matrícula de quem está retirando</label><input id="pickupMat" inputmode="numeric" oninput="this.value=this.value.replace(/[^0-9]/g,'')" placeholder="Digite a matrícula"></div>${carimboMatriculaHtml('deliveryMatricula','confirmPickupBtn','Matrícula de quem está entregando')}<button id="confirmPickupBtn" class="btn primary" style="width:100%;margin-top:12px" disabled onclick="confirmAdvancePickup()">CONFIRMAR RETIRADA</button>`;$('modal').classList.add('show','request-modal');setTimeout(bindAllMatriculaFields,40)}async function confirmAdvancePickup(){let pickupMatricula=String($('pickupMat')?.value||'').trim(),deliveryMatricula=String($('deliveryMatricula')?.value||'').trim();if(!pickupMatricula)return alert('Informe a matrícula de quem está retirando.');if(!deliveryMatricula)return alert('Informe a matrícula de quem está entregando.');try{await apiCall('pickupAdvance','POST',{id:currentId,pickupMatricula,deliveryMatricula});closeModal();await loadAdvances();render();dashboard();alert('Retirada registrada com sucesso.')}catch(e){alert(e.message)}} let lateAlertSnoozeUntil=0,lateAlertCurrentId=null;
