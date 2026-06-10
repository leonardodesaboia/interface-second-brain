"use client";
import { motion } from "framer-motion";
import HudCard from "@/components/ui/HudCard";
import TaskChecklist, { type ChecklistItem } from "./TaskChecklist";
import BlockersAlert, { type BlockerItem } from "./BlockersAlert";

export interface PainelData {
  semana: string;
  foco: string;
  placar: { frente: string; indicador: string; atual: string; alvo: string }[];
  tarefas: ChecklistItem[];
  bloqueios: BlockerItem[];
}

/** Barra de progresso heurística: "0" → 0%, números → razão, texto → indeterminado */
function progressOf(atual: string, alvo: string): number | null {
  const a = parseFloat(atual.replace(",", "."));
  const t = parseFloat(alvo.replace(",", "."));
  if (Number.isFinite(a) && Number.isFinite(t) && t > 0) {
    return Math.min(100, (a / t) * 100);
  }
  return null;
}

export default function ExecutionPanel({
  painel,
  onRefresh,
}: {
  painel: PainelData;
  onRefresh?: () => void;
}) {
  return (
    <div className="space-y-4">
      {/* Foco da semana */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="hud-clip border border-neon bg-[rgba(0,255,65,0.05)] p-5 shadow-[0_0_24px_rgba(0,255,65,0.25)]"
      >
        <p className="text-[10px] uppercase tracking-[0.3em] text-text-dim">
          Foco da semana // {painel.semana}
        </p>
        <p className="mt-2 text-lg font-bold text-neon text-glow">
          {painel.foco || "—"}
        </p>
      </motion.div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Placar */}
        <HudCard title="Placar" delay={0.05}>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-text-dim">
                <th className="pb-2">Frente</th>
                <th className="pb-2">Indicador</th>
                <th className="pb-2 text-right">Atual</th>
                <th className="pb-2 pl-3">Alvo</th>
              </tr>
            </thead>
            <tbody>
              {painel.placar.map((row, i) => {
                const pct = progressOf(row.atual, row.alvo);
                return (
                  <motion.tr
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.06 }}
                    className="border-t border-[rgba(0,255,65,0.1)]"
                  >
                    <td className="py-2 font-bold text-neon">{row.frente}</td>
                    <td className="py-2 text-text-dim">{row.indicador}</td>
                    <td className="py-2 text-right text-neon">{row.atual}</td>
                    <td className="py-2 pl-3">
                      <span className="text-text-dim">{row.alvo}</span>
                      {pct !== null && (
                        <div className="mt-1 h-1 w-full bg-[rgba(0,255,65,0.1)]">
                          <motion.div
                            className="h-full bg-neon shadow-[0_0_6px_rgba(0,255,65,0.8)]"
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.8, delay: 0.3 }}
                          />
                        </div>
                      )}
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </HudCard>

        {/* Tarefas de hoje */}
        <HudCard title="Hoje // tarefas" delay={0.1}>
          {painel.tarefas.length === 0 ? (
            <p className="text-xs text-text-dim">Nenhuma tarefa no painel.</p>
          ) : (
            <TaskChecklist tasks={painel.tarefas} onToggled={onRefresh} />
          )}
        </HudCard>
      </div>

      <BlockersAlert blockers={painel.bloqueios} />
    </div>
  );
}
