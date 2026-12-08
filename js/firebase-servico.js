// Tudo que usa o Firebase acontece aqui, direto no navegador (sem PHP no meio).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc, serverTimestamp }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { configuracaoFirebase } from "./firebase-config.js";

const aplicativo = initializeApp(configuracaoFirebase);
const autenticacao = getAuth(aplicativo);
const bancoFirestore = getFirestore(aplicativo);

/* ---------- Firebase Authentication (RF04) ---------- */
export function observarLogin(aoMudar) {
    return onAuthStateChanged(autenticacao, aoMudar);
}
export function entrar(email, senha) {
    return signInWithEmailAndPassword(autenticacao, email, senha);
}
export function criarConta(email, senha) {
    return createUserWithEmailAndPassword(autenticacao, email, senha);
}
export function sair() {
    return signOut(autenticacao);
}
// Token enviado ao PHP para provar quem é o usuário logado
export async function obterToken() {
    const usuario = autenticacao.currentUser;
    if (!usuario) throw new Error("Você precisa entrar para continuar.");
    return usuario.getIdToken();
}

/* ---------- Cloud Firestore: contatos favoritos de cada usuário ---------- */
export async function listarFavoritos(uid) {
    const resultado = await getDocs(collection(bancoFirestore, "usuarios", uid, "favoritos"));
    return resultado.docs.map((documento) => Number(documento.id));
}
export async function alternarFavorito(uid, idContato, favoritar) {
    const referencia = doc(bancoFirestore, "usuarios", uid, "favoritos", String(idContato));
    if (favoritar) await setDoc(referencia, { criadoEm: serverTimestamp() });
    else await deleteDoc(referencia);
}