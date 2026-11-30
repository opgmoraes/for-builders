import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import "./admin.css";

const app = initializeApp({
  apiKey: "AIzaSyCN17fryV1wM2rTPZuwMiAsTrHbpReBpA0",
  authDomain: "forbuilders-2deed.firebaseapp.com",
  projectId: "forbuilders-2deed",
  appId: "1:428480920541:web:852c74691029d40a981434",
});
const auth = getAuth(app);
const api = "https://for-builders-api.pedrogm-dev.workers.dev";

function Admin() {
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<"loading" | "signed-out" | "checking" | "ready" | "denied" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => onAuthStateChanged(auth, async current => {
    setUser(current);
    if (!current) { setState("signed-out"); return; }
    setState("checking");
    try {
      const token = await current.getIdToken();
      const result = await fetch(`${api}/admin/session`, { headers: { authorization: `Bearer ${token}` } });
      if (result.status === 403) { setState("denied"); return; }
      if (!result.ok) throw new Error("session_check_failed");
      setState("ready");
    } catch {
      setState("error");
      setMessage("Não foi possível conferir o acesso agora. Tente novamente em instantes.");
    }
  }), []);

  async function enter() {
    setMessage("");
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch { setMessage("Não foi possível entrar com o Google. Confira a conta e tente novamente."); }
  }

  return <main className="admin-shell">
    <header className="admin-top"><a href={import.meta.env.BASE_URL} aria-label="For Builders, página inicial"><img src={`${import.meta.env.BASE_URL}assets/logo-transparent.png`} alt="For Builders" /></a><span>ÁREA PRIVADA</span></header>
    <section className="admin-card" aria-live="polite">
      <p className="admin-eyebrow">FOR BUILDERS · ADMINISTRAÇÃO</p>
      <h1>O lugar onde a edição ganha forma.</h1>
      {state === "loading" || state === "checking" ? <p>Conferindo seu acesso...</p> : null}
      {state === "signed-out" ? <><p>Entre com a conta Google autorizada para preparar as edições e os patrocínios.</p><button onClick={enter}>Entrar com Google <span aria-hidden="true">↗</span></button></> : null}
      {state === "denied" ? <><p>A conta <strong>{user?.email}</strong> entrou, mas ainda não foi liberada como administradora.</p><p className="admin-help">Seu código de usuário no Firebase: <code>{user?.uid}</code></p><button onClick={() => signOut(auth)}>Sair desta conta</button></> : null}
      {state === "ready" ? <><p>Bem-vindo, {user?.displayName || user?.email}. Seu acesso foi confirmado.</p><div className="admin-next"><span>01 / PRÓXIMA ETAPA</span><strong>Editor de edições e patrocínios</strong><p>O acesso privado está pronto. Agora vamos construir a área de trabalho editorial.</p></div><button onClick={() => signOut(auth)}>Sair do painel</button></> : null}
      {state === "error" ? <><p>{message}</p><button onClick={() => window.location.reload()}>Tentar novamente</button></> : null}
      {message && state !== "error" ? <p role="alert" className="admin-error">{message}</p> : null}
    </section>
    <footer>Uma edição por vez. Tudo pronto antes das 7h.</footer>
  </main>;
}

createRoot(document.getElementById("root")!).render(<React.StrictMode><Admin /></React.StrictMode>);
