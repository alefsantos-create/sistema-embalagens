function fbImportHeaderKey(value){
 let s=String(value??'').trim().replace(/^[\"']+|[\"']+$/g,'');
 try{s=s.normalize('NFD').replace(/[\u0300-\u036f]/g,'')}catch(e){}
 return s.toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/^_+|_+$/g,'');
}
function fbImportCode(value){
 let s=String(value??'').trim();
 if(/^\d+(?:\.0+)?$/.test(s))s=s.replace(/\.0+$/,'');
 return s.replace(/\D/g,'').replace(/^0+(?=\d)/,'');
}
function fbDecodeImportText(buffer){
 const bytes=new Uint8Array(buffer);
 if(bytes[0]===255&&bytes[1]===254)return new TextDecoder('utf-16le').decode(bytes).replace(/^\uFEFF/,'');
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/^\uFEFF/,'')}catch(e){}
 const cp850="ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´­±‗¾¶§÷¸°¨·¹³²■ ";
 return Array.from(bytes,b=>b<128?String.fromCharCode(b):cp850[b-128]).join('');
}
function fbParseImportTxt(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else if(quoted||!cell.trim())quoted=!quoted;else cell+=c}
  else if(c===';'&&!quoted){row.push(cell.trim());cell=''}
  else if((c==='\n'||c==='\r')&&!quoted){row.push(cell.trim());if(row.some(x=>x))rows.push(row);row=[];cell='';if(c==='\r'&&text[i+1]==='\n')i++}
  else cell+=c;
 }
 if(quoted)throw new Error('O TXT contém um campo com aspas não fechadas.');
 row.push(cell.trim());if(row.some(x=>x))rows.push(row);
 return rows;
}
function fbParseEmployeeDirectory(rows){
 const result=new Map();let ignored=0,matCol=-1,nameCol=-1,combinedCol=-1;
 const key=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const add=(mat,name)=>{mat=fbCode(mat);name=String(name||'').replace(/\s+/g,' ').trim();if(!mat||!name||!/[a-zÀ-ÿ]/i.test(name))return false;const old=result.get(mat);if(old&&key(old.name)!==key(name))throw new Error('Matrícula '+mat+' repetida com nomes diferentes. Confira as linhas dessa matrícula na planilha.');result.set(mat,{matricula:mat,name,source:'importado'});return true};
 const split=value=>String(value||'').match(/^\s*(\d+)\s*[-–—:]\s*(.+)$/);
 for(const row of rows){
  if(row===null){matCol=-1;nameCol=-1;combinedCol=-1;continue;}
  const cells=(row||[]).map(v=>String(v??'').trim());if(!cells.some(Boolean))continue;
  if(cells.some(v=>/^filtros?\s+aplicados?\s*:/i.test(v)))continue;
  const keys=cells.map(key),mc=keys.findIndex(k=>['matricula','mat','matriculafuncionario','matriculadocolaborador','codfuncionario','codigofuncionario'].includes(k)),nc=keys.findIndex(k=>['nome','name','nomefuncionario','nomedofuncionario','nomecolaborador','funcionario','colaborador'].includes(k));
  if(mc>=0&&nc>=0&&mc!==nc){matCol=mc;nameCol=nc;combinedCol=-1;continue;}
  const cc=keys.findIndex(k=>['funcionario','colaborador','matriculanome','matriculaenome'].includes(k));
  if(cc>=0&&mc<0){combinedCol=cc;matCol=-1;nameCol=-1;continue;}
  let added=false;
  if(matCol>=0){if(/^\d+$/.test(cells[matCol]||''))added=add(cells[matCol],cells[nameCol]);}
  else if(combinedCol>=0){const m=split(cells[combinedCol]);if(m)added=add(m[1],m[2]);else if(cells[combinedCol])throw new Error('Funcionário inválido: use matrícula - nome na coluna Funcionário.');}
  else if(cells.filter(Boolean).length===1){const m=split(cells[0]);if(m)added=add(m[1],m[2]);}
  else{
   // Without headers, never use an arbitrary numeric column (row, shift or department).
   const candidates=cells.map(split).filter(m=>m&&m[1].length>=4&&/[a-zÀ-ÿ]/i.test(m[2]));
   if(candidates.length===1)added=add(candidates[0][1],candidates[0][2]);
   else if(!candidates.length){const nonempty=cells.filter(Boolean);if(nonempty.length===2&&/^\d{4,}$/.test(nonempty[0]))added=add(nonempty[0],nonempty[1]);}
  }
  if(!added)ignored++;
 }
 if(!result.size)throw new Error('Nenhuma matrícula e nome reconhecidos. Use colunas Matrícula e Nome ou uma coluna Funcionário com 65394 - Alef Felipe.');
 return {employees:[...result.values()],ignored};
}
async function fbImportEmployeeDirectory(formData){
 const user=fbPermUser();if(user.role!=='admin'&&!user.permissions?.includes('funcionarios'))throw new Error('Sem permissão para importar funcionários.');
 const file=formData?.get?.('arquivo');if(!file||! /\.(xlsx|txt)$/i.test(file.name||''))throw new Error('Selecione uma planilha .XLSX ou arquivo .TXT.');
 const buffer=await file.arrayBuffer();let rows=[];
 if(/\.txt$/i.test(file.name)){const text=fbDecodeImportText(buffer);rows=text.includes(';')?fbParseImportTxt(text):text.split(/\r?\n/).map(line=>line.split('\t'));}
 else{if(!window.XLSX)throw new Error('Leitor de Excel não carregou. Atualize a página.');const workbook=window.XLSX.read(buffer,{type:'array'});for(const sheet of workbook.SheetNames)rows.push(null,...window.XLSX.utils.sheet_to_json(workbook.Sheets[sheet],{header:1,defval:'',raw:false,blankrows:false}));}
 const parsed=fbParseEmployeeDirectory(rows),existing=await fbRead('employee_directory');
 const merged=new Map(fbEmployeeRows(existing,'importado').filter(e=>fbCode(e.matricula)).map(e=>[fbCode(e.matricula),e]));
 for(const employee of parsed.employees)merged.set(employee.matricula,{...(merged.get(employee.matricula)||{}),...employee});
 await fbPush('backups',{createdAt:fbNow(),kind:'employee_directory_import',employee_directory:existing||{}});
 await fbWrite('employee_directory',[...merged.values()]);
 await fbAudit('importEmployeeDirectory',{count:parsed.employees.length,ignored:parsed.ignored,fileName:file.name});
 return {ok:true,count:parsed.employees.length,ignored:parsed.ignored};
}

