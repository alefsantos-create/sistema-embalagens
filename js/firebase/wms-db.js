function fbWmsDateSlots(incoming,oldSlots,now=fbNow()){
 const key=s=>fbNorm(s.palletBar??s.barraPalete).toLowerCase()+'|'+fbCode(s.itemCode??s.codigoItem),pool=new Map();
 for(const slot of oldSlots){const k=key(slot);if(!pool.has(k))pool.set(k,[]);pool.get(k).push(slot);}
 return incoming.map(slot=>{const rows=pool.get(key(slot))||[],old=rows.shift(),existing=(oldSlots||[]).find(x=>key(x)===key(slot));const date=old?old.palletizedAt:(existing?existing.palletizedAt:now);return date?{...slot,palletizedAt:date}:{...slot};});
}
function fbWmsSameRecord(a,b){
 const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
 return JSON.stringify(canonical(a||null))===JSON.stringify(canonical(b||null));
}
function fbWmsMergeEntries(entries,loc){
 if(!entries.length)return null;if(entries.length===1)return entries[0][1];
 const ordered=[...entries].sort((a,b)=>a[0].localeCompare(b[0])),slots=new Map();
 for(const [key,record] of ordered)for(const raw of record.slots||[]){
  if(!raw)continue;const slot={...raw,height:Number(raw.height??raw.altura),depth:Number(raw.depth??raw.profundidade),palletBar:fbNorm(raw.palletBar??raw.barraPalete),itemCode:fbCode(raw.itemCode??raw.codigoItem)};
  if(!slot.palletBar&&!slot.itemCode)continue;
  const address=slot.height+'-'+slot.depth,old=slots.get(address);
  if(old&&(old.palletBar.toLowerCase()!==slot.palletBar.toLowerCase()||old.itemCode!==slot.itemCode))throw new Error('Cadastros divergentes em '+loc+' H'+slot.height+' P'+slot.depth+': barras '+old.palletBar+' e '+slot.palletBar+'. É necessário conferir esse endereço antes de salvar.');
  if(!old)slots.set(address,slot);else if(slot.palletizedAt&&(!old.palletizedAt||slot.palletizedAt<old.palletizedAt))old.palletizedAt=slot.palletizedAt;
 }
 const updatedAt=ordered.map(x=>x[1].updatedAt||'').sort().pop();
 return {...ordered[0][1],location:loc,slots:[...slots.values()].sort((a,b)=>a.height-b.height||a.depth-b.depth),...(updatedAt?{updatedAt}:{})};
}
function fbWmsRows(raw){
 const groups=new Map();for(const [key,row] of Object.entries(raw||{})){if(!row)continue;const loc=String(row.location||'').trim().toUpperCase();if(!groups.has(loc))groups.set(loc,[]);groups.get(loc).push([key,row]);}
 return [...groups].map(([loc,entries])=>fbWmsMergeEntries(entries,loc));
}

async function fbWmsWriteLocation(loc,row,expected){
 const raw=await fbRead('wms')||{},entries=Object.entries(raw).filter(([k,v])=>v&&String(v.location||'').toUpperCase()===loc);
 const duplicate=entries.length>1,key=entries[0]?.[0]||loc,current=fbWmsMergeEntries(entries,loc);
 const conflict='Esta posição foi alterada por outro usuário. Atualize o WMS e confira antes de salvar.';
 if(!fbWmsSameRecord(current,expected))throw new Error(conflict);
 const user=FBA.currentUser;
 if(!user)throw new Error('Sessão encerrada. Entre novamente antes de salvar.');
 const token=await user.getIdToken();
 const url=firebaseConfig.databaseURL.replace(/\/$/,'')+(duplicate?'/wms':'/wms/'+encodeURIComponent(key))+'.json?auth='+encodeURIComponent(token);
 const response=await fetch(url,{method:'GET',headers:{'X-Firebase-ETag':'true'},cache:'no-store'});
 if(!response.ok)throw new Error('Não foi possível consultar a posição para gravar (HTTP '+response.status+'). Tente novamente.');
 const fresh=await response.json(),etag=response.headers.get('ETag');
 if(!duplicate&&!fbWmsSameRecord(fresh,current))throw new Error(conflict);
 if(duplicate){const freshEntries=Object.entries(fresh||{}).filter(([k,v])=>v&&String(v.location||'').trim().toUpperCase()===loc);if(!fbWmsSameRecord(Object.fromEntries(freshEntries),Object.fromEntries(entries)))throw new Error(conflict);}
 if(!etag)throw new Error('Não foi possível confirmar a versão da posição. Tente novamente.');
 let payload=row;
 if(duplicate){await fbPush('wms_history/'+loc,{action:'duplicateSnapshot',createdAt:fbNow(),originalEntries:Object.fromEntries(entries),before:current?.slots||[],after:current?.slots||[]});payload={...(fresh||{})};for(const [duplicateKey] of entries)delete payload[duplicateKey];if(row)payload[key]=row;}
 const saved=await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json','if-match':etag},body:JSON.stringify(payload)});
 if(saved.status===412)throw new Error(conflict);
 if(!saved.ok)throw new Error('Não foi possível gravar a posição (HTTP '+saved.status+'). Consulte o saldo antes de tentar novamente.');
}
