import React, { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowIcon } from './components/ArrowIcon';
import './confirmation.css';

gsap.registerPlugin(ScrollTrigger);
const asset = (name: string) => `${import.meta.env.BASE_URL}assets/${name}`;
const home = import.meta.env.BASE_URL;

function Confirmation() {
  const isPreview = new URLSearchParams(window.location.search).has('preview');
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const context = gsap.context(() => {
      gsap.fromTo('.welcome-copy > *', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.85, stagger: 0.12, ease: 'power3.out' });
      gsap.timeline({ scrollTrigger: { trigger: '.courtyard-story', start: 'top top', end: 'bottom bottom', scrub: 1.2, invalidateOnRefresh: true } })
        .fromTo('.confirmation-scene-backdrop', { scale: 1.03, yPercent: 1 }, { scale: 1.13, yPercent: -3, duration: 3, ease: 'none' }, 0)
        .fromTo('.confirmation-scene-pillar-left', { xPercent: -2, yPercent: 3 }, { xPercent: 4, yPercent: -2, duration: 3, ease: 'none' }, 0)
        .fromTo('.confirmation-scene-pillar-right', { xPercent: 3, yPercent: 2 }, { xPercent: -4, yPercent: -3, duration: 3, ease: 'none' }, 0)
        .fromTo('.confirmation-scene-fragments', { xPercent: 2, yPercent: 8 }, { xPercent: -3, yPercent: -9, duration: 3, ease: 'none' }, 0)
        .fromTo('.confirmation-scene-caption', { autoAlpha: 0, y: 30, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.9, ease: 'power2.out' }, 0.18);
    });
    return () => context.revert();
  }, []);

  return <>
    <header className="confirmation-header">
      <a className="brand-lockup" href={home} aria-label="For Builders, voltar ao início"><img className="brand-symbol" src={asset('for-builders-fragmento.png')} alt="" /><img className="brand-image" src={asset('logo-transparent.png')} alt="" /></a>
      <span>Seu lugar está reservado</span>
      <a className="header-return" href={home}>Voltar ao início <ArrowIcon /></a>
    </header>
    <main>
      <section className="welcome" aria-labelledby="welcome-title"><div className="welcome-copy">
        <p className="eyebrow">{isPreview ? 'PRÉVIA DA PÁGINA DE CONFIRMAÇÃO' : 'INSCRIÇÃO CONFIRMADA'}</p>
        <h1 id="welcome-title">Bem-vindo<br /><em>à For Builders.</em></h1>
        <p className="welcome-lede">{isPreview ? 'É assim que vamos receber você depois que a inscrição estiver conectada.' : 'Você entrou. Agora, a conversa continua na sua caixa de entrada.'}</p>
        <div className="delivery"><span className="delivery-time">7h</span><span>As edições chegarão pela manhã quando os envios começarem. Você já está na lista.</span></div>
        <p className="welcome-note">IA, startups e negócios do Brasil e do mundo. Aos sábados, um resumão para ligar os pontos da semana.</p>
        <a className="scroll-link" href="#seu-lugar">Veja o lugar que espera por você <ArrowIcon direction="down" /></a>
      </div></section>
      <section id="seu-lugar" className="courtyard-story" aria-label="Uma aproximação pelo templo"><div className="courtyard-sticky">
        <div className="courtyard-art" role="img" aria-label="Pátio de templo grego ao entardecer, com céu profundo, colunas e luz dourada">
          <img className="confirmation-scene-backdrop" src={asset('confirmation-courtyard-v2.png')} alt="" />
          <div className="confirmation-scene-pillar-wrap confirmation-scene-pillar-left" aria-hidden="true"><img src={asset('confirmation-pillar-v2.png')} alt="" /></div>
          <div className="confirmation-scene-pillar-wrap confirmation-scene-pillar-right" aria-hidden="true"><img src={asset('confirmation-pillar-v2.png')} alt="" /></div>
          <img className="confirmation-scene-fragments" src={asset('confirmation-fragments-v2.png')} alt="" aria-hidden="true" />
        </div>
        <div className="scene-caption confirmation-scene-caption"><span>FOR BUILDERS</span><h2>Tem lugar para<br /><em>a sua próxima ideia.</em></h2><p>Sua próxima leitura já tem lugar reservado.</p></div>
      </div></section>
      <section className="next-step" aria-labelledby="next-title">
        <p className="eyebrow">BEM-VINDO</p><h2 id="next-title">O primeiro passo<br /><em>já foi dado.</em></h2>
        <p>Quando os envios começarem, procure a For Builders na sua caixa de entrada. Se não encontrar a edição, confira também as abas Promoções e Spam.</p>
        <a className="return-button" href={home}>Voltar à For Builders <ArrowIcon /></a>
      </section>
    </main>
    <footer className="confirmation-footer"><div className="brand-lockup"><img className="brand-symbol" src={asset('for-builders-fragmento.png')} alt="" /><img className="brand-image" src={asset('logo-transparent.png')} alt="For Builders" /></div><span>Para quem está construindo algo.</span></footer>
  </>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><Confirmation /></React.StrictMode>);
