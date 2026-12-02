function reminderDateLabel(v){return formatDateOnly(v)}
function clearReminderForm(){
  $('reminderId').value='';$('reminderObservation').value='';$('reminderDate').value=localDateKey();
  $('saveReminderBtn').textContent='SALVAR LEMBRETE'
}
async function loadReminders(silent=false){
  try{reminders=await apiCall('listPersonalReminders');if(!Array.isArray(reminders))reminders=[];renderReminders();renderPersistentReminderNotice()}
  catch(e){if(!silent&&$('lembretes')?.classList.contains('active'))alert('Erro ao carregar lembretes: '+e.message)}
}
function renderReminders(){
  let box=$('reminderList');if(!box)return;
  let filter=$('reminderFilter')?.value||'pendente',today=localDateKey();
  let rows=reminders.filter(x=>filter==='todos'||x.status===filter);
  box.innerHTML=rows.length?`<div class="reminder-items">${rows.map(x=>{
    let done=x.status==='concluido',over=!done&&String(x.date||'')<today,due=!done&&String(x.date||'')===today;
    return `<div class="reminder-item ${done?'done':over?'overdue':due?'due':''}">
      <div class="reminder-date"><small>${done?'CONCLUÍDO':over?'ATRASADO':due?'HOJE':'DATA'}</small><b>${reminderDateLabel(x.date)}</b></div>
      <div class="reminder-text"><b>${escHtml(x.observation)}</b><small>${done?`Concluído ${x.completedAt?fmt(x.completedAt):''}${x.completedBy?' por '+escHtml(x.completedBy):''}`:`Criado por ${escHtml(x.createdBy||'-')}`}</small></div>
      <div class="reminder-actions">${done?`<button class="btn" onclick="reopenReminder('${x.id}')">REABRIR</button>`:`<button class="btn green" onclick="completeReminder('${x.id}')">✓ CONCLUIR</button><button class="btn" onclick="editReminder('${x.id}')">EDITAR</button>`}<button class="btn" onclick="deleteReminder('${x.id}')">EXCLUIR</button></div>
    </div>`
  }).join('')}</div>`:'<div class="hr-empty">Nenhum lembrete neste filtro.</div>'
}
function editReminder(id){
  let x=reminders.find(r=>r.id===id);if(!x)return;
  $('reminderId').value=x.id;$('reminderDate').value=x.date||'';$('reminderObservation').value=x.observation||'';
  $('saveReminderBtn').textContent='ATUALIZAR LEMBRETE';window.scrollTo({top:0,behavior:'smooth'})
}
async function saveReminder(){
  let id=$('reminderId').value,date=$('reminderDate').value,observation=$('reminderObservation').value.trim();
  if(!date)return alert('Informe a data do lembrete.');if(!observation)return alert('Informe a observação.');
  try{await apiCall('saveReminder','POST',{id,date,observation});clearReminderForm();await loadReminders();alert(id?'Lembrete atualizado.':'Lembrete salvo.')}catch(e){alert(e.message)}
}
async function completeReminder(id){
  if(!confirm('Marcar este lembrete como concluído?'))return;
  try{await apiCall('completeReminder','POST',{id});await loadReminders()}catch(e){alert(e.message)}
}
async function reopenReminder(id){
  try{await apiCall('reopenReminder','POST',{id});await loadReminders()}catch(e){alert(e.message)}
}
async function deleteReminder(id){
  if(!confirm('Excluir este lembrete?'))return;
  try{await apiCall('deleteReminder','POST',{id});await loadReminders()}catch(e){alert(e.message)}
}

