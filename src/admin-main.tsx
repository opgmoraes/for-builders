import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { ArrowIcon } from "./components/ArrowIcon";
import "./admin.css";

const app = initializeApp({ apiKey: "AIzaSyCN17fryV1wM2rTPZuwMiAsTrHbpReBpA0", authDomain: "forbuilders-2deed.firebaseapp.com", projectId: "forbuilders-2deed", appId: "1:428480920541:web:852c74691029d40a981434" });
const auth = getAuth(app);
const api = "https://for-builders-api.pedrogm-dev.workers.dev";
type Campaign = { id?: string; brand: string; product: string; copy: string; imageUrl: string; targetUrl: string; startDate: string; endDate: string; channels: string[]; placements: Record<string, string>; status: "draft" | "approved" | "paused" | "completed" };
const emptyCampaign: Campaign = { brand: "", product: "", copy: "", imageUrl: "", targetUrl: "", startDate: "", endDate: "", channels: ["email"], placements: { email: "footer" }, status: "draft" };
const channels = [{ id: "email", label: "E-mail" }, { id: "x", label: "X" }, { id: "substack", label: "Substack" }];
const positions = [{ id: "opening", label: "Abertura" }, { id: "middle", label: "Meio" }, { id: "dedicated", label: "Bloco dedicado" }, { id: "footer", label: "Rodapé" }];

