<?php
require_once __DIR__ . '/config.php';

// Cria (uma única vez por requisição) a conexão PDO e garante que as tabelas existam.
function conectar(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    if (DB_DRIVER === 'mysql') {
        $pdo = new PDO('mysql:host=' . DB_HOST . ';dbname=' . DB_NOME . ';charset=utf8mb4', DB_USUARIO, DB_SENHA);
    } else {
        $pdo = new PDO('sqlite:' . DB_SQLITE_ARQUIVO);
        $pdo->exec('PRAGMA foreign_keys = ON');
    }
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    criarEstrutura($pdo);
    return $pdo;
}

// Mesma estrutura de banco/schema.sql, aplicada automaticamente na primeira execução.
function criarEstrutura(PDO $pdo): void
{
    $chave = DB_DRIVER === 'mysql' ? 'INT AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    $motor = DB_DRIVER === 'mysql' ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';

    $pdo->exec("CREATE TABLE IF NOT EXISTS categorias (
        id $chave,
        nome VARCHAR(40) NOT NULL UNIQUE
    )$motor");

    $pdo->exec("CREATE TABLE IF NOT EXISTS contatos (
        id $chave,
        usuario_uid VARCHAR(128) NOT NULL,
        nome VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL,
        categoria_id INT NOT NULL,
        status VARCHAR(10) NOT NULL DEFAULT 'Ativo',
        observacoes TEXT,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (categoria_id) REFERENCES categorias(id)
    )$motor");

    $pdo->exec("CREATE TABLE IF NOT EXISTS historico (
        id $chave,
        usuario_uid VARCHAR(128) NOT NULL,
        acao VARCHAR(20) NOT NULL,
        contato_nome VARCHAR(120) NOT NULL,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
    )$motor");

    if ((int) $pdo->query('SELECT COUNT(*) FROM categorias')->fetchColumn() === 0) {
        $pdo->exec("INSERT INTO categorias (nome) VALUES ('Cliente'), ('Fornecedor'), ('Parceiro')");
    }
}