function hidePersistentReminderNotice(resetCycle=false){
  let box=$('persistentReminderNotice');
  if(box){box.classList.add('hidden');box.innerHTML=''}
  if(reminderNoticeTimer){clearTimeout(reminderNoticeTimer);reminderNoticeTimer=null}
  if(resetCycle){reminderNoticeVisibleUntil=0;reminderNoticeHiddenUntil=0;reminderNoticeSignature=''}
}
function scheduleReminderNoticeCheck(ms){
  if(reminderNoticeTimer)clearTimeout(reminderNoticeTimer);
  reminderNoticeTimer=setTimeout(()=>{reminderNoticeTimer=null;renderPersistentReminderNotice()},Math.max(500,ms))
}
function closePersistentReminderNotice(){
  let box=$('persistentReminderNotice'),now=Date.now();
  if(box){box.classList.add('hidden');box.innerHTML=''}
  reminderNoticeVisibleUntil=0;
  reminderNoticeHiddenUntil=now+(Math.max(1,Number(appSettings.reminderRepeatMinutes||5))*60000);
  scheduleReminderNoticeCheck(reminderNoticeHiddenUntil-now);
}
function renderPersistentReminderNotice(){
  let box=$('persistentReminderNotice');if(!box||!can('lembretes'))return hidePersistentReminderNotice(true);
  let today=localDateKey(),due=reminders.filter(x=>x.status!=='concluido'&&String(x.date||'')<=today).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  if(!due.length)return hidePersistentReminderNotice(true);

  let signature=due.map(x=>x.id).sort().join('|'),now=Date.now();
  if(signature!==reminderNoticeSignature){
    reminderNoticeSignature=signature;
    reminderNoticeVisibleUntil=now+(Math.max(1,Number(appSettings.reminderVisibleMinutes||1))*60000);
    reminderNoticeHiddenUntil=0;
  }

  if(reminderNoticeHiddenUntil>now){
    box.classList.add('hidden');box.innerHTML='';
    scheduleReminderNoticeCheck(reminderNoticeHiddenUntil-now);
    return
  }

  if(reminderNoticeVisibleUntil && now>=reminderNoticeVisibleUntil){
    box.classList.add('hidden');box.innerHTML='';
    reminderNoticeVisibleUntil=0;
    reminderNoticeHiddenUntil=now+(Math.max(1,Number(appSettings.reminderRepeatMinutes||5))*60000);
    scheduleReminderNoticeCheck(Math.max(1,Number(appSettings.reminderRepeatMinutes||5))*60000);
    return
  }

  if(!reminderNoticeVisibleUntil){
    reminderNoticeVisibleUntil=now+(Math.max(1,Number(appSettings.reminderVisibleMinutes||1))*60000);
  }

  box.classList.remove('hidden');
  box.innerHTML=`<button class="persistent-reminder-close" type="button" onclick="closePersistentReminderNotice()" title="Fechar" aria-label="Fechar lembretes">×</button><div class="persistent-reminder-head"><div><b>🔔 ${due.length===1?'Você tem 1 lembrete pendente':`Você tem ${due.length} lembretes pendentes`}</b><small>${appSettings.reminderVisibleMinutes||1} min visível • volta após ${appSettings.reminderRepeatMinutes||5} min enquanto houver pendência.</small></div><button class="btn" onclick="go('lembretes')">ABRIR LEMBRETES</button></div><div class="persistent-reminder-lines">${due.slice(0,3).map(x=>`<div><span>${String(x.date)<today?'ATRASADO':'HOJE'}</span><b>${escHtml(x.observation)}</b><button onclick="completeReminder('${x.id}')" title="Concluir">✓</button></div>`).join('')}${due.length>3?`<small>+ ${due.length-3} outro(s) lembrete(s)</small>`:''}</div>`;
  scheduleReminderNoticeCheck(reminderNoticeVisibleUntil-now)
}
async function loadTrainings(silent=false){if(!can('treinamentos'))return;try{let r=await apiCall('listTrainings');trainings=Array.isArray(r)?r:[];renderTrainings()}catch(e){if(!silent)alert('Erro ao carregar treinamentos: '+e.message)}}
function renderTrainings(){let box=$('trainings');if(!box)return;let arr=[...trainings].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));box.innerHTML=arr.length?`<div class="tablewrap"><table class="table training-table"><thead><tr><th class="tr-date">Data</th><th class="tr-time">Hora</th><th class="tr-mat">Matrícula</th><th class="tr-name">Funcionário</th><th class="tr-obs">Observação</th><th class="tr-status">Status</th><th class="tr-actions">Ações</th></tr></thead><tbody>${arr.map(x=>`<tr><td class="tr-date">${brDateOnly(x.date)}</td><td class="tr-time">${escHtml(x.time||'-')}</td><td class="tr-mat"><b>${escHtml(x.matricula)}</b></td><td class="tr-name">${escHtml(x.employeeName||'-')}</td><td class="tr-obs">${escHtml(x.observation||'')}</td><td class="tr-status">${trainingStatus(x)}</td><td class="tr-actions"><div class="training-actions"><button class="btn" onclick="editTraining('${x.id}')">EDITAR</button><button class="btn cancel" onclick="deleteTraining('${x.id}')">EXCLUIR</button></div></td></tr>`).join('')}</tbody></table></div>`:'<span class="muted">Nenhum treinamento cadastrado.</span>';$('trainingMsg').textContent=arr.length?arr.length+' treinamento(s) cadastrado(s).':''}
function editTraining(id){let x=trainings.find(t=>t.id===id);if(!x)return;editingTrainingId=id;$('tMat').value=x.matricula||'';$('tObs').value=x.observation||'';$('tDate').value=x.date||'';$('tTime').value=x.time||'';$('saveTrainingBtn').textContent='ATUALIZAR TREINAMENTO';document.querySelector('main').scrollTo({top:0,behavior:'smooth'})}
function clearTrainingForm(){editingTrainingId='';$('tMat').value='';$('tObs').value='';$('tDate').value='';$('tTime').value='';$('saveTrainingBtn').textContent='SALVAR TREINAMENTO'}
async function saveTraining(){let b={id:editingTrainingId||undefined,matricula:$('tMat').value.trim(),observation:$('tObs').value.trim(),date:$('tDate').value,time:$('tTime').value};if(!b.matricula||!b.observation||!b.date||!b.time)return alert('Informe matrícula, observação, data e hora do treinamento.');let btn=$('saveTrainingBtn');btn.disabled=true;try{await apiCall('saveTraining','POST',b);alert(editingTrainingId?'Treinamento atualizado.':'Treinamento cadastrado.');clearTrainingForm();await loadTrainings();specialReminderLastFetch=0;checkSpecialReminders(true)}catch(e){alert('Erro ao salvar treinamento: '+e.message)}finally{btn.disabled=false}}
async function deleteTraining(id){if(!confirm('Deseja excluir este treinamento?'))return;try{await apiCall('deleteTraining','POST',{id});await loadTrainings();specialReminderLastFetch=0;checkSpecialReminders(true)}catch(e){alert('Erro ao excluir treinamento: '+e.message)}}

