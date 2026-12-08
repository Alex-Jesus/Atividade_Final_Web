<?php
// ===== Configurações do servidor =====

// Banco relacional acessado via PDO: "sqlite" (não precisa instalar nada) ou "mysql" (ex.: InfinityFree)
const DB_DRIVER = 'sqlite';
const DB_SQLITE_ARQUIVO = __DIR__ . '/../banco/contatos.sqlite';

// Usados somente quando DB_DRIVER = 'mysql'
const DB_HOST = 'localhost';
const DB_NOME = 'nome_do_banco';
const DB_USUARIO = 'usuario';
const DB_SENHA = 'senha';

const FIREBASE_PROJECT_ID = "cadastrousu-b2fb5";

// true = confere a assinatura do token do Firebase (precisa de acesso externo à internet).
// Se a hospedagem bloquear conexões externas, mude para false (a assinatura deixa de ser conferida).
const VERIFICAR_ASSINATURA_TOKEN = true;