async function firebaseApiUpload(action,formData){
 if(action==='importEmployeeDirectory')return fbImportEmployeeDirectory(formData);
 if(action!=='importCodes')throw new Error('Esta importação ainda não foi convertida para Firebase.');
 let user=fbPermUser(),perms=Array.isArray(user?.permissions)?user.permissions:[];
 if(user?.role!=='admin'&&!perms.includes('cadastro'))throw new Error('Seu usuário não possui permissão para importar o cadastro.');
 let file=formData?.get?.('arquivo');
 if(!file)throw new Error('Selecione o arquivo ARQ_IN1101_FORM.TXT.');
 const isTxt=/\.txt$/i.test(file.name||''),isExcel=/\.xlsx$/i.test(file.name||'');
 if(!isTxt&&!isExcel)throw new Error('Selecione um arquivo .TXT ou .XLSX.');
 let buffer=await file.arrayBuffer(),rows=[];
 if(isTxt){rows=fbParseImportTxt(fbDecodeImportText(buffer))}
 else{
  if(!window.XLSX)throw new Error('Leitor de Excel não carregou. Atualize a página e tente novamente.');
  let workbook;try{workbook=XLSX.read(buffer,{type:'array',cellDates:false,raw:false})}catch(e){throw new Error('Não foi possível abrir o arquivo Excel.');}
  for(let sheetName of workbook.SheetNames||[]){let data=XLSX.utils.sheet_to_json(workbook.Sheets[sheetName],{header:1,defval:'',raw:false,blankrows:false});if(data?.length)rows.push(...data)}
 }
 if(!rows.length)throw new Error('O arquivo está vazio.');
 const codeAliases=new Set(['COD_PROD_ACUM','CODPRODACUM','COD_PRODUTO_ACUM','CODIGO_PROD_ACUM','CODIGO_PRODUTO','COD_PRODUTO','COD_PROD']);
 const descAliases=new Set(['DESC_PROD_ACUM','DESCPRODACUM','DESC_PRODUTO_ACUM','DESCRICAO_PROD_ACUM','DESCRICAO_PRODUTO','DESC_PRODUTO','DESC_PROD']);
 const mpriAliases=new Set(['COD_MPRI','CODMPRI','COD_MATERIA_PRIMA','COD_MAT_PRIMA','CODIGO_MPRI']);
 const mpriDescAliases=new Set(['DESC_MPRI','DESCMPRI','DESC_MATERIA_PRIMA','DESC_MAT_PRIMA','DESCRICAO_MPRI']);
 let headerIndex=-1,codeCol=-1,descCol=-1,mpriCol=-1,mpriDescCol=-1;
 for(let i=0;i<Math.min(rows.length,100);i++){
   let keys=(rows[i]||[]).map(fbImportHeaderKey),cc=keys.findIndex(x=>codeAliases.has(x)),dc=keys.findIndex(x=>descAliases.has(x));
   if(cc>=0&&dc>=0){headerIndex=i;codeCol=cc;descCol=dc;mpriCol=keys.findIndex(x=>mpriAliases.has(x));mpriDescCol=keys.findIndex(x=>mpriDescAliases.has(x));break;}
 }
 if(headerIndex<0)throw new Error('Não encontrei as colunas COD_PROD_ACUM e DESC_PROD_ACUM no arquivo.');
 let oldProducts=fbArr(await fbRead('products')),oldMap=fbArr(await fbRead('material_map')),oldCodes=fbArr(await fbRead('codes'));
 let oldByCode=new Map(oldProducts.map(p=>[fbImportCode(p?.code),p])),imported=new Map(),links=[],linkSeen=new Set();
 for(let i=headerIndex+1;i<rows.length;i++){
   let cols=rows[i]||[],code=fbImportCode(cols[codeCol]);if(!code)continue;
   let desc=String(cols[descCol]??'').trim(),old=oldByCode.get(code);
   if(!imported.has(code))imported.set(code,{...(old||{}),code,description:desc||(old?.description||''),unit:old?.unit||'UN',active:old?.active!==false});
   else if(!imported.get(code).description&&desc)imported.get(code).description=desc;
   if(mpriCol>=0){
     let mpri=fbImportCode(cols[mpriCol]);if(mpri){let mdesc=mpriDescCol>=0?String(cols[mpriDescCol]??'').trim():'',key=code+'|'+mpri;if(!linkSeen.has(key)){linkSeen.add(key);links.push({productCode:code,productDescription:desc||imported.get(code).description||'',materialCode:mpri,materialDescription:mdesc});}}
   }
 }
 if(!imported.size)throw new Error('Nenhum código válido encontrado em COD_PROD_ACUM.');
 let importedCodes=new Set(imported.keys()),mergedProducts=[...oldProducts.filter(p=>!importedCodes.has(fbImportCode(p?.code))),...imported.values()];
 let mergedMap=mpriCol>=0?[...oldMap.filter(x=>!importedCodes.has(fbImportCode(x?.productCode))),...links]:oldMap;
 let mergedCodes=Array.from(new Set([...oldCodes.map(fbImportCode).filter(Boolean),...imported.keys()]));
 let backupId='antes_importacao_'+new Date().toISOString().replace(/[:.]/g,'-');
 await fbWrite('backups/'+backupId,{createdAt:fbNow(),reason:'Antes da importação de códigos',products:oldProducts,codes:oldCodes,material_map:oldMap});
 let updates={products:mergedProducts,codes:mergedCodes,material_map:mergedMap};
 await FB.ref().update(updates);
 await fbAudit('importCodes',{fileName:file.name,count:imported.size,materialLinks:links.length,hasMaterialColumns:mpriCol>=0,backupId});
 return {ok:true,count:imported.size,materialLinks:links.length,hasMaterialColumns:mpriCol>=0,backupId,totalProducts:mergedProducts.length};
}