async function loadBirthdays(silent=false){if(!can('aniversarios'))return;try{let r=await apiCall('listBirthdays');birthdays=Array.isArray(r)?r:[];renderBirthdays()}catch(e){if(!silent)alert('Erro ao carregar aniversários: '+e.message)}}
function renderBirthdays(){let box=$('birthdays');if(!box)return;let arr=[...birthdays].sort((a,b)=>(a.birthDate||'').slice(5).localeCompare((b.birthDate||'').slice(5)));box.innerHTML=arr.length?`<div class="tablewrap"><table class="table"><tr><th>Data</th><th>Matrícula</th><th>Nome</th><th>Ações</th></tr>${arr.map(x=>`<tr><td>${brDateOnly(x.birthDate)}</td><td><b>${escHtml(x.matricula)}</b></td><td>${escHtml(x.name)}</td><td><button class="btn" onclick="editBirthday('${x.id}')">EDITAR</button> <button class="btn cancel" onclick="deleteBirthday('${x.id}')">EXCLUIR</button></td></tr>`).join('')}</table></div>`:'<span class="muted">Nenhum aniversário cadastrado.</span>';$('birthdayMsg').textContent=arr.length?arr.length+' pessoa(s) cadastrada(s).':''}
function editBirthday(id){let x=birthdays.find(t=>t.id===id);if(!x)return;editingBirthdayId=id;$('bMat').value=x.matricula||'';$('bName').value=x.name||'';$('bBirth').value=x.birthDate||'';$('saveBirthdayBtn').textContent='ATUALIZAR ANIVERSÁRIO';document.querySelector('main').scrollTo({top:0,behavior:'smooth'})}
function clearBirthdayForm(){editingBirthdayId='';$('bMat').value='';$('bName').value='';$('bBirth').value='';$('saveBirthdayBtn').textContent='SALVAR ANIVERSÁRIO'}
async function saveBirthday(){let b={id:editingBirthdayId||undefined,matricula:$('bMat').value.trim(),name:$('bName').value.trim(),birthDate:$('bBirth').value};if(!b.matricula||!b.name||!b.birthDate)return alert('Informe matrícula, nome e data de nascimento.');let btn=$('saveBirthdayBtn');btn.disabled=true;try{await apiCall('saveBirthday','POST',b);alert(editingBirthdayId?'Aniversário atualizado.':'Aniversário cadastrado.');clearBirthdayForm();await loadBirthdays();specialReminderLastFetch=0;checkSpecialReminders(true)}catch(e){alert('Erro ao salvar aniversário: '+e.message)}finally{btn.disabled=false}}
async function deleteBirthday(id){if(!confirm('Deseja excluir este aniversário?'))return;try{await apiCall('deleteBirthday','POST',{id});await loadBirthdays();specialReminderLastFetch=0;checkSpecialReminders(true)}catch(e){alert('Erro ao excluir aniversário: '+e.message)}}

