import { useState, type FormEvent } from "react";
import { Turnstile } from "./Turnstile";

export function Subscribe() {
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!turnstileToken) {
      setStatus("Aguarde a verificação de segurança e tente novamente.");
      return;
    }
    const form = event.currentTarget;
    const email = new FormData(form).get("email");
    setSubmitting(true);
    setStatus("");
    try {
      const result = await fetch("https://for-builders-api.pedrogm-dev.workers.dev/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, consent: true, turnstileToken }),
      });
      if (!result.ok) throw new Error("subscription_failed");
      window.location.assign(`${import.meta.env.BASE_URL}confirmacao.html`);
    } catch {
      setStatus("Não conseguimos concluir sua inscrição agora. Tente novamente em instantes.");
      setSubmitting(false);
      setResetKey(value => value + 1);
    }
  }
  return <form id="inscricao" className="subscribe" onSubmit={submit}>
    <label className="sr-only" htmlFor="email">Seu melhor e-mail</label>
    <div className="input-row"><input id="email" name="email" type="email" required autoComplete="email" placeholder="Seu melhor e-mail" disabled={submitting}/><button type="submit" disabled={submitting}>{submitting ? "Inscrevendo..." : "Entrar na lista"}</button></div>
    <Turnstile onToken={setTurnstileToken} resetKey={resetKey}/>
    <p className="form-note">Gratuita. Edição diária e resumão de sábado no mesmo e-mail. Ao se inscrever, você concorda em receber a newsletter For Builders; poderá sair quando quiser.</p>
    <p id="form-status" role="status">{status}</p>
  </form>;
}
