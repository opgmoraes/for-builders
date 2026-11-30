import React, { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { mountTempleScene } from './templeScene';
import { ArrowIcon } from './components/ArrowIcon';
import './confirmation.css';

gsap.registerPlugin(ScrollTrigger);
const asset = (name: string) => `${import.meta.env.BASE_URL}assets/${name}`;
const home = import.meta.env.BASE_URL;

function Confirmation() {
  const isPreview = new URLSearchParams(window.location.search).has('preview');
  const templeRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let temple: ReturnType<typeof mountTempleScene> | undefined;
    try { if (templeRef.current) temple = mountTempleScene(templeRef.current, asset('confirmation-pillars.png')); } catch (error) { console.warn('3D temple unavailable; showing still artwork.', error); }
    const context = gsap.context(() => {
      gsap.fromTo('.welcome-copy > *', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.85, stagger: 0.12, ease: 'power3.out' });
      gsap.timeline({ scrollTrigger: { trigger: '.courtyard-story', start: 'top top', end: 'bottom bottom', scrub: 1.15, invalidateOnRefresh: true, onUpdate: self => temple?.update(self.progress) } })
        .fromTo('.temple-distance', { scale: 1, yPercent: 0 }, { scale: 1.11, yPercent: 1, duration: 2.5, ease: 'none' }, 0)
        .fromTo('.temple-clouds-moving', { autoAlpha: 0.08, xPercent: -3, yPercent: 1 }, { autoAlpha: 0.24, xPercent: 3, yPercent: -2, duration: 2.5, ease: 'none' }, 0)
        .fromTo('.temple-atmosphere', { autoAlpha: 0.14, xPercent: -3, yPercent: 4 }, { autoAlpha: 0.42, xPercent: 3, yPercent: -5, duration: 2.5, ease: 'none' }, 0)
        .fromTo('.temple-glow', { autoAlpha: 0.18, xPercent: -2, scale: 0.95 }, { autoAlpha: 0.5, xPercent: 3, scale: 1.08, duration: 2.5, ease: 'none' }, 0)
        .fromTo('.temple-dust-far', { autoAlpha: 0.05, xPercent: -3, yPercent: 4 }, { autoAlpha: 0.33, xPercent: 3, yPercent: -4, duration: 2.5, ease: 'none' }, 0)
        .fromTo('.temple-dust-near', { autoAlpha: 0, xPercent: 5, yPercent: 9 }, { autoAlpha: 0.5, xPercent: -5, yPercent: -8, duration: 2.5, ease: 'none' }, 0)
        .fromTo('.temple-floor-shadow', { autoAlpha: 0.08, scaleX: 0.85, yPercent: 4 }, { autoAlpha: 0.36, scaleX: 1.12, yPercent: -2, duration: 2.5, ease: 'none' }, 0)
        .fromTo('.temple-rays', { autoAlpha: 0.08, rotation: -4 }, { autoAlpha: 0.38, rotation: 0, duration: 2.5, ease: 'none' }, 0)
        .fromTo('.temple-shade', { autoAlpha: 0.35 }, { autoAlpha: 0.12, duration: 2.5, ease: 'none' }, 0)
        .fromTo('.scene-caption', { autoAlpha: 0, y: 34, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.85, ease: 'power2.out' }, 1.05);
    });
    return () => { context.revert(); temple?.dispose(); };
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
        <div className="courtyard-art" role="img" aria-label="Vista de um pátio grego sob nuvens iluminadas">
          <img className="temple-distance" src={asset('confirmation-temple-background.jpg')} alt="" />
          <img className="temple-clouds-moving" src={asset('confirmation-clouds.png')} alt="" aria-hidden="true" />
          <div className="temple-volume" ref={templeRef} aria-hidden="true" />
          <div className="temple-atmosphere" aria-hidden="true" />
          <div className="temple-glow" aria-hidden="true" />
          <div className="temple-dust-far" aria-hidden="true" />
          <div className="temple-dust-near" aria-hidden="true" />
          <div className="temple-floor-shadow" aria-hidden="true" />
          <div className="temple-rays" aria-hidden="true" />
          <div className="temple-shade" aria-hidden="true" />
        </div>
        <div className="scene-caption"><span>FOR BUILDERS</span><h2>Tem lugar para<br /><em>a sua próxima ideia.</em></h2><p>Sua próxima leitura já tem lugar reservado.</p></div>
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
