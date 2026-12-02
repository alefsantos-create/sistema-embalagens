function vibrateLateAlert(){try{if(navigator.vibrate)navigator.vibrate([180,90,180,90,260])}catch(e){}}
function setLateAlertBlocking(on){let bd=$('alertBackdrop');if(bd)bd.classList.toggle('hidden',!on);let layout=document.querySelector('.layout'),top=document.querySelector('.top');[layout,top].forEach(el=>{if(!el)return;if(on)el.setAttribute('inert','');else el.removeAttribute('inert')});document.body.classList.toggle('late-alert-open',on)}
function hideLateAlert(snooze=true){if(snooze)lateAlertSnoozeUntil=Date.now()+120000;lateAlertCurrentId=null;let a=$('alert');a.classList.add('hidden');a.classList.remove('shaking');setLateAlertBlocking(false);try{if(navigator.vibrate)navigator.vibrate(0)}catch(e){}}
function openLateRequest(id){hideLateAlert(true);openReq(id)}
function checkLate(){
    if(!me||!can('painel')){hideLateAlert(false);return}
    // O alerta de atraso pertence somente ao Painel Carimbo.
    // Não pode bloquear Nova Solicitação, RH, Relatórios ou outras telas.
    if(!$('painel')?.classList.contains('active')){hideLateAlert(false);return}
    let a=$('alert');
    let waiting=requests.filter(r=>r.isReprocess!==true&&r.status==='aguardando'&&sec(r.createdAt,new Date())>=lateAlertSeconds()).map(r=>({...r,alertKind:'waiting',alertSince:r.createdAt,alertSeconds:sec(r.createdAt,new Date())}));
    let executing=requests.filter(r=>r.isReprocess!==true&&r.status==='em-execucao'&&r.startedAt&&sec(r.startedAt,new Date())>=executionAlertSeconds()).map(r=>({...r,alertKind:'execution',alertSince:r.startedAt,alertSeconds:sec(r.startedAt,new Date())}));
    let late=[...waiting,...executing].sort((x,y)=>new Date(x.alertSince)-new Date(y.alertSince));
    if(!late.length){hideLateAlert(false);return}
    if(Date.now()<lateAlertSnoozeUntil){a.classList.add('hidden');a.classList.remove('shaking');setLateAlertBlocking(false);return}
    if(!$('eventAlert')?.classList.contains('hidden'))hideSpecialAlert(false);
    let signature=late.map(x=>(x.alertKind==='execution'?'E':'A')+x.id).join('|');
    let isNew=lateAlertCurrentId!==signature||a.classList.contains('hidden');
    lateAlertCurrentId=signature;
    let summary=[];if(waiting.length)summary.push(`${waiting.length} aguardando há mais de ${appSettings.lateAlertMinutes} min`);if(executing.length)summary.push(`${executing.length} em execução há mais de ${appSettings.executionAlertMinutes} min`);
    let html=`<div class="alert-head"><div><b>⚠️ SOLICITAÇÕES FORA DO PRAZO</b><div class="late-summary">${summary.join(' • ')}.</div></div><button class="alert-close" type="button" onclick="hideLateAlert(true)" aria-label="Fechar alerta por 2 minutos">×</button></div>`;
    html+=`<div class="late-request-list">${late.map(x=>{let execution=x.alertKind==='execution';return `<div class="late-request-card ${execution?'execution-late':''}"><div class="late-line"><div><span class="late-kind">${execution?'🟡 EXECUÇÃO ATRASADA':'🔴 AGUARDANDO ATRASADO'}</span><div class="late-code">#${String(x.number).padStart(4,'0')} — ${escHtml(x.code)}</div><div class="late-request-meta">Tipo: <b>${escHtml(requestTypeLabel(x))}</b><br>Quantidade: <b>${shouldHidePackageQuantity(x)?'🔒 Oculta até iniciar':`${escHtml(x.quantity)} ${escHtml(x.unit||'')}`}</b><br>Solicitante: <b>${escHtml(maskedBadge(x.requesterMatricula))}</b>${execution?`<br>Executor: <b>${escHtml(x.executorName||x.executorMatricula||'Não identificado')}</b><br>Iniciado em: <b>${fmt(x.startedAt)}</b>`:''}</div></div><span class="late-wait">${dur(x.alertSeconds)}</span></div><button class="btn primary" type="button" onclick="openLateRequest('${x.id}')">ABRIR SOLICITAÇÃO</button></div>`}).join('')}</div>`;
    html+=`<div class="alert-footer"><button class="btn" type="button" onclick="hideLateAlert(true)">FECHAR POR 2 MIN</button></div>`;
    a.innerHTML=html;
    a.classList.remove('hidden');
    setLateAlertBlocking(true);
    if(isNew){playLateRequestSound();a.classList.remove('shaking');void a.offsetWidth;a.classList.add('shaking');vibrateLateAlert();setTimeout(()=>{let b=a.querySelector('.alert-close');if(b)b.focus()},20)}
}
