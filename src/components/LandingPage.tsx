import React, { useEffect, useRef } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calculator,
  Check,
  Cloud,
  Headphones,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Wallet,
  WifiOff,
} from 'lucide-react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

export const APP_CTA_URL = 'https://meucaixasimples.biositesai.workers.dev';
const WHATSAPP_URL =
  'https://api.whatsapp.com/send?phone=5567998342469&text=' +
  encodeURIComponent('Vim do App Meu Caixa Simples');

const FEATURES = [
  {
    icon: Wallet,
    title: 'Vendas e Despesas',
    desc: 'Registre entradas e saídas em segundos, direto do celular.',
  },
  {
    icon: QrCode,
    title: 'Controle de Pix',
    desc: 'Acompanhe todo movimento de Pix separado das outras vendas.',
  },
  {
    icon: Calculator,
    title: 'Calculadora de Lucro',
    desc: 'Some custos, defina o preço e veja o lucro real de cada produto.',
  },
  {
    icon: BarChart3,
    title: 'Relatórios Inteligentes',
    desc: 'Desempenho do dia, semana, mês e período personalizado.',
  },
  {
    icon: Cloud,
    title: 'Backup na Nuvem',
    desc: 'Seus dados sincronizados e seguros, mesmo se trocar de celular.',
  },
  {
    icon: WifiOff,
    title: 'Funciona Offline',
    desc: 'Use mesmo sem internet — perfeito para qualquer lugar.',
  },
];

const BENEFITS = [
  'Saiba exatamente quanto entrou e saiu todos os dias',
  'Descubra qual produto realmente dá lucro',
  'Acabe com a confusão de anotar em caderno ou papel',
  'Tome decisões baseadas em dados, não em achismo',
  'Tenha controle total do seu caixa em poucos toques',
];

const STEPS = [
  {
    n: '01',
    title: 'Cadastre-se grátis',
    desc: 'Crie sua conta em menos de 1 minuto. Sem cartão de crédito.',
  },
  {
    n: '02',
    title: 'Registre vendas e despesas',
    desc: 'Use os botões rápidos e o Pix integrado para lançar tudo.',
  },
  {
    n: '03',
    title: 'Veja seu lucro crescer',
    desc: 'Acompanhe relatórios e tome decisões certeiras todo dia.',
  },
];

const TESTIMONIALS = [
  {
    name: 'Ana',
    role: 'Salão de Beleza',
    text: 'Antes eu não sabia se estava ganhando ou perdendo. Hoje vejo meu lucro em tempo real.',
  },
  {
    name: 'Carlos',
    role: 'Lanchonete',
    text: 'A calculadora de lucro mudou meu negócio. Aumentei minha margem em 30%.',
  },
  {
    name: 'Juliana',
    role: 'Loja de Roupas',
    text: 'Simples, rápido e funciona até offline. Perfeito para o dia a dia da loja.',
  },
];

const MOCK_TRANSACTIONS = [
  { t: 'Venda · Cliente 1', v: '+ R$ 240,00', pos: true },
  { t: 'Despesa · Fornecedor', v: '- R$ 89,90', pos: false },
  { t: 'Pix recebido', v: '+ R$ 120,00', pos: true },
  { t: 'Venda · Cliente 2', v: '+ R$ 540,00', pos: true },
  { t: 'Despesa · Conta de luz', v: '- R$ 210,00', pos: false },
  { t: 'Pix recebido', v: '+ R$ 75,00', pos: true },
];

const CursorGlow: React.FC = () => {
  const mouseX = useMotionValue(-200);
  const mouseY = useMotionValue(-200);
  const springX = useSpring(mouseX, { stiffness: 120, damping: 20, mass: 0.4 });
  const springY = useSpring(mouseY, { stiffness: 120, damping: 20, mass: 0.4 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [mouseX, mouseY]);

  const background = useMotionTemplate`radial-gradient(380px circle at ${springX}px ${springY}px, hsla(172, 80%, 55%, 0.10), transparent 60%)`;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 hidden md:block"
      style={{ background }}
    />
  );
};

