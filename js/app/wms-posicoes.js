function currentWmsSearchQuery(){return String($('wmsSearch')?.value||'').trim().toLowerCase()}
function wmsModalSlotMatch(slot,loc,q=currentWmsSearchQuery()){
    if(!q)return false;
    return wmsSlotMatches(slot,q,loc)
}
function highlightWmsModalMatches(){
    let q=currentWmsSearchQuery();if(!q)return;
    let rows=[...document.querySelectorAll('#mbody .search-match-modal')];
    if(rows.length){
        setTimeout(()=>rows[0].scrollIntoView({behavior:'smooth',block:'center'}),120);
    }
}
function openWmsLocation(loc){
    let rec=wmsRecord(loc),slots=rec.slots;editingWmsLocation=loc;wmsEditingRevision=rec.updatedAt||null;
    if(wmsIsCardboardLocation(loc)){
        let groups=wmsAGroupSlots(slots);wmsALoadCounter=0;
        $('mtitle').textContent='WMS • '+loc+' • Papelão';
        let query=currentWmsSearchQuery();$('mbody').innerHTML=`${query?`<div class="wms-modal-search-info">🔎 Pesquisa ativa: <b>${escHtml($('wmsSearch').value)}</b>. O resultado encontrado está destacado abaixo.</div>`:''}<div class="wms-a-note"><b>📦 ${escHtml(loc)} — PAPELÃO</b><br>Informe a <b>barra palete</b>, o <b>código do papelão</b> e a <b>quantidade de paletes</b> que chegaram nessa barra. O sistema preenche o mapa conforme a quantidade real informada. Como o tamanho do papelão varia, cada altura pode comportar quantidades diferentes.</div><div id="wmsALoads" class="wms-a-loads"></div><div id="wmsATotal" class="wms-a-total"></div>${wmsFooterMarkup(wmsIsCardboardLocation(loc))}`;
        (groups.length?groups:[{palletBar:'',itemCode:'',quantity:1}]).forEach(g=>addWmsALoadRow(g));
        updateWmsATotal();$('modal').classList.add('show','wms-open');highlightWmsModalMatches();return
    }
    let maxHeight=wmsHeightCapacity(loc),maxDepth=wmsDepthCapacity(loc);$('mtitle').textContent='WMS • Local '+loc+' • '+maxHeight+' alturas × '+maxDepth+' profundidades';let heights=Array.from({length:maxHeight},(_,i)=>maxHeight-i);
    let query=currentWmsSearchQuery();$('mbody').innerHTML=`${query?`<div class="wms-modal-search-info">🔎 Pesquisa ativa: <b>${escHtml($('wmsSearch').value)}</b>. O endereço encontrado está destacado em amarelo.</div>`:''}<div class="wms-height-grid">${heights.map(height=>{let occupiedHeight=slots.filter(s=>s.height===height).length;return `<section class="wms-height-card"><div class="wms-height-head"><b>ALTURA ${height}</b><span>${occupiedHeight}/${maxDepth} paletes</span></div><div class="wms-slot-list">${Array.from({length:maxDepth},(_,i)=>i+1).map(depth=>{let s=slots.find(x=>x.height===height&&x.depth===depth)||{palletBar:'',itemCode:''},occupied=!!(s.palletBar||s.itemCode),key=height+'_'+depth;let match=wmsModalSlotMatch(s,loc);return `<div class="wms-slot-row ${wmsAgeClass(s)} ${match?'search-match-modal':''}" id="wmsSlotRow${key}"><div class="wms-slot-num">H${height}<small>PROF. ${depth}</small></div><div class="field"><label>Barra palete</label><input id="wmsBar${key}" value="${escHtml(s.palletBar||'')}" placeholder="Ex.: BP001234" autocomplete="off"></div><div class="field"><label>Código do item</label><input id="wmsItem${key}" value="${escHtml(s.itemCode||'')}" placeholder="Ex.: 189290" autocomplete="off" oninput="wmsItemHint(${height},${depth})"><div id="wmsHint${key}" class="muted" style="font-size:10px;margin-top:4px">${escHtml(productDesc(s.itemCode||''))}</div></div><label class="wms-slot-empty ${occupied?'':'disabled'}"><input id="wmsEmptySlot${key}" type="checkbox" ${occupied?'':'disabled'} onchange="toggleWmsSlotEmpty(${height},${depth},this.checked)">${occupied?'ESVAZIAR':'VAZIO'}</label>${occupied?`<small class="wms-pallet-date">Entrada: ${escHtml(wmsDateLabel(s))}</small>`:''}</div>`}).join('')}</div></section>`}).join('')}</div>${wmsFooterMarkup(wmsIsCardboardLocation(loc))}`;$('modal').classList.add('show','wms-open');highlightWmsModalMatches()
}
function toggleWmsSlotEmpty(height,depth,checked){let key=height+'_'+depth,row=$('wmsSlotRow'+key),bar=$('wmsBar'+key),item=$('wmsItem'+key);if(row)row.classList.toggle('remove-marked',checked);if(bar)bar.disabled=checked;if(item)item.disabled=checked}
function wmsItemHint(height,depth){let key=height+'_'+depth,el=$('wmsItem'+key),h=$('wmsHint'+key);if(h)h.textContent=productDesc(el?.value||'')}
function selectedWmsEmptyCount(){let count=0;let maxHeight=wmsHeightCapacity(editingWmsLocation),maxDepth=wmsDepthCapacity(editingWmsLocation);for(let height=1;height<=maxHeight;height++)for(let depth=1;depth<=maxDepth;depth++)if($('wmsEmptySlot'+height+'_'+depth)?.checked)count++;return count}
async function emptySelectedWmsSlots(){let count=selectedWmsEmptyCount();if(!count)return alert('Marque pelo menos uma posição ocupada como Esvaziar.');if(!confirm('Esvaziar '+count+' posição(ões) selecionada(s)? Os paletes seguintes avançarão apenas dentro da mesma altura.'))return;await saveWmsLocation(true)}
function wmsPaperSlots(loads,loc){
 const maxHeight=wmsHeightCapacity(loc),maxDepth=wmsDepthCapacity(loc),used=new Set(),slots=[];
 function add(load,address){const key=address.height+'-'+address.depth;if(used.has(key))throw new Error('Duas barras estão ocupando o mesmo endereço. Confira as alturas.');used.add(key);slots.push({...address,palletBar:load.palletBar,itemCode:load.itemCode});}
 for(const load of loads.filter(x=>x.height==='keep')){
  load.addresses.slice(0,load.quantity).forEach(address=>add(load,address));
 }
 const allocations=loads.map(load=>load.height==='keep'?{...load,height:String(Math.min(...load.addresses.map(a=>a.height))),quantity:Math.max(0,load.quantity-load.addresses.length)}:load).filter(load=>load.quantity>0);
 for(const load of allocations){
  const height=Number(load.height);if(!Number.isInteger(height)||height<1||height>maxHeight)throw new Error('Selecione a altura (H) para cada nova barra.');
  if(!load.addresses?.length && Array.from({length:maxDepth},(_,i)=>height+'-'+(i+1)).every(key=>used.has(key)))throw new Error('H'+height+' está totalmente ocupado. Escolha uma altura com vaga para iniciar a nova barra.');
  const free=[];for(let h=height;h<=maxHeight;h++)for(let depth=1;depth<=maxDepth;depth++)if(!used.has(h+'-'+depth))free.push({height:h,depth});
  if(load.quantity>free.length)throw new Error('Existem apenas '+free.length+' vaga(s) livres de H'+height+' até H'+maxHeight+'. Confira a quantidade ou escolha outra altura.');
  free.slice(0,load.quantity).forEach(address=>add(load,address));
 }
 return slots.sort((a,b)=>a.height-b.height||a.depth-b.depth);
}

