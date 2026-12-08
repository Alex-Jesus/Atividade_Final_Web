import * as Firebase from "./firebase-servico.js";
import * as Api from "./api.js";

/* ---------- Estado da aplicação ---------- */
const estado = {
    usuario: null, // { uid, email } vindo do Firebase Authentication
    autenticacaoPronta: false,
    tela: "registros",
    contatos: [], // vindos do PHP/PDO
    totais: { geral: 0, ativos: 0 },
    categorias: [], // vindas do PHP/PDO
    favoritos: new Set(), // vindos do Firestore
    historico: [],
    idEdicao: null,
    idExclusao: null
};
let temporizadorAviso = null;
let temporizadorBusca = null;
let numeroBusca = 0;

/* ---------- Utilidades ---------- */
const pegarElemento = (id) => document.getElementById(id);
const escaparHtml = (texto) => String(texto).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function mostrarAviso(texto, comErro = false) {
    const aviso = pegarElemento("aviso");
    aviso.textContent = texto;
    aviso.classList.toggle("comErro", comErro);
    aviso.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => { aviso.hidden = true; }, comErro ? 4000 : 2200);
}

function traduzirErroFirebase(erro) {
    const mensagens = {
        "auth/invalid-credential": "E-mail ou senha incorretos.",
        "auth/invalid-email": "Digite um e-mail válido.",
        "auth/email-already-in-use": "Já existe uma conta com esse e-mail. Clique em Entrar.",
        "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
        "auth/too-many-requests": "Muitas tentativas. Aguarde um pouco e tente de novo.",
        "auth/network-request-failed": "Sem conexão com a internet."
    };
    return mensagens[erro.code] || "Não foi possível autenticar. Tente novamente.";
}

function formatarData(texto) {
    const [data, hora = ""] = String(texto).split(" ");
    const [ano, mes, dia] = data.split("-");
    return `${dia}/${mes}/${ano} ${hora.slice(0, 5)}`;
}

/* ---------- Navegação ---------- */
function irPara(tela) {
    estado.tela = tela;
    estado.idExclusao = null;
    if (tela !== "cadastro") estado.idEdicao = null;
    try { location.hash = tela; } catch (e) {}
    renderizar();
    window.scrollTo(0, 0);
}

/* ---------- Consulta: RF02, RF03 e RF05 ---------- */
// AJAX: pede ao PHP os contatos que combinam com busca, categoria e status
async function carregarContatos() {
    const numero = ++numeroBusca;
    try {
        const dados = await Api.listarContatos({
            busca: pegarElemento("campoBusca").value.trim(),
            categoria_id: pegarElemento("filtroCategoria").value,
            status: pegarElemento("filtroStatus").value
        });
        if (numero !== numeroBusca) return; // chegou uma resposta mais nova, ignora esta
        estado.contatos = dados.contatos;
        estado.totais = dados.totais;
        atualizarConsulta();
    } catch (erro) {
        mostrarAviso(erro.message, true);
    }
}

function montarLinhaContato(c) {
    const nome = escaparHtml(c.nome);
    const favorito = estado.favoritos.has(Number(c.id));
    const botoes = estado.idExclusao === Number(c.id) ?
        `<button class="botao pequeno" data-confirmar="${c.id}">Confirmar exclusão</button>
       <button class="botao fantasma pequeno" data-cancelar="1">Cancelar</button>` :
        `<button class="botao fantasma pequeno" data-favoritar="${c.id}" aria-pressed="${favorito}" aria-label="${favorito ? "Remover dos favoritos" : "Favoritar"} ${nome}">${favorito ? "★" : "☆"}</button>
       <button class="botao fantasma pequeno" data-editar="${c.id}" aria-label="Editar ${nome}">Editar</button>
       <button class="botao fantasma pequeno" data-excluir="${c.id}" aria-label="Excluir ${nome}">Excluir</button>`;
    return `<li class="itemContato">
    <div><strong>${nome}</strong><small><a href="mailto:${escaparHtml(c.email)}">${escaparHtml(c.email)}</a></small></div>
    <div class="colunaCategoria">${escaparHtml(c.categoria)}</div>
    <div class="colunaStatus"><span class="etiqueta${c.status === "Ativo" ? " ativa" : ""}">${escaparHtml(c.status)}</span></div>
    <div class="acoes">${botoes}</div></li>`;
}

function atualizarConsulta() {
    const somenteFavoritos = pegarElemento("filtroFavoritos").value === "sim";
    const lista = estado.contatos.filter((c) => !somenteFavoritos || estado.favoritos.has(Number(c.id)));
    pegarElemento("totalContatos").textContent = estado.totais.geral;
    pegarElemento("totalAtivos").textContent = estado.totais.ativos;
    pegarElemento("totalFavoritos").textContent = estado.favoritos.size;
    pegarElemento("totalResultados").textContent = lista.length;
    pegarElemento("listaContatos").innerHTML = lista.length ?
        lista.map(montarLinhaContato).join("") :
        '<li class="vazio">Nenhum contato encontrado. Ajuste a busca ou os filtros, ou <a href="#cadastro" data-ir="cadastro">cadastre um novo contato</a>.</li>';
}

