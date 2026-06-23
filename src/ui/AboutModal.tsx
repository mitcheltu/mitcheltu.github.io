'use client';
import { about } from '@/data/site';

export function AboutModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="About"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-zinc-900 p-6 text-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={about.photo} alt="" className="h-20 w-20 rounded-full bg-white/10 object-cover" />
          <div>
            <h2 className="text-xl font-semibold">{about.name}</h2>
            <p className="text-sm text-white/60">{about.tagline}</p>
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-white/80">{about.bio}</p>
        <button
          onClick={onClose}
          className="mt-6 rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/20"
        >
          Close
        </button>
      </div>
    </div>
  );
}
