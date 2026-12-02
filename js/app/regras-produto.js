// v26.85: regras por produto; caminhos numéricos de Firebase preservam o mesmo código em todas as máquinas.
let productRules={},productRulesReady=false,productRulesListenerStarted=false;
function ruleCode(v){return fbCode(v)}
function currentProductRule(code){return productRules[ruleCode(code)]||null}
function currentRuleIsAppliedLabel(code){let r=currentProductRule(code);return !!r&&r.processMethod==='etiqueta_aplicada'&&r.active!==false}
// Compatibilidade: regras antigas (sem esses campos) continuam como etiqueta no pacote.
function labelLocationsForRule(r){
 const applied=r?.processMethod==='etiqueta_aplicada';
 return {box:applied&&r.labelOnBox===true,package:applied&&r.labelOnPackage!==false};
}
function labelLocationsText(r){
 const loc=labelLocationsForRule(r);
 return loc.box&&loc.package?'CAIXA E PACOTE':loc.box?'CAIXA':loc.package?'PACOTE':'NÃO DEFINIDO';
}
function requestProcessBadge(x){return x?.processMethod==='etiqueta_aplicada'?'<span class="product-rule-chip">🏷️ ETIQUETA: '+labelLocationsText(x)+'</span>':''}
function startProductRulesListener(){
 if(productRulesListenerStarted)return;
 productRulesListenerStarted=true;
 FB.ref('product_rules').on('value',snap=>{
   let v=snap.val()||{};productRules=v&&typeof v==='object'&&!Array.isArray(v)?v:{};productRulesReady=true;
   renderProductRules();updateProductRulePreview();updateAdvanceRulePreview();
 },err=>{productRulesReady=false;const info=$('ruleMessage');if(info)info.textContent='Falha ao carregar regras do Firebase: '+(err?.message||err);console.warn('Regras por produto indisponíveis',err)});
}
function updateRuleProductDescription(){
 const code=ruleCode($('ruleCode')?.value||''),p=products.find(x=>ruleCode(x.code)===code);
 if($('ruleProductDesc'))$('ruleProductDesc').textContent=code?(p?.description||'Código ainda não localizado no cadastro importado.'):'Digite o código do produto.';
}
function toggleRuleLabelLocations(){
 const section=$('ruleLabelLocations');
 if(section)section.classList.toggle('hidden',$('ruleProcess')?.value!=='etiqueta_aplicada');
}
function clearProductRuleEditor(){
 if($('ruleCode'))$('ruleCode').value='';
 if($('ruleProcess'))$('ruleProcess').value='etiqueta_aplicada';
 if($('ruleLabelBox'))$('ruleLabelBox').checked=false;
 if($('ruleLabelPackage'))$('ruleLabelPackage').checked=true;
 if($('ruleMessage'))$('ruleMessage').textContent='';
 toggleRuleLabelLocations();updateRuleProductDescription();
}
function editProductRule(code){
 if(!can('regrasproduto'))return;
 const r=currentProductRule(code);if(!r)return;
 $('ruleCode').value=ruleCode(code);$('ruleProcess').value=r.processMethod||'carimbo';
 const loc=labelLocationsForRule(r);
 $('ruleLabelBox').checked=loc.box;
 $('ruleLabelPackage').checked=loc.package;
 toggleRuleLabelLocations();updateRuleProductDescription();
 $('ruleCode').scrollIntoView({behavior:'smooth',block:'center'});$('ruleMessage').textContent='Editando o código '+ruleCode(code)+'.';
}
async function saveProductRule(){
 if(!can('regrasproduto'))return alert('Somente o administrador pode cadastrar regras.');
 let code=ruleCode($('ruleCode')?.value||''),method=$('ruleProcess')?.value;
 if(!code||!/^\d+$/.test(code))return alert('Informe um código de produto numérico.');
 if(!['carimbo','etiqueta_aplicada'].includes(method))return alert('Escolha um processo válido.');
 const labelOnBox=method==='etiqueta_aplicada'&&$('ruleLabelBox').checked;
 const labelOnPackage=method==='etiqueta_aplicada'&&$('ruleLabelPackage').checked;
 if(method==='etiqueta_aplicada'&&!labelOnBox&&!labelOnPackage)return alert('Marque pelo menos um local para a etiqueta: caixa e/ou pacote.');
 let btn=$('saveRuleBtn');if(btn)btn.disabled=true;
 try{
   const old=currentProductRule(code),row={code,processMethod:method,labelOnBox,labelOnPackage,active:true,updatedAt:fbNow(),updatedBy:me?.username||''};
   await fbWrite('product_rules/'+code,row);
   try{await fbAudit(old?'editProductRule':'saveProductRule',{code,processMethod:method,labelOnBox,labelOnPackage})}catch(e){console.warn('Falha ao registrar auditoria da regra',e)}
   $('ruleMessage').textContent='Regra salva para o produto '+code+'. Valerá para as próximas solicitações.';
   renderProductRules();updateProductRulePreview();
 }catch(e){$('ruleMessage').textContent='Erro ao salvar no Firebase: '+e.message;alert('Não foi possível salvar a regra: '+e.message)}finally{if(btn)btn.disabled=false}
}
async function removeProductRule(code){
 if(!can('regrasproduto'))return alert('Somente o administrador pode excluir regras.');
 code=ruleCode(code);if(!currentProductRule(code)||!confirm('Excluir a regra do produto '+code+'? Solicitações anteriores não serão alteradas.'))return;
 try{await FB.ref('product_rules/'+code).remove();try{await fbAudit('removeProductRule',{code})}catch(e){}$('ruleMessage').textContent='Regra excluída para '+code+'.';renderProductRules();updateProductRulePreview()}catch(e){alert('Erro ao excluir regra: '+e.message)}
}
function renderProductRules(){
 let box=$('ruleList');if(!box)return;
 let q=String($('ruleSearch')?.value||'').trim().toLowerCase(),rows=Object.entries(productRules).filter(([c,r])=>r&&r.active!==false).sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true})).filter(([c,r])=>{
   let p=products.find(x=>ruleCode(x.code)===ruleCode(c));return !q||c.includes(q)||String(p?.description||'').toLowerCase().includes(q);
 });
 if(!productRulesReady){box.textContent='Aguardando regras do Firebase...';return}
 if(!rows.length){box.textContent='Nenhuma regra cadastrada para esta pesquisa.';return}
 box.innerHTML='<table class="table"><thead><tr><th>Código</th><th>Produto</th><th>Processo</th><th>Ações</th></tr></thead><tbody>'+rows.map(([code,r])=>{
   const p=products.find(x=>ruleCode(x.code)===ruleCode(code)),name=p?.description||'Sem descrição importada';
   const type=r.processMethod==='etiqueta_aplicada'?'🏷️ Etiqueta: '+labelLocationsText(r):'🖋️ Carimbo convencional';
   return `<tr><td><b>${escHtml(code)}</b></td><td>${escHtml(name)}</td><td>${escHtml(type)}</td><td><div class="rule-row-actions"><button class="btn" type="button" onclick="editProductRule('${code}')">EDITAR</button><button class="btn" type="button" onclick="removeProductRule('${code}')">EXCLUIR</button></div></td></tr>`;
 }).join('')+'</tbody></table>';
}
// v26.87: o destino da etiqueta depende do tipo escolhido no lançamento.
// v26.93: Permite configurar individualmente quem pode cancelar adiantamentos.
// Embalagem -> pacote; Etiqueta -> caixa. A regra pode permitir os dois destinos.
function labelApplicationForType(rule,type){
 const applied=rule?.processMethod==='etiqueta_aplicada'&&rule.active!==false;
 if(!applied||!['embalagem','etiqueta'].includes(type))return {configured:false,allowed:true,target:''};
 const loc=labelLocationsForRule(rule);
 return {configured:true,allowed:type==='embalagem'?loc.package:loc.box,target:type==='embalagem'?'PACOTE':'CAIXA'};
}
function labelSelectionWarning(rule,type){
 const app=labelApplicationForType(rule,type);
 if(!app.configured)return '';
 if(!app.allowed)return '⚠️ Este código não está cadastrado para '+(type==='embalagem'?'EMBALAGEM / ETIQUETA NO PACOTE':'ETIQUETA NA CAIXA')+'. Verifique a regra em Regras por Produto.';
 return type==='embalagem'
   ?'🏷️ ETIQUETA NO PACOTE — Solicitação de EMBALAGEM. Aplicar etiqueta no pacote; encaminhar ao Painel Carimbo como Embalagem.'
   :'🏷️ ETIQUETA NA CAIXA — Solicitação de ETIQUETA. Aplicar etiqueta na caixa; encaminhar à fila de Etiquetas no Painel Carimbo.';
}
function updateProductRulePreview(){
 const box=$('requestRuleHint');if(!box)return;
 const type=$('requestType')?.value,code=ruleCode($('code')?.value||'');
 const rule=code?currentProductRule(code):null;
 const hint=labelSelectionWarning(rule,type);
 box.classList.toggle('hidden',!hint);
 box.textContent=hint;
}
