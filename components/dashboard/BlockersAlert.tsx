"use client";
import HudCard from "@/components/ui/HudCard";

export interface BlockerItem {
  bloqueio: string;
  frente: string;
  proximaAcao: string;
}

export default function BlockersAlert({ blockers }: { blockers: BlockerItem[] }) {
  if (blockers.length === 0) return null;
  return (
    <HudCard title={`⚠ Bloqueios ativos [${blockers.length}]`} accent="alert" delay={0.2}>
      <ul className="space-y-3 text-sm">
        {blockers.map((b, i) => (
          <li key={i} className="border-l-2 border-alert pl-3">
            <p className="font-bold text-alert">{b.bloqueio}</p>
            <p className="text-xs text-text-dim">
              {b.frente} → <span className="text-warn">{b.proximaAcao}</span>
            </p>
          </li>
        ))}
      </ul>
    </HudCard>
  );
}
