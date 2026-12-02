/* Sessão do sistema: perfil do usuário logado (profiles/{uid}) e trilha de auditoria. */

// Campos que nunca devem ir para o log de auditoria (senhas digitadas em formulários).
const FB_SECRET_KEY=/^(password|passwordhash|fichapassword|prioritypassword|newpassword|senha)$/i;
function fbScrub(v,depth=0){
 if(v==null||typeof v!=='object'||depth>8)return v;
 if(Array.isArray(v))return v.map(x=>fbScrub(x,depth+1));
 const out={};
 for(const [k,x] of Object.entries(v)){if(FB_SECRET_KEY.test(k))continue;out[k]=fbScrub(x,depth+1)}
 return out;
}
async function fbAudit(action,body){
 try{await fbPush('audit',{id:crypto.randomUUID?.()||String(Date.now()),action,summary:'Firebase • '+action,actor:fbSystemUser?.username||FBA.currentUser?.email||'',createdAt:fbNow(),body:fbScrub(body)||null})}catch(e){}
}
function fbPermUser(){
 if(fbSystemUser&&fbSystemUser.active!==false)return fbSystemUser;
 throw new Error('Usuário do sistema não identificado. Entre com seu usuário cadastrado.');
}
function fbCanViewTeamTaskDashboard(user){return !!user&&user.showTeamTaskDashboard!==false&&(user.role==='admin'||(user.permissions||[]).includes('apontamentos'))}
// Lê o perfil do usuário autenticado. O perfil (papel e permissões) é protegido pelas regras do banco:
// só administradores (ou quem tem a liberação "usuarios") conseguem gravar em profiles/.
async function fbResolveSystemUser(){
 const cu=FBA.currentUser;
 if(!cu||cu.isAnonymous){fbSystemUser=null;return null}
 const p=await fbLoadProfile(cu.uid);
 fbSystemUser=(p&&p.active!==false)?p:null;
 return fbSystemUser;
}