const AmbientBlobs: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
    <motion.div
      className="absolute -top-40 -left-40 w-[700px] h-[700px] rounded-full blur-3xl opacity-35"
      style={{
        background: 'radial-gradient(circle, hsl(172 80% 50%) 0%, transparent 70%)',
      }}
      animate={{ x: [0, 80, -40, 0], y: [0, 60, -20, 0] }}
      transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
    />
    <motion.div
      className="absolute top-1/3 -right-40 w-[600px] h-[600px] rounded-full blur-3xl opacity-25"
      style={{
        background: 'radial-gradient(circle, hsl(260 80% 55%) 0%, transparent 70%)',
      }}
      animate={{ x: [0, -60, 40, 0], y: [0, 40, -60, 0] }}
      transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
    />
    <motion.div
      className="absolute bottom-0 left-1/3 w-[500px] h-[500px] rounded-full blur-3xl opacity-20"
      style={{
        background: 'radial-gradient(circle, hsl(172 70% 45%) 0%, transparent 70%)',
      }}
      animate={{ x: [0, 50, -50, 0], y: [0, -40, 20, 0] }}
      transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
    />
  </div>
);

const LaptopMockup: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rotateX = useTransform(scrollYProgress, [0, 0.4, 0.8], [18, 4, -4]);
  const scale = useTransform(scrollYProgress, [0, 0.4], [0.94, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [30, -45]);
  const scrollFeedY = useMotionValue(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = (((now - start) / 1000) % 10) / 10;
      scrollFeedY.set(progress * -220);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scrollFeedY]);

  return (
    <motion.div
      ref={ref}
      style={{ y, scale, perspective: 1800 }}
      className="relative mx-auto w-full max-w-[920px]"
    >
      <motion.div style={{ rotateX, transformStyle: 'preserve-3d' }} className="relative">
        <div
          className="absolute -inset-6 blur-2xl opacity-50"
          style={{
            background:
              'radial-gradient(ellipse at center, hsla(172, 80%, 50%, 0.35), transparent 60%)',
          }}
        />

        <div className="relative rounded-[22px] p-[10px] bg-gradient-to-b from-zinc-700 via-zinc-900 to-zinc-800 shadow-2xl">
          <div className="relative rounded-[14px] overflow-hidden bg-[#0b1220] aspect-[16/10] border border-white/10">
            <div
              className="pointer-events-none absolute inset-0 z-20"
              style={{
                background:
                  'linear-gradient(115deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 35%, rgba(255,255,255,0) 65%, rgba(255,255,255,0.04) 100%)',
              }}
            />

            <div className="absolute top-0 left-0 right-0 h-7 bg-zinc-900/80 backdrop-blur-md flex items-center gap-1.5 px-3 z-10 border-b border-white/5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-green-500/80" />
              <div className="mx-auto text-[10px] text-white/40 font-mono">
                meucaixasimples.biositesai.workers.dev
              </div>
            </div>

            <motion.div
              style={{ y: scrollFeedY }}
              className="pt-10 px-6 pb-6 space-y-4 text-white"
            >
              <div className="rounded-xl p-5 bg-gradient-to-br from-teal-500/20 to-purple-500/10 border border-white/10">
                <div className="text-[10px] uppercase tracking-widest text-teal-300/80">
                  Lucro do mês
                </div>
                <div className="mt-2 font-mono-pro text-3xl sm:text-4xl font-semibold">
                  R$ 18.430
                </div>
                <div className="mt-1 flex items-center gap-1 text-teal-300 text-xs">
                  <TrendingUp className="w-3 h-3" /> +32% vs mês anterior
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { l: 'Vendas', v: 'R$ 24.9k', c: 'from-teal-500/20 to-teal-700/5' },
                  { l: 'Despesas', v: 'R$ 6.4k', c: 'from-rose-500/20 to-rose-700/5' },
                  { l: 'Pix', v: 'R$ 12.1k', c: 'from-indigo-500/20 to-indigo-700/5' },
                ].map((item) => (
                  <div
                    key={item.l}
                    className={`rounded-lg p-3 bg-gradient-to-br ${item.c} border border-white/10`}
                  >
                    <div className="text-[9px] uppercase tracking-wider text-white/50">
                      {item.l}
                    </div>
                    <div className="font-mono-pro text-sm mt-1">{item.v}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 overflow-hidden">
                <div className="px-4 py-2.5 text-[10px] uppercase tracking-widest text-white/40 border-b border-white/5">
                  Últimas transações
                </div>
                {MOCK_TRANSACTIONS.map((tx, idx) => (
                  <div
                    key={`${tx.t}-${idx}`}
                    className="flex items-center justify-between px-4 py-2.5 text-xs border-b border-white/5 last:border-0"
                  >
                    <span className="text-white/70">{tx.t}</span>
                    <span
                      className={`font-mono-pro ${
                        tx.pos ? 'text-teal-300' : 'text-rose-300'
                      }`}
                    >
                      {tx.v}
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl p-4 bg-white/5 border border-white/10">
                <div className="text-[10px] uppercase tracking-widest text-white/40 mb-3">
                  Performance · 7 dias
                </div>
                <div className="flex items-end gap-2 h-24">
                  {[40, 65, 50, 80, 70, 92, 78].map((pct, idx) => (
                    <div
                      key={idx}
                      className="flex-1 rounded-t bg-gradient-to-t from-teal-500/40 to-teal-300/80"
                      style={{ height: `${pct}%` }}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        <div className="relative h-3 mx-auto w-[104%] -left-[2%] -mt-1 rounded-b-2xl bg-gradient-to-b from-zinc-700 to-zinc-900" />
        <div className="mx-auto w-[20%] h-1.5 rounded-b-xl bg-zinc-800" />
      </motion.div>
    </motion.div>
  );
};

const FloatingPhoneMockup: React.FC = () => (
  <motion.div
    className="hidden sm:block absolute -bottom-10 -right-2 md:right-0 w-[135px] md:w-[170px] aspect-[9/19] rounded-[28px] p-1.5 bg-zinc-800 border border-white/10 shadow-2xl"
    initial={{ opacity: 0, y: 30, rotate: 8 }}
    animate={{ opacity: 1, y: [0, -10, 0], rotate: 6 }}
    transition={{
      opacity: { duration: 0.8, delay: 0.5 },
      y: { duration: 5, repeat: Infinity, ease: 'easeInOut' },
      rotate: { duration: 0.8, delay: 0.5 },
    }}
  >
    <div className="w-full h-full rounded-[22px] bg-gradient-to-br from-[#0b1220] to-[#0a1a2a] overflow-hidden relative border border-white/5">
      <div className="absolute top-2 left-1/2 -translate-x-1/2 w-12 h-3 rounded-full bg-black/60" />
      <div className="pt-8 px-3 text-white">
        <div className="text-[8px] uppercase tracking-widest text-teal-300/80">Hoje</div>
        <div className="font-mono-pro text-base font-semibold mt-1">R$ 1.240</div>
        <div className="mt-3 space-y-1.5">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-5 rounded bg-white/5 border border-white/5"
            />
          ))}
        </div>
      </div>
    </div>
  </motion.div>
);

const RevealBlock: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => (
  <motion.div
    className={className}
    initial={{ opacity: 0, y: 32 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-60px' }}
    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay }}
  >
    {children}
  </motion.div>
);

const ParallaxCard: React.FC<{ children: React.ReactNode; offset?: number }> = ({
  children,
  offset = 45,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  return (
    <motion.div ref={ref} style={{ y }}>
      {children}
    </motion.div>
  );
};

export const LandingPage: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 90, damping: 20 });

  return (
    <div
      className="relative min-h-screen overflow-x-clip text-white"
      style={{
        background:
          'radial-gradient(ellipse at top, #0c1424 0%, #050810 45%, #03060d 100%)',
        fontFamily: 'var(--font-body)',
      }}
    >
      {/* Top Scroll Progress Bar */}
      <motion.div
        className="fixed top-0 left-0 right-0 h-[2px] origin-left z-50"
        style={{
          scaleX,
          background: 'linear-gradient(90deg, hsl(172 80% 55%), hsl(260 80% 65%))',
        }}
      />

      <AmbientBlobs />
      <CursorGlow />

      {/* Header */}
      <motion.header
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="sticky top-0 z-40 backdrop-blur-xl bg-black/30 border-b border-white/5"
      >
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <a
            href="#topo"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center shadow-[0_0_20px_hsla(172,80%,50%,0.5)]">
              <Wallet className="w-4 h-4 text-black" />
            </div>
            <span className="font-display font-semibold text-lg text-white">
              Meu Caixa Simples
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm text-white/65">
            <a href="#recursos" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Recursos
            </a>
            <a href="#beneficios" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Benefícios
            </a>
            <a href="#como-funciona" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Como funciona
            </a>
            <a href="#depoimentos" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Depoimentos
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={APP_CTA_URL}
              className="hidden sm:inline-flex items-center px-4 py-2 text-sm text-white/70 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Entrar
            </a>
            <a
              href={APP_CTA_URL}
              className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg bg-white text-black hover:bg-white/90 transition-all hover:shadow-[0_8px_24px_rgba(255,255,255,0.15)] hover:-translate-y-0.5 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Começar grátis
            </a>
          </div>
        </div>
      </motion.header>

      {/* Hero Section */}
      <section id="topo" className="relative z-10">
        <div className="max-w-6xl mx-auto px-6 pt-20 md:pt-28 pb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08 }}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-md mb-8"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-300" />
            <span className="text-[11px] uppercase tracking-[0.18em] text-white/70">
              Para pequenos empreendedores
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-hero font-semibold text-balance text-white max-w-4xl mx-auto"
          >
            O controle financeiro do seu negócio,
            <br />
            <span className="italic bg-gradient-to-r from-teal-300 via-teal-400 to-purple-300 bg-clip-text text-transparent">
              na palma da sua mão.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="mt-8 text-body-pro text-white/60 max-w-xl mx-auto font-light leading-relaxed"
          >
            Registre vendas, despesas e Pix em segundos. Saiba quanto está lucrando
            todos os dias — direto do seu celular, mesmo sem internet.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.42 }}
            className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-teal-300 text-black font-semibold text-sm tracking-[0.03em] transition-all hover:-translate-y-0.5 hover:bg-teal-200 hover:shadow-[0_8px_24px_hsla(172,80%,50%,0.35)] min-h-[48px] whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Falar no WhatsApp</span>
            </a>

            <a
              href={APP_CTA_URL}
              className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-transparent border border-white/15 text-white font-medium text-sm tracking-[0.03em] hover:border-teal-300/40 hover:text-teal-300 hover:bg-white/[0.03] hover:-translate-y-0.5 transition-all min-h-[48px] whitespace-nowrap"
            >
              <span>Começar grátis</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.55 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/55"
          >
            <span className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-teal-300" strokeWidth={2} /> 7 dias grátis
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-teal-300" strokeWidth={2} /> Sem cartão de crédito
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-teal-300" strokeWidth={2} /> Funciona offline
            </span>
            <span className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-teal-300" strokeWidth={2} /> Cancele quando quiser
            </span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.65 }}
            className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs text-white/50"
          >
            <div className="flex items-center gap-2">
              <div className="flex gap-0.5">
                {[...Array(5)].map((_, idx) => (
                  <Star key={idx} className="w-3.5 h-3.5 fill-teal-300 text-teal-300" />
                ))}
              </div>
              <span className="font-mono-pro text-white/80">4.9</span>
              <span>(2.300+ avaliações)</span>
            </div>
            <span className="w-px h-4 bg-white/10 hidden sm:block" />
            <div className="flex items-center gap-2">
              <Headphones className="w-3.5 h-3.5 text-teal-300" />
              <span>Suporte Seg–Sáb · 8h–20h</span>
            </div>
            <span className="w-px h-4 bg-white/10 hidden sm:block" />
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-300" />
              <span>Dados criptografados</span>
            </div>
          </motion.div>
        </div>

        <div className="relative max-w-6xl mx-auto px-6 pb-24 sm:pb-32 mt-8">
          <div className="relative">
            <LaptopMockup />
            <FloatingPhoneMockup />
          </div>
        </div>
      </section>

      {/* Section 2: Features */}
      <section id="recursos" className="relative z-10 border-t border-white/5">
        <div className="max-w-6xl mx-auto px-6 py-24 md:py-32">
          <RevealBlock className="max-w-2xl mb-16">
            <p className="text-[11px] uppercase tracking-[0.18em] text-teal-300 mb-4">
              Recursos
            </p>
            <h2 className="font-display text-h1 font-semibold text-white">
              Tudo que você precisa,
              <br />
              <span className="italic text-white/40">nada que atrapalhe.</span>
            </h2>
          </RevealBlock>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <RevealBlock key={feat.title} delay={idx * 0.06}>
                  <motion.div
                    whileHover={{ y: -6, scale: 1.01 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    className="group relative h-full rounded-2xl p-8 bg-white/[0.03] border border-white/10 backdrop-blur-md overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.3),0_8px_24px_rgba(0,0,0,0.2)] hover:shadow-[0_2px_6px_rgba(0,0,0,0.3),0_16px_40px_rgba(0,0,0,0.3),0_0_40px_hsla(172,80%,50%,0.08)] hover:border-teal-300/30 transition-all duration-300"
                  >
                    <div className="absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-teal-400 to-transparent opacity-0 group-hover:opacity-70 transition-opacity duration-300" />
                    <div
                      className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                      style={{
                        background:
                          'radial-gradient(400px circle at 50% 0%, hsla(172, 80%, 50%, 0.08), transparent 60%)',
                      }}
                    />
                    <div className="relative">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-teal-400/20 to-teal-600/10 border border-teal-400/20 flex items-center justify-center mb-6">
                        <Icon className="w-5 h-5 text-teal-300" strokeWidth={1.6} />
                      </div>
                      <h3 className="font-display text-h3 font-semibold text-white mb-2">
                        {feat.title}
                      </h3>
                      <p className="text-sm text-white/55 leading-relaxed font-light">
                        {feat.desc}
                      </p>
                    </div>
                  </motion.div>
                </RevealBlock>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: Benefits + Proof Card */}
      <section id="beneficios" className="relative z-10 border-t border-white/5">
        <div className="max-w-5xl mx-auto px-6 py-24 md:py-32 grid md:grid-cols-2 gap-16 items-center">
          <RevealBlock>
            <p className="text-[11px] uppercase tracking-[0.18em] text-teal-300 mb-4">
              Por que usar
            </p>
            <h2 className="font-display text-h1 font-semibold text-white">
              Pare de adivinhar.
              <br />
              <span className="italic bg-gradient-to-r from-teal-300 to-purple-300 bg-clip-text text-transparent">
                Saiba quanto lucra.
              </span>
            </h2>
            <p className="mt-6 text-white/55 leading-relaxed font-light">
              Donos de pequenos negócios que usam o Meu Caixa Simples relatam mais
              clareza, menos estresse e decisões melhores logo na primeira semana.
            </p>

            <ul className="mt-8 space-y-4">
              {BENEFITS.map((item, idx) => (
                <motion.li
                  key={item}
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: idx * 0.08 }}
                  className="flex items-start gap-3"
                >
                  <Check
                    className="w-5 h-5 text-teal-300 flex-shrink-0 mt-0.5"
                    strokeWidth={1.8}
                  />
                  <span className="text-white/80 font-light">{item}</span>
                </motion.li>
              ))}
            </ul>

            <div className="mt-10">
              <a
                href={APP_CTA_URL}
                className="group inline-flex items-center gap-2 px-7 py-4 rounded-xl bg-gradient-to-br from-teal-300 to-teal-500 text-black font-semibold text-sm tracking-wide shadow-[0_10px_40px_-10px_hsla(172,80%,50%,0.6)] hover:-translate-y-0.5 transition-transform"
              >
                <span>Quero testar grátis</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </a>
            </div>
          </RevealBlock>

          <ParallaxCard offset={36}>
            <RevealBlock delay={0.1}>
              <div className="relative rounded-2xl p-8 sm:p-10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] border border-white/10 backdrop-blur-xl overflow-hidden">
                <div
                  className="absolute inset-0 opacity-50"
                  style={{
                    background:
                      'radial-gradient(600px circle at 100% 0%, hsla(172, 80%, 50%, 0.15), transparent 60%)',
                  }}
                />
                <div className="relative">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-white/40">
                    Lucro do mês
                  </p>
                  <p className="mt-4 font-mono-pro text-4xl sm:text-5xl md:text-6xl font-medium text-white tracking-tight">
                    R$ 18.430
                  </p>
                  <p className="mt-2 text-sm text-teal-300 font-mono-pro flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" /> +32% vs mês anterior
                  </p>
                  <div className="mt-8 pt-8 border-t border-white/10 space-y-3">
                    <div className="flex justify-between items-baseline">
                      <span className="text-sm text-white/50">Vendas</span>
                      <span className="font-mono-pro text-white">R$ 24.900</span>
                    </div>
                    <div className="flex justify-between items-baseline">
                      <span className="text-sm text-white/50">Despesas</span>
                      <span className="font-mono-pro text-white/60">R$ 6.470</span>
                    </div>
                  </div>
                </div>
              </div>
            </RevealBlock>
          </ParallaxCard>
        </div>
      </section>

      {/* Section 4: How It Works */}
      <section id="como-funciona" className="relative z-10 border-t border-white/5">
        <div className="max-w-5xl mx-auto px-6 py-24 md:py-32">
          <RevealBlock className="mb-16 text-center">
            <p className="text-[11px] uppercase tracking-[0.18em] text-teal-300 mb-4">
              Como funciona
            </p>
            <h2 className="font-display text-h1 font-semibold text-white">
              Comece em{' '}
              <span className="italic bg-gradient-to-r from-teal-300 to-purple-300 bg-clip-text text-transparent">
                3 passos
              </span>
            </h2>
          </RevealBlock>

          <div className="grid md:grid-cols-3 gap-10">
            {STEPS.map((step, idx) => (
              <RevealBlock key={step.n} delay={idx * 0.1}>
                <div className="relative">
                  <p className="font-mono-pro text-teal-300 text-sm mb-4">{step.n}</p>
                  <div className="h-px bg-gradient-to-r from-teal-400/60 via-white/10 to-transparent mb-6" />
                  <h3 className="font-display text-h3 font-semibold text-white mb-3">
                    {step.title}
                  </h3>
                  <p className="text-sm text-white/55 leading-relaxed font-light">
                    {step.desc}
                  </p>
                </div>
              </RevealBlock>
            ))}
          </div>
        </div>
      </section>

      {/* Section 5: Testimonials */}
      <section id="depoimentos" className="relative z-10 border-t border-white/5">
        <div className="max-w-6xl mx-auto px-6 py-24 md:py-32">
          <RevealBlock className="mb-16 text-center">
            <p className="text-[11px] uppercase tracking-[0.18em] text-teal-300 mb-4">
              Depoimentos
            </p>
            <h2 className="font-display text-h1 font-semibold text-white">
              Quem usa,{' '}
              <span className="italic bg-gradient-to-r from-teal-300 to-purple-300 bg-clip-text text-transparent">
                recomenda.
              </span>
            </h2>
          </RevealBlock>

          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((item, idx) => (
              <RevealBlock key={item.name} delay={idx * 0.08}>
                <motion.div
                  whileHover={{ y: -6 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  className="group h-full rounded-2xl p-8 bg-white/[0.03] border border-white/10 backdrop-blur-md relative overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.3),0_8px_24px_rgba(0,0,0,0.2)] hover:shadow-[0_2px_6px_rgba(0,0,0,0.3),0_16px_40px_rgba(0,0,0,0.3),0_0_40px_hsla(172,80%,50%,0.08)] hover:border-teal-300/30 transition-all duration-300"
                >
                  <div className="absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-teal-400 to-transparent opacity-0 group-hover:opacity-60 transition-opacity duration-300" />
                  <div className="flex gap-0.5 mb-6">
                    {[...Array(5)].map((_, sIdx) => (
                      <Star
                        key={sIdx}
                        className="w-4 h-4 fill-teal-300 text-teal-300"
                      />
                    ))}
                  </div>
                  <p className="font-display text-h3 text-white/90 leading-snug">
                    &ldquo;{item.text}&rdquo;
                  </p>
                  <div className="mt-8 pt-6 border-t border-white/10">
                    <p className="font-semibold text-sm text-white">{item.name}</p>
                    <p className="text-xs text-white/40 mt-0.5">{item.role}</p>
                  </div>
                </motion.div>
              </RevealBlock>
            ))}
          </div>
        </div>
      </section>

      {/* Section 6: Final CTA */}
      <section className="relative z-10 border-t border-white/5">
        <div className="max-w-3xl mx-auto px-6 py-24 md:py-32 text-center">
          <RevealBlock>
            <h2 className="font-display text-h1 font-semibold text-white">
              Comece hoje.
              <br />
              <span className="italic bg-gradient-to-r from-teal-300 to-purple-300 bg-clip-text text-transparent">
                Veja resultado amanhã.
              </span>
            </h2>
            <p className="mt-6 text-white/55 font-light">
              <span className="font-mono-pro text-white">7 dias grátis.</span> Sem cartão.
              Cancele quando quiser.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
              <a
                href={APP_CTA_URL}
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-br from-teal-300 to-teal-500 text-black font-semibold text-sm tracking-wide shadow-[0_10px_40px_-10px_hsla(172,80%,50%,0.6)] hover:-translate-y-0.5 transition-transform"
              >
                <span>Criar conta grátis</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </a>

              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-white/5 border border-white/15 backdrop-blur-md text-white font-semibold text-sm tracking-wide hover:bg-white/10 hover:-translate-y-0.5 transition-all"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Falar com suporte</span>
              </a>
            </div>
          </RevealBlock>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/5">
        <div className="max-w-6xl mx-auto px-6 py-12 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-black" />
            </div>
            <span className="font-display font-semibold text-white">
              Meu Caixa Simples
            </span>
          </div>
          <p className="text-xs text-white/40 font-mono-pro">
            © {new Date().getFullYear()} · Todos os direitos reservados
          </p>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="wa-float"
        aria-label="Botão para contato no WhatsApp"
      >
        <svg
          className="wa-icon"
          viewBox="0 0 48 48"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M.33,48.33,3.06,35.62A23.67,23.67,0,0,1,0,24,24.06,24.06,0,0,1,24.12,0h0a23.95,23.95,0,1,1,0,47.89,24.33,24.33,0,0,1-11-2.61ZM13.7,41.08l.67.36a20.3,20.3,0,0,0,9.74,2.49A20,20,0,1,0,4,24a19.78,19.78,0,0,0,2.89,10.3l.41.68L5.52,43Z" />
          <path d="M34.67,31.75C34.22,33,32,34.21,31,34.31S30,35.12,24.5,33s-9-7.77-9.27-8.13S13,21.92,13,19.27a6.08,6.08,0,0,1,1.89-4.5,2,2,0,0,1,1.45-.67c.36,0,.72.05,1,.05s.77-.18,1.22.9,1.54,3.72,1.67,4a1,1,0,0,1,.05.95,3.53,3.53,0,0,1-.54.89c-.28.32-.58.71-.82.95s-.55.56-.24,1.09a16.48,16.48,0,0,0,3,3.73,14.93,14.93,0,0,0,4.37,2.68c.54.26.86.22,1.17-.14s1.36-1.58,1.72-2.12.72-.45,1.22-.26,3.17,1.47,3.71,1.74.9.41,1,.63A4.4,4.4,0,0,1,34.67,31.75Z" />
        </svg>
      </a>
    </div>
  );
};
