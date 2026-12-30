'use client';

/** 60% primary canvas: deep obsidian radial gradient with drifting mint/cyan mesh glow blobs. */
export function AmbientBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,#141926_0%,#090C12_55%,#05070B_100%)]" />
      <div className="ambient-grid" />
      <div className="blob blob-cyan" />
      <div className="blob blob-mint" />
      <div className="blob blob-indigo" />
      <div className="noise" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-obsidian-950 to-transparent" />
    </div>
  );
}
