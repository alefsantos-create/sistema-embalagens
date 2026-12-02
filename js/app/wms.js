let wmsOldestDates=new Map(),wmsMutationBusy=false,wmsEditingRevision=null;
function wmsRefreshOldest(){const dates=new Map();for(const rec of wmsData)for(const slot of normalizeWmsSlots(rec)){const stamp=Date.parse(slot.palletizedAt);if(!Number.isFinite(stamp))continue;const code=normCode(slot.itemCode);if(!dates.has(code))dates.set(code,new Set());dates.get(code).add(stamp);}wmsOldestDates=new Map([...dates].filter(([code,set])=>set.size>1).map(([code,set])=>[code,Math.min(...set)]));}
function wmsIsOldest(slot,now=Date.now()){const stamp=Date.parse(slot?.palletizedAt);return Number.isFinite(stamp)&&now-stamp>30*24*60*60*1000;}
function wmsAgeClass(slot){return slot&&(slot.palletBar||slot.itemCode)?(wmsIsOldest(slot)?'wms-oldest':'wms-recent'):'';}
function wmsDateLabel(slot){const date=new Date(slot?.palletizedAt||'');return Number.isNaN(date.getTime())?'Data não registrada':date.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});}
function applyWmsChange(result){const loc=result.location;wmsData=wmsData.filter(r=>r.location!==loc);if(result.record)wmsData.push(result.record);renderWms();}
async function commitWmsSlots(slots){if(wmsMutationBusy)return;wmsMutationBusy=true;const buttons=[...document.querySelectorAll('#mbody .wms-actions button')];buttons.forEach(b=>b.disabled=true);try{const result=await apiCall('saveWms','POST',{location:editingWmsLocation,slots,expectedUpdatedAt:wmsEditingRevision});applyWmsChange(result);closeModal();}catch(e){alert('Erro ao salvar localização: '+e.message);}finally{wmsMutationBusy=false;buttons.forEach(b=>b.disabled=false);}}
function wmsFooterMarkup(isA=false){return `<div id="wmsLocationHistory" class="wms-history-panel" aria-live="polite"></div><div class="wms-footer"><div class="wms-footer-main wms-actions"><div class="wms-footer-tools">${isA?'<button class="btn" type="button" onclick="addWmsALoadRow()">+ ADICIONAR BARRA</button>':''}<button class="btn" type="button" onclick="loadWmsLocationHistory()">CONSULTAR HISTÓRICO</button></div><div class="wms-footer-confirm"><button class="btn" type="button" onclick="closeModal()">FECHAR</button><button class="btn primary" type="button" onclick="saveWmsLocation()">SALVAR LOCAL</button></div></div><div class="wms-footer-danger wms-actions">${isA?'':'<button class="btn cancel" type="button" onclick="emptySelectedWmsSlots()">ESVAZIAR SELECIONADAS</button>'}<button class="btn cancel" type="button" onclick="clearWmsLocation()">ESVAZIAR TODA A POSIÇÃO</button></div></div>`;}

async function loadWmsLocationHistory(){const loc=editingWmsLocation,box=$('wmsLocationHistory');if(!box)return;box.textContent='Carregando histórico...';try{const snap=await FB.ref('wms_history/'+loc).orderByKey().limitToLast(20).once('value');if(editingWmsLocation!==loc||$('wmsLocationHistory')!==box)return;const rows=fbArr(snap.val()).reverse();box.innerHTML=rows.length?'<div class="wms-history-list">'+rows.map(r=>'<div><b>'+escHtml(wmsDateLabel({palletizedAt:r.createdAt}))+'</b><br>'+escHtml(r.action==='withdraw'?'Retirada da barra '+(r.palletBar||''):r.action==='duplicateSnapshot'?'Cópia dos cadastros repetidos antes da gravação':'Alteração da posição')+' • '+(r.before||[]).length+' → '+(r.after||[]).length+' paletes</div>').join('')+'</div>':'<p class="muted">Sem histórico nesta posição. As novas movimentações serão registradas a partir desta versão.</p>';}catch(e){box.textContent='Não foi possível carregar: '+e.message;}}

