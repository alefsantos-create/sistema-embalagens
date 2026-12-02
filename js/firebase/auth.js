/* Autenticação real com Firebase Auth (e-mail/senha).
   - O usuário digita "usuário" + senha; o e-mail técnico é derivado do nome de usuário.
   - O perfil (papel e liberações) fica em profiles/{uid} e é protegido por regras do banco.
   - Nenhuma senha é lida ou comparada no navegador. */
const FB_EMAIL_DOMAIN='usuarios.embalagens.local';
const FB_MIN_PASSWORD=6;

// IMPORTANTE: mesma regra usada em tools/migrar-usuarios.js. Se mudar aqui, mude lá.
function fbUsernameToEmail(username){
 const u=String(username??'').trim();
 if(u.includes('@'))return u.toLowerCase();
 const local=u.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9._-]+/g,'_').replace(/^[._-]+|[._-]+$/g,'');
 if(!local)throw new Error('Usuário inválido.');
 return local+'@'+FB_EMAIL_DOMAIN;
}

// A sessão vale só para a aba/janela (como era antes): fechar o navegador encerra o acesso.
try{FBA.setPersistence(firebase.auth.Auth.Persistence.SESSION).catch(()=>{})}catch(e){}

function fbAuthErrorMessage(e){
 const c=String(e?.code||'');
 if(['auth/invalid-credential','auth/user-not-found','auth/wrong-password','auth/invalid-email','auth/invalid-login-credentials'].includes(c))return 'Usuário ou senha inválidos.';
 if(c==='auth/too-many-requests')return 'Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente.';
 if(c==='auth/user-disabled')return 'Este usuário está desativado. Procure um administrador.';
 if(c==='auth/network-request-failed')return 'Sem conexão com o servidor. Verifique a internet e tente novamente.';
 if(c==='auth/operation-not-allowed')return 'O login por e-mail/senha não está ativo no Firebase (Authentication > Método de login).';
 if(c==='auth/email-already-in-use')return 'Já existe um acesso com este nome de usuário no Firebase Authentication. Procure o administrador do sistema.';
 if(c==='auth/weak-password')return 'A senha precisa ter pelo menos '+FB_MIN_PASSWORD+' caracteres.';
 if(c==='auth/requires-recent-login')return 'Por segurança, saia do sistema e entre novamente antes de trocar a sua própria senha.';
 return e?.message||'Falha de autenticação.';
}

async function fbSignIn(username,password){
 try{await FBA.setPersistence(firebase.auth.Auth.Persistence.SESSION)}catch(e){}
 try{return await FBA.signInWithEmailAndPassword(fbUsernameToEmail(username),password)}
 catch(e){throw new Error(fbAuthErrorMessage(e))}
}

async function fbLoadProfile(uid){
 const v=await fbRead('profiles/'+uid);
 return v&&typeof v==='object'?{...v,uid}:null;
}
async function fbProfileEntries(){
 const v=await fbRead('profiles');
 return Object.entries(v||{}).filter(([,x])=>x&&typeof x==='object').map(([uid,x])=>({...x,uid}));
}

// Mapa {permissao:true} usado pelas regras do banco (listas não podem ser consultadas por nome nas regras).
function fbPermsMap(list){const o={};(Array.isArray(list)?list:[]).forEach(p=>{if(p)o[String(p)]=true});return o}

function fbBcrypt(){return window.dcodeIO?.bcrypt||window.bcrypt}
function fbHashPassword(plain){
 const b=fbBcrypt();if(!b)throw new Error('Biblioteca de criptografia indisponível.');
 return new Promise((resolve,reject)=>b.hash(String(plain),10,(err,h)=>err?reject(err):resolve(h)));
}

