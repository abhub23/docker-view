"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatSize, type DockerfileModel, type Stage } from "@/lib/dockerfile";
import { keywordTone } from "./keyword-tone";

export type StepsPanelProps = {
  model: DockerfileModel;
  current: number;
  activeStageIndex: number;
  onSelectStep: (index: number) => void;
  onSelectStage: (stage: Stage) => void;
};

export function StepsPanel({
  model,
  current,
  activeStageIndex,
  onSelectStep,
  onSelectStage,
}: StepsPanelProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const total = model.instructions.length;
  const percent = total > 1 ? (current / (total - 1)) * 100 : 100;

  useEffect(() => {
    const list = listRef.current;
    const active = activeRef.current;
    if (!list || !active) return;
    const top = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2;
    list.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, [current]);

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm lg:sticky lg:top-4 lg:h-[calc(100dvh-5.5rem)] xl:static xl:h-auto xl:min-h-0 xl:flex-1">
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 py-3">
        <h2 className="text-[13px] font-semibold tracking-tight">Build steps</h2>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          {current + 1} / {total}
        </span>
      </div>
      <div className="h-0.5 w-full shrink-0 bg-muted">
        <div
          className="h-full bg-[#008FE2] transition-[width] duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div
        ref={listRef}
        className="build-scroll relative max-h-[420px] min-h-0 flex-1 overflow-y-auto lg:max-h-none"
      >
        {model.stages.map((stage) => {
          const isFinal = stage.index === model.stages.length - 1;
          const stageActive = stage.index === activeStageIndex;
          const stageName = stage.alias ?? (isFinal ? "final image" : "build stage");

          return (
            <div key={stage.index}>
              <button
                type="button"
                onClick={() => onSelectStage(stage)}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 border-b border-border/50 bg-muted px-4 py-2 text-left transition-colors hover:bg-muted/80",
                  stageActive && "shadow-[inset_2px_0_0_#008FE2]"
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      stageActive ? "bg-[#008FE2]" : "bg-muted-foreground/40"
                    )}
                  />
                  <span
                    className={cn(
                      "shrink-0 font-mono text-[10px] font-medium tracking-wider uppercase",
                      stageActive ? "text-foreground/70" : "text-muted-foreground"
                    )}
                  >
                    Stage {stage.index + 1}
                  </span>
                  <span
                    className={cn(
                      "truncate text-[11.5px] font-semibold",
                      stageActive ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {stageName}
                  </span>
                </span>
                <span className="hidden max-w-[110px] shrink-0 truncate font-mono text-[10px] text-muted-foreground sm:block">
                  {stage.base}
                </span>
              </button>

              {stage.instructions.map((instruction) => {
                const active = instruction.index === current;
                const done = instruction.index < current;

                return (
                  <button
                    key={instruction.id}
                    ref={active ? activeRef : undefined}
                    type="button"
                    onClick={() => onSelectStep(instruction.index)}
                    data-step={instruction.index}
                    aria-current={active ? "step" : undefined}
                    className={cn(
                      "flex w-full cursor-pointer items-start gap-2.5 border-l-2 px-3 py-2.5 text-left transition-colors",
                      active
                        ? "border-[#008FE2] bg-[#008FE2]/10"
                        : "border-transparent hover:bg-muted/50"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-medium transition-colors",
                        active
                          ? "bg-[#008FE2] text-white"
                          : done
                            ? "bg-muted text-muted-foreground"
                            : "border border-border text-muted-foreground"
                      )}
                    >
                      {done ? <Check className="size-3" strokeWidth={2.5} /> : instruction.index + 1}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={cn(
                            "truncate text-[12.5px] leading-snug",
                            active
                              ? "font-semibold text-foreground"
                              : done
                                ? "text-foreground/75"
                                : "text-muted-foreground"
                          )}
                        >
                          {instruction.title}
                        </span>
                        {instruction.layer && (
                          <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                            +{formatSize(instruction.sizeMb)}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                        <span
                          className={cn(
                            "rounded px-1 py-px text-[9.5px] font-semibold tracking-wide",
                            keywordTone(instruction.keyword)
                          )}
                        >
                          {instruction.keyword}
                        </span>
                        <span>line {instruction.line}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border/60 px-4 py-2.5 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Kbd>←</Kbd>
          <Kbd>→</Kbd>
          step
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>Space</Kbd>
          play
        </span>
      </div>
    </div>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground">
      {children}
    </kbd>
  );
}
