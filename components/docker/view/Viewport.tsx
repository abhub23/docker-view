"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { DockerfileModel, Stage } from "@/lib/dockerfile";
import type { SceneTheme } from "@/lib/dockerfile-scene";

const BuildScene = dynamic(() => import("@/components/docker/scene/BuildScene"), {
  ssr: false,
  loading: () => <SceneLoading />,
});

const SPEEDS = [0.5, 1, 2] as const;

function SceneLoading() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <p className="text-xs text-muted-foreground">Loading 3D view…</p>
    </div>
  );
}

export type ViewportProps = {
  model: DockerfileModel;
  stage: Stage;
  current: number;
  total: number;
  theme: SceneTheme;
  isPlaying: boolean;
  speed: number;
  resetSignal: number;
  onSelectStep: (index: number) => void;
  onTogglePlaying: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSpeedChange: (speed: number) => void;
  onResetView: () => void;
};

export function Viewport({
  model,
  stage,
  current,
  total,
  theme,
  isPlaying,
  speed,
  resetSignal,
  onSelectStep,
  onTogglePlaying,
  onPrev,
  onNext,
  onSpeedChange,
  onResetView,
}: ViewportProps) {
  const isFinalStage = stage.index === model.stages.length - 1;
  const atEnd = current >= total - 1;
  const finalReady = isFinalStage && atEnd;
  const stageName = stage.alias ?? (isFinalStage ? "final image" : "build stage");
  const playLabel = isPlaying ? "Pause build" : atEnd ? "Replay build" : "Play build";

  return (
    <section
      aria-label="3D build view"
      className="flex h-[60vh] max-h-[600px] min-h-[440px] w-full min-w-0 flex-col overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm lg:h-[min(70vh,680px)] lg:max-h-none xl:max-h-none xl:min-h-0 xl:flex-1"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border/60 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              finalReady ? "bg-[#008FE2]" : "bg-muted-foreground/40"
            )}
          />
          <span className="shrink-0 font-mono text-[10.5px] font-medium tracking-wider text-muted-foreground uppercase">
            Stage {stage.index + 1} / {model.stages.length}
          </span>
          <span className="truncate text-[12.5px] font-semibold tracking-tight">{stageName}</span>
          <span className="hidden shrink-0 text-muted-foreground/40 sm:inline">·</span>
          <span className="hidden shrink-0 font-mono text-[10.5px] text-muted-foreground sm:inline">
            {stage.base}
          </span>
        </div>
        <span className="shrink-0 font-mono text-[10.5px] font-medium tracking-wider text-muted-foreground uppercase">
          Step {current + 1} / {total}
        </span>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              theme === "dark"
                ? "radial-gradient(115% 90% at 50% 0%, #1c2128 0%, #101216 48%, #08090b 100%)"
                : "radial-gradient(115% 90% at 50% 0%, #ffffff 0%, #f3f4f6 52%, #e7e9ed 100%)",
          }}
        />
        <div className="absolute inset-0">
          <BuildScene
            model={model}
            current={current}
            theme={theme}
            resetSignal={resetSignal}
            onSelectStep={onSelectStep}
          />
        </div>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              theme === "dark"
                ? "radial-gradient(120% 100% at 50% 45%, transparent 52%, rgba(0,0,0,0.4) 100%)"
                : "radial-gradient(125% 100% at 50% 45%, transparent 60%, rgba(15,23,42,0.07) 100%)",
          }}
        />
        <div className="pointer-events-none absolute bottom-3 left-4 hidden items-center gap-1.5 text-[10.5px] text-muted-foreground md:flex">
          <MousePointer2 className="size-3" strokeWidth={1.8} />
          Drag to orbit · Click a layer
        </div>
      </div>

      <div className="shrink-0 border-t border-border/60 px-4 pt-3 pb-3.5">
        <div className="flex gap-3">
          {model.stages.map((stageItem) => {
            const done = stageItem.instructions.filter(
              (instruction) => instruction.index <= current
            ).length;
            const stageActive = stageItem.index === stage.index;
            const stageItemName =
              stageItem.alias ??
              (stageItem.index === model.stages.length - 1 ? "final image" : "build stage");

            return (
              <div
                key={stageItem.index}
                className="min-w-0"
                style={{ flexGrow: stageItem.instructions.length, flexBasis: 0 }}
              >
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <span className="flex min-w-0 items-baseline gap-1.5">
                    <span
                      className={cn(
                        "shrink-0 font-mono text-[9.5px] font-medium tracking-wider uppercase",
                        stageActive ? "text-foreground/70" : "text-muted-foreground"
                      )}
                    >
                      Stage {stageItem.index + 1}
                    </span>
                    <span
                      className={cn(
                        "truncate text-[10.5px] font-medium",
                        stageActive ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {stageItemName}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-muted-foreground">
                    {done}/{stageItem.instructions.length}
                  </span>
                </div>
                <div className="flex gap-1">
                  {stageItem.instructions.map((instruction) => {
                    const index = instruction.index;
                    const isCurrent = index === current;
                    const isDone = index < current;

                    return (
                      <button
                        key={instruction.id}
                        type="button"
                        onClick={() => onSelectStep(index)}
                        data-progress-step={index}
                        title={`Step ${index + 1}: ${instruction.title}`}
                        aria-label={`Go to step ${index + 1}: ${instruction.title}`}
                        aria-current={isCurrent ? "step" : undefined}
                        className={cn(
                          "h-2 min-w-0 flex-1 cursor-pointer rounded-full transition-colors",
                          isCurrent
                            ? "bg-[#008FE2]"
                            : isDone
                              ? "bg-[#008FE2]/45 hover:bg-[#008FE2]/70"
                              : "bg-muted-foreground/20 hover:bg-muted-foreground/35"
                        )}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-2">
            <DeckButton label="Previous step" onClick={onPrev} disabled={current === 0}>
              <ChevronLeft className="size-4" strokeWidth={2} />
            </DeckButton>

            <button
              type="button"
              onClick={onTogglePlaying}
              aria-label={playLabel}
              className="inline-flex h-10 min-w-[108px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#008FE2] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#007fc9]"
            >
              {isPlaying ? (
                <Pause className="size-4 fill-current" />
              ) : atEnd ? (
                <RotateCcw className="size-4" strokeWidth={2.2} />
              ) : (
                <Play className="size-4 fill-current" />
              )}
              {isPlaying ? "Pause" : atEnd ? "Replay" : "Play"}
            </button>

            <DeckButton label="Next step" onClick={onNext} disabled={current === total - 1}>
              <ChevronRight className="size-4" strokeWidth={2} />
            </DeckButton>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Playback speed"
              className="inline-flex items-center rounded-lg border border-border/60 bg-muted/40 p-0.5"
            >
              {SPEEDS.map((value) => {
                const selected = speed === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onSpeedChange(value)}
                    aria-pressed={selected}
                    title={`${value}× speed`}
                    className={cn(
                      "h-8 cursor-pointer rounded-md px-2.5 font-mono text-[11px] font-medium transition-colors",
                      selected
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {value}×
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onResetView}
              title="Reset view"
              aria-label="Reset view"
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border/60 bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Crosshair className="size-3.5" strokeWidth={1.8} />
              <span className="hidden sm:inline">Reset view</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function DeckButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/60 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-card disabled:hover:text-muted-foreground"
    >
      {children}
    </button>
  );
}