function setSpecialAlertBlocking(on){let bd=$('eventAlertBackdrop');if(bd)bd.classList.toggle('hidden',!on);let layout=document.querySelector('.layout'),top=document.querySelector('.top');[layout,top].forEach(el=>{if(!el)return;if(on)el.setAttribute('inert','');else if($('alert')?.classList.contains('hidden'))el.removeAttribute('inert')});document.body.classList.toggle('special-alert-open',on)}
function hideSpecialAlert(dismiss=true){let el=$('eventAlert');if(dismiss&&specialReminderCurrent){try{localStorage.setItem('specialReminderDismissed:'+localDateKey(),specialReminderCurrent)}catch(e){}}el.classList.add('hidden');$('eventAlertBackdrop').classList.add('hidden');setSpecialAlertBlocking(false);specialReminderCurrent=null}
function openReminderTab(id){hideSpecialAlert(true);if(can(id))go(id)}
async function checkSpecialReminders(force=false){
    if(!me)return;
    if(!notificationsMayDisplay()){specialReminderBaselinePending=true;hideSpecialAlert(false);return}
    if(!can('treinamentos')&&!can('aniversarios')){specialReminderBaselinePending=false;hideSpecialAlert(false);return}
    if(!force&&Date.now()-specialReminderLastFetch<30000)return;
    specialReminderLastFetch=Date.now();
    try{
        let r=await apiCall('listReminders');if(!notificationsMayDisplay()){specialReminderBaselinePending=true;hideSpecialAlert(false);return}
        let tr=[],bd=[];
        specialReminderCache={trainingsTomorrow:tr,birthdaysToday:bd};
        let hasLate=can('painel')&&!$('wms')?.classList.contains('active')&&requests.some(q=>(q.status==='aguardando'&&sec(q.createdAt,new Date())>=lateAlertSeconds())||(q.status==='em-execucao'&&q.startedAt&&sec(q.startedAt,new Date())>=executionAlertSeconds()));
        if(hasLate){hideSpecialAlert(false);checkLate();return}
        if(!tr.length&&!bd.length){specialReminderBaselinePending=false;hideSpecialAlert(false);return}
        let signature=[localDateKey(),...tr.map(x=>'T'+x.id),...bd.map(x=>'B'+x.id)].join('|');
        if(specialReminderBaselinePending){specialReminderBaselinePending=false;try{localStorage.setItem('specialReminderDismissed:'+localDateKey(),signature)}catch(e){}hideSpecialAlert(false);return}
        let dismissed='';try{dismissed=localStorage.getItem('specialReminderDismissed:'+localDateKey())||''}catch(e){}
        if(dismissed===signature)return;
        specialReminderCurrent=signature;
        let html=`<div class="event-alert-head"><div><div class="info-chip">🔔 Lembrete do sistema</div><h2>Agenda de hoje</h2></div><button class="event-alert-close" onclick="hideSpecialAlert(true)" aria-label="Fechar">×</button></div>`;
        if(tr.length)html+=`<div class="event-alert-section training"><h3 style="margin-top:0">📚 Treinamento amanhã</h3>${tr.map(x=>`<div class="event-person"><b>${escHtml(x.employeeName||'Funcionário')} • ${escHtml(x.matricula)}</b><span>${brDateOnly(x.date)} às ${escHtml(x.time)} — ${escHtml(x.observation)}</span></div>`).join('')}${can('treinamentos')?'<div class="event-alert-actions"><button class="btn primary" onclick="openReminderTab(\'treinamentos\')">ABRIR TREINAMENTOS</button></div>':''}</div>`;
        if(bd.length)html+=`<div class="event-alert-section birthday"><h3 style="margin-top:0">🎂 Aniversariante(s) de hoje</h3>${bd.map(x=>`<div class="event-person"><b>${escHtml(x.name)}</b><span>Matrícula ${escHtml(x.matricula)}</span></div>`).join('')}${can('aniversarios')?'<div class="event-alert-actions"><button class="btn primary" onclick="openReminderTab(\'aniversarios\')">ABRIR ANIVERSÁRIOS</button></div>':''}</div>`;
        html+=`<div class="event-alert-actions"><button class="btn" onclick="hideSpecialAlert(true)">FECHAR</button></div>`;
        $('eventAlert').innerHTML=html;$('eventAlert').classList.remove('hidden');$('eventAlertBackdrop').classList.remove('hidden');setSpecialAlertBlocking(true)
    }catch(e){/* lembretes não devem interromper o uso do sistema em caso de falha */}
}
