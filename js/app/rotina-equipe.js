let specialReminderLastFetch=0,specialReminderCurrent=null,specialReminderBaselinePending=true,specialReminderCache={trainingsTomorrow:[],birthdaysToday:[],};
function localDateKey(d=new Date()){let y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${day}`}
function fmtProductionDateTime(value){let d=value instanceof Date?value:new Date(value);if(!Number.isFinite(d.getTime()))return '-';let key=productionDateKey(d);return `${brDateOnly(key)} ${d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`}
function brDateOnly(v){if(!v)return '-';let p=String(v).slice(0,10).split('-');return p.length===3?`${p[2]}/${p[1]}/${p[0]}`:v}
function trainingStatus(x){let today=localDateKey(),tom=new Date();tom.setDate(tom.getDate()+1);let tomorrow=localDateKey(tom);if(x.date<today)return '<span class="muted">Realizado / vencido</span>';if(x.date===today)return '<span class="green">Hoje</span>';if(x.date===tomorrow)return '<span class="yellow">Amanhã</span>';return '<span class="blue">Agendado</span>'}


const TEAM_PAIR_CONFIG={
 pointed:{box:'teamRowsPointed',field:'pointedItems',label:'Item apontado'},
 lotChange:{box:'teamRowsLotChange',field:'lotChanges',label:'Troca de lote'},
 cage:{box:'teamRowsCage',field:'cageReplenishments',label:'Reposição de gaiola'},
 transfer:{box:'teamRowsTransfer',field:'transferSeparated',label:'Material transferência'},
 urgent:{box:'teamRowsUrgent',field:'urgentBarn',label:'Urgente barracão'}
};
function canViewTeamTaskDashboard(user=me){return !!user&&user.showTeamTaskDashboard!==false&&can('apontamentos')}
function applyTeamTaskDashboardPermission(){const allowed=canViewTeamTaskDashboard(),button=document.querySelector('.team-task-tab[data-team-tab=\"dashboard\"]'),pane=$('team-task-pane-dashboard');if(!allowed&&pane?.classList.contains('active'))showTeamTaskTab('historico');if(button)button.classList.toggle('hidden',!allowed);return allowed}
function showTeamTaskTab(tab){
 if(tab==='dashboard'&&!canViewTeamTaskDashboard())return alert('Seu usuário não tem acesso aos dashboards de Itens apontados.');
 document.querySelectorAll('.team-task-tab').forEach(b=>b.classList.toggle('active',b.dataset.teamTab===tab));
 document.querySelectorAll('.team-task-pane').forEach(p=>p.classList.toggle('active',p.id==='team-task-pane-'+tab));
 if(tab==='dashboard')loadTeamTaskDashboard();if(tab==='historico')renderTeamTaskHistory()
}
function addTeamPairRow(type,code='',lot=''){
 let cfg=TEAM_PAIR_CONFIG[type],box=$(cfg?.box);if(!cfg||!box)return;
 let row=document.createElement('div');row.className='team-pair-row';row.dataset.type=type;
 row.innerHTML=`<div class="field"><label>Código</label><input class="team-pair-code" inputmode="numeric" value="${escHtml(code)}" placeholder="Código" oninput="this.value=this.value.replace(/[^0-9]/g,'');checkTeamFormDuplicates()"></div><div class="field"><label>Lote</label><input class="team-pair-lot" value="${escHtml(lot)}" placeholder="Lote" oninput="checkTeamFormDuplicates()"></div><button class="team-row-remove" type="button" onclick="this.parentElement.remove();checkTeamFormDuplicates()" title="Remover">×</button>`;
 box.appendChild(row)
}
function resetTeamPairRows(){
 Object.keys(TEAM_PAIR_CONFIG).forEach(type=>{$(TEAM_PAIR_CONFIG[type].box).innerHTML='';addTeamPairRow(type)})
}
function collectTeamPairs(type){
 let box=$(TEAM_PAIR_CONFIG[type].box);if(!box)return [];
 return [...box.querySelectorAll('.team-pair-row')].map(r=>({code:r.querySelector('.team-pair-code')?.value.trim()||'',lot:r.querySelector('.team-pair-lot')?.value.trim()||''})).filter(x=>x.code||x.lot)
}
function setTeamChoice(id,value,btn){
 let input=$(id);if(!input)return;input.value=value;
 let group=btn?.closest('.routine-options')||document.querySelector(`.routine-options[data-target="${id}"]`);
 if(group)group.querySelectorAll('.routine-option').forEach(b=>{
   let isSelected=(value==='sim'&&b.classList.contains('routine-yes'))||(value==='nao'&&b.classList.contains('routine-no'));
   b.classList.toggle('selected',isSelected);
   b.setAttribute('aria-pressed',isSelected?'true':'false')
 });
 if(id==='teamSaltDone')toggleTeamSalt()
}
function syncTeamChoice(id,value){
 let input=$(id);if(!input)return;input.value=value||'';
 let group=document.querySelector(`.routine-options[data-target="${id}"]`);
 if(group)group.querySelectorAll('.routine-option').forEach(b=>{
   let isSelected=(value==='sim'&&b.classList.contains('routine-yes'))||(value==='nao'&&b.classList.contains('routine-no'));
   b.classList.toggle('selected',isSelected);
   b.setAttribute('aria-pressed',isSelected?'true':'false')
 })
}
function toggleTeamSalt(){$('teamSaltPalletField')?.classList.toggle('hidden',$('teamSaltDone')?.value!=='sim')}
function teamPairKey(code,lot){return `${String(code).trim().toLowerCase()}|${String(lot).trim().toLowerCase()}`}
function checkTeamFormDuplicates(){
 let dups=[];document.querySelectorAll('.team-pair-row').forEach(r=>r.classList.remove('duplicate-row'));
 Object.keys(TEAM_PAIR_CONFIG).forEach(type=>{
   let box=$(TEAM_PAIR_CONFIG[type].box);if(!box)return;
   let seen=new Map();
   [...box.querySelectorAll('.team-pair-row')].forEach(r=>{
     let code=r.querySelector('.team-pair-code')?.value.trim()||'',lot=r.querySelector('.team-pair-lot')?.value.trim()||'';
     if(!code||!lot)return;
     let k=teamPairKey(code,lot);
     if(seen.has(k)){
       dups.push({type,code,lot,label:TEAM_PAIR_CONFIG[type].label});
       r.classList.add('duplicate-row');seen.get(k).classList.add('duplicate-row')
     }else seen.set(k,r)
   })
 });
 let box=$('teamTaskFormWarning');
 if(dups.length){box.classList.remove('hidden');box.innerHTML=`⚠️ <b>Não pode repetir código + lote dentro do mesmo campo:</b> ${dups.map(x=>`${escHtml(x.label)}: ${escHtml(x.code)} / ${escHtml(x.lot)}`).join(', ')}.`}
 else{box.classList.add('hidden');box.innerHTML=''}
 return dups
}
function clearTeamTaskForm(){
 $('teamTaskId').value='';$('teamTaskDate').value=localDateKey();$('teamTaskShift').value=(new Date().getHours()<14?'1':'2');$('teamTaskResponsible').value=me?.name||me?.username||'';
 syncTeamChoice('teamTrashOk','');syncTeamChoice('teamStampOrganized','');syncTeamChoice('teamSaltDone','');$('teamSaltPallets').value='1';$('teamTaskNotes').value='';toggleTeamSalt();resetTeamPairRows();checkTeamFormDuplicates();$('saveTeamTaskBtn').textContent='SALVAR APONTAMENTO DO TURNO'
}
async function loadTeamTasks(silent=false){
 if(!can('apontamentos')||!$('apontamentos')?.classList.contains('active'))return;
 try{
   const date=$('teamTaskHistoryDate')?.value||'',j=await apiCall('listTeamTasks'+(date?'&date='+encodeURIComponent(date):''));
   teamTaskRecords=j.records||[];teamTaskOverdue=j.overdue||[];teamTaskDuplicates=j.duplicates||[];teamTaskDashboard=null;
   if(teamAlertBaselinePending){let baseline=teamTaskOverdue.map(x=>x.date+'|'+x.shift).join(',');teamAlertMutedSignature=baseline;teamAlertSignature=baseline;teamAlertVisibleUntil=0;teamAlertHiddenUntil=0;teamAlertBaselinePending=false;hideTeamTaskPersistentAlert()}
   applyTeamTaskDashboardPermission();renderTeamTaskStatus();renderTeamTaskHistory();renderTeamTaskPersistentAlert();
   if(!$('teamTaskDate')?.value)clearTeamTaskForm()
 }catch(e){if(!silent&&$('apontamentos')?.classList.contains('active'))alert('Erro ao carregar itens apontados: '+e.message)}
}
async function loadTeamTaskHistoryQuery(){
 if(!can('apontamentos')||!$('apontamentos')?.classList.contains('active'))return;
 const date=$('teamTaskHistoryDate')?.value||'';
 try{const j=await apiCall('listTeamTasks'+(date?'&date='+encodeURIComponent(date):''));teamTaskRecords=j.records||[];renderTeamTaskHistory()}catch(e){alert('Erro ao pesquisar histórico: '+e.message)}
}
async function loadTeamTaskDashboard(){
 if(!canViewTeamTaskDashboard()||!$('apontamentos')?.classList.contains('active')||!$('team-task-pane-dashboard')?.classList.contains('active'))return;
 if(!$('teamTaskDashFrom')?.value||!$('teamTaskDashTo')?.value)resetTeamTaskDailyRange(false);
 const start=$('teamTaskDashFrom')?.value||'',end=$('teamTaskDashTo')?.value||'';
 try{const j=await apiCall('listTeamTaskDashboard&start='+encodeURIComponent(start)+'&end='+encodeURIComponent(end));teamTaskDashboardRecords=j.records||[];renderTeamTaskDashboard()}catch(e){console.error('Erro ao carregar comparativo:',e);teamTaskDashboardRecords=[];renderTeamTaskDashboard()}
}
function renderTeamTaskStatus(){
 let hero=$('teamTaskHeroStatus');if(hero)hero.innerHTML=teamTaskOverdue.length?`<b>${teamTaskOverdue.length}</b><span>turno(s) atrasado(s)</span>`:`<b>✓</b><span>Rotina em dia</span>`;
 let o=$('teamTaskOverduePanel');if(o){if(teamTaskOverdue.length){o.classList.remove('hidden');o.innerHTML=`<div><b>⚠️ Tarefas da equipe em atraso</b><span>Faltou preencher ${teamTaskOverdue.length} turno(s). O alerta ficará ativo até registrar.</span></div><div class="team-overdue-chips">${teamTaskOverdue.slice(0,10).map(x=>`<button onclick="openOverdueTeamTask('${x.date}','${x.shift}')">${formatDateOnly(x.date)} • ${x.shift}º turno</button>`).join('')}</div>`}else{o.classList.add('hidden');o.innerHTML=''}}
 let d=$('teamTaskDuplicatePanel');if(d){if(teamTaskDuplicates.length){d.classList.remove('hidden');d.innerHTML=`<b>🔎 Verificar códigos/lotes repetidos (${teamTaskDuplicates.length})</b><div>${teamTaskDuplicates.slice(0,8).map(x=>`<span>${escHtml(x.code)} • lote ${escHtml(x.lot)} (${x.occurrences.length}x)</span>`).join('')}</div>`}else{d.classList.add('hidden');d.innerHTML=''}}
}
function openOverdueTeamTask(date,shift){showTeamTaskTab('registro');clearTeamTaskForm();$('teamTaskDate').value=date;$('teamTaskShift').value=shift;window.scrollTo({top:0,behavior:'smooth'})}
function teamTaskAgeDays(record){
 if(!record?.date||!/^\d{4}-\d{2}-\d{2}$/.test(record.date))return 9999;
 let [y,m,d]=record.date.split('-').map(Number),entry=Date.UTC(y,m-1,d),now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
 return Math.floor((today-entry)/86400000);
}
function teamTaskEditable(record){return teamTaskAgeDays(record)<=3;}
function editTeamTask(id){
 let r=teamTaskRecords.find(x=>x.id===id);if(!r)return;if(!teamTaskEditable(r)){alert('Este apontamento tem mais de 3 dias. A edição está bloqueada.');return;}showTeamTaskTab('registro');clearTeamTaskForm();
 $('teamTaskId').value=r.id;$('teamTaskDate').value=r.date;$('teamTaskShift').value=r.shift;$('teamTaskResponsible').value=r.updatedBy||r.createdBy||'';
 let mapping={pointed:'pointedItems',lotChange:'lotChanges',cage:'cageReplenishments',transfer:'transferSeparated',urgent:'urgentBarn'};
 Object.entries(mapping).forEach(([type,f])=>{$(TEAM_PAIR_CONFIG[type].box).innerHTML='';let rows=r[f]||[];if(rows.length)rows.forEach(x=>addTeamPairRow(type,x.code,x.lot));else addTeamPairRow(type)});
 syncTeamChoice('teamTrashOk',r.trashOk===true?'sim':(r.trashOk||''));syncTeamChoice('teamStampOrganized',r.stampOrganized===true?'sim':(r.stampOrganized||''));syncTeamChoice('teamSaltDone',r.saltDone===true?'sim':(r.saltDone||''));$('teamSaltPallets').value=r.saltPallets||1;$('teamTaskNotes').value=r.notes||'';toggleTeamSalt();checkTeamFormDuplicates();$('saveTeamTaskBtn').textContent='ATUALIZAR APONTAMENTO';window.scrollTo({top:0,behavior:'smooth'})
}
async function saveTeamTask(){
 let payload={id:$('teamTaskId').value,date:$('teamTaskDate').value,shift:$('teamTaskShift').value,pointedItems:collectTeamPairs('pointed'),lotChanges:collectTeamPairs('lotChange'),cageReplenishments:collectTeamPairs('cage'),transferSeparated:collectTeamPairs('transfer'),urgentBarn:collectTeamPairs('urgent'),trashOk:$('teamTrashOk').value,stampOrganized:$('teamStampOrganized').value,saltDone:$('teamSaltDone').value,saltPallets:Number($('teamSaltPallets').value||0),notes:$('teamTaskNotes').value.trim()};
 if(!payload.date)return alert('Informe a data.');let all=[...payload.pointedItems,...payload.lotChanges,...payload.cageReplenishments,...payload.transferSeparated,...payload.urgentBarn];if(all.some(x=>!x.code||!x.lot))return alert('Preencha código e lote em todas as linhas utilizadas.');
 if(!payload.trashOk||!payload.stampOrganized||!payload.saltDone)return alert('Responda SIM ou NÃO para Lixo retirado, Carimbo organizado e Sal batido.');
 let localDups=checkTeamFormDuplicates();if(localDups.length)return alert('Não é permitido repetir o mesmo código + lote dentro do mesmo campo. Você pode usar o mesmo código/lote em atividades diferentes, como Itens apontados e Reposição de gaiola.');
 try{let j=await apiCall('saveTeamTask','POST',payload);await loadTeamTasks();clearTeamTaskForm();showTeamTaskTab('historico');if(j.duplicates?.length)alert('Apontamento salvo. Atenção: existem códigos/lotes repetidos no histórico para verificar.');else alert('Apontamento do turno salvo com sucesso.')}catch(e){alert(e.message)}
}
async function deleteTeamTask(id){let r=teamTaskRecords.find(x=>x.id===id);if(r&&!teamTaskEditable(r)){alert('Este apontamento tem mais de 3 dias. A exclusão está bloqueada.');return;}if(!confirm('Excluir este apontamento? Ao excluir, a data/turno poderá voltar a aparecer como atrasada.'))return;try{await apiCall('deleteTeamTask','POST',{id});await loadTeamTasks()}catch(e){alert(e.message)}}
function teamTaskCount(r,f){return (r[f]||[]).length}
function teamTaskHistoryRows(records,date='',shift=''){
 return records.filter(r=>(!date||r.date===date)&&(!shift||String(r.shift)===String(shift))).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0)||Number(b.shift||0)-Number(a.shift||0)).slice(0,10);
}
function renderTeamTaskHistory(){
 let box=$('teamTaskHistory');if(!box)return;let date=$('teamTaskHistoryDate')?.value||'',shift=$('teamTaskHistoryShift')?.value||'',rows=teamTaskHistoryRows(teamTaskRecords,date,shift);
 box.innerHTML=rows.length?`<div class="tablewrap team-task-tablewrap"><table class="table"><thead><tr><th>Data</th><th>Turno</th><th>Apontados</th><th>Troca lote</th><th>Gaiola</th><th>Transferência</th><th>Urgente</th><th>Organização</th><th>Sal</th><th>Registrado por</th><th>Ações</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${formatDateOnly(r.date)}</b></td><td>${r.shift}º</td><td>${teamTaskCount(r,'pointedItems')}</td><td>${teamTaskCount(r,'lotChanges')}</td><td>${teamTaskCount(r,'cageReplenishments')}</td><td>${teamTaskCount(r,'transferSeparated')}</td><td>${teamTaskCount(r,'urgentBarn')}</td><td>${(r.trashOk==='sim'||r.trashOk===true)?'🗑️ SIM':'🗑️ NÃO'} ${(r.stampOrganized==='sim'||r.stampOrganized===true)?'🧹 SIM':'🧹 NÃO'}</td><td>${(r.saltDone==='sim'||r.saltDone===true)?`SIM • ${r.saltPallets} pal.`:'NÃO'}</td><td>${escHtml(r.updatedBy||r.createdBy||'-')}</td><td>${teamTaskEditable(r)?`<div class="team-table-actions"><button class="btn" onclick="editTeamTask('${r.id}')">EDITAR</button><button class="btn" onclick="deleteTeamTask('${r.id}')">EXCLUIR</button></div>`:`<span class="team-task-history-locked">🔒 Bloqueado após 3 dias</span>`}</td></tr>`).join('')}</tbody></table></div>`:'<div class="hr-empty">Nenhum apontamento encontrado.</div>'
}
function drawTeamTaskBars(id,labels,values,colors){
 const canvas=$(id);if(!canvas)return;const width=canvas.getBoundingClientRect().width;if(width<1)return;
 const height=280,dpr=window.devicePixelRatio||1;canvas.width=Math.round(width*dpr);canvas.height=height*dpr;
 const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 const left=Math.min(145,width*.43),right=46,space=Math.max(20,width-left-right),max=Math.max(1,...values.map(Number));
 ctx.font='12px Arial';ctx.textBaseline='middle';
 if(!values.some(v=>Number(v)>0)){ctx.textAlign='center';ctx.fillStyle='#708490';ctx.fillText('Nenhuma atividade registrada.',width/2,height/2);return;}
 labels.forEach((label,i)=>{const y=32+i*(216/labels.length),value=Number(values[i])||0;
 ctx.textAlign='right';ctx.fillStyle='#344f65';ctx.fillText(label,left-10,y+12);
 ctx.fillStyle='#edf3f7';ctx.fillRect(left,y,space,24);ctx.fillStyle=colors[i%colors.length];ctx.fillRect(left,y,space*value/max,24);
 ctx.textAlign='left';ctx.fillStyle='#174f80';ctx.font='bold 12px Arial';ctx.fillText(value.toLocaleString('pt-BR'),left+space+8,y+12);ctx.font='12px Arial';});
}
let teamChartResizeTimer;
window.addEventListener('resize',()=>{clearTimeout(teamChartResizeTimer);teamChartResizeTimer=setTimeout(()=>{if($('apontamentos')?.classList.contains('active')&&$('team-task-pane-dashboard')?.classList.contains('active'))renderTeamTaskDashboard();},160)});

function teamTaskPeriodTotals(records,from,to,overdue=[]){
 if(from>to)[from,to]=[to,from];
 const keys=['pointedItems','lotChanges','cageReplenishments','transferSeparated','urgentBarn'];
 const totals={reports:0,saltPallets:0,overdue:overdue.filter(r=>r.date>=from&&r.date<=to).length};keys.forEach(k=>totals[k]=0);
 const byShift={'1':{reports:0,activities:0,saltPallets:0},'2':{reports:0,activities:0,saltPallets:0}};Object.values(byShift).forEach(shift=>keys.forEach(k=>shift[k]=0));
 records.filter(r=>r.date>=from&&r.date<=to).forEach(r=>{totals.reports++;const shift=byShift[String(r.shift)];if(shift)shift.reports++;
 keys.forEach(k=>{const n=Array.isArray(r[k])?r[k].length:0;totals[k]+=n;if(shift){shift.activities+=n;shift[k]+=n;}});
 const salt=(r.saltDone===true||r.saltDone==='sim')?Math.max(0,Number(r.saltPallets)||0):0;totals.saltPallets+=salt;if(shift)shift.saltPallets+=salt;
 });return {totals,byShift};
}
function drawTeamCategoryShiftChart(byShift){
 const canvas=$('teamTaskCategoryShiftChart');if(!canvas)return;
 const width=canvas.getBoundingClientRect().width;if(width<1)return;
 const height=480,dpr=window.devicePixelRatio||1;canvas.style.height=height+'px';canvas.width=Math.round(width*dpr);canvas.height=height*dpr;
 const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 const categories=[['pointedItems','Itens apontados'],['lotChanges','Trocas de lote'],['cageReplenishments','Reposições gaiola'],['transferSeparated','Transferências'],['urgentBarn','Urgentes barracão'],['saltPallets','Paletes de sal batido']];
 const shifts=['1','2'],colors=['#2878b5','#3b9b69'];
 const max=Math.max(1,...categories.flatMap(([key])=>shifts.map(shift=>Number(byShift[shift]?.[key])||0)));
 const left=width<480?12:155,right=55,plot=Math.max(20,width-left-right);
 ctx.font='12px Arial';ctx.textBaseline='middle';
 categories.forEach(([key,label],i)=>{
 const top=14+i*76;
 ctx.fillStyle='#344f65';ctx.textAlign=width<480?'left':'right';ctx.fillText(label,width<480?left:left-12, width<480?top+6:top+32);
 shifts.forEach((shift,j)=>{const value=Number(byShift[shift]?.[key])||0,y=top+18+j*23;
 ctx.fillStyle='#edf3f7';ctx.fillRect(left,y,plot,17);ctx.fillStyle=colors[j];ctx.fillRect(left,y,plot*value/max,17);
 ctx.textAlign='left';ctx.font='bold 12px Arial';ctx.fillStyle=colors[j];ctx.fillText(value.toLocaleString('pt-BR'),left+plot+8,y+8.5);ctx.font='12px Arial';});
 });
 canvas.setAttribute('aria-label',categories.map(([key,label])=>label+': 1º turno '+(byShift['1']?.[key]||0)+', 2º turno '+(byShift['2']?.[key]||0)).join('; '));
}

function renderTeamTaskDashboard(){
 let k=$('teamTaskKpis');if(!k)return;
 if(!$('teamTaskDashFrom')?.value||!$('teamTaskDashTo')?.value)resetTeamTaskDailyRange(false);
 const summaryData=teamTaskPeriodTotals(teamTaskDashboardRecords,$('teamTaskDashFrom').value,$('teamTaskDashTo').value,teamTaskOverdue);let t=summaryData.totals;
 k.innerHTML=[['Registros',t.reports||0],['Itens apontados',t.pointedItems||0],['Trocas de lote',t.lotChanges||0],['Reposições gaiola',t.cageReplenishments||0],['Transferências',t.transferSeparated||0],['Urgentes barracão',t.urgentBarn||0],['Paletes de sal',t.saltPallets||0],['Turnos atrasados',t.overdue||0]].map(x=>`<div class="team-task-kpi"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
 let vals=[t.pointedItems||0,t.lotChanges||0,t.cageReplenishments||0,t.transferSeparated||0,t.urgentBarn||0,t.saltPallets||0];
 drawTeamTaskBars('teamTaskCategoryChart',['Itens apontados','Trocas de lote','Reposições gaiola','Transferências','Urgentes barracão','Paletes de sal batido'],vals,['#2878b5','#e29b27','#3b9b69','#8758b5','#d65353','#169ca5']);
 let s=summaryData.byShift,s1=s['1']||{},s2=s['2']||{};
 drawTeamTaskBars('teamTaskShiftChart',['1º turno','2º turno'],[s1.activities||0,s2.activities||0],['#2878b5','#3b9b69']);
 drawTeamCategoryShiftChart(summaryData.byShift);
 let summary=$('teamTaskShiftSummary');if(summary)summary.innerHTML=`<div class="team-shift-summary"><div><b>1º Turno</b><span>${s1.reports||0} registro(s)</span><strong>${s1.activities||0} atividades</strong><small>${s1.saltPallets||0} paletes de sal</small></div><div><b>2º Turno</b><span>${s2.reports||0} registro(s)</span><strong>${s2.activities||0} atividades</strong><small>${s2.saltPallets||0} paletes de sal</small></div></div>`;
 if(!$('teamTaskDashFrom')?.value||!$('teamTaskDashTo')?.value)resetTeamTaskDailyRange(false);
 renderTeamTaskDailyChart();
}
function resetTeamTaskDailyRange(redraw=true){
 let to=new Date(),from=new Date();from.setDate(from.getDate()-13);
 const key=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 if($('teamTaskDashFrom'))$('teamTaskDashFrom').value=key(from);if($('teamTaskDashTo'))$('teamTaskDashTo').value=key(to);
 if(redraw)loadTeamTaskDashboard();
}
function renderTeamTaskDailyChart(){
 const canvas=$('teamTaskDailyChart');if(!canvas)return;
 let from=$('teamTaskDashFrom')?.value||'',to=$('teamTaskDashTo')?.value||'';
 if(!from||!to){resetTeamTaskDailyRange(false);from=$('teamTaskDashFrom')?.value||'';to=$('teamTaskDashTo')?.value||'';}
 if(from>to){let tmp=from;from=to;to=tmp;}
 const categories=[
  {key:'pointedItems',label:'Itens apontados',color:'#2878b5'},
  {key:'lotChanges',label:'Trocas de lote',color:'#e29b27'},
  {key:'cageReplenishments',label:'Reposições gaiola',color:'#3b9b69'},
  {key:'transferSeparated',label:'Transferências',color:'#8758b5'},
  {key:'urgentBarn',label:'Urgentes barracão',color:'#d65353'},
  {key:'saltPallets',label:'Paletes de sal batido',color:'#169ca5'}
 ];
 let dayMap={};
 (teamTaskDashboardRecords||[]).forEach(r=>{let d=String(r.date||'').slice(0,10);if(!d||d<from||d>to)return;if(!dayMap[d])dayMap[d]=Object.fromEntries(categories.map(c=>[c.key,0]));categories.forEach(c=>dayMap[d][c.key]+=c.key==='saltPallets'?((r.saltDone===true||r.saltDone==='sim')?Math.max(0,Number(r.saltPallets)||0):0):(r[c.key]||[]).length);});
 let start=new Date(from+'T12:00:00'),end=new Date(to+'T12:00:00'),days=[];
 for(let d=new Date(start);d<=end&&days.length<370;d.setDate(d.getDate()+1)){let key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;days.push({key,values:dayMap[key]||Object.fromEntries(categories.map(c=>[c.key,0]))});}
 const legend=$('teamTaskDailyLegend');if(legend)legend.innerHTML=categories.map(c=>`<span><i style="background:${c.color}"></i>${c.label}</span>`).join('');
 const rect=canvas.getBoundingClientRect(),cssW=Math.max(200,rect.width||720),cssH=rect.width<600?280:340,dpr=window.devicePixelRatio||1;
 canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);canvas.style.height=cssH+'px';
 const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cssW,cssH);
 if(!days.length){ctx.fillStyle='#667';ctx.font='14px sans-serif';ctx.fillText('Sem dados para o período selecionado.',20,40);return;}
 if(!days.some(d=>categories.some(c=>d.values[c.key]>0))){ctx.fillStyle='#708490';ctx.font='14px Arial';ctx.textAlign='center';ctx.fillText('Nenhuma atividade registrada no período.',cssW/2,cssH/2);return;}
 const left=46,right=16,top=18,bottom=44,w=cssW-left-right,h=cssH-top-bottom;
 let max=Math.max(1,...days.flatMap(d=>categories.map(c=>d.values[c.key]||0)));max=Math.max(4,Math.ceil(max*1.15/4)*4);
 ctx.font='11px sans-serif';ctx.textAlign='right';ctx.textBaseline='middle';ctx.strokeStyle='#e6edf1';ctx.fillStyle='#71818c';
 for(let i=0;i<=4;i++){let v=max*i/4,y=top+h-(h*i/4);ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(left+w,y);ctx.stroke();ctx.fillText(String(Math.round(v)),left-8,y);}
 const xAt=i=>left+(days.length===1?w/2:(i/(days.length-1))*w),yAt=v=>top+h-(v/max)*h;
 categories.forEach(c=>{ctx.beginPath();ctx.strokeStyle=c.color;ctx.lineWidth=2.4;let started=false;days.forEach((d,i)=>{let v=d.values[c.key]||0,x=xAt(i),y=yAt(v);if(!started){ctx.moveTo(x,y);started=true}else ctx.lineTo(x,y);});ctx.stroke();days.forEach((d,i)=>{let v=d.values[c.key]||0;if(v<=0)return;ctx.beginPath();ctx.fillStyle=c.color;ctx.arc(xAt(i),yAt(v),3,0,Math.PI*2);ctx.fill();});});
 ctx.fillStyle='#71818c';ctx.textAlign='center';ctx.textBaseline='top';let step=Math.max(1,Math.ceil(days.length/Math.max(2,Math.floor(w/60))));
 days.forEach((d,i)=>{if(i%step!==0&&i!==days.length-1)return;let label=d.key.slice(8,10)+'/'+d.key.slice(5,7);ctx.fillText(label,xAt(i),top+h+10);});
}
function hideTeamTaskPersistentAlert(){let b=$('teamTaskPersistentAlert');if(b){b.classList.add('hidden');b.innerHTML=''}if(teamAlertTimer){clearTimeout(teamAlertTimer);teamAlertTimer=null}}
function resetTeamAlertCycle(){teamAlertVisibleUntil=0;teamAlertHiddenUntil=0;teamAlertSignature='';hideTeamTaskPersistentAlert()}
function scheduleTeamAlert(ms){if(teamAlertTimer)clearTimeout(teamAlertTimer);teamAlertTimer=setTimeout(()=>{teamAlertTimer=null;renderTeamTaskPersistentAlert()},Math.max(500,ms))}
function renderTeamTaskPersistentAlert(){
 let b=$('teamTaskPersistentAlert');if(!b||!hasExplicitPerm('rotinaalerta')||!teamTaskOverdue.length)return resetTeamAlertCycle();
 let sig=teamTaskOverdue.map(x=>x.date+'|'+x.shift).join(','),now=Date.now();
 if(!notificationsMayDisplay()){teamAlertMutedSignature=sig;teamAlertSignature=sig;teamAlertVisibleUntil=0;teamAlertHiddenUntil=0;hideTeamTaskPersistentAlert();return}
 if(sig===teamAlertMutedSignature){hideTeamTaskPersistentAlert();return}
 if(sig!==teamAlertSignature){teamAlertSignature=sig;teamAlertVisibleUntil=now+(Math.max(5,Number(appSettings.teamAlertVisibleSeconds||60))*1000);teamAlertHiddenUntil=0}
 if(teamAlertHiddenUntil>now){b.classList.add('hidden');scheduleTeamAlert(teamAlertHiddenUntil-now);return}
 if(teamAlertVisibleUntil&&now>=teamAlertVisibleUntil){b.classList.add('hidden');teamAlertVisibleUntil=0;teamAlertHiddenUntil=now+(Math.max(1,Number(appSettings.teamAlertRepeatMinutes||5))*60000);scheduleTeamAlert(teamAlertHiddenUntil-now);return}
 if(!teamAlertVisibleUntil)teamAlertVisibleUntil=now+(Math.max(5,Number(appSettings.teamAlertVisibleSeconds||60))*1000);
 b.classList.remove('hidden');b.innerHTML=`<div><b>⚠️ Rotina da equipe atrasada</b><span>${teamTaskOverdue.length} turno(s) sem apontamento.</span><small>${appSettings.teamAlertVisibleSeconds||60}s na tela • volta em ${appSettings.teamAlertRepeatMinutes||5} min</small></div><button class="btn" onclick="go('apontamentos')">VER TAREFAS</button>`;
 scheduleTeamAlert(teamAlertVisibleUntil-now)
}
function readySeenKey(){return 'readySeen:'+String(me?.username||'anon')}
function readySeenSet(){try{return new Set(JSON.parse(localStorage.getItem(readySeenKey())||'[]'))}catch(e){return new Set()}}
function saveReadySeen(set){try{localStorage.setItem(readySeenKey(),JSON.stringify([...set].slice(-500)))}catch(e){}}
function hideReadyItemAlert(){let b=$('readyItemAlert');if(b)b.classList.add('hidden');if(readyAlertTimer){clearTimeout(readyAlertTimer);readyAlertTimer=null}}
function acknowledgeReadyItem(id){let s=readySeenSet();s.add(String(id));saveReadySeen(s);hideReadyItemAlert();setTimeout(renderReadyItemAlert,200)}
function renderReadyItemAlert(){
 let b=$('readyItemAlert');if(!b||!hasExplicitPerm('prontoalerta'))return hideReadyItemAlert();
 if(!notificationsMayDisplay())return hideReadyItemAlert();
 let seen=readySeenSet(),currentUser=String(me?.username||'').toLowerCase(),cutoff=Number(notificationWindowStartedAt)||Date.now(),done=requests.filter(x=>x.status==='concluido'&&x.finishedAt&&new Date(x.finishedAt).getTime()>=cutoff&&x.requestedByUser&&String(x.requestedByUser).toLowerCase()===currentUser).sort((a,b)=>new Date(b.finishedAt)-new Date(a.finishedAt));
 let item=done.find(x=>!seen.has(String(x.id)));if(!item)return hideReadyItemAlert();
 b.classList.remove('hidden');b.innerHTML=`<div><b>✅ Solicitação #${String(item.number||0).padStart(4,'0')} pronta</b><span>${escHtml(item.code||'')} — ${escHtml(item.productName||'')}</span><small>${item.requestType==='etiqueta'?'Etiqueta':item.requestType==='sal'?'Sal':'Pacote'} • concluída ${fmt(item.finishedAt)}</small></div><button class="btn" onclick="acknowledgeReadyItem('${item.id}')">OK</button>`;
 if(readyAlertTimer)clearTimeout(readyAlertTimer);readyAlertTimer=setTimeout(()=>{let s=readySeenSet();s.add(String(item.id));saveReadySeen(s);hideReadyItemAlert();setTimeout(renderReadyItemAlert,250)},Math.max(5,Number(appSettings.readyAlertVisibleSeconds||30))*1000)
}