function Admin() {
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<"loading" | "signed-out" | "checking" | "ready" | "denied" | "error">("loading");
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [form, setForm] = useState<Campaign>(emptyCampaign);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function request(path: string, init: RequestInit = {}) {
    const token = await auth.currentUser?.getIdToken();
    const result = await fetch(`${api}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers } });
    const data = await result.json();
    if (!result.ok) throw new Error(data.error || "request_failed");
    return data;
  }
  async function loadCampaigns() { const data = await request("/admin/campaigns"); setCampaigns(data.campaigns || []); }
  useEffect(() => onAuthStateChanged(auth, async current => {
    setUser(current);
    if (!current) { setState("signed-out"); return; }
    setState("checking");
    try { await request("/admin/session"); await loadCampaigns(); setState("ready"); }
    catch (error) { const reason = error instanceof Error ? error.message : ""; if (reason === "forbidden") setState("denied"); else { setState("error"); setMessage("Não foi possível carregar o painel. Tente novamente em instantes."); } }
  }), []);
  async function enter() { setMessage(""); try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch { setMessage("Não foi possível entrar com o Google. Confira a conta e tente novamente."); } }
  function change<K extends keyof Campaign>(key: K, value: Campaign[K]) { setForm(current => ({ ...current, [key]: value })); }
  function toggleChannel(id: string) { setForm(current => { const channels = current.channels.includes(id) ? current.channels.filter(item => item !== id) : [...current.channels, id]; const placements = { ...current.placements }; if (!current.channels.includes(id)) placements[id] = "footer"; else delete placements[id]; return { ...current, channels, placements }; }); }
  function edit(campaign: Campaign) { setEditingId(campaign.id || null); setForm({ ...campaign, status: "draft" }); setMessage("Alterações na campanha exigem nova aprovação. Ao salvar, ela voltará para rascunho."); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function cancelEdit() { setEditingId(null); setForm(emptyCampaign); setMessage(""); }
  async function changeStatus(campaign: Campaign, status: Campaign["status"]) {
    if (!campaign.id) return;
    setBusy(true); setMessage("");
    try { await request("/admin/campaigns", { method: "POST", body: JSON.stringify({ ...campaign, status }) }); await loadCampaigns(); setMessage(status === "approved" ? "Campanha aprovada. A inserção automática ainda não está ativa." : status === "paused" ? "Campanha pausada." : "Campanha devolvida para rascunho."); }
    catch { setMessage("Não foi possível atualizar a campanha. Tente novamente."); }
    finally { setBusy(false); }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { await request("/admin/campaigns", { method: "POST", body: JSON.stringify({ ...form, id: editingId || undefined, status: "draft" }) }); await loadCampaigns(); setForm(emptyCampaign); setEditingId(null); setMessage("Patrocínio salvo como rascunho."); }
    catch (error) { const reason = error instanceof Error ? error.message : ""; setMessage(reason === "invalid_target_url" ? "Informe um link de destino válido." : "Não foi possível salvar. Confira os campos e tente novamente."); }
    finally { setBusy(false); }
  }
  return <main className="admin-shell">
    <header className="admin-top"><a href={import.meta.env.BASE_URL} aria-label="For Builders, página inicial"><img src={`${import.meta.env.BASE_URL}assets/logo-transparent.png`} alt="For Builders" /></a><span>PAINEL EDITORIAL</span></header>
    {state !== "ready" ? <section className="admin-card" aria-live="polite"><p className="admin-eyebrow">FOR BUILDERS · ADMINISTRAÇÃO</p><h1>O lugar onde a edição ganha forma.</h1>
      {state === "loading" || state === "checking" ? <p>Conferindo seu acesso...</p> : null}
      {state === "signed-out" ? <><p>Entre para preparar as edições e gerenciar os patrocínios.</p><button onClick={enter}>Entrar com Google <span aria-hidden="true">↗</span></button></> : null}
      {state === "denied" ? <><p>A conta <strong>{user?.email}</strong> ainda não está liberada como administradora.</p><button onClick={() => signOut(auth)}>Sair desta conta</button></> : null}
      {state === "error" ? <><p>{message}</p><button onClick={() => window.location.reload()}>Tentar novamente</button></> : null}{message && state !== "error" ? <p role="alert" className="admin-error">{message}</p> : null}</section> :
      <div className="dashboard"><div className="dashboard-heading"><div><p className="admin-eyebrow">FOR BUILDERS · OPERAÇÃO</p><h1>Patrocínios</h1><p>Cadastre campanhas e defina onde cada marca aparece na edição.</p></div><button className="logout" onClick={() => signOut(auth)}>Sair</button></div>
        <div className="dashboard-grid"><section className="campaign-form-card"><p className="admin-eyebrow">{editingId ? "EDITAR CAMPANHA" : "NOVA CAMPANHA"}</p><h2>Dados do patrocinador</h2><form onSubmit={save}>
          <label>Marca<input required value={form.brand} onChange={event => change("brand", event.target.value)} placeholder="Ex.: Acme" /></label>
          <label>Produto ou serviço<input required value={form.product} onChange={event => change("product", event.target.value)} placeholder="O que será apresentado" /></label>
          <label>Texto aprovado<textarea required rows={4} value={form.copy} onChange={event => change("copy", event.target.value)} placeholder="Texto da apresentação patrocinada" /></label>
          <label>Link de destino<input required type="url" value={form.targetUrl} onChange={event => change("targetUrl", event.target.value)} placeholder="https://..." /></label>
          <label>Imagem ou logo (URL HTTPS)<input type="url" value={form.imageUrl} onChange={event => change("imageUrl", event.target.value)} placeholder="https://..." /></label>
          <div className="date-fields"><label>Começa em<input required type="date" value={form.startDate} onChange={event => change("startDate", event.target.value)} /></label><label>Termina em<input required type="date" value={form.endDate} onChange={event => change("endDate", event.target.value)} /></label></div>
          <fieldset><legend>Canais contratados</legend><div className="choice-row">{channels.map(channel => <label className="check-choice" key={channel.id}><input type="checkbox" checked={form.channels.includes(channel.id)} onChange={() => toggleChannel(channel.id)} />{channel.label}</label>)}</div></fieldset>
          <fieldset><legend>Posição por canal</legend>{form.channels.map(channel => <label key={channel}>{channels.find(item => item.id === channel)?.label}<select value={form.placements[channel] || "footer"} onChange={event => change("placements", { ...form.placements, [channel]: event.target.value })}>{positions.map(position => <option key={position.id} value={position.id}>{position.label}</option>)}</select></label>)}</fieldset>
          <div className="form-actions"><button disabled={busy || !form.channels.length}>{busy ? "Salvando..." : editingId ? "Salvar alterações" : "Salvar campanha"}</button>{editingId ? <button type="button" className="secondary-action" onClick={cancelEdit}>Cancelar edição</button> : null}</div>{message ? <p role="status" className="form-status">{message}</p> : null}
        </form></section><aside className="campaign-list"><div className="list-heading"><div><p className="admin-eyebrow">CALENDÁRIO COMERCIAL</p><h2>Campanhas</h2></div><span>{campaigns.length.toString().padStart(2, "0")}</span></div>
          {campaigns.length ? campaigns.map(campaign => <article className="campaign-item" key={campaign.id}><div><span className={`campaign-status status-${campaign.status}`}>{campaign.status === "approved" ? "Aprovado" : campaign.status === "paused" ? "Pausado" : campaign.status === "completed" ? "Encerrado" : "Rascunho"}</span><h3>{campaign.brand}</h3><p>{campaign.product}</p><small>{campaign.startDate} — {campaign.endDate}</small><div className="campaign-actions"><button disabled={busy} onClick={() => edit(campaign)}>Editar</button>{campaign.status === "draft" ? <button disabled={busy} onClick={() => changeStatus(campaign, "approved")}>Aprovar</button> : null}{campaign.status === "approved" ? <button disabled={busy} onClick={() => changeStatus(campaign, "paused")}>Pausar</button> : null}{campaign.status === "paused" ? <button disabled={busy} onClick={() => changeStatus(campaign, "draft")}>Voltar a rascunho</button> : null}</div></div><a href={campaign.targetUrl.trim()} target="_blank" rel="noreferrer" aria-label={`Abrir link de ${campaign.brand}`}><ArrowIcon /></a></article>) : <div className="empty-state"><span>✳</span><h3>Nenhuma campanha ainda</h3><p>Os patrocinadores cadastrados aparecerão aqui com período e status.</p></div>}
          <div className="campaign-note"><strong>Como funciona</strong><p>Novos cadastros ficam como rascunho. A inserção automática na edição só acontece depois da aprovação da campanha e da construção do fluxo editorial.</p></div>
        </aside></div>
      </div>}
    <footer>Uma edição por vez. Tudo pronto antes das 7h.</footer>
  </main>;
}
createRoot(document.getElementById("root")!).render(<React.StrictMode><Admin /></React.StrictMode>);
