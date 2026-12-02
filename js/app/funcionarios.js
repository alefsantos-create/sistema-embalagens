const matriculaInfoCache=new Map();
async function getMatriculaInfo(value){
  const mat=String(value??'').replace(/\D/g,'');
  if(!mat)return {found:false,matricula:''};
  const cached=matriculaInfoCache.get(mat);
  if(cached&&Date.now()-cached.cachedAt<60000)return cached;
  try{
    const r=await apiCall('lookupEmployeeMatricula&matricula='+encodeURIComponent(mat)+'&_t='+Date.now());
    const info={found:!!r.found,matricula:mat,name:r.name||'',sector:r.sector||'',function:r.function||'',shift:r.shift||'',responsible:r.responsible||'',active:r.active!==false,source:r.source||''};
    if(info.found)matriculaInfoCache.set(mat,{...info,cachedAt:Date.now()});
    return info;
  }catch(e){
    return {found:false,matricula:mat,error:e.message,lookupError:true};
  }
}
function showMatriculaResult(input,info){
  if(!input)return;
  input.classList.remove('goodcode','badcode');
  let hint=input.parentElement?.querySelector('.matricula-person-name');
  if(hint)hint.remove();
  if(!String(input.value||'').trim())return;
  hint=document.createElement('small');
  hint.className='matricula-person-name';
  if(info.found){
    input.classList.add('goodcode');
    hint.textContent='✓ '+(info.name||'Matrícula localizada')+(info.source==='cadastro'?(info.active===false?' • cadastrado (inativo)':' • cadastrado'):' • base importada');
    hint.style.color='var(--green)';
  }else if(info.lookupError){
    input.classList.add('badcode');
    hint.textContent='⚠ Erro ao consultar matrícula: '+(info.error||'falha de comunicação');
    hint.style.color='var(--yellow)';
  }else{
    input.classList.add('badcode');
    hint.textContent='✕ Matrícula não encontrada na base de funcionários';
    hint.style.color='var(--red)';
  }
  input.insertAdjacentElement('afterend',hint);
}
function bindMatriculaField(id){
  const input=$(id);
  if(!input||input.dataset.matriculaLookupBound==='1')return;
  input.dataset.matriculaLookupBound='1';
  let timer=null;
  const run=()=>{
    input.value=String(input.value||'').replace(/\D/g,'');
    clearTimeout(timer);
    if(!input.value){showMatriculaResult(input,{found:false});return}
    timer=setTimeout(async()=>showMatriculaResult(input,await getMatriculaInfo(input.value)),180);
  };
  input.addEventListener('input',run);
  input.addEventListener('blur',run);
}
function bindAllMatriculaFields(){
  ['mat','prioritySupervisorMat','advMatriculaAlt','execMatricula','cancelMatricula','advanceCancelMat','advanceAuthMat','advanceDiscardMat','pickupMat','eMat'].forEach(bindMatriculaField);
  document.querySelectorAll('input[id*="Matricula"],input[id*="matricula"],input[id$="Mat"],input[id="mat"]').forEach(el=>{
    if(el.id && el.type!=='checkbox')bindMatriculaField(el.id);
  });
}
setTimeout(bindAllMatriculaFields,500);

