"use client";

import dynamic from "next/dynamic";
import { useRef, useState, type ReactNode } from "react";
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
import { formatSize, type DockerfileModel, type Stage } from "@/lib/dockerfile";
import { keywordColor, type SceneHover, type SceneTheme } from "@/lib/dockerfile-scene";

const BuildScene = dynamic(() => import("@/components/docker/scene/BuildScene"), {
  ssr: false,
  loading: () => <SceneLoading />,
});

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
  onCycleSpeed: () => void;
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
  onCycleSpeed,
  onResetView,
}: ViewportProps) {
  const isFinalStage = stage.index === model.stages.length - 1;
  const atEnd = current >= total - 1;
  const finalReady = isFinalStage && atEnd;
  const stageName = stage.alias ?? (isFinalStage ? "final image" : "build stage");
  const playLabel = isPlaying ? "Pause build" : atEnd ? "Replay build" : "Play build";
  const [hover, setHover] = useState<SceneHover | null>(null);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  return (
    <section
      aria-label="3D build view"
      className="relative isolate h-[52vh] max-h-[560px] min-h-[360px] w-full min-w-0 overflow-hidden rounded-xl border border-border/60 bg-muted/20 shadow-sm lg:h-[min(64vh,640px)] lg:max-h-none xl:max-h-none xl:min-h-0 xl:flex-1"
    >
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
          onHover={setHover}
          labelRefs={labelRefs}
          tooltipRef={tooltipRef}
          tooltipAnchor={hover?.anchor ?? null}
        />
      </div>
      <div
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(120% 100% at 50% 45%, transparent 52%, rgba(0,0,0,0.4) 100%)"
              : "radial-gradient(125% 100% at 50% 45%, transparent 60%, rgba(15,23,42,0.07) 100%)",
        }}
      />

      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {model.stages.map((stageItem, index) => {
          const stageItemName =
            stageItem.alias ??
            (index === model.stages.length - 1 ? "final image" : "build stage");
          const stageActive = stageItem.index === stage.index;
          return (
            <div
              key={stageItem.index}
              ref={(el) => {
                labelRefs.current[index] = el;
              }}
              style={{ opacity: 0 }}
              className={cn(
                "absolute top-0 left-0 hidden items-center gap-1.5 rounded-full border px-2.5 py-1 whitespace-nowrap shadow-sm backdrop-blur-md transition-colors sm:flex",
                stageActive
                  ? "border-[#008FE2]/45 bg-background/90 text-foreground"
                  : "border-border/60 bg-background/75 text-muted-foreground"
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  stageActive ? "bg-[#008FE2]" : "bg-muted-foreground/40"
                )}
              />
              <span className="font-mono text-[9.5px] font-medium tracking-wider uppercase">
                Stage {stageItem.index + 1}
              </span>
              <span className="text-[10.5px] font-medium">{stageItemName}</span>
            </div>
          );
        })}

        {hover && (
          <div
            ref={tooltipRef}
            style={{ opacity: 0 }}
            className="border-border/60 bg-background/95 absolute top-0 left-0 flex w-max max-w-[220px] flex-col gap-1 rounded-lg border px-2.5 py-1.5 shadow-lg backdrop-blur-md"
          >
            <div className="flex items-center gap-2">
              <span
                className="font-mono text-[9px] font-semibold tracking-[0.08em]"
                style={{ color: keywordColor(hover.keyword, theme) }}
              >
                {hover.keyword}
              </span>
              {hover.showSize && (
                <span className="text-muted-foreground ml-auto font-mono text-[9px]">
                  +{formatSize(hover.sizeMb)}
                </span>
              )}
            </div>
            <span className="text-foreground text-[11px] leading-snug font-medium">
              {hover.title}
            </span>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute top-3 left-3 z-10 flex max-w-[calc(100%-8rem)] items-center gap-2 rounded-full border border-border/60 bg-background/80 px-3 py-1.5 shadow-sm backdrop-blur-md">
        <span
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            finalReady ? "bg-[#008FE2]" : "bg-muted-foreground/50"
          )}
        />
        <span className="shrink-0 font-mono text-[10px] font-medium tracking-wider text-foreground/80 uppercase">
          Stage {stage.index + 1} / {model.stages.length}
        </span>
        <span className="shrink-0 text-muted-foreground/50">·</span>
        <span className="truncate text-[11px] font-medium">{stageName}</span>
      </div>

      <div className="pointer-events-none absolute top-3 right-3 z-10 rounded-full border border-border/60 bg-background/80 px-3 py-1.5 font-mono text-[10px] font-medium tracking-wider text-foreground/80 uppercase shadow-sm backdrop-blur-md">
        Step {current + 1} / {total}
      </div>

      <div className="pointer-events-none absolute bottom-5 left-4 z-10 hidden items-center gap-1.5 rounded-full border border-border/60 bg-background/75 px-2.5 py-1 text-[10.5px] text-muted-foreground shadow-sm backdrop-blur-md min-[1360px]:flex">
        <MousePointer2 className="size-3" strokeWidth={1.8} />
        Drag to orbit · Click a layer
      </div>

      <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border border-border/60 bg-background/85 p-1.5 shadow-lg backdrop-blur-md">
        <TransportButton label="Previous step" onClick={onPrev} disabled={current === 0}>
          <ChevronLeft className="size-4" strokeWidth={2} />
        </TransportButton>

        <button
          type="button"
          onClick={onTogglePlaying}
          aria-label={playLabel}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#008FE2] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#007fc9]"
        >
          {isPlaying ? (
            <Pause className="size-3.5 fill-current" />
          ) : atEnd ? (
            <RotateCcw className="size-3.5" strokeWidth={2.2} />
          ) : (
            <Play className="size-3.5 fill-current" />
          )}
          {isPlaying ? "Pause" : atEnd ? "Replay" : "Play"}
        </button>

        <TransportButton
          label="Next step"
          onClick={onNext}
          disabled={current === total - 1}
        >
          <ChevronRight className="size-4" strokeWidth={2} />
        </TransportButton>

        <span className="mx-1 h-5 w-px bg-border" />

        <button
          type="button"
          onClick={onCycleSpeed}
          title="Playback speed"
          aria-label={`Playback speed ${speed}x`}
          className="inline-flex h-8 cursor-pointer items-center rounded-full px-2.5 font-mono text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {speed}×
        </button>

        <TransportButton label="Reset view" onClick={onResetView}>
          <Crosshair className="size-3.5" strokeWidth={1.8} />
        </TransportButton>
      </div>

      <div className="absolute inset-x-0 bottom-0 z-10 flex gap-[2px]">
        {model.instructions.map((instruction, index) => (
          <button
            key={instruction.id}
            type="button"
            onClick={() => onSelectStep(index)}
            data-progress-step={index}
            title={`Step ${index + 1}: ${instruction.title}`}
            aria-label={`Go to step ${index + 1}: ${instruction.title}`}
            aria-current={index === current ? "step" : undefined}
            className={cn(
              "h-1.5 flex-1 cursor-pointer transition-colors",
              index < current
                ? "bg-[#008FE2]/60 hover:bg-[#008FE2]"
                : index === current
                  ? "bg-[#008FE2]"
                  : "bg-foreground/15 hover:bg-foreground/30"
            )}
          />
        ))}
      </div>
    </section>
  );
}

function TransportButton({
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
      className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
    >
      {children}
    </button>
  );
}
