function changeReportType(){
    let type=$('reportType').value,isTraining=type==='trainings',isSalt=type==='salt',isPackaging=type==='packaging';
    ['requestStatusFilter','requestTypeFilter','requestPriorityFilter','requestReprocessFilter','requestProductFilter','requestEmployeeFilter'].forEach(id=>$(id)?.classList.toggle('hidden',isTraining));
    $('trainingEmployeeFilter').classList.toggle('hidden',!isTraining);
    ['requestStatusFilter','requestTypeFilter','requestPriorityFilter','requestReprocessFilter','requestProductFilter'].forEach(id=>$(id)?.classList.toggle('hidden',isTraining||isSalt));
    if(isPackaging)['requestStatusFilter','requestTypeFilter'].forEach(id=>$(id)?.classList.add('hidden'));

    reportRows=[];$('reportPreview').innerHTML='<span class="muted">Defina os filtros e clique em Gerar relatório.</span>'
}
function clearReportFilters(){
    $('rStart').value=nowDate();$('rEnd').value=nowDate();
    ['rStatus','rRequestType','rPriority','rReprocess'].forEach(id=>{if($(id))$(id).value=''});
    ['rProduct','rRequestEmployee','rEmployee'].forEach(id=>{if($(id))$(id).value=''});
    reportRows=[];$('reportPreview').innerHTML='<span class="muted">Filtros limpos. Clique em Gerar relatório.</span>'
}
function reportStatusLabel(v){return ({'aguardando':'Aguardando','em-execucao':'Em execução','concluido':'Concluído','cancelado':'Cancelado'})[v]||v||'-'}
function reportRequestDate(x){return productionDateKey(x.createdAt)}
function reportSecondsAverage(values){let a=values.filter(v=>Number.isFinite(v)&&v>=0);return a.length?Math.round(a.reduce((s,v)=>s+v,0)/a.length):0}
function reportEmployeeHaystack(x){return [x.requesterMatricula,x.executorMatricula,x.executorName,x.finalizerMatricula,x.finalizerName,x.cancelledByMatricula,x.cancelledByName,x.prioritySupervisorMat,x.priorityAuthorizedByName].join(' ').toLocaleLowerCase('pt-BR')}
function filteredRequestReport(){
    let s=$('rStart').value,e=$('rEnd').value,status=$('rStatus')?.value||'',type=$('rRequestType')?.value||'',priority=$('rPriority')?.value||'',reprocess=$('rReprocess')?.value||'',product=String($('rProduct')?.value||'').trim().toLocaleLowerCase('pt-BR'),employee=String($('rRequestEmployee')?.value||'').trim().toLocaleLowerCase('pt-BR');
    return requests.filter(x=>{
        let d=reportRequestDate(x),xt=String(x.requestType||'embalagem').toLowerCase();
        if(s&&d<s)return false;if(e&&d>e)return false;
        if(status&&x.status!==status)return false;if(type&&xt!==type)return false;
        if(priority&&String(x.isPriority===true)!==priority)return false;if(reprocess&&String(x.isReprocess===true)!==reprocess)return false;
        if(product&&!(`${x.code||''} ${x.productName||''} ${x.sourceProductCode||''} ${x.sourceProductName||''}`.toLocaleLowerCase('pt-BR').includes(product)))return false;
        if(employee&&!reportEmployeeHaystack(x).includes(employee))return false;
        return true
    })
}
function requestReportKpis(rows){
    let concluded=rows.filter(x=>x.status==='concluido'),cancelled=rows.filter(x=>x.status==='cancelado'),waiting=rows.filter(x=>x.status==='aguardando'),running=rows.filter(x=>x.status==='em-execucao'),priority=rows.filter(x=>x.isPriority===true),reprocess=rows.filter(x=>x.isReprocess===true);
    let waits=rows.filter(x=>x.startedAt).map(x=>sec(x.createdAt,x.startedAt)),execs=concluded.filter(x=>x.startedAt&&x.finishedAt).map(x=>sec(x.startedAt,x.finishedAt));
    let lost=rows.reduce((s,x)=>s+Number(x.lostQuantity||0),0),discarded=rows.reduce((s,x)=>s+Number(x.cancelDiscardedQuantity||0),0);
    return {concluded,cancelled,waiting,running,priority,reprocess,avgWait:reportSecondsAverage(waits),avgExec:reportSecondsAverage(execs),lost,discarded}
}
function requestReportSummaryHtml(rows){
    let k=requestReportKpis(rows);
    return `<div class="report-kpis">
      <div class="report-kpi"><small>Total</small><b>${rows.length}</b></div>
      <div class="report-kpi good"><small>Concluídos</small><b>${k.concluded.length}</b></div>
      <div class="report-kpi"><small>Aguardando</small><b>${k.waiting.length}</b></div>
      <div class="report-kpi warn"><small>Em execução</small><b>${k.running.length}</b></div>
      <div class="report-kpi bad"><small>Cancelados</small><b>${k.cancelled.length}</b></div>
      <div class="report-kpi warn"><small>Prioridades</small><b>${k.priority.length}</b></div>
      <div class="report-kpi"><small>Reprocessos</small><b>${k.reprocess.length}</b></div>
      <div class="report-kpi"><small>Espera média</small><b>${dur(k.avgWait)}</b></div>
      <div class="report-kpi"><small>Execução média</small><b>${dur(k.avgExec)}</b></div>
      <div class="report-kpi bad"><small>Qtd. perdida</small><b>${k.lost.toLocaleString('pt-BR')}</b></div>
      <div class="report-kpi bad"><small>Descartadas no cancelamento</small><b>${k.discarded.toLocaleString('pt-BR')}</b></div>
    </div>`
}
function requestReportTableHtml(rows){
    if(!rows.length)return '<div class="card muted">Nenhuma solicitação encontrada para os filtros selecionados.</div>';
    return `<div class="tablewrap"><table class="table report-table"><thead><tr>
      <th>Pedido</th><th>Status</th><th>Tipo</th><th>Prioridade</th><th>Motivo prioridade</th><th>Liberada por</th><th>Reprocesso</th><th>Data reprocesso</th>
      <th>Código</th><th>Descrição</th><th>Produto origem</th><th>Quantidade</th><th>Solicitante</th><th>Solicitado em</th>
      <th>Executor</th><th>Matrícula executor</th><th>Turno</th><th>Responsável</th><th>Início</th><th>Espera</th>
      <th>Finalizado por</th><th>Matrícula finalizador</th><th>Finalização</th><th>Execução</th>
      <th>Lote</th><th>Qtd. perdida</th><th>Fabricação</th><th>Validade</th><th>Fornecedor</th>
      <th>Motivo cancelamento</th><th>Cancelado por</th><th>Matrícula cancelador</th><th>Cancelado em</th><th>Descartadas</th><th>Local descarte</th>
    </tr></thead><tbody>${rows.map(x=>`<tr class="${x.isPriority?'report-priority':''} ${x.status==='cancelado'?'report-cancelled':''}">
      <td><b>#${String(x.number||0).padStart(4,'0')}</b></td><td class="report-status">${escHtml(reportStatusLabel(x.status))}</td><td>${escHtml(requestTypeLabel(x))}</td>
      <td>${x.isPriority?'⚡ SIM':'Não'}</td><td class="wrap">${escHtml(x.priorityReason||'-')}</td><td>${escHtml(x.priorityAuthorizedByName||'-')}${x.prioritySupervisorMat?`<br><small>${escHtml(x.prioritySupervisorMat)}</small>`:''}</td>
      <td>${x.isReprocess?'Sim':'Não'}</td><td>${x.reprocessDate?escHtml(formatDateOnly(x.reprocessDate)):'-'}${x.isReprocess&&x.requestType==='etiqueta'&&x.reprocessLabelSide?`<br><small><b>${x.reprocessLabelSide==='interna'?'CAIXA INTERNA':'CAIXA EXTERNA'}</b></small>`:''}</td>
      <td><b>${escHtml(x.code)}</b></td><td class="wrap">${escHtml(x.productName||'-')}</td><td class="wrap">${x.sourceProductCode?`<b>${escHtml(x.sourceProductCode)}</b><br>${escHtml(x.sourceProductName||'')}`:'-'}</td>
      <td>${escHtml(x.quantity)} ${escHtml(x.unit||'')}</td><td>${escHtml(x.requesterMatricula||'-')}</td><td>${x.createdAt?escHtml(fmtProductionDateTime(x.createdAt)):'-'}</td>
      <td>${escHtml(x.executorName||'-')}</td><td>${escHtml(x.executorMatricula||'-')}</td><td>${escHtml(x.executorShift||'-')}</td><td>${escHtml(x.executorResponsible||'-')}</td><td>${x.startedAt?escHtml(fmtProductionDateTime(x.startedAt)):'-'}</td><td>${x.startedAt?dur(sec(x.createdAt,x.startedAt)):'-'}</td>
      <td>${escHtml(x.finalizerName||'-')}</td><td>${escHtml(x.finalizerMatricula||'-')}</td><td>${x.finishedAt?escHtml(fmtProductionDateTime(x.finishedAt)):'-'}</td><td>${x.startedAt&&x.finishedAt?dur(sec(x.startedAt,x.finishedAt)):'-'}</td>
      <td>${escHtml(x.lot||'-')}</td><td>${x.lostQuantity!==null&&x.lostQuantity!==undefined?escHtml(x.lostQuantity):'-'}</td><td>${x.manufactureDate?escHtml(brDateOnly(x.manufactureDate)):'-'}</td><td>${x.expiryDate?escHtml(brDateOnly(x.expiryDate)):'-'}</td><td class="wrap">${escHtml(x.supplier||'-')}</td>
      <td class="wrap">${escHtml(x.cancelReason||'-')}</td><td>${escHtml(x.cancelledByName||'-')}</td><td>${escHtml(x.cancelledByMatricula||'-')}</td><td>${x.cancelledAt?escHtml(fmtProductionDateTime(x.cancelledAt)):'-'}</td><td>${x.cancelDiscardedQuantity!==null&&x.cancelDiscardedQuantity!==undefined?escHtml(x.cancelDiscardedQuantity):'-'}</td><td>${escHtml(x.cancelDiscardLocation||'-')}</td>
    </tr>`).join('')}</tbody></table></div>`
}