// Criar usuário no Authentication sem derrubar a sessão do administrador:
// usa uma segunda instância do app só para esta operação.
let fbSecondaryApp=null;
function fbSecondaryAuth(){
 if(!fbSecondaryApp)fbSecondaryApp=firebase.initializeApp(firebaseConfig,'cadastro-usuarios');
 return fbSecondaryApp.auth();
}
async function fbCreateAuthUser(username,password){
 const auth=fbSecondaryAuth();
 let cred;
 try{cred=await auth.createUserWithEmailAndPassword(fbUsernameToEmail(username),password)}
 catch(e){throw new Error(fbAuthErrorMessage(e))}
 return {
  uid:cred.user.uid,
  rollback:async()=>{try{await auth.currentUser?.delete()}catch(e){}},
  done:async()=>{try{await auth.signOut()}catch(e){}}
 };
}

// Ações que só o servidor pode fazer (trocar a senha de OUTRA pessoa). Veja functions/index.js.
async function fbAdminCall(name,data){
 const AVISO='Para trocar a senha de outro usuário é preciso publicar as Cloud Functions do sistema (pasta functions/, veja o GUIA). Enquanto isso, o próprio usuário pode trocar a sua senha, ou crie um novo usuário.';
 if(!firebase.functions)throw new Error(AVISO);
 try{const r=await firebase.app().functions('us-central1').httpsCallable(name)(data);return r.data}
 catch(e){
  const c=String(e?.code||'');
  if(c.includes('not-found')||c.includes('unavailable')||c.includes('internal'))
   throw new Error(AVISO);
  throw new Error(e?.message||'Falha ao chamar o servidor.');
 }
}
async function fbChangePassword(uid,password){
 if(password.length<FB_MIN_PASSWORD)throw new Error('A senha precisa ter pelo menos '+FB_MIN_PASSWORD+' caracteres.');
 if(FBA.currentUser&&uid===FBA.currentUser.uid){
  try{await FBA.currentUser.updatePassword(password)}catch(e){throw new Error(fbAuthErrorMessage(e))}
  return;
 }
 await fbAdminCall('adminSetPassword',{uid,password});
}

// Cadastro/edição de usuário (substitui a antiga gravação de users[] com senha em texto puro).
async function fbSaveUser(body,actor){
 const username=fbNorm(body?.username);
 if(!username)throw new Error('Informe o usuário.');
 const email=fbUsernameToEmail(username);
 const original=fbNorm(body?.originalUsername||'');
 const profiles=await fbProfileEntries();
 const existing=original?profiles.find(p=>String(p.username)===original):null;
 if(original&&!existing)throw new Error('Usuário não encontrado.');
 if(existing&&username!==existing.username)throw new Error('O nome de usuário não pode ser alterado. Crie um novo usuário e desative este.');
 if(!existing&&profiles.some(p=>{try{return fbUsernameToEmail(p.username)===email}catch(e){return false}}))throw new Error('Já existe um usuário com esse nome.');
 if(actor.role!=='admin'&&(body?.role==='admin'||existing?.role==='admin'))throw new Error('Somente administradores podem criar ou alterar administradores.');
 const password=String(body?.password||'');

 let row={...(existing||{}),...body};
 ['originalUsername','password','passwordHash','pass'].forEach(k=>delete row[k]);
 if(Array.isArray(row.permissions)&&row.permissions.length===1&&row.permissions[0]==='wms')row.role='operador';
 if(!row.role)row.role='operador';
 row.username=username;
 row.perms=fbPermsMap(row.permissions);

 let uid;
 if(existing){
  uid=existing.uid;
  if(password)await fbChangePassword(uid,password);
  row.uid=uid;
  await fbWrite('profiles/'+uid,row);
 }else{
  if(password.length<FB_MIN_PASSWORD)throw new Error('Informe uma senha com pelo menos '+FB_MIN_PASSWORD+' caracteres.');
  const created=await fbCreateAuthUser(username,password);
  uid=created.uid;row.uid=uid;row.createdAt=fbNow();
  try{await fbWrite('profiles/'+uid,row)}
  catch(e){await created.rollback();throw e}
  finally{await created.done()}
 }
 await fbAudit('saveUser',row);
 return {ok:true,user:row,permissionsSaved:row.permissions||[]};
}
