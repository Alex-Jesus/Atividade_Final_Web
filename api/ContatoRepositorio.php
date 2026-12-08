<?php
// Camada de acesso aos dados: todo o SQL (com PDO e consultas preparadas) fica aqui.
class ContatoRepositorio
{
    public function __construct(private PDO $pdo)
    {
    }

    public function categorias(): array
    {
        return $this->pdo->query('SELECT id, nome FROM categorias ORDER BY id')->fetchAll();
    }

    // RF02 + RF05: consulta com filtros opcionais (busca por texto, categoria e status)
    public function listar(string $uid, array $filtros): array
    {
        $sql = 'SELECT c.id, c.nome, c.email, c.categoria_id, cat.nome AS categoria, c.status, c.observacoes
                FROM contatos c JOIN categorias cat ON cat.id = c.categoria_id
                WHERE c.usuario_uid = :uid';
        $parametros = [':uid' => $uid];

        if (!empty($filtros['busca'])) {
            $sql .= ' AND (c.nome LIKE :b1 OR c.email LIKE :b2 OR c.observacoes LIKE :b3)';
            $termo = '%' . $filtros['busca'] . '%';
            $parametros[':b1'] = $parametros[':b2'] = $parametros[':b3'] = $termo;
        }
        if (!empty($filtros['categoria_id'])) {
            $sql .= ' AND c.categoria_id = :categoria';
            $parametros[':categoria'] = $filtros['categoria_id'];
        }
        if (!empty($filtros['status'])) {
            $sql .= ' AND c.status = :status';
            $parametros[':status'] = $filtros['status'];
        }

        $consulta = $this->pdo->prepare($sql . ' ORDER BY c.nome');
        $consulta->execute($parametros);
        return $consulta->fetchAll();
    }

    public function totais(string $uid): array
    {
        $consulta = $this->pdo->prepare("SELECT COUNT(*) AS geral, SUM(CASE WHEN status = 'Ativo' THEN 1 ELSE 0 END) AS ativos
                                         FROM contatos WHERE usuario_uid = :uid");
        $consulta->execute([':uid' => $uid]);
        $linha = $consulta->fetch();
        return ['geral' => (int) $linha['geral'], 'ativos' => (int) $linha['ativos']];
    }

    public function buscar(string $uid, int $id): ?array
    {
        $consulta = $this->pdo->prepare('SELECT id, nome FROM contatos WHERE id = :id AND usuario_uid = :uid');
        $consulta->execute([':id' => $id, ':uid' => $uid]);
        return $consulta->fetch() ?: null;
    }

    // RF01: cadastro
    public function criar(string $uid, array $d): int
    {
        $this->pdo->beginTransaction();
        $consulta = $this->pdo->prepare('INSERT INTO contatos (usuario_uid, nome, email, categoria_id, status, observacoes)
                                         VALUES (:uid, :nome, :email, :categoria, :status, :obs)');
        $consulta->execute([
            ':uid' => $uid,
            ':nome' => $d['nome'],
            ':email' => $d['email'],
            ':categoria' => $d['categoria_id'],
            ':status' => $d['status'],
            ':obs' => $d['observacoes']
        ]);
        $id = (int) $this->pdo->lastInsertId();
        $this->registrarHistorico($uid, 'criado', $d['nome']);
        $this->pdo->commit();
        return $id;
    }

    // RF03: alteração
    public function atualizar(string $uid, int $id, array $d): void
    {
        $this->pdo->beginTransaction();
        $consulta = $this->pdo->prepare('UPDATE contatos SET nome = :nome, email = :email, categoria_id = :categoria,
                                         status = :status, observacoes = :obs WHERE id = :id AND usuario_uid = :uid');
        $consulta->execute([
            ':nome' => $d['nome'],
            ':email' => $d['email'],
            ':categoria' => $d['categoria_id'],
            ':status' => $d['status'],
            ':obs' => $d['observacoes'],
            ':id' => $id,
            ':uid' => $uid
        ]);
        $this->registrarHistorico($uid, 'alterado', $d['nome']);
        $this->pdo->commit();
    }

    // RF03: remoção
    public function excluir(string $uid, int $id, string $nome): void
    {
        $this->pdo->beginTransaction();
        $consulta = $this->pdo->prepare('DELETE FROM contatos WHERE id = :id AND usuario_uid = :uid');
        $consulta->execute([':id' => $id, ':uid' => $uid]);
        $this->registrarHistorico($uid, 'excluido', $nome);
        $this->pdo->commit();
    }

    public function historico(string $uid): array
    {
        $consulta = $this->pdo->prepare('SELECT acao, contato_nome, criado_em FROM historico
                                         WHERE usuario_uid = :uid ORDER BY id DESC LIMIT 30');
        $consulta->execute([':uid' => $uid]);
        return $consulta->fetchAll();
    }

    private function registrarHistorico(string $uid, string $acao, string $nome): void
    {
        $consulta = $this->pdo->prepare('INSERT INTO historico (usuario_uid, acao, contato_nome) VALUES (:uid, :acao, :nome)');
        $consulta->execute([':uid' => $uid, ':acao' => $acao, ':nome' => $nome]);
    }
}
