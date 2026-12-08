<?php
require_once __DIR__ . '/config.php';

function decodificarBase64Url(string $texto): string
{
    return base64_decode(strtr($texto, '-_', '+/'));
}

// Baixa (e guarda em cache por 1 hora) os certificados públicos que o Google usa para assinar os tokens.
function certificadosGoogle(): array
{
    $cache = sys_get_temp_dir() . '/certificados_firebase.json';
    if (is_file($cache) && filemtime($cache) > time() - 3600) {
        $dados = json_decode(file_get_contents($cache), true);
        if ($dados) {
            return $dados;
        }
    }
    $contexto = stream_context_create(['http' => ['timeout' => 5]]);
    $json = @file_get_contents('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com', false, $contexto);
    $dados = $json ? json_decode($json, true) : null;
    if ($dados) {
        @file_put_contents($cache, $json);
        return $dados;
    }
    return [];
}

// Valida o ID token enviado pelo JavaScript (emitido pelo Firebase Authentication).
// Retorna os dados do usuário (o campo "sub" é o uid) ou null se o token for inválido.
function verificarTokenFirebase(string $jwt): ?array
{
    $partes = explode('.', $jwt);
    if (count($partes) !== 3) {
        return null;
    }
    [$cabecalho64, $dados64, $assinatura64] = $partes;
    $cabecalho = json_decode(decodificarBase64Url($cabecalho64), true);
    $dados = json_decode(decodificarBase64Url($dados64), true);

    if (!$cabecalho || !$dados || ($cabecalho['alg'] ?? '') !== 'RS256') {
        return null;
    }
    if (
        ($dados['aud'] ?? '') !== FIREBASE_PROJECT_ID
        || ($dados['iss'] ?? '') !== 'https://securetoken.google.com/' . FIREBASE_PROJECT_ID
        || ($dados['exp'] ?? 0) < time()
        || empty($dados['sub'])
    ) {
        return null;
    }

    if (VERIFICAR_ASSINATURA_TOKEN) {
        $certificado = certificadosGoogle()[$cabecalho['kid'] ?? ''] ?? null;
        if (!$certificado) {
            return null;
        }
        $chave = openssl_pkey_get_public($certificado);
        if (openssl_verify("$cabecalho64.$dados64", decodificarBase64Url($assinatura64), $chave, OPENSSL_ALGO_SHA256) !== 1) {
            return null;
        }
    }
    return $dados;
}