const saltReportColumns=['Pacote','Sal utilizado por saco','Horário','Responsável Produção','Marca','Lote','Data Produção','Data Vencimento','Responsável'];
function saltReportName(x,role){let name=String(x[role+'Name']||'').trim();if(name)return name;let mat=String(x[role+'Matricula']||'');let emp=employees.find(e=>String(e.matricula||'')===mat)||staffMeta.find(e=>String(e.matricula||'')===mat);return emp?.name||'Nome não localizado'}
function saltReportValues(x){let t=new Date(x.startedAt||x.createdAt);return [x.quantity,'25 kg',Number.isNaN(t.getTime())?'-':t.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),saltReportName(x,'requester'),x.supplier||'REFISA',x.lot||'-',x.manufactureDate?brDateOnly(x.manufactureDate):'-',x.expiryDate?brDateOnly(x.expiryDate):'-',saltReportName(x,'executor')]}
function saltReportTableHtml(rows){return `<div class="tablewrap"><table class="table salt-report-table"><thead><tr>${saltReportColumns.map(c=>`<th>${escHtml(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(x=>`<tr>${saltReportValues(x).map(v=>`<td>${escHtml(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
async function generateSaltReport(){
 try{staffMeta=await apiCall('staffMeta')}catch(e){staffMeta=[]}
 let s=$('rStart').value,e=$('rEnd').value,q=String($('rRequestEmployee')?.value||'').trim().toLocaleLowerCase('pt-BR');
 reportRows=requests.filter(x=>{let d=productionDateKey(x.startedAt||x.createdAt);return String(x.requestType||'').toLowerCase()==='sal'&&x.status==='concluido'&&(!s||d>=s)&&(!e||d<=e)}).sort((a,b)=>new Date(a.startedAt||a.createdAt)-new Date(b.startedAt||b.createdAt));
 await Promise.all(reportRows.map(async x=>{for(let role of ['requester','executor'])if(saltReportName(x,role)==='Nome não localizado'&&x[role+'Matricula']){try{let info=await getMatriculaInfo(x[role+'Matricula']);if(info?.found)x[role+'Name']=info.name}catch(e){}}}));
 if(q)reportRows=reportRows.filter(x=>[saltReportName(x,'requester'),saltReportName(x,'executor')].join(' ').toLocaleLowerCase('pt-BR').includes(q));$('reportPreview').innerHTML=saltReportTableHtml(reportRows);return true
}


const packagingReportColumns=['DATA','UNIDADE','TURNO','CÓDIGO PRODUTO','DESCRIÇÃO DO PRODUTO','CÓDIGO ETIQUETA','DESCRIÇÃO DA ETIQUETA','FORNECEDOR ETIQUETA','QUANTIDADE IMPRESSA','LOTE FORNECEDOR ETIQUETA','PERDA SETOR CARIMBO (UND) ETIQUETAS','MOTIVO DA PERDA','CÓDIGO EMBALAGEM','DESCRIÇÃO DA EMBALAGEM','FORNECEDOR EMBALAGEM','LOTE FORNECEDOR EMBALAGEM','QUANTIDADE CARIMBADA','DEVOLUÇÃO','PERDAS SETOR CARIMBO (UND)','PERDAS SETOR PRODUÇÃO (UND.)','TOTAL DE EMBALAGENS UTILIZADAS','MOTIVO DA PERDA'];
function packagingReportMaterial(x){let isLabel=String(x.requestType||'').toLowerCase()==='etiqueta',prefix=isLabel?'ET':'EPP';let links=materialMap.filter(m=>normCode(m.productCode)===normCode(x.code)&&String(m.materialDescription||'').trim().toUpperCase().startsWith(prefix));return links.length===1?links[0]:null}
function packagingReportValues(x){let label=String(x.requestType||'').toLowerCase()==='etiqueta',m=packagingReportMaterial(x),day=localDateKey(new Date(x.finishedAt||x.createdAt));return [brDateOnly(day),'UIA4',x.executorShift||'',x.code,x.productName||'',label?(m?.materialCode||''):'',label?(m?.materialDescription||''):'',label?'BRASILFLEX':'',label?x.quantity:'',label?(x.lot||''):'',label?(x.lostQuantity??''):'','',label?'':(m?.materialCode||''),label?'':(m?.materialDescription||''),label?'':(x.supplier||''),label?'':(x.lot||''),label?'':x.quantity,'',label?'':(x.lostQuantity??''),'','','']}
function packagingReportTableHtml(rows){return `<div class="tablewrap"><table class="table packaging-control-table"><thead><tr>${packagingReportColumns.map(c=>`<th>${escHtml(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(x=>`<tr>${packagingReportValues(x).map(v=>`<td>${escHtml(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
function generatePackagingReport(){let s=$('rStart').value,e=$('rEnd').value,q=String($('rProduct')?.value||'').trim().toLowerCase(),employee=String($('rRequestEmployee')?.value||'').trim().toLowerCase(),priority=$('rPriority')?.value||'',reprocess=$('rReprocess')?.value||'';reportRows=requests.filter(x=>{let day=localDateKey(new Date(x.finishedAt||x.createdAt));return ['embalagem','etiqueta'].includes(String(x.requestType||'embalagem').toLowerCase())&&x.status==='concluido'&&(!s||day>=s)&&(!e||day<=e)&&(!q||`${x.code} ${x.productName||''}`.toLowerCase().includes(q))&&(!employee||reportEmployeeHaystack(x).includes(employee))&&(!priority||String(x.isPriority===true)===priority)&&(!reprocess||String(x.isReprocess===true)===reprocess)}).sort((a,b)=>new Date(a.finishedAt||a.createdAt)-new Date(b.finishedAt||b.createdAt));$('reportPreview').innerHTML=packagingReportTableHtml(reportRows);return true}

async function generateReport(){
    let type=$('reportType').value,s=$('rStart').value,e=$('rEnd').value;if(s&&e&&s>e){alert('A data inicial não pode ser maior que a data final.');return false}
    if(type!=='trainings'){try{requests=await apiCall('listReportRequests&start='+encodeURIComponent(s)+'&end='+encodeURIComponent(e))}catch(err){alert('Erro ao consultar solicitações do período: '+err.message);return false}}
    if(type==='packaging')return generatePackagingReport();
    if(type==='salt')return generateSaltReport();
    if(type==='trainings'){
        let all=await apiCall('reportTrainings'),q=($('rEmployee').value||'').trim().toLocaleLowerCase('pt-BR');
        reportRows=(Array.isArray(all)?all:[]).filter(x=>(!s||x.date>=s)&&(!e||x.date<=e)&&(!q||String(x.matricula||'').toLocaleLowerCase('pt-BR').includes(q)||String(x.employeeName||'').toLocaleLowerCase('pt-BR').includes(q))).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
        let today=localDateKey(),done=reportRows.filter(x=>x.date<today).length,todayCount=reportRows.filter(x=>x.date===today).length,future=reportRows.filter(x=>x.date>today).length;
        $('reportPreview').innerHTML=`<div class="report-result-head"><div><h3>Histórico de treinamentos</h3><div class="report-period">${s?brDateOnly(s):'Início'} até ${e?brDateOnly(e):'Hoje'}</div></div><div class="muted">Gerado em ${new Date().toLocaleString('pt-BR')}</div></div><div class="report-kpis"><div class="report-kpi"><small>Total</small><b>${reportRows.length}</b></div><div class="report-kpi good"><small>Realizados / vencidos</small><b>${done}</b></div><div class="report-kpi warn"><small>Hoje</small><b>${todayCount}</b></div><div class="report-kpi"><small>Agendados</small><b>${future}</b></div></div>${reportRows.length?`<div class="tablewrap"><table class="table training-report-table"><thead><tr><th>Data</th><th>Hora</th><th>Matrícula</th><th>Funcionário</th><th>Treinamento / observação</th><th>Status</th></tr></thead><tbody>${reportRows.map(x=>`<tr><td>${brDateOnly(x.date)}</td><td>${escHtml(x.time||'-')}</td><td><b>${escHtml(x.matricula)}</b></td><td>${escHtml(x.employeeName||'-')}</td><td class="wrap">${escHtml(x.observation||'')}</td><td>${escHtml(trainingStatusText(x))}</td></tr>`).join('')}</tbody></table></div>`:'<div class="card muted">Nenhum treinamento encontrado.</div>'}`;return true
    }
    reportRows=filteredRequestReport().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
    $('reportPreview').innerHTML=`<div class="report-result-head"><div><h3>Histórico completo de solicitações</h3><div class="report-period">${s?brDateOnly(s):'Início'} até ${e?brDateOnly(e):'Hoje'}</div></div><div class="muted">Gerado em ${new Date().toLocaleString('pt-BR')}</div></div>${requestReportSummaryHtml(reportRows)}${requestReportTableHtml(reportRows)}`;
    return true
}
function downloadCSV(rows,name){let txt='\uFEFF'+rows.map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n'),blob=new Blob([txt],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
async function exportCSV(){
    if(!await generateReport())return;
    if($('reportType').value==='packaging'){downloadCSV([packagingReportColumns,...reportRows.map(packagingReportValues)],'controle_etiquetas_embalagens.csv');return}
    if($('reportType').value==='salt'){downloadCSV([saltReportColumns,...reportRows.map(saltReportValues)],'controle_uso_sal.csv');return}
    if($('reportType').value==='trainings'){downloadCSV([['Data','Hora','Matrícula','Funcionário','Treinamento / observação','Status'],...reportRows.map(x=>[brDateOnly(x.date),x.time,x.matricula,x.employeeName,x.observation,trainingStatusText(x)])],'historico_treinamentos.csv');return}
    downloadCSV([['Pedido','Status','Tipo','Prioridade','Motivo prioridade','Matrícula liberador prioridade','Nome liberador prioridade','Reprocesso','Data reprocesso','Etiqueta reprocesso','Código','Descrição','Código produto origem','Descrição produto origem','Quantidade','Unidade','Matrícula solicitante','Solicitado em','Matrícula executor','Executor','Turno executor','Responsável executor','Início','Tempo espera','Matrícula finalizador','Finalizador','Finalização','Tempo execução','Lote','Quantidade perdida','Forma de carimbo','Data fabricação','Data validade','Fornecedor','Motivo cancelamento','Cancelado por','Matrícula cancelador','Cancelado em','Cancelado durante execução','Quantidade descartada','Local descarte'],
      ...reportRows.map(x=>[x.number,reportStatusLabel(x.status),requestTypeLabel(x),x.isPriority?'Sim':'Não',x.priorityReason||'',x.prioritySupervisorMat||'',x.priorityAuthorizedByName||'',x.isReprocess?'Sim':'Não',x.reprocessDate?brDateOnly(x.reprocessDate):'',x.reprocessLabelSide?(x.reprocessLabelSide==='interna'?'Caixa interna':'Caixa externa'):'',x.code,x.productName,x.sourceProductCode||'',x.sourceProductName||'',x.quantity,x.unit||'',x.requesterMatricula||'',x.createdAt?fmtProductionDateTime(x.createdAt):'',x.executorMatricula||'',x.executorName||'',x.executorShift||'',x.executorResponsible||'',x.startedAt?fmtProductionDateTime(x.startedAt):'',x.startedAt?dur(sec(x.createdAt,x.startedAt)):'',x.finalizerMatricula||'',x.finalizerName||'',x.finishedAt?fmtProductionDateTime(x.finishedAt):'',x.startedAt&&x.finishedAt?dur(sec(x.startedAt,x.finishedAt)):'',x.lot||'',x.lostQuantity??'',x.manufactureDate?brDateOnly(x.manufactureDate):'',x.expiryDate?brDateOnly(x.expiryDate):'',x.supplier||'',x.cancelReason||'',x.cancelledByName||'',x.cancelledByMatricula||'',x.cancelledAt?fmtProductionDateTime(x.cancelledAt):'',x.cancelledDuringExecution?'Sim':'Não',x.cancelDiscardedQuantity??'',x.cancelDiscardLocation||''])],'historico_solicitacoes_completo.csv')
}
async function printReport(){
    if(!await generateReport())return;if(['salt','packaging'].includes($('reportType').value)){let w=window.open('','_blank');if(!w)return alert('O navegador bloqueou a janela de impressão.');w.document.write(`<html><head><meta charset="utf-8"><title>${$('reportType').value==='packaging'?'Controle de etiquetas e embalagens':'Controle do uso de sal'}</title><style>@page{size:landscape;margin:10mm}body{font:12px Arial;color:#111}table{width:100%;border-collapse:collapse}th,td{border:1px solid #777;padding:8px;text-align:left}th{background:#eee}.tablewrap{overflow:visible}</style></head><body>${$('reportType').value==='packaging'?packagingReportTableHtml(reportRows):saltReportTableHtml(reportRows)}</body></html>`);w.document.close();w.focus();setTimeout(()=>w.print(),250);return}let title=$('reportType').value==='trainings'?'Histórico de Treinamentos':'Histórico Completo de Solicitações',w=window.open('','_blank');if(!w)return alert('O navegador bloqueou a janela de impressão.');
    w.document.write(`<html><head><meta charset="utf-8"><title>${title}</title><style>@page{size:landscape;margin:8mm}body{font:9px Arial;color:#111}h1{font-size:18px;margin:0 0 8px}.report-result-head{display:flex;justify-content:space-between;margin-bottom:8px}.report-kpis{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin:8px 0}.report-kpi{border:1px solid #bbb;padding:5px}.report-kpi small{display:block;font-size:8px}.report-kpi b{font-size:13px}table{border-collapse:collapse;width:100%;font-size:7px}th,td{border:1px solid #aaa;padding:3px;text-align:left;vertical-align:top}th{background:#eee}tr.report-priority{background:#fff3c7}tr.report-cancelled{background:#fff0f0}.tablewrap{overflow:visible}.muted{color:#555}.card{border:1px solid #ccc;padding:7px}</style></head><body><h1>${title}</h1>${$('reportPreview').innerHTML}</body></html>`);w.document.close();w.focus();setTimeout(()=>w.print(),250)
}