async function loadEmployeeDirectory(){
 try{
  let resp=await apiCall('employeeDirectory');
  employeeDirectory=Array.isArray(resp)?resp:[];
  let info=$('employeeDirectoryInfo');
  if(info&&employeeDirectory.length)info.textContent=employeeDirectory.length+' funcionário(s) disponíveis para consulta por matrícula.';
 }catch(e){employeeDirectory=[];console.error(e)}
}
function employeeMatriculaLookup(){
 let input=$('eMat'),name=$('eName');if(!input||!name)return;
 let mat=String(input.value||'').replace(/\D/g,'');if(input.value!==mat)input.value=mat;
 if(!mat)return;
 let found=employeeDirectory.find(x=>fbCode(x.matricula)===fbCode(mat));
 if(found && (!editingEmployeeOriginal || !name.value.trim() || String(editingEmployeeOriginal)!==mat)){
   name.value=found.name||'';
   name.classList.add('goodcode');
   setTimeout(()=>name.classList.remove('goodcode'),900);
 }
}
async function importEmployeeDirectory(){
 let f=$('employeeDirectoryFile')?.files?.[0];
 if(!f)return alert('Selecione a planilha de funcionários.');
 if(!/\.(txt|xlsx)$/i.test(f.name))return alert('Selecione um arquivo .TXT ou .XLSX.');
 let fd=new FormData();fd.append('arquivo',f);
 let info=$('employeeDirectoryInfo');if(info)info.textContent='Importando e separando matrícula / nome...';
 try{
   let r=await apiUpload('importEmployeeDirectory',fd);
   matriculaInfoCache.clear();
   await loadEmployeeDirectory();
   $('employeeDirectoryFile').value='';
   if(info)info.textContent=`Importação concluída: ${r.count} funcionário(s) disponíveis para consulta${r.ignored?` • ${r.ignored} linha(s) ignorada(s)`:''}.`;
   alert(`Base importada com sucesso. ${r.count} funcionário(s) reconhecido(s).`);
 }catch(e){if(info)info.textContent='Erro: '+e.message;alert(e.message)}
}
async function loadEmployees(){try{await loadEmployeeDirectory();let resp=await apiCall('listEmployees');employees=Array.isArray(resp)?resp:(resp.employees||[]);$('employees').innerHTML=employees.length?`<div class="tablewrap employees-tablewrap"><table class="table employees-table"><tr><th>Matrícula</th><th>Nome</th><th>Setor</th><th>Função</th><th>Turno</th><th>Responsável</th><th>Status</th><th>Ações</th></tr>${employees.map(x=>`<tr><td><b>${escHtml(x.matricula)}</b></td><td>${escHtml(x.name)}</td><td><b>${escHtml(x.sector||'CARIMBO')}</b></td><td>${escHtml(x.function||'-')}</td><td>${escHtml(x.shift||'-')}</td><td>${escHtml(x.responsible||'-')}</td><td><span class="${x.active!==false?'green':'red'}">${x.active!==false?'Ativo':'Inativo'}</span></td><td><button class="btn" onclick="editEmployee('${String(x.matricula).replaceAll("'","\'")}')">EDITAR</button> <button class="btn ${x.active!==false?'cancel':'green'}" onclick="toggleEmployee('${String(x.matricula).replaceAll("'","\'")}',${x.active===false?'true':'false'})">${x.active!==false?'INATIVAR':'ATIVAR'}</button></td></tr>`).join('')}</table></div>`:'<span class="muted">Nenhum funcionário cadastrado.</span>';$('employeeMsg').textContent=employees.length?employees.length+' funcionário(s) cadastrado(s).':''}catch(e){$('employees').innerHTML='<div class="card red">Erro ao carregar funcionários: '+escHtml(e.message)+'</div>';$('employeeMsg').textContent=''}}
function editEmployee(matricula){let x=employees.find(e=>String(e.matricula)===String(matricula));if(!x)return;editingEmployeeOriginal=String(x.matricula);$('eMat').value=x.matricula||'';$('eName').value=x.name||'';$('ePassword').value='';$('ePassword').placeholder=x.hasPassword?'Senha cadastrada — deixe em branco para manter':'Cadastre uma senha, se necessário';$('eSector').value=x.sector||'CARIMBO';$('eFunction').value=x.function||'CARIMBO';$('eShift').value=x.shift||'1º Turno';$('eResponsible').value=x.responsible||'Roseli';$('eActive').value=x.active===false?'false':'true';$('saveEmployeeBtn').textContent='ATUALIZAR FUNCIONÁRIO';$('eMat').focus();document.querySelector('main').scrollTo({top:0,behavior:'smooth'})}
function clearEmployeeForm(){$('eMat').value='';$('eName').value='';$('eName').classList.remove('goodcode');$('ePassword').value='';$('ePassword').placeholder='Cadastre somente se este funcionário precisar autorizar ações';$('eSector').value='CARIMBO';$('eFunction').value='CARIMBO';$('eShift').value='1º Turno';$('eResponsible').value='Roseli';$('eActive').value='true';editingEmployeeOriginal='';$('saveEmployeeBtn').textContent='SALVAR FUNCIONÁRIO';$('employeeMsg').textContent=''}
async function saveEmployee(){let b={matricula:$('eMat').value.trim(),name:$('eName').value.trim(),password:$('ePassword').value,sector:$('eSector').value,function:$('eFunction').value,shift:$('eShift').value,responsible:$('eResponsible').value,active:$('eActive').value==='true'};if(!b.matricula||!b.name||!b.sector||!b.function)return alert('Informe matrícula, nome, setor e função.');let btn=$('saveEmployeeBtn');btn.disabled=true;let old=btn.textContent;btn.textContent='SALVANDO...';try{let payload={...b};if(editingEmployeeOriginal)payload.originalMatricula=editingEmployeeOriginal;await apiCall('saveEmployee','POST',payload);alert(editingEmployeeOriginal?'Funcionário atualizado com sucesso.':'Funcionário cadastrado com sucesso.');clearEmployeeForm();await loadEmployees()}catch(e){alert('Erro ao salvar funcionário: '+e.message)}finally{btn.disabled=false;if(btn.textContent==='SALVANDO...')btn.textContent=old}}
async function toggleEmployee(matricula,active){let x=employees.find(e=>String(e.matricula)===String(matricula));if(!x)return;try{await apiCall('saveEmployee','POST',{matricula:x.matricula,name:x.name,sector:x.sector||'CARIMBO',function:x.function||'CARIMBO',shift:x.shift||'1º Turno',responsible:x.responsible||'Roseli',active:!!active,originalMatricula:x.matricula});await loadEmployees()}catch(e){alert('Erro ao alterar funcionário: '+e.message)}}
