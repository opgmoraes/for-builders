import { useEffect, useRef } from "react";

type TurnstileApi = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    action: string;
    theme: string;
    appearance: "interaction-only";
    callback: (token: string) => void;
    "expired-callback": () => void;
    "error-callback": () => void;
  }) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window { turnstile?: TurnstileApi }
}

let scriptReady: Promise<void> | undefined;

function loadScript() {
  if (window.turnstile) return Promise.resolve();
  if (!scriptReady) {
    scriptReady = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Turnstile script failed"));
      document.head.appendChild(script);
    }).catch(error => {
      scriptReady = undefined;
      throw error;
    });
  }
  return scriptReady;
}

export function Turnstile({ onToken, resetKey }: { onToken: (token: string | null) => void; resetKey: number }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let widgetId: string | undefined;
    onToken(null);
    loadScript().then(() => {
      if (!active || !container.current || !window.turnstile) return;
      widgetId = window.turnstile.render(container.current, {
        sitekey: "0x4AAAAAAGZJjdz2PICnIrF0",
        action: "subscribe",
        theme: "light",
        appearance: "interaction-only",
        callback: token => { if (active) onToken(token); },
        "expired-callback": () => { if (active) onToken(null); },
        "error-callback": () => { if (active) onToken(null); },
      });
    }).catch(() => { if (active) onToken(null); });
    return () => {
      active = false;
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, [onToken, resetKey]);

  return <div className="turnstile-wrap" ref={container} aria-label="Verificação de segurança" />;
}
