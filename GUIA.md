# Embalagens | Gestão v27.0 — guia de publicação

Esta versão faz duas coisas **sem mudar telas nem regras de negócio**:

1. **Código dividido em arquivos** (antes: um `index.html` de 620 KB).
2. **Login seguro**: Firebase Authentication de verdade + regras no banco. Acabou o login feito no navegador
   (que baixava a lista de usuários) e a senha em texto puro.

## Estrutura

```
index.html              só a página (HTML) e a lista de scripts
404.html                página simples que leva de volta ao sistema (a antiga era uma cópia do sistema v24.2)
.github/workflows/      publicacao.yml: agora também publica as pastas css/ e js/ (veja abaixo)
css/                    6 arquivos, na mesma ordem em que o CSS era aplicado
js/firebase/            acesso ao banco, login (auth.js), sessão, API (api.js), importações
js/app/                 uma tela/módulo por arquivo (dashboard, wms, adiantamentos, pcp...)
database.rules.json     regras de segurança do Realtime Database  (gerado por tools/gerar-regras.py)
tools/migrar-usuarios.js  migra os usuários antigos (mantém as senhas)
functions/              Cloud Function opcional: trocar senha de OUTRO usuário
firebase.json           regras + functions (o site em si é publicado pelo GitHub Pages)
```

A ordem dos `<script>` no `index.html` importa (é a mesma do arquivo original). Ao mexer em um arquivo,
suba o número de `?v=27.0` para o navegador não usar cópia antiga.

## ORDEM DE PUBLICAÇÃO — siga exatamente

> As regras novas **bloqueiam** o site antigo. Por isso o site novo vai primeiro e as regras por último.

**0. Antes de tudo**
- Console Firebase → Realtime Database → ⋮ → **Exportar JSON** (backup).
- Em Regras, **copie o texto atual** (para voltar atrás, se precisar).
- Guarde o `index.html` antigo.

**1. Ativar o login por e-mail/senha**
Authentication → Método de login → **E-mail/senha: Ativar**. (Deixe "Anônimo" ligado por enquanto.)

**2. Migrar usuários** (o site antigo continua funcionando; nada é apagado)
```
cd tools && npm install
export GOOGLE_APPLICATION_CREDENTIALS=/caminho/chave-de-servico.json   # Console > Configurações > Contas de serviço
node migrar-usuarios.js            # SIMULAÇÃO: mostra o plano, não grava nada
node migrar-usuarios.js --apply    # cria as contas e os perfis
```
- Usuários com hash bcrypt **mantêm a senha**. Senha em texto puro vira conta normal com a mesma senha.
- O Firebase exige **mínimo 6 caracteres**: quem tinha senha menor recebe uma **temporária**, listada no arquivo
  `migracao-relatorio-*.json` (entregue aos usuários e depois **apague o arquivo**).
- Entrar passa a ser por **usuário + senha**, como antes (o e-mail técnico é montado sozinho).

**3. Testar o site novo no seu computador** (usa o Firebase de verdade, por isso vem depois do passo 2)
Dentro da pasta: `python -m http.server 8000` (Windows: `py -m http.server 8000`) e abra `http://localhost:8000`.
Entre com o administrador, abra "Usuários", crie um usuário de teste e entre com ele.

**4. Publicar o site novo pelo GitHub** (o fluxo agendado que você já usa)
1. No repositório: *Add file → Upload files*, arraste **o conteúdo desta pasta** (`index.html`, `404.html`, `css/`, `js/`,
   `.github/`, `tools/`, `functions/` e os demais) e faça o commit na `main`. O `.github/publicacao.py` **não muda**.
   (O navegador aceita até 100 arquivos por envio; são cerca de 50. O `.github` pode ficar escondido no Windows: arraste a pasta toda.)
2. **Importante:** o `.github/workflows/publicacao.yml` precisa ir junto. A versão antiga copiava só `index.html` e
   `404.html` para o Pages, então o site sairia **sem CSS e sem JS**. A nova também copia `css/` e `js/`.
3. *Actions → Agendar publicação → Run workflow*, informe data e horário futuros (Brasília). O agendamento roda a cada 5 min.
4. Depois que o Pages publicar, peça para todos darem **Ctrl+F5**. Quem ficar com a página antiga aberta verá erro após o passo 5.

**5. Publicar as regras** (só depois do passo 4 estar no ar para todos):
Console Firebase → Realtime Database → **Regras** → cole o conteúdo de `database.rules.json` → **Publicar**
(ou, com o Firebase CLI: `firebase deploy --only database`).
Confira no **Simulador** se um usuário comum lê `requests` e **não** lê `profiles` nem `backups`.

**6. Limpeza** (depois de uns dias sem problemas)
- Authentication → Método de login → **desative "Anônimo"**.
- `node migrar-usuarios.js --apply --scrub --drop-legacy`
  (tira senhas do log de auditoria, converte senhas de funcionários em hash e apaga o nó `users`, guardando cópia local).
- Google Cloud → Credenciais → restrinja a chave de API ao seu domínio do GitHub Pages (`*.github.io/...`). O repositório é **público**: a chave
  de API do Firebase é feita para ser pública, mas só é segura com as regras do passo 5 publicadas.

**Voltar atrás:** reponha o texto antigo das regras e agende a publicação de um commit anterior (o repositório guarda o histórico). Os usuários antigos continuam no nó `users` até você rodar `--drop-legacy`.

## O que mudou no comportamento (leia)

| Antes | Agora |
|---|---|
| Qualquer visitante baixava `users` com os hashes | `profiles` só é lido pelo admin / quem tem a liberação "Usuários" (e cada um lê o próprio) |
| Senha de usuário gravada em texto puro e copiada para o log de auditoria | Senha só existe no Firebase Auth; o log descarta campos de senha |
| Senha da ficha do funcionário em texto puro | Guardada como hash (bcrypt) |
| Trocar o nome de usuário na edição | **Não permitido** (o login depende dele). Crie outro e desative o antigo |
| Admin trocava senha de qualquer um | Admin troca a **própria** senha direto; a de **outros** exige publicar `functions/` (plano Blaze) |
| Backup para quem abria o painel | Somente **administrador** |
| Sessão ficava no navegador | Vale por aba/janela (igual ao comportamento anterior) |
| Quem só tinha "Usuários" podia criar admin | Não pode criar nem alterar administradores (também nas regras) |

Cloud Functions (opcional): `cd functions && npm install && cd .. && firebase deploy --only functions`.

## Limites que você precisa saber

- **As regras protegem por nó, não por ação.** A lógica (cancelar, finalizar, retirar adiantamento) roda no navegador;
  um usuário ativo e mal-intencionado ainda consegue gravar em `requests`/`advances`. Proteger *cada ação* exige mover
  essas ações para Cloud Functions — é o próximo passo natural se isso for um risco real para vocês.
- **Fora do que foi testado:** as regras e a migração **não foram executadas contra o Firebase real** (sem acesso a ele).
  O front-end foi testado em navegador com um Firebase simulado (27 verificações: login, bloqueios, criar/editar usuário,
  backup, sessão antiga); o script de migração, com banco e Authentication simulados. Use o Simulador de Regras e o
  passo 3 antes de publicar.
- **A "senha do funcionário" no cancelamento/prioridade não é conferida pelo código** (nem na versão original): basta
  a matrícula existir. Se a intenção era exigir a senha, é uma correção pequena — avise.