async function saveWmsLocation(skipRemoveConfirm=false){
    if(!editingWmsLocation)return;
    let slots=[];
    if(wmsIsCardboardLocation(editingWmsLocation)){
        let loads=[],total=0,rows=[...document.querySelectorAll('#wmsALoads .wms-a-load-row')];
        for(let row of rows){
            let palletBar=(row.querySelector('.wms-a-bar')?.value||'').trim(),itemCode=normCode(row.querySelector('.wms-a-item')?.value||''),quantity=Number(row.querySelector('.wms-a-qty')?.value||0);
            if(!palletBar&&!itemCode)continue;
            if(!palletBar||!itemCode)return alert('Para cada carga de papelão, informe a barra palete e o código do item.');
            if(!Number.isInteger(quantity)||quantity<1||quantity>wmsLocationCapacity(editingWmsLocation))return alert('A quantidade de paletes deve ser um número inteiro entre 1 e '+wmsLocationCapacity(editingWmsLocation)+'.');
            total+=quantity;
            loads.push({palletBar,itemCode,quantity,height:row.querySelector('.wms-a-height')?.value||'',addresses:JSON.parse(row.dataset.addresses||'[]')})
        }
        if(total>wmsLocationCapacity(editingWmsLocation))return alert('A posição '+editingWmsLocation+' comporta no máximo '+wmsLocationCapacity(editingWmsLocation)+' paletes. Total informado: '+total+'.');
        try{slots=wmsPaperSlots(loads,editingWmsLocation);}catch(error){return alert(error.message);}
        await commitWmsSlots(slots)
        return
    }
    let removed=0;let maxHeight=wmsHeightCapacity(editingWmsLocation),maxDepth=wmsDepthCapacity(editingWmsLocation);for(let height=1;height<=maxHeight;height++){for(let depth=1;depth<=maxDepth;depth++){let key=height+'_'+depth,emptyMarked=!!$('wmsEmptySlot'+key)?.checked;if(emptyMarked){removed++;continue}let palletBar=($('wmsBar'+key)?.value||'').trim(),itemCode=normCode($('wmsItem'+key)?.value||'');if(!palletBar&&!itemCode)continue;let address=editingWmsLocation+'-H'+height+'-P'+depth;if(!palletBar||!itemCode)return alert('No endereço '+address+', informe a barra palete e o código do item.');slots.push({height,depth,palletBar,itemCode})}}if(removed&&!skipRemoveConfirm&&!confirm('Deseja realmente esvaziar '+removed+' endereço(s) marcado(s) do local '+editingWmsLocation+'?'))return;slots=compactWmsSlotsByHeight(slots);await commitWmsSlots(slots)
}
async function clearWmsLocation(){if(!editingWmsLocation||wmsMutationBusy)return;if(!confirm('Deseja realmente deixar a posição '+editingWmsLocation+' vazia?'))return;await commitWmsSlots([])}
