-- Estrutura do segundo banco de dados (MySQL). Também é criada automaticamente por api/conexao.php.

CREATE TABLE categorias (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(40) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE contatos (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  usuario_uid  VARCHAR(128) NOT NULL,          -- uid do usuário no Firebase Authentication
  nome         VARCHAR(120) NOT NULL,
  email        VARCHAR(160) NOT NULL,
  categoria_id INT NOT NULL,
  status       VARCHAR(10) NOT NULL DEFAULT 'Ativo',
  observacoes  TEXT,
  criado_em    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (categoria_id) REFERENCES categorias(id)   -- relacionamento N:1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE historico (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  usuario_uid  VARCHAR(128) NOT NULL,
  acao         VARCHAR(20) NOT NULL,           -- criado | alterado | excluido
  contato_nome VARCHAR(120) NOT NULL,
  criado_em    DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO categorias (nome) VALUES ('Cliente'), ('Fornecedor'), ('Parceiro');