/* ---------- Histórico ---------- */
async function carregarHistorico() {
    try {
        estado.historico = await Api.listarHistorico();
        atualizarHistorico();
    } catch (erro) {
        mostrarAviso(erro.message, true);
    }
}

function atualizarHistorico() {
    const rotulos = { criado: "Cadastrado", alterado: "Alterado", excluido: "Excluído" };
    pegarElemento("listaHistorico").innerHTML = estado.historico.length ?
        estado.historico.map((h) => `<li class="itemHistorico"><span class="etiqueta">${rotulos[h.acao] || escaparHtml(h.acao)}</span><strong>${escaparHtml(h.contato_nome)}</strong><small>${formatarData(h.criado_em)}</small></li>`).join("") :
        '<li class="vazio">Ainda não há ações registradas.</li>';
}

/* ---------- Formulário: RF01 e RF03 ---------- */
function preencherCategorias() {
    const opcoes = estado.categorias.map((c) => `<option value="${c.id}">${escaparHtml(c.nome)}</option>`).join("");
    pegarElemento("filtroCategoria").innerHTML = '<option value="">Todas as categorias</option>' + opcoes;
    pegarElemento("campoCategoria").innerHTML = opcoes;
}

function preencherFormulario() {
    const editando = estado.idEdicao !== null;
    const c = (editando && estado.contatos.find((x) => Number(x.id) === estado.idEdicao)) || { nome: "", email: "", categoria_id: estado.categorias.length ? estado.categorias[0].id : "", status: "Ativo", observacoes: "" };
    pegarElemento("campoNome").value = c.nome;
    pegarElemento("campoEmail").value = c.email;
    pegarElemento("campoCategoria").value = c.categoria_id;
    pegarElemento("campoStatus").value = c.status;
    pegarElemento("campoObservacoes").value = c.observacoes || "";
    pegarElemento("erroNome").textContent = "";
    pegarElemento("erroEmail").textContent = "";
    pegarElemento("tituloCadastro").textContent = editando ? "Editar contato" : "Novo cadastro";
    pegarElemento("subtituloCadastro").textContent = editando ? "Altere os dados e salve." : "Preencha o formulário para registrar um contato.";
    pegarElemento("botaoSalvar").textContent = editando ? "Salvar alterações" : "Salvar contato";
}

/* ---------- Exibição das telas ---------- */
function renderizar() {
    const logado = !!estado.usuario;
    if (!logado) estado.tela = "entrar";
    else if (!["registros", "cadastro", "historico"].includes(estado.tela)) estado.tela = "registros";

    pegarElemento("telaLogin").hidden = logado || !estado.autenticacaoPronta;
    pegarElemento("aplicacao").hidden = !logado;
    pegarElemento("telaConsulta").hidden = estado.tela !== "registros";
    pegarElemento("telaCadastro").hidden = estado.tela !== "cadastro";
    pegarElemento("telaHistorico").hidden = estado.tela !== "historico";

    let titulo = "Entrar";
    if (logado) {
        pegarElemento("emailUsuario").textContent = estado.usuario.email;
        pegarElemento("linkCadastro").textContent = estado.idEdicao !== null ? "Editar contato" : "Novo cadastro";
        document.querySelectorAll(".menu a").forEach((link) => {
            const ativo = link.dataset.ir === estado.tela;
            link.className = ativo ? "ativo" : "";
            if (ativo) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        });
        if (estado.tela === "cadastro") {
            preencherFormulario();
            titulo = pegarElemento("tituloCadastro").textContent;
        } else if (estado.tela === "historico") {
            atualizarHistorico();
            carregarHistorico();
            titulo = "Histórico";
        } else {
            atualizarConsulta();
            carregarContatos();
            titulo = "Consulta";
        }
    }
    document.title = titulo + " · Contatos";
}

