#!/usr/bin/env node
/* Migra o nó antigo "users" (login no navegador) para Firebase Authentication + profiles/{uid}.
 *
 *   node migrar-usuarios.js                 -> SIMULAÇÃO (não grava nada, só mostra o plano)
 *   node migrar-usuarios.js --apply         -> cria contas e perfis
 *   node migrar-usuarios.js --apply --scrub -> também limpa senhas do log "audit" e faz hash das senhas de funcionários
 *   node migrar-usuarios.js --apply --drop-legacy -> também apaga o nó "users" (salva cópia local antes)
 *
 * Requisitos: GOOGLE_APPLICATION_CREDENTIALS apontando para a chave de serviço (JSON) do projeto.
 * Senhas atuais continuam valendo: hashes bcrypt são importados como estão.
 */
const admin = require('firebase-admin');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs');

const args = new Set(process.argv.slice(2));
const APPLY = args.has('--apply'), SCRUB = args.has('--scrub'), DROP = args.has('--drop-legacy'), FORCE = args.has('--force-profile');
const DB_URL = process.env.FIREBASE_DATABASE_URL || 'https://sistema-embalagens-2c2e4-default-rtdb.firebaseio.com';
const DOMAIN = 'usuarios.embalagens.local';
const MIN_PASS = 6;

// MESMA regra de js/firebase/auth.js (fbUsernameToEmail)
function usernameToEmail(username) {
  const u = String(username ?? '').trim();
  if (u.includes('@')) return u.toLowerCase();
  const local = u.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_').replace(/^[._-]+|[._-]+$/g, '');
  if (!local) throw new Error('usuário inválido: ' + JSON.stringify(username));
  return local + '@' + DOMAIN;
}
const uidFor = (email) => 'u' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 27); // estável: pode rodar de novo
const isBcrypt = (h) => /^\$2[abxy]\$\d{2}\$/.test(String(h || ''));
const rows = (v) => !v ? [] : (Array.isArray(v) ? v.filter(Boolean) : Object.values(v)).filter((x) => x && typeof x === 'object');
const tempPassword = () => crypto.randomBytes(9).toString('base64').replace(/[^A-Za-z0-9]/g, 'x').slice(0, 12);
const SECRET_KEYS = /^(password|passwordhash|fichapassword|prioritypassword|newpassword|senha)$/i;