function wmsAGroupSlots(slots){
    let map=new Map();
    (slots||[]).forEach(s=>{
        let bar=String(s.palletBar||'').trim(),item=normCode(s.itemCode||'');
        if(!bar&&!item)return;
        let key=bar+'\u0001'+item;
        if(!map.has(key))map.set(key,{palletBar:bar,itemCode:item,quantity:0,addresses:[],palletizedAt:s.palletizedAt});
        map.get(key).quantity++;map.get(key).addresses.push({height:s.height,depth:s.depth});
    });
    return [...map.values()]
}
function wmsAAddresses(quantity,loc=editingWmsLocation){
    let depth=wmsDepthCapacity(loc),height=wmsHeightCapacity(loc);let out=[];for(let h=1;h<=height;h++)for(let d=1;d<=depth;d++)out.push({height:h,depth:d});
    return out.slice(0,quantity)
}
let wmsALoadCounter=0;
function wmsALoadRowHtml(load={palletBar:'',itemCode:'',quantity:1}){
    let id=++wmsALoadCounter,q=Math.max(1,Math.min(wmsLocationCapacity(editingWmsLocation),Number(load.quantity||1))),query=currentWmsSearchQuery(),match=query&&[load.palletBar,load.itemCode,productDesc(load.itemCode)].some(v=>String(v||'').toLowerCase().includes(query));
    return `<div class="wms-a-load-row ${wmsAgeClass(load)} ${match?'search-match-modal':''}" data-wms-a-row="${id}" data-addresses="${escHtml(JSON.stringify(load.addresses||[]))}">
      <div class="field"><label>Barra palete</label><input class="wms-a-bar" value="${escHtml(load.palletBar||'')}" placeholder="Leia ou digite a barra" autocomplete="off"></div>
      <div class="field"><label>Código do papelão</label><input class="wms-a-item" value="${escHtml(load.itemCode||'')}" placeholder="Código do item" autocomplete="off" oninput="updateWmsATotal()"><small class="muted wms-a-desc">${escHtml(productDesc(load.itemCode||''))}</small></div>
      <div class="field wms-paper-height"><label>Altura (H)</label><select class="wms-a-height">${load.addresses?.length?`<option value="keep">H${Math.min(...load.addresses.map(a=>a.height))} — manter posições atuais (${[...new Set(load.addresses.map(a=>a.height))].sort((a,b)=>a-b).map(h=>'H'+h).join(', ')})</option>`:'<option value="">Selecione a altura</option>'}${Array.from({length:wmsHeightCapacity(editingWmsLocation)},(_,i)=>`<option value="${i+1}">H${i+1}</option>`).join('')}</select></div>
      <div class="field qty"><label>Saldo de paletes</label><input class="wms-a-qty" type="number" min="1" max="${wmsLocationCapacity(editingWmsLocation)}" step="1" value="${q}" oninput="updateWmsATotal()"></div>
      <button class="btn cancel" type="button" onclick="removeWmsALoadRow(this)">REMOVER BARRA</button>
      <small class="wms-pallet-date">Entrada: ${escHtml(wmsDateLabel(load))}</small>
    </div>`
}
function addWmsALoadRow(load){let box=$('wmsALoads');if(!box)return;box.insertAdjacentHTML('beforeend',wmsALoadRowHtml(load));updateWmsATotal()}
function removeWmsALoadRow(btn){btn.closest('.wms-a-load-row')?.remove();if(!$('wmsALoads')?.children.length)addWmsALoadRow();updateWmsATotal()}
function updateWmsATotal(){
    let total=0;
    document.querySelectorAll('#wmsALoads .wms-a-load-row').forEach(row=>{
        let q=Math.max(0,Number(row.querySelector('.wms-a-qty')?.value||0));total+=q;
        let code=row.querySelector('.wms-a-item')?.value||'',desc=row.querySelector('.wms-a-desc');if(desc)desc.textContent=productDesc(code)
    });
    let el=$('wmsATotal');if(el)el.innerHTML=`Total informado: <b>${total}</b> palete(s) • ${escHtml(editingWmsLocation)} • Capacidade: ${wmsLocationCapacity(editingWmsLocation)} paletes.`;
}
let wmsStructure=null,wmsStructureDraft=null;
function defaultWmsStructure(){return {unit:'UIA 4',blocks:[{code:'A',count:27,height:5,depth:7,type:'papelao',positions:{}},{code:'B',count:25,height:4,depth:5,type:'embalagem',positions:{'1':{height:4,depth:4,type:'papelao'},'2':{height:4,depth:4,type:'papelao'},'3':{height:4,depth:4,type:'papelao'}}},{code:'C',count:20,height:5,depth:4,type:'embalagem',positions:{}}]};}
function wmsPositionConfig(loc,structure=wmsStructure||defaultWmsStructure()){const m=String(loc||'').match(/^([A-Z]+)-(\d+)$/);if(!m)return null;const b=structure.blocks.find(b=>b.code===m[1]);if(!b||Number(m[2])<1||Number(m[2])>b.count)return null;return {...b,...(b.positions?.[Number(m[2])]||{})};}
function wmsIsCardboardLocation(loc){return wmsPositionConfig(loc)?.type==='papelao';}
function wmsLocations(){return (wmsStructure||defaultWmsStructure()).blocks.flatMap(b=>Array.from({length:b.count},(_,i)=>b.code+'-'+String(i+1).padStart(2,'0')));}
function wmsHeightCapacity(loc){return wmsPositionConfig(loc)?.height||0;}
function wmsDepthCapacity(loc){return wmsPositionConfig(loc)?.depth||0;}
async function loadWmsStructureEditor(){if(!can('wmsconfig'))return alert('Sem liberação para configurar WMS.');try{wmsStructure=await fbRead('wms_structure')||defaultWmsStructure();wmsStructureDraft=JSON.parse(JSON.stringify(wmsStructure));$('wmsUnitName').value=wmsStructureDraft.unit||'';renderWmsStructureEditor();}catch(e){alert('Erro ao carregar configuração: '+e.message);}}
function wmsConfigField(label,value,change,min=1,max=50){return `<div class="field"><label>${label}</label><input type="number" min="${min}" max="${max}" value="${value}" onchange="${change}"></div>`;}
function renderWmsStructureEditor(){const types=(v)=>`<option value="papelao" ${v==='papelao'?'selected':''}>Papelão</option><option value="embalagem" ${v==='embalagem'?'selected':''}>Embalagem</option>`;$('wmsStructureEditor').innerHTML=wmsStructureDraft.blocks.map((b,i)=>`<div class="card" style="margin:15px 0;border:1px solid #9cc4e1"><div class="grid"><div class="field"><label>Bloco (letras)</label><input maxlength="3" value="${escHtml(b.code)}" onchange="wmsStructureDraft.blocks[${i}].code=this.value.trim().toUpperCase()"></div>${wmsConfigField('Quantidade de posições',b.count,`wmsStructureDraft.blocks[${i}].count=Number(this.value);renderWmsStructureEditor()`,1,200)}${wmsConfigField('Alturas padrão',b.height,`wmsStructureDraft.blocks[${i}].height=Number(this.value)`)}${wmsConfigField('Profundidades padrão',b.depth,`wmsStructureDraft.blocks[${i}].depth=Number(this.value)`)}<div class="field"><label>Tipo padrão</label><select onchange="wmsStructureDraft.blocks[${i}].type=this.value;renderWmsStructureEditor()">${types(b.type)}</select></div></div><button class="btn cancel" onclick="wmsStructureDraft.blocks.splice(${i},1);renderWmsStructureEditor()">REMOVER BLOCO</button><div class="wms-type-picker"><b>Posições de papelão</b><p>Marque as posições de papelão. As desmarcadas usam a regra de embalagens.</p><div class="wms-type-grid">${Array.from({length:Math.min(200,Math.max(0,b.count))},(_,j)=>{const n=j+1,p=b.positions?.[n]||b;return `<label><input type="checkbox" ${p.type==='papelao'?'checked':''} onchange="setWmsPositionMaterial(${i},${n},this.checked)"><span>${escHtml(b.code)}-${String(n).padStart(2,'0')}</span><small>${p.type==='papelao'?'Papelão':'Embalagens'}</small></label>`;}).join('')}</div></div><details><summary>Configurar posições individualmente</summary><p>Posições sem alteração usam o padrão do bloco. Salve para atualizar o mapa.</p>${Array.from({length:Math.min(200,Math.max(0,b.count))},(_,j)=>{const n=j+1,p=b.positions?.[n],set=`setWmsPositionOverride(${i},${n},`;return `<div class="grid" style="border-top:1px solid #ccc;padding:8px"><b>${escHtml(b.code)}-${String(n).padStart(2,'0')}</b><label><input type="checkbox" ${p?'checked':''} onchange="toggleWmsPositionOverride(${i},${n},this.checked)"> Configuração própria</label>${p?`${wmsConfigField('Alturas',p.height,set+`'height',Number(this.value))`)}${wmsConfigField('Profundidades',p.depth,set+`'depth',Number(this.value))`)}<div class="field"><label>Tipo</label><select onchange="${set}'type',this.value)">${types(p.type)}</select></div>`:''}</div>`;}).join('')}</details></div>`).join('');}
function setWmsPositionMaterial(i,n,isPaper){const b=wmsStructureDraft.blocks[i];b.positions=b.positions||{};const p=b.positions[n]||b;b.positions[n]={height:p.height,depth:p.depth,type:isPaper?'papelao':'embalagem'};renderWmsStructureEditor();}
function toggleWmsPositionOverride(i,n,on){const b=wmsStructureDraft.blocks[i];b.positions=b.positions||{};if(on)b.positions[n]={height:b.height,depth:b.depth,type:b.type};else delete b.positions[n];renderWmsStructureEditor();}
function setWmsPositionOverride(i,n,key,value){wmsStructureDraft.blocks[i].positions[n][key]=value;}
function addWmsBlock(){const used=new Set(wmsStructureDraft.blocks.map(b=>b.code));const code='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(c=>!used.has(c));if(!code)return alert('Edite a identificação para adicionar mais blocos.');wmsStructureDraft.blocks.push({code,count:1,height:4,depth:4,type:'embalagem',positions:{}});renderWmsStructureEditor();}
function validateWmsStructure(next,raw,previous){if(!next.unit?.trim())throw new Error('Informe o nome da unidade.');if(!Array.isArray(next.blocks)||!next.blocks.length)throw new Error('Mantenha pelo menos um bloco.');const codes=new Set();for(const b of next.blocks){if(!/^[A-Z]{1,3}$/.test(b.code)||codes.has(b.code))throw new Error('Identificação de bloco inválida ou repetida.');codes.add(b.code);if(!Number.isInteger(b.count)||b.count<1||b.count>200)throw new Error('Use de 1 a 200 posições por bloco.');for(const p of [b,...Object.values(b.positions||{}).filter(p=>p!=null)])if(!Number.isInteger(p.height)||p.height<1||p.height>50||!Number.isInteger(p.depth)||p.depth<1||p.depth>50||!['papelao','embalagem'].includes(p.type))throw new Error('Alturas e profundidades devem estar entre 1 e 50; selecione o tipo.');}const blocked=[];for(const r of Object.values(raw||{})){if(!r)continue;const loc=String(r.location||'').trim().toUpperCase(),p=wmsPositionConfig(loc,next),old=wmsPositionConfig(loc,previous);for(const [i,s] of (r.slots||[]).entries()){if(!s||!(s.palletBar||s.barraPalete||s.itemCode||s.codigoItem))continue;const h=Number(s.height??s.altura??1),d=Number(s.depth??s.profundidade??i+1);if(!p||h>p.height||d>p.depth||h<1||d<1)blocked.push(loc+' H'+h+' P'+d);else if(old&&old.type!==p.type)blocked.push(loc+' — esvazie antes de trocar o tipo');}}if(blocked.length)throw new Error('Realocar antes de alterar: '+[...new Set(blocked)].slice(0,30).join('; '));return next;}
async function fbWmsWriteStructure(next,expected){
 if(!can('wmsconfig'))throw new Error('Sem liberação para configurar WMS.');
 const user=FBA.currentUser;if(!user)throw new Error('Sessão encerrada. Entre novamente antes de salvar.');
 const token=await user.getIdToken(),url=firebaseConfig.databaseURL.replace(/\/$/,'')+'/wms_structure.json?auth='+encodeURIComponent(token);
 const response=await fetch(url,{method:'GET',headers:{'X-Firebase-ETag':'true'},cache:'no-store'});
 if(!response.ok)throw new Error('Não foi possível consultar a configuração (HTTP '+response.status+').');
 const current=await response.json(),etag=response.headers.get('ETag');
 if(!fbWmsSameRecord(current||defaultWmsStructure(),expected))throw new Error('A configuração mudou em outro computador. Abra esta tela novamente.');
 if(!etag)throw new Error('Não foi possível confirmar a versão da configuração. Tente novamente.');
 const saved=await fetch(url,{method:'PUT',headers:{'Content-Type':'application/json','if-match':etag},body:JSON.stringify(next)});
 if(saved.status===412)throw new Error('A configuração mudou em outro computador. Abra esta tela novamente.');
 if(!saved.ok)throw new Error('Não foi possível salvar a configuração (HTTP '+saved.status+').');
}
async function saveWmsStructure(){if(!can('wmsconfig'))return alert('Sem liberação para configurar WMS.');const btn=$('wmsStructureSave');btn.disabled=true;try{const next=JSON.parse(JSON.stringify(wmsStructureDraft));next.unit=$('wmsUnitName').value.trim();const current=await fbRead('wms_structure')||defaultWmsStructure();if(!fbWmsSameRecord(current,wmsStructure))throw new Error('A configuração mudou em outro computador. Abra esta tela novamente.');validateWmsStructure(next,await fbRead('wms'),current);for(const b of next.blocks)for(const n of Object.keys(b.positions||{}))if(Number(n)>b.count)delete b.positions[n];await fbWmsWriteStructure(next,current);wmsStructure=next;wmsStructureDraft=JSON.parse(JSON.stringify(next));await fbAudit('saveWmsStructure',{unit:next.unit});renderWms();$('wmsStructureMessage').textContent='Configuração salva. O mapa e as regras foram atualizados.';}catch(e){$('wmsStructureMessage').textContent=e.message;alert(e.message);}finally{btn.disabled=false;}}

function wmsLocationCapacity(loc){return wmsHeightCapacity(loc)*wmsDepthCapacity(loc);}
function compactWmsSlotsByHeight(slots){let compacted=[];let maxHeight=Math.max(0,...slots.map(s=>Number(s.height)||0));for(let height=1;height<=maxHeight;height++){let level=slots.filter(s=>Number(s.height)===height).sort((a,b)=>Number(a.depth)-Number(b.depth));level.forEach((slot,index)=>compacted.push({...slot,height,depth:index+1}))}return compacted}
function normalizeWmsSlots(rec){let seen=new Set(),out=[];(rec?.slots||[]).forEach((s,index)=>{if(!s)return;let hasAxes=s.height!==undefined||s.altura!==undefined||s.depth!==undefined||s.profundidade!==undefined,height=hasAxes?Number(s.height??s.altura):1,depth=hasAxes?Number(s.depth??s.profundidade):(index+1);let isA=String(rec?.location||'').startsWith('A-'),maxHeight=wmsHeightCapacity(rec?.location),maxDepth=wmsDepthCapacity(rec?.location||'');if(!Number.isInteger(height)||!Number.isInteger(depth)||height<1||height>maxHeight||depth<1||depth>maxDepth)return;let palletBar=String(s.palletBar??s.barraPalete??'').trim(),itemCode=normCode(s.itemCode??s.codigoItem??'');if(!palletBar&&!itemCode)return;let key=height+'-'+depth;if(seen.has(key))return;seen.add(key);out.push({height,depth,palletBar,itemCode,...(s.palletizedAt?{palletizedAt:s.palletizedAt}:{})})});return compactWmsSlotsByHeight(out)}
function wmsRecord(loc){let rec=wmsData.find(x=>x.location===loc)||{location:loc,slots:[]};return {...rec,location:loc,slots:normalizeWmsSlots(rec)}}
function productDesc(code){let p=products.find(x=>normCode(x.code)===normCode(code));return p?.description||''}
function wmsTip(rec){let slots=normalizeWmsSlots(rec);if(!slots.length){let cap=wmsLocationCapacity(rec.location||'');return `<div class="wms-tooltip"><strong>${escHtml(rec.location)} • ${cap} vagas</strong><div class="empty-tip">Posição totalmente livre. Clique para cadastrar.</div></div>`}if(wmsIsCardboardLocation(rec.location)){let groups=wmsAGroupSlots(slots);return `<div class="wms-tooltip"><strong>${escHtml(rec.location)} • ${slots.length}/${wmsLocationCapacity(rec.location)} palete(s)</strong>${groups.slice(0,6).map(g=>`<div class="slot"><b>${escHtml(g.quantity)} palete(s)</b> — Barra: ${escHtml(g.palletBar)}<br><b>Entrada:</b> ${escHtml(wmsDateLabel(g))}<br><b>Item:</b> ${escHtml(g.itemCode)}${productDesc(g.itemCode)?` • <span class="muted">${escHtml(productDesc(g.itemCode))}</span>`:''}</div>`).join('')}${groups.length>6?`<div class="wms-tooltip-more">+ ${groups.length-6} carga(s). Clique para ver todas.</div>`:''}</div>`}let visible=slots.slice(0,10),cap=wmsLocationCapacity(rec.location||'');return `<div class="wms-tooltip"><strong>${escHtml(rec.location)} • ${slots.length}/${cap} palete(s)</strong>${visible.map(s=>`<div class="slot"><b>H${s.height} • P${s.depth}</b> — Barra: ${escHtml(s.palletBar)}<br><b>Entrada:</b> ${escHtml(wmsDateLabel(s))}<br><b>Item:</b> ${escHtml(s.itemCode)}${productDesc(s.itemCode)?` • <span class="muted">${escHtml(productDesc(s.itemCode))}</span>`:''}</div>`).join('')}${slots.length>visible.length?`<div class="wms-tooltip-more">+ ${slots.length-visible.length} palete(s). Clique para ver todos.</div>`:''}</div>`}
function wmsSlotMatches(s,q,loc=''){if(!q)return false;let values=[s.palletBar,s.itemCode,productDesc(s.itemCode),`h${s.height}`,`p${s.depth}`,`${loc}-h${s.height}-p${s.depth}`].map(v=>String(v||'').toLowerCase());return values.some(v=>v.includes(q))}
function wmsLevelVisual(slots,q='',loc=''){let heights=Array.from({length:wmsHeightCapacity(loc)},(_,i)=>wmsHeightCapacity(loc)-i),depths=Array.from({length:wmsDepthCapacity(loc)},(_,i)=>i+1);return heights.map(height=>`<span class="wms-level-row" style="grid-template-columns:24px repeat(${wmsDepthCapacity(loc)},minmax(0,1fr))"><b class="wms-level-name">H${height}</b>${depths.map(depth=>{let slot=slots.find(s=>s.height===height&&s.depth===depth),match=slot&&wmsSlotMatches(slot,q,loc);return `<i class="wms-depth-dot ${slot?'used':''} ${slot&&wmsIsOldest(slot)?'wms-oldest':''} ${match?'search-hit':''}" title="Altura ${height}, profundidade ${depth}${slot?` • ${escHtml(slot.palletBar||'')} • ${escHtml(slot.itemCode||'')}`:''}"></i>`}).join('')}</span>`).join('')}
async function loadWms(silent=false){if(!can('wms'))return;try{wmsStructure=await fbRead('wms_structure')||defaultWmsStructure();wmsData=await apiCall('listWms');renderWms()}catch(e){if(!silent)alert('Erro ao carregar WMS: '+e.message)}}
function renderWms(){
    if(!$('wmsZones'))return;const blocks=(wmsStructure||defaultWmsStructure()).blocks;const signature=JSON.stringify(blocks);if($('wmsZones').dataset.structure!==signature){$('wmsZones').innerHTML=blocks.map(b=>`<div class="wms-zone"><div class="wms-zone-title"><h3>BLOCO ${escHtml(b.code)}</h3><small>${b.count} posições • ${escHtml((wmsStructure||defaultWmsStructure()).unit)}</small></div><div id="wms${b.code}" class="wms-grid"></div></div>`).join('');$('wmsZones').dataset.structure=signature;}
    wmsRefreshOldest();let q=($('wmsSearch')?.value||'').trim().toLowerCase(),free=0,used=0,pallets=0,locations=wmsLocations(),groups=Object.fromEntries(blocks.map(b=>[b.code,[]])),matches=[];
    locations.forEach(loc=>{
        let rec=wmsRecord(loc),slots=rec.slots,isUsed=slots.length>0;
        if(isUsed)used++;else free++;pallets+=slots.length;
        let locMatch=q&&loc.toLowerCase().includes(q);
        let slotMatches=q?slots.filter(s=>wmsSlotMatches(s,q,loc)):[];
        let hit=!!q&&(locMatch||slotMatches.length>0);
        if(q){
            if(slotMatches.length){
                if(wmsIsCardboardLocation(loc)){
                    let grouped=new Map();
                    slotMatches.forEach(s=>{let key=String(s.palletBar||'')+'\u0001'+String(s.itemCode||'');if(!grouped.has(key))grouped.set(key,{...s,palletQty:0});grouped.get(key).palletQty++});
                    grouped.forEach(s=>matches.push({loc,slot:s}));
                }else slotMatches.forEach(s=>matches.push({loc,slot:s}));
            }else if(locMatch){
                matches.push({loc,slot:null});
            }
        }
        let capacity=wmsLocationCapacity(loc);let h=`<button type="button" id="wmsLoc-${loc}" class="wms-location ${slots.some(wmsIsOldest)?'wms-oldest-location':''} ${isUsed?'used':'free'} ${hit?'hit':''}" onclick="openWmsLocation('${loc}')"><span class="loc-code">${loc}</span><span class="loc-count">${isUsed?slots.length+' / '+capacity+' paletes':capacity+' VAGAS LIVRES'}</span><span class="wms-levels">${wmsLevelVisual(slots,q,loc)}</span>${wmsTip(rec)}</button>`;
        groups[loc.split('-')[0]].push(h)
    });
    for(const zone of blocks.map(b=>b.code)){const container=$('wms'+zone);if(!container.children.length){container.innerHTML=groups[zone].join('');groups[zone].forEach(html=>{const id=html.match(/id="([^"]+)"/)?.[1];if($(id))$(id).dataset.renderedWms=html;});continue;}for(const html of groups[zone]){const id=html.match(/id="([^"]+)"/)?.[1],button=$(id);if(button&&button.dataset.renderedWms===html)continue;if(button){button.outerHTML=html;$(id).dataset.renderedWms=html;}}}
    $('wmsFree').textContent=free;$('wmsUsed').textContent=used;$('wmsPallets').textContent=pallets;if($('wmsAvailable'))$('wmsAvailable').textContent=locations.reduce((sum,l)=>sum+wmsLocationCapacity(l),0)-pallets;

    let result=$('wmsSearchResult');
    if(result){
        if(!q){result.classList.add('hidden');result.innerHTML='';}
        else{
            result.classList.remove('hidden');
            if(!matches.length){
                result.innerHTML=`<div class="wms-search-result-head"><b>🔎 Resultado da pesquisa</b></div><span class="muted">Nenhum palete, item ou localização encontrado para <b>${escHtml($('wmsSearch').value)}</b>.</span>`;
            }else{
                let cards=matches.slice(0,30).map(m=>{
                    let blockName=m.loc[0]==='A'?'BLOCO A • PAPELÃO':m.loc[0]==='B'?'BLOCO B • CORREDOR CENTRAL':'BLOCO C • ÁREA INFERIOR';
                    if(!m.slot)return `<button class="wms-search-hit-card" onclick="openWmsLocation('${m.loc}')"><div class="where">${blockName}</div><div class="address">📍 ${escHtml(m.loc)}</div><div class="meta">A pesquisa encontrou a própria localização. Clique para abrir e ver os paletes.</div></button>`;
                    let s=m.slot,isA=wmsIsCardboardLocation(m.loc),address=isA?m.loc:`${m.loc}-H${s.height}-P${s.depth}`;
                    return `<button class="wms-search-hit-card" onclick="openWmsLocation('${m.loc}')"><div class="where">${blockName}<br><small>Posição ${escHtml(m.loc)}</small></div><div class="address">📍 ${escHtml(address)}</div><div class="meta">${isA?`<b>Quantidade:</b> ${Number(s.palletQty||1)} palete(s)<br>`:`<b>Altura:</b> H${s.height} &nbsp; • &nbsp; <b>Profundidade:</b> P${s.depth}<br>`}<b>Entrada:</b> ${escHtml(wmsDateLabel(s))}<br><b>Barra palete:</b> ${escHtml(s.palletBar||'-')}<br><b>Código:</b> ${escHtml(s.itemCode||'-')}${productDesc(s.itemCode)?`<br><b>Item:</b> ${escHtml(productDesc(s.itemCode))}`:''}</div></button>`;
                }).join('');
                result.innerHTML=`<div class="wms-search-result-head"><b>🔎 Onde está o palete</b><span>${matches.length} resultado(s) encontrado(s)</span></div><div class="wms-search-result-list">${cards}</div>${matches.length>30?`<div class="muted" style="margin-top:9px">Mostrando os primeiros 30 resultados.</div>`:''}`;
            }
        }
    }
}



let wmsQuickPending=null,wmsQuickBusy=false;
function openWmsQuickQuantity(summary){
 wmsQuickPending=summary;$('mtitle').textContent='Retirada de papelão • '+summary.location;
 $('mbody').innerHTML=`<div class="wms-modal-note"><b>Barra: ${escHtml(summary.palletBar)}</b><p>Saldo atual: <b>${summary.available} palete(s)</b></p></div><div class="field"><label for="wmsQuickQuantity">Quantos paletes você vai retirar?</label><input id="wmsQuickQuantity" type="number" inputmode="numeric" min="1" max="${summary.available}" step="1" placeholder="Quantidade a retirar" oninput="updateWmsQuickBalance()"><p id="wmsQuickBalance" class="muted">O saldo restante será mantido no WMS.</p></div><div class="wms-actions"><button class="btn" onclick="closeModal()">CANCELAR</button><button id="wmsQuickConfirm" class="btn primary" onclick="confirmWmsQuickWithdrawal()">CONFIRMAR RETIRADA</button></div>`;
 $('modal').classList.add('show','wms-open');setTimeout(()=>$('wmsQuickQuantity')?.focus(),80);
}
function updateWmsQuickBalance(){if(!wmsQuickPending)return;const q=Number($('wmsQuickQuantity')?.value);$('wmsQuickBalance').textContent=Number.isInteger(q)&&q>0&&q<=wmsQuickPending.available?'Após a retirada, ficarão '+(wmsQuickPending.available-q)+' palete(s) desta barra.':'Informe uma quantidade entre 1 e '+wmsQuickPending.available+'.';}
async function confirmWmsQuickWithdrawal(){
 if(!wmsQuickPending||wmsQuickBusy)return;const pending={...wmsQuickPending},quantity=Number($('wmsQuickQuantity').value);
 if(!Number.isInteger(quantity)||quantity<1||quantity>pending.available)return alert('Informe uma quantidade inteira entre 1 e '+pending.available+'.');
 wmsQuickBusy=true;const button=$('wmsQuickConfirm');button.disabled=true;button.textContent='BAIXANDO...';
 try{const result=await apiCall('removeWmsByBar','POST',{palletBar:pending.palletBar,quantity,expectedAvailable:pending.available});applyWmsChange(result);closeModal();const info=$('wmsWithdrawResult');info.className='wms-withdraw-result ok';info.textContent='Barra '+pending.palletBar+': '+result.removedSlots+' palete(s) retirado(s). Saldo restante: '+result.remaining+' palete(s). Local: '+result.location+'.';$('wmsWithdrawBar').value='';$('wmsWithdrawBar').focus();}catch(e){alert('Erro na retirada: '+e.message);}finally{wmsQuickBusy=false;button.disabled=false;button.textContent='CONFIRMAR RETIRADA';}
}

async function withdrawWmsByBar(){
    let input=$('wmsWithdrawBar'),button=$('wmsWithdrawBtn'),result=$('wmsWithdrawResult');
    let bar=String(input?.value||'').trim();
    if(!bar){input?.focus();return alert('Bipe ou digite a barra palete para realizar a baixa.')}
    if(button)button.disabled=true;
    if(result){result.className='wms-withdraw-result';result.textContent='Localizando a barra e realizando a baixa...'}
    try{
        const summary=await apiCall('lookupWmsBar','POST',{palletBar:bar});
        if(summary.isCardboard){openWmsQuickQuantity(summary);if(result){result.className='wms-withdraw-result';result.textContent='Papelão localizado. Informe a quantidade de paletes que será retirada.';}return;}
        let j=await apiCall('removeWmsByBar','POST',{palletBar:bar});
        if(result){
            result.className='wms-withdraw-result ok';
            let codes=(j.itemCodes||[]).join(', ')||'-';
            result.innerHTML=`✅ <b>Barra ${escHtml(j.palletBar||bar)} baixada com sucesso.</b> Local: <b>${escHtml(j.location||'-')}</b> • ${Number(j.removedSlots||0)} posição(ões) removida(s) • Item(ns): ${escHtml(codes)}`;
        }
        input.value='';
        applyWmsChange(j);
        setTimeout(()=>input?.focus(),80)
    }catch(e){
        if(result){result.className='wms-withdraw-result error';result.textContent='✕ '+e.message}
        input?.select();
    }finally{
        if(button)button.disabled=false
    }
}