/* ---------- Eventos ---------- */
document.addEventListener("click", async(evento) => {
    const alvo = evento.target;
    const navegar = alvo.closest("[data-ir]");
    if (navegar) {
        evento.preventDefault();
        estado.idEdicao = null;
        irPara(navegar.dataset.ir);
        return;
    }
    const editar = alvo.closest("[data-editar]");
    if (editar) {
        estado.idEdicao = Number(editar.dataset.editar);
        irPara("cadastro");
        return;
    }
    const excluir = alvo.closest("[data-excluir]");
    if (excluir) {
        estado.idExclusao = Number(excluir.dataset.excluir);
        atualizarConsulta();
        return;
    }
    if (alvo.closest("[data-cancelar]")) {
        estado.idExclusao = null;
        atualizarConsulta();
        return;
    }

    const confirmar = alvo.closest("[data-confirmar]");
    if (confirmar) {
        const id = Number(confirmar.dataset.confirmar);
        confirmar.disabled = true;
        try {
            await Api.excluirContato(id); // PHP + PDO remove do banco relacional
            if (estado.favoritos.delete(id)) await Firebase.alternarFavorito(estado.usuario.uid, id, false); // limpa o favorito no Firestore
            estado.idExclusao = null;
            await carregarContatos();
            mostrarAviso("Contato excluído");
        } catch (erro) {
            confirmar.disabled = false;
            mostrarAviso(erro.message, true);
        }
        return;
    }

    const favoritar = alvo.closest("[data-favoritar]");
    if (favoritar) {
        const id = Number(favoritar.dataset.favoritar);
        const novoValor = !estado.favoritos.has(id);
        try {
            await Firebase.alternarFavorito(estado.usuario.uid, id, novoValor); // grava direto no Firestore
            if (novoValor) estado.favoritos.add(id);
            else estado.favoritos.delete(id);
            atualizarConsulta();
        } catch (erro) {
            mostrarAviso("Não foi possível atualizar o favorito.", true);
        }
    }
});

// RF04: entrar e criar conta (Firebase Authentication)
async function autenticar(funcao) {
    const email = pegarElemento("campoEmailLogin").value.trim();
    const senha = pegarElemento("campoSenha").value;
    const erro = pegarElemento("erroLogin");
    if (!email || !senha) { erro.textContent = "Informe e-mail e senha."; return; }
    pegarElemento("botaoEntrar").disabled = pegarElemento("botaoCriarConta").disabled = true;
    try {
        await funcao(email, senha);
        erro.textContent = "";
        pegarElemento("campoSenha").value = "";
    } catch (e) {
        erro.textContent = traduzirErroFirebase(e);
    } finally {
        pegarElemento("botaoEntrar").disabled = pegarElemento("botaoCriarConta").disabled = false;
    }
}
pegarElemento("formularioLogin").addEventListener("submit", (evento) => {
    evento.preventDefault();
    autenticar(Firebase.entrar);
});
pegarElemento("botaoCriarConta").addEventListener("click", () => autenticar(Firebase.criarConta));

pegarElemento("botaoSair").addEventListener("click", async() => {
    await Firebase.sair();
    pegarElemento("campoBusca").value = "";
    pegarElemento("filtroCategoria").value = "";
    pegarElemento("filtroStatus").value = "";
    pegarElemento("filtroFavoritos").value = "";
});

// RF05: busca e filtros (a busca espera o usuário parar de digitar)
pegarElemento("campoBusca").addEventListener("input", () => {
    clearTimeout(temporizadorBusca);
    temporizadorBusca = setTimeout(carregarContatos, 250);
});
pegarElemento("filtroCategoria").addEventListener("change", carregarContatos);
pegarElemento("filtroStatus").addEventListener("change", carregarContatos);
pegarElemento("filtroFavoritos").addEventListener("change", atualizarConsulta);

// RF01 e RF03: salvar cadastro ou edição (AJAX para o PHP)
pegarElemento("formularioCadastro").addEventListener("submit", async(evento) => {
    evento.preventDefault();
    const nome = pegarElemento("campoNome").value.trim();
    const email = pegarElemento("campoEmail").value.trim();
    let valido = true;
    pegarElemento("erroNome").textContent = nome.length < 3 ? (valido = false, "Digite o nome completo (mínimo 3 letras).") : "";
    pegarElemento("erroEmail").textContent = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? (valido = false, "Digite um e-mail válido, como nome@empresa.com.") : "";
    if (!valido) return;

    const dados = {
        nome,
        email,
        categoria_id: Number(pegarElemento("campoCategoria").value),
        status: pegarElemento("campoStatus").value,
        observacoes: pegarElemento("campoObservacoes").value.trim()
    };
    const editando = estado.idEdicao !== null;
    const botao = pegarElemento("botaoSalvar");
    botao.disabled = true;
    try {
        if (editando) await Api.atualizarContato(estado.idEdicao, dados);
        else await Api.criarContato(dados);
        irPara("registros");
        mostrarAviso(editando ? "Alterações salvas" : "Contato salvo");
    } catch (erro) {
        mostrarAviso(erro.message, true);
    } finally {
        botao.disabled = false;
    }
});

/* ---------- Início: acompanha o login do Firebase ---------- */
Firebase.observarLogin(async(usuario) => {
    estado.autenticacaoPronta = true;
    estado.usuario = usuario ? { uid: usuario.uid, email: usuario.email } : null;
    if (usuario) {
        try {
            const [categorias, favoritos] = await Promise.all([Api.listarCategorias(), Firebase.listarFavoritos(usuario.uid)]);
            estado.categorias = categorias;
            estado.favoritos = new Set(favoritos);
            preencherCategorias();
        } catch (erro) {
            mostrarAviso(erro.message, true);
        }
    } else {
        estado.contatos = [];
        estado.favoritos = new Set();
    }
    irPara(usuario ? "registros" : "entrar");
});