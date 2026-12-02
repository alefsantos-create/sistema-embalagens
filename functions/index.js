/* Cloud Functions opcionais — só para o que o navegador não pode fazer:
   trocar a senha de OUTRO usuário. Exige o plano Blaze do Firebase (pago por uso; uso real aqui é mínimo). */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
admin.initializeApp();

async function exigirGestor(req) {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Entre no sistema primeiro.');
  const snap = await admin.database().ref('profiles/' + req.auth.uid).get();
  const p = snap.val();
  const ativo = p && p.active !== false;
  const admin_ = ativo && p.role === 'admin';
  const gestor = ativo && p.perms && p.perms.usuarios === true;
  if (!admin_ && !gestor) throw new HttpsError('permission-denied', 'Sem permissão para gerenciar usuários.');
  return { p, souAdmin: admin_ };
}

exports.adminSetPassword = onCall({ region: 'us-central1' }, async (req) => {
  const { souAdmin } = await exigirGestor(req);
  const uid = String(req.data?.uid || '');
  const password = String(req.data?.password || '');
  if (!uid) throw new HttpsError('invalid-argument', 'Usuário não informado.');
  if (password.length < 6) throw new HttpsError('invalid-argument', 'A senha precisa ter pelo menos 6 caracteres.');
  const alvo = (await admin.database().ref('profiles/' + uid).get()).val();
  if (!alvo) throw new HttpsError('not-found', 'Usuário não encontrado.');
  if (alvo.role === 'admin' && !souAdmin) throw new HttpsError('permission-denied', 'Somente administradores alteram administradores.');
  await admin.auth().updateUser(uid, { password });
  await admin.auth().revokeRefreshTokens(uid);
  await admin.database().ref('audit').push({
    action: 'adminSetPassword', actor: req.auth.uid, target: alvo.username || uid, createdAt: new Date().toISOString(),
  });
  return { ok: true };
});
