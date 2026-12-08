<?php
// Controlador: recebe a requisição AJAX, valida, chama o repositório e devolve JSON.
require_once __DIR__ . '/autenticacao.php';
require_once __DIR__ . '/conexao.php';
require_once __DIR__ . '/ContatoRepositorio.php';

header('Content-Type: application/json; charset=utf-8');

function responder(bool $sucesso, $dados = null, int $codigo = 200, string $erro = ''): void
{
    http_response_code($codigo);
    echo json_encode($sucesso ? ['sucesso' => true, 'dados' => $dados] : ['sucesso' => false, 'erro' => $erro], JSON_UNESCAPED_UNICODE);
    exit;
}

// Valida os campos do formulário e devolve [dadosLimpos, mensagemDeErro]
function validarContato(array $entrada, array $categorias): array
{
    $nome = trim((string) ($entrada['nome'] ?? ''));
    $email = trim((string) ($entrada['email'] ?? ''));
    $categoriaId = (int) ($entrada['categoria_id'] ?? 0);
    $status = (string) ($entrada['status'] ?? '');
    $observacoes = trim((string) ($entrada['observacoes'] ?? ''));

    if (mb_strlen($nome) < 3 || mb_strlen($nome) > 120)
        return [null, 'Informe o nome completo (3 a 120 caracteres).'];
    if (!filter_var($email, FILTER_VALIDATE_EMAIL))
        return [null, 'Informe um e-mail válido.'];
    if (!in_array($categoriaId, array_column($categorias, 'id'), true) && !in_array((string) $categoriaId, array_column($categorias, 'id'), true))
        return [null, 'Categoria inválida.'];
    if (!in_array($status, ['Ativo', 'Inativo'], true))
        return [null, 'Status inválido.'];
    if (mb_strlen($observacoes) > 500)
        return [null, 'As observações podem ter até 500 caracteres.'];

    return [['nome' => $nome, 'email' => $email, 'categoria_id' => $categoriaId, 'status' => $status, 'observacoes' => $observacoes], null];
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responder(false, null, 405, 'Use o método POST.');
}

$entrada = json_decode(file_get_contents('php://input'), true) ?: [];

$usuario = verificarTokenFirebase((string) ($entrada['token'] ?? ''));
if (!$usuario) {
    responder(false, null, 401, 'Sessão inválida ou expirada. Entre novamente.');
}
$uid = $usuario['sub'];

try {
    $repositorio = new ContatoRepositorio(conectar());

    switch ($entrada['acao'] ?? '') {
        case 'categorias':
            responder(true, $repositorio->categorias());

        case 'listar':
            $status = (string) ($entrada['status'] ?? '');
            $filtros = [
                'busca' => trim((string) ($entrada['busca'] ?? '')),
                'categoria_id' => (int) ($entrada['categoria_id'] ?? 0),
                'status' => in_array($status, ['Ativo', 'Inativo'], true) ? $status : '',
            ];
            responder(true, ['contatos' => $repositorio->listar($uid, $filtros), 'totais' => $repositorio->totais($uid)]);

        case 'criar':
            [$dados, $erro] = validarContato($entrada, $repositorio->categorias());
            if ($erro)
                responder(false, null, 422, $erro);
            responder(true, ['id' => $repositorio->criar($uid, $dados)], 201);

        case 'atualizar':
            $id = (int) ($entrada['id'] ?? 0);
            if (!$repositorio->buscar($uid, $id))
                responder(false, null, 404, 'Contato não encontrado.');
            [$dados, $erro] = validarContato($entrada, $repositorio->categorias());
            if ($erro)
                responder(false, null, 422, $erro);
            $repositorio->atualizar($uid, $id, $dados);
            responder(true, ['id' => $id]);

        case 'excluir':
            $id = (int) ($entrada['id'] ?? 0);
            $contato = $repositorio->buscar($uid, $id);
            if (!$contato)
                responder(false, null, 404, 'Contato não encontrado.');
            $repositorio->excluir($uid, $id, $contato['nome']);
            responder(true, ['id' => $id]);

        case 'historico':
            responder(true, $repositorio->historico($uid));

        default:
            responder(false, null, 400, 'Ação desconhecida.');
    }
} catch (Throwable $e) {
    error_log($e->getMessage());
    responder(false, null, 500, 'Erro no servidor. Tente novamente em instantes.');
}