async function main() {
  admin.initializeApp({ credential: admin.credential.applicationDefault(), databaseURL: DB_URL });
  const db = admin.database(), auth = admin.auth();
  console.log(APPLY ? '=== MODO APLICAR ===' : '=== SIMULAÇÃO (nada será gravado; use --apply) ===');

  const legacy = rows((await db.ref('users').get()).val());
  if (!legacy.length) console.log('Nó "users" vazio ou inexistente — nada a migrar.');

  // ---- plano
  const plan = [], emails = new Map(), problems = [];
  for (const u of legacy) {
    const username = String(u.username || '').trim();
    if (!username) { problems.push('usuário sem "username" ignorado'); continue; }
    const email = usernameToEmail(username);
    if (emails.has(email)) { problems.push(`CONFLITO: "${username}" e "${emails.get(email)}" geram o mesmo e-mail (${email})`); continue; }
    emails.set(email, username);
    let metodo, senhaTemp = null;
    if (isBcrypt(u.passwordHash)) metodo = 'bcrypt';
    else if (typeof u.password === 'string' && u.password.length >= MIN_PASS) metodo = 'texto';
    else { metodo = 'temporaria'; senhaTemp = tempPassword(); }
    plan.push({ u, username, email, uid: uidFor(email), metodo, senhaTemp });
  }
  if (problems.length) { problems.forEach((p) => console.log('!', p)); if (problems.some((p) => p.startsWith('CONFLITO'))) { console.log('Resolva os conflitos antes de aplicar.'); if (APPLY) process.exit(1); } }
  console.table(plan.map((p) => ({ usuario: p.username, email: p.email, papel: p.u.role || 'operador', ativo: p.u.active !== false, senha: p.metodo })));
  const porMetodo = (m) => plan.filter((p) => p.metodo === m).length;
  console.log(`Senha mantida (bcrypt): ${porMetodo('bcrypt')} | texto puro (vira hash no Firebase): ${porMetodo('texto')} | sem senha válida (gera temporária): ${porMetodo('temporaria')}`);
  if (!APPLY) { console.log('\nSimulação concluída. Rode com --apply para executar.'); return; }

  // ---- 1) contas no Authentication
  const relatorio = { geradoEm: new Date().toISOString(), senhasTemporarias: [], jaExistiam: [] };
  const existentes = new Set();
  for (const p of plan) { try { await auth.getUser(p.uid); existentes.add(p.uid); relatorio.jaExistiam.push(p.username); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; } }
  const novos = plan.filter((p) => !existentes.has(p.uid));

  const bc = novos.filter((p) => p.metodo === 'bcrypt');
  for (let i = 0; i < bc.length; i += 500) {
    const lote = bc.slice(i, i + 500).map((p) => ({
      uid: p.uid, email: p.email, displayName: p.u.name || p.username, disabled: p.u.active === false,
      passwordHash: Buffer.from(String(p.u.passwordHash).replace(/^\$2y\$/, '$2a$')),
    }));
    const r = await auth.importUsers(lote, { hash: { algorithm: 'BCRYPT' } });
    if (r.failureCount) r.errors.forEach((e) => console.error('Falha ao importar', lote[e.index].email, e.error.message));
    console.log(`Importados ${r.successCount} usuário(s) com a senha atual.`);
  }
  for (const p of novos.filter((x) => x.metodo !== 'bcrypt')) {
    const senha = p.metodo === 'texto' ? p.u.password : p.senhaTemp;
    await auth.createUser({ uid: p.uid, email: p.email, password: senha, displayName: p.u.name || p.username, disabled: p.u.active === false });
    if (p.metodo === 'temporaria') relatorio.senhasTemporarias.push({ usuario: p.username, senhaTemporaria: p.senhaTemp });
    console.log('Criado:', p.username, p.metodo === 'texto' ? '(senha atual mantida)' : '(SENHA TEMPORÁRIA no relatório)');
  }

  // ---- 2) perfis
  let gravados = 0;
  for (const p of plan) {
    const ref = db.ref('profiles/' + p.uid);
    if (!FORCE && (await ref.get()).exists()) { console.log('Perfil já existe (mantido):', p.username); continue; }
    const perfil = { ...p.u }; for (const k of Object.keys(perfil)) if (SECRET_KEYS.test(k)) delete perfil[k];
    perfil.uid = p.uid; perfil.username = p.username; perfil.role = perfil.role || 'operador';
    perfil.permissions = Array.isArray(perfil.permissions) ? perfil.permissions : [];
    perfil.perms = Object.fromEntries(perfil.permissions.map((x) => [String(x), true]));
    perfil.migratedAt = new Date().toISOString();
    await ref.set(perfil); gravados++;
  }
  console.log(`Perfis gravados: ${gravados}`);

  // ---- 3) limpeza (opcional)
  if (SCRUB) {
    // 3a) senhas no log de auditoria
    let limpos = 0, ultimo = null;
    for (;;) {
      let q = db.ref('audit').orderByKey(); q = ultimo ? q.startAt(ultimo).limitToFirst(501) : q.limitToFirst(500);
      const snap = await q.get(); const val = snap.val() || {}; const chaves = Object.keys(val).filter((k) => k !== ultimo);
      if (!chaves.length) break;
      const upd = {};
      const varrer = (obj, caminho) => { if (!obj || typeof obj !== 'object') return; for (const [k, v] of Object.entries(obj)) { if (SECRET_KEYS.test(k)) upd[caminho + '/' + k] = null; else varrer(v, caminho + '/' + k); } };
      for (const k of chaves) varrer(val[k], 'audit/' + k);
      const n = Object.keys(upd).length; if (n) { await db.ref().update(upd); limpos += n; }
      ultimo = chaves[chaves.length - 1]; if (chaves.length < 500) break;
    }
    console.log(`Auditoria: ${limpos} campo(s) de senha removido(s).`);
    // 3b) senhas de funcionários: texto puro -> hash
    const emp = (await db.ref('employees').get()).val() || {}; const upd = {}; let h = 0;
    for (const [k, e] of Object.entries(emp)) {
      if (e && typeof e.password === 'string' && e.password) { upd[`employees/${k}/passwordHash`] = bcrypt.hashSync(e.password, 10); upd[`employees/${k}/password`] = null; h++; }
      else if (e && 'password' in e) upd[`employees/${k}/password`] = null;
    }
    if (Object.keys(upd).length) await db.ref().update(upd);
    console.log(`Funcionários: ${h} senha(s) convertida(s) para hash.`);
  }

  // ---- 4) apagar nó antigo (opcional)
  if (DROP) {
    const faltam = []; for (const p of plan) if (!(await db.ref('profiles/' + p.uid).get()).exists()) faltam.push(p.username);
    if (faltam.length) { console.error('NÃO apaguei "users": faltam perfis de', faltam.join(', ')); }
    else {
      const copia = `users-backup-${Date.now()}.json`; fs.writeFileSync(copia, JSON.stringify(legacy, null, 2), { mode: 0o600 });
      await db.ref('users').remove(); console.log(`Nó "users" apagado. Cópia local: ${copia} (guarde em lugar seguro e depois apague).`);
    }
  }

  const arq = `migracao-relatorio-${Date.now()}.json`; fs.writeFileSync(arq, JSON.stringify(relatorio, null, 2), { mode: 0o600 });
  console.log(`\nRelatório: ${arq}` + (relatorio.senhasTemporarias.length ? '  <-- contém senhas temporárias: entregue aos usuários e APAGUE o arquivo.' : ''));
}
main().then(() => process.exit(0), (e) => { console.error('ERRO:', e); process.exit(1); });
