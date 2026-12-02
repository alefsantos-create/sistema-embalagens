#!/usr/bin/env python3
"""Gera database.rules.json. Edite aqui (legível) e rode: python3 tools/gerar-regras.py"""
import json, pathlib
P="root.child('profiles').child(auth.uid)"
ACTIVE=f"auth != null && {P}.exists() && {P}.child('active').val() !== false"
ADMIN=f"{ACTIVE} && {P}.child('role').val() === 'admin'"
def PERM(x): return f"({ADMIN}) || ({ACTIVE} && {P}.child('perms').child('{x}').val() === true)"

IDX_PEDIDOS=["status","number","code","date","forDate","createdAt","startedAt","finishedAt","cancelledAt","pickedUpAt",
 "panelActiveTypeKey","panelDayCodeKey","cancelledDayCodeKey","completedTypeDayKey","completedTypeDayCodeKey",
 "pickedTypeDayKey","pickedTypeDayCodeKey","advancePanelDayTypeKey","advancePanelDayCodeKey"]

def rw(read=ACTIVE, write=ACTIVE, idx=None):
    n={".read":read,".write":write}
    if idx: n[".indexOn"]=idx
    return n

rules={
 "profiles":{
   ".read":PERM("usuarios"),
   "$uid":{
     ".read":"auth != null && auth.uid === $uid",
     # admin escreve tudo; quem só tem "usuarios" não cria nem altera administradores
     ".write":f"({ADMIN}) || ({ACTIVE} && {P}.child('perms').child('usuarios').val() === true && newData.child('role').val() !== 'admin' && data.child('role').val() !== 'admin')",
   }},
 # operação do dia a dia: qualquer usuário ativo
 "requests":rw(idx=IDX_PEDIDOS),
 "advances":rw(idx=IDX_PEDIDOS),
 "carimbo_active_executors":rw(),
 "request_index_migrations":rw(),
 "_counters":rw(),
 "wms":rw(),
 "wms_history":rw(),
 "team_tasks":rw(idx=["date"]),
 "reminders":rw(),
 "trainings":rw(),
 "birthdays":rw(),
 "pcp":rw(),
 # cadastros: leitura para todos, gravação só com a liberação da tela
 "products":rw(write=PERM("cadastro")),
 "codes":rw(write=PERM("cadastro")),
 "material_map":rw(write=PERM("cadastro")),
 "employees":rw(write=PERM("funcionarios")),
 "employee_directory":rw(write=PERM("funcionarios")),
 "wms_structure":rw(write=PERM("wmsconfig")),
 "settings":rw(write=PERM("configuracoes")),
 "product_rules":rw(write=ADMIN),
 # sensível
 "audit":rw(read=ADMIN, write=ACTIVE),
 "backups":rw(read=ADMIN, write=ADMIN),
 # tudo que não está listado (inclusive o antigo nó "users") fica NEGADO por padrão
}
out=pathlib.Path(__file__).resolve().parent.parent/"database.rules.json"
out.write_text(json.dumps({"rules":rules},indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
print("gerado",out)
