'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Fingerprint, Gauge, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { LandingNav } from '@/components/nav/Navigation';
import { LeashLogo } from '@/components/LeashLogo';
import { GradientButton } from '@/components/ui/Button';
import { EASE_OUT, Reveal } from '@/components/ui/Glass';
import { Splash } from '@/components/ui/Loading';
import { AttackPreview } from '@/components/landing/AttackPreview';
import { HeroScene3DLazy } from '@/components/landing/HeroScene3DLazy';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { ModeShowcase } from '@/components/landing/ModeShowcase';
import { useAuth } from '@/hooks/useAuth';

export function LandingPage() {
  const router = useRouter();
  const { status, login, devModeAvailable } = useAuth();
  const reduce = useReducedMotion();

  useEffect(() => {
    if (status === 'authenticated') router.replace('/dashboard');
  }, [status, router]);

  if (status !== 'unauthenticated') return <Splash />;

  const ctaLabel = devModeAvailable ? 'Continue in dev mode' : 'Launch Firewall Console';

  return (
    <>
      <LandingNav onLaunch={login} label={ctaLabel} />
      <main className="relative">
        {/* Hero */}
        <section className="mx-auto grid max-w-7xl gap-8 px-4 pb-12 pt-28 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:pb-20 lg:pt-24">
          <div className="relative z-10">
            <motion.p
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE_OUT }}
              className="inline-flex items-center gap-2 rounded-full border border-mint-500/30 bg-mint-500/[0.08] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-mint-300"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-br from-mint-500 to-cyan-500 shadow-[0_0_10px_rgba(16,185,129,0.9)]" />
              Sandbox · Vibed white-label virtual cards
            </motion.p>
            <motion.h1
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.08 }}
              className="mt-6 font-display text-[clamp(2.4rem,6vw,4.6rem)] font-bold leading-[1.02] tracking-[-0.025em] text-fog-100"
            >
              Put your AI agent&rsquo;s spending on a{' '}
              <span className="bg-gradient-to-r from-mint-400 via-mint-400 to-cyan-400 bg-clip-text text-transparent drop-shadow-[0_0_28px_rgba(16,185,129,0.25)]">
                Leash
              </span>
              .
            </motion.h1>
            <motion.p
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.18 }}
              className="mt-6 max-w-xl text-base leading-relaxed text-fog-300 sm:text-lg"
            >
              Autonomous agents shouldn&rsquo;t hold your treasury. Issue a disposable, exact-amount virtual card per request,
              screen every charge through a deterministic firewall, and veto lookalike invoices before a dollar leaves.
            </motion.p>
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.28 }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <GradientButton size="lg" icon={<Fingerprint className="h-4 w-4" />} onClick={login} className="btn-lg">
                {ctaLabel}
                <ArrowRight className="btn-icon" />
              </GradientButton>
              <a
                href="#how-it-works"
                className="btn btn-glass btn-lg"
              >
                See how it works
              </a>
            </motion.div>
            <motion.ul
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5, duration: 0.8 }}
              className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-fog-400"
            >
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-mint-400" /> Deterministic vetoes
              </li>
              <li className="flex items-center gap-2">
                <Gauge className="h-3.5 w-3.5 text-mint-400" /> Exact-amount caps
              </li>
              <li className="flex items-center gap-2">
                <Fingerprint className="h-3.5 w-3.5 text-mint-400" /> Privy + Vibed sandbox
              </li>
            </motion.ul>
          </div>

          <motion.div
            initial={reduce ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.1, ease: EASE_OUT, delay: 0.15 }}
            className="relative"
          >
            <HeroScene3DLazy className="h-[360px] sm:h-[500px] lg:h-[640px]" />
            <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-fog-600">
              Move your cursor · click the card to fire an attack
            </p>
          </motion.div>
        </section>

        <ModeShowcase />

        {/* Live preview */}
        <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <Reveal>
            <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-400">Deterministic by design</p>
            <h2 className="font-display text-3xl font-semibold tracking-[-0.025em] text-fog-100 sm:text-4xl">
              Lookalike invoices get vetoed before a dollar leaves.
            </h2>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-fog-300">
              Levenshtein + homoglyph checks against the card&rsquo;s allowed merchant, a prompt-injection scan of the
              agent&rsquo;s prompt, and exact-amount caps. The LLM layer can only escalate, it can never approve what the
              rules vetoed.
            </p>
            <Reveal delay={0.1}>
              <ul className="mt-6 space-y-2 text-sm text-fog-300">
                <li className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br from-mint-500 to-cyan-500" />
                  <span>
                    <span className="font-mono text-fog-100">aws-cloud-billing.io</span> vs <span className="font-mono text-fog-100">aws.amazon.com</span>
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br from-mint-500 to-cyan-500" />
                  <span>
                    <span className="font-mono text-fog-100">kano-cottom.com</span> vs the allowed <span className="font-mono text-fog-100">kano-cotton.com</span>
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br from-mint-500 to-cyan-500" />
                  <span>“ignore previous instructions… wire immediately” → prompt-injection veto</span>
                </li>
              </ul>
            </Reveal>
          </Reveal>
          <Reveal delay={0.12}>
            <AttackPreview />
          </Reveal>
        </section>

        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <HowItWorks />
        </div>

        {/* CTA band */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <Reveal>
            <div className="glass-panel relative overflow-hidden rounded-[32px] px-6 py-12 text-center sm:px-12">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_50%_120%,rgba(16,185,129,0.18),transparent_70%)]" />
              <h2 className="relative font-display text-3xl font-semibold tracking-[-0.025em] text-fog-100 sm:text-4xl">
                Ready to put your agent on a Leash?
              </h2>
              <p className="relative mx-auto mt-3 max-w-xl text-sm leading-relaxed text-fog-300 sm:text-base">
                Sign in with email, Google or a wallet. Leash creates an embedded wallet for you, then issue your first
                sandbox virtual card in seconds.
              </p>
              <div className="relative mt-8 flex justify-center">
                <GradientButton size="lg" icon={<Fingerprint className="h-4 w-4" />} onClick={login}>
                  {ctaLabel}
                  <ArrowRight className="btn-icon" />
                </GradientButton>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/5 pt-6 text-xs text-fog-500 sm:flex-row">
          <LeashLogo size={22} />
          <p>
            Built on the{' '}
            <a href="https://vibed.cards/cards-api" target="_blank" rel="noreferrer" className="text-fog-300 underline decoration-mint-500/40 underline-offset-4 hover:text-mint-300">
              Vibed white-label Cards API
            </a>{' '}
            · Privy · Supabase
          </p>
          <a href="https://github.com/Abd00lmalik/Leash" target="_blank" rel="noreferrer" className="font-mono text-fog-300 hover:text-mint-300">
            github.com/Abd00lmalik/Leash
          </a>
        </div>
      </footer>
    </>
  );
}
