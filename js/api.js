// Comunicação AJAX (fetch) com o PHP. Cada função devolve os dados já em formato de objeto JavaScript.
import { obterToken } from "./firebase-servico.js";

const enderecoApi = "api/contatos.php";

async function requisitar(acao, dados = {}) {
    const token = await obterToken();
    let resposta;
    try {
        resposta = await fetch(enderecoApi, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ acao, token, ...dados })
        });
    } catch (erro) {
        throw new Error("Não foi possível falar com o servidor. Verifique sua conexão.");
    }
    const json = await resposta.json().catch(() => null);
    if (!resposta.ok || !json || !json.sucesso) {
        throw new Error((json && json.erro) || "O servidor respondeu com um erro inesperado.");
    }
    return json.dados;
}

export const listarCategorias = () => requisitar("categorias");
export const listarContatos = (filtros) => requisitar("listar", filtros);
export const criarContato = (contato) => requisitar("criar", contato);
export const atualizarContato = (id, contato) => requisitar("atualizar", { id, ...contato });
export const excluirContato = (id) => requisitar("excluir", { id });
export const listarHistorico = () => requisitar("historico");