async function findActiveCarimboRequestForExecutor(matricula,excludeId=''){
 const key=fbCode(matricula);if(!key)return null;
 // Varredura integral intencional: orderByChild/equalTo pode deixar passar matrículas
 // antigas gravadas como número, texto com zeros à esquerda ou com espaços.
 const all=await fbRead('requests');
 const match=Object.entries(all||{}).find(([id,row])=>String(id)!==String(excludeId)&&row&&row.status==='em-execucao'&&fbCode(row.executorMatricula)===key);
 return match?{id:match[0],row:match[1]}:null;
}
async function acquireCarimboExecutorLock(matricula,requestId,employee){
 const key=fbCode(matricula);if(!key)throw new Error('Matrícula do executor inválida.');
 const active=await findActiveCarimboRequestForExecutor(matricula,requestId);
 if(active){const r=active.row;throw new Error(`Você já tem a solicitação #${String(r.number||0).padStart(4,'0')} (${r.code||'-'} — ${r.productName||'produto'}) em execução. Finalize ou cancele esse pedido antes de iniciar outro.`)}
 const lockRef=FB.ref('carimbo_active_executors/'+key);
 for(let attempt=0;attempt<2;attempt++){
  let tx;
  try{
   tx=await lockRef.transaction(current=>{const currentId=String(current?.requestId||'');if(currentId&&currentId!==String(requestId))return;return {requestId:String(requestId),matricula:fbNorm(employee?.matricula||matricula),employeeName:String(employee?.name||''),startedAt:fbNow()}},undefined,false);
  }catch(error){
   if(String(error?.code||'').includes('PERMISSION_DENIED')||/permission[_ ]denied/i.test(String(error?.message||'')))throw new Error('O Firebase bloqueou a reserva de atendimento. É necessário permitir leitura e gravação no caminho carimbo_active_executors nas regras do Realtime Database.');
   throw error;
  }
  if(tx.committed)return true;
  const current=tx.snapshot?.val()||null;
  if(current?.requestId){
   const existing=await fbFind('requests',current.requestId);
   if(existing?.row?.status==='em-execucao'&&fbCode(existing.row.executorMatricula)===key){const r=existing.row;throw new Error(`Você já tem a solicitação #${String(r.number||0).padStart(4,'0')} (${r.code||'-'} — ${r.productName||'produto'}) em execução. Finalize ou cancele esse pedido antes de iniciar outro.`)}
   const lockTime=new Date(current.startedAt||0).getTime(),reservationIsRecent=Number.isFinite(lockTime)&&Date.now()-lockTime<120000;
   if(existing?.row?.status==='aguardando'&&reservationIsRecent)throw new Error('Sua matrícula já está reservando outro atendimento. Aguarde alguns segundos e atualize o painel.');
   await lockRef.transaction(value=>String(value?.requestId||'')===String(current.requestId)?null:value,undefined,false);
   continue;
  }
  throw new Error('Não foi possível reservar seu atendimento. Atualize o painel e tente novamente.');
 }
 throw new Error('Não foi possível reservar seu atendimento. Aguarde alguns segundos e tente novamente.');
}
async function releaseCarimboExecutorLock(matricula,requestId){
 const key=fbCode(matricula);if(!key||!requestId)return;
 try{await FB.ref('carimbo_active_executors/'+key).transaction(current=>String(current?.requestId||'')===String(requestId)?null:current,undefined,false)}catch(error){console.warn('Não foi possível liberar a reserva do Carimbo:',error)}
}
