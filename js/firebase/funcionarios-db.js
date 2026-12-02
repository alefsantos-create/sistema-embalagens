function fbEmployeeRows(value,source){
 return Object.entries(value||{}).filter(([,x])=>x&&typeof x==='object').map(([key,x])=>{
  const fields=Object.fromEntries(Object.entries(x).map(([k,v])=>[k.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,''),v]));
  return {...x,matricula:x.matricula??x.mat??fields.matricula??fields.mat??(/^\d+$/.test(key)?key:''),name:x.name||x.nome||fields.nome||fields.nomefuncionario||'',badge:x.badge??x.cracha??fields.cracha??'',source};
 });
}
let employeeLookupIndex=null,employeeLookupLoadedAt=0,employeeLookupPending=null,employeeLookupGeneration=0;
function invalidateEmployeeLookup(){employeeLookupIndex=null;employeeLookupLoadedAt=0;employeeLookupGeneration++;if(typeof matriculaInfoCache!=='undefined')matriculaInfoCache.clear()}
async function fbLookupEmployee(mat){
 const m=fbCode(mat);if(!m)return null;
 if(!employeeLookupIndex||Date.now()-employeeLookupLoadedAt>=60000){
  if(!employeeLookupPending){const generation=employeeLookupGeneration;employeeLookupPending=Promise.all([fbRead('employees'),fbRead('employee_directory')]).then(([registered,directory])=>{const index=new Map(),all=[...fbEmployeeRows(registered,'cadastro'),...fbEmployeeRows(directory,'importado')];for(const e of all){const k=fbCode(e.matricula);if(k&&!index.has(k))index.set(k,e)}if(generation===employeeLookupGeneration){employeeLookupIndex=index;employeeLookupLoadedAt=Date.now()}return index}).finally(()=>{employeeLookupPending=null})}
  const index=await employeeLookupPending;const e=index.get(m);return e?{...e,matricula:String(e.matricula||mat).trim()}:null;
 }
 const e=employeeLookupIndex.get(m);return e?{...e,matricula:String(e.matricula||mat).trim()}:null;
}
async function fbEmployee(mat){return fbLookupEmployee(mat)}
async function fbNextNumber(){
 const ref=FB.ref('_counters/requestNumber');let current=await ref.once('value'),value=Number(current.val());
 if(!Number.isFinite(value)||value<=0){
  const [requestsRaw,advancesRaw]=await Promise.all([fbRead('requests'),fbRead('advances')]);let max=0;
  [...fbArr(requestsRaw),...fbArr(advancesRaw)].forEach(x=>max=Math.max(max,Number(x?.number||0)));
  await ref.transaction(cur=>cur===null||cur===undefined?max:Number(cur));
 }
 const next=await ref.transaction(cur=>Math.max(0,Number(cur)||0)+1);return Number(next.snapshot.val());
}
