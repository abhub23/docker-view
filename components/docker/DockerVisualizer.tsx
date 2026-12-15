"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Container,
  Crosshair,
  FileCode2,
  Info,
  Pause,
  Play,
  Timer,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  type DockerfileModel,
  type Instruction,
  type Stage,
  type Warning,
  analyzeDockerfile,
  DOCKER_DRAFT_KEY,
  EXAMPLE_DOCKERFILE,
  formatSize,
} from "@/lib/dockerfile";
import type { SceneTheme } from "@/lib/dockerfile-scene";

const BuildScene = dynamic(() => import("@/components/docker/scene/BuildScene"), {
  ssr: false,
  loading: () => <SceneLoading />,
});

const PLAYBACK_MS = 1500;

type PlaybackMode = "play" | "step";

export function DockerVisualizer() {
  const [source, setSource] = useState<string | null>(null);
  const [model, setModel] = useState<DockerfileModel | null>(null);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState<PlaybackMode>("play");
  const [speed, setSpeed] = useState(1);
  const [theme, setTheme] = useState<SceneTheme>("dark");
  const [resetSignal, setResetSignal] = useState(0);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(DOCKER_DRAFT_KEY);
      const demo = new URLSearchParams(window.location.search).get("demo") !== null;
      const sourceText = stored?.trim() ? stored : demo ? EXAMPLE_DOCKERFILE : "";
      /* eslint-disable react-hooks/set-state-in-effect -- storage is only readable after mount */
      setSource(sourceText);
      if (sourceText.trim()) {
        setModel(analyzeDockerfile(sourceText));
        setCurrent(0);
      }
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      setSource("");
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setTheme(root.classList.contains("dark") ? "dark" : "light");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const total = model?.instructions.length ?? 0;
  const isPlaying = playing && current < total - 1;

  useEffect(() => {
    if (!playing || total === 0 || current >= total - 1) return;

    const timer = setTimeout(
      () => setCurrent((step) => Math.min(step + 1, total - 1)),
      PLAYBACK_MS / speed
    );
    return () => clearTimeout(timer);
  }, [playing, current, total, speed]);

  const selectStep = useCallback((index: number) => {
    setMode("step");
    setPlaying(false);
    setCurrent(index);
  }, []);

  const goPrev = useCallback(() => {
    setMode("step");
    setPlaying(false);
    setCurrent((index) => Math.max(0, index - 1));
  }, []);

  const goNext = useCallback(() => {
    setMode("step");
    setPlaying(false);
    setCurrent((index) => Math.min(Math.max(0, total - 1), index + 1));
  }, [total]);

  const togglePlaying = useCallback(() => {
    if (isPlaying) {
      setPlaying(false);
      return;
    }
    setMode("play");
    if (total > 0 && current >= total - 1) setCurrent(0);
    setPlaying(true);
  }, [isPlaying, current, total]);

  const selectMode = useCallback((next: PlaybackMode) => {
    setMode(next);
    if (next === "step") setPlaying(false);
  }, []);

  const cycleSpeed = useCallback(() => {
    setSpeed((value) => (value === 1 ? 2 : value === 2 ? 0.5 : 1));
  }, []);

  useEffect(() => {
    if (!model || !source?.trim()) return;
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === " " || event.code === "Space") {
        if (target?.closest("button, a")) return;
        event.preventDefault();
        togglePlaying();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [model, source, goPrev, goNext, togglePlaying]);

  if (source === null) {
    return (
      <div>
        <BuildIntro />
        <div className="border-border/60 bg-card mt-6 flex min-h-[420px] items-center justify-center rounded-2xl border">
          <p className="text-muted-foreground/60 text-[12.5px]">Loading…</p>
        </div>
      </div>
    );
  }

  if (!model || model.empty || !source.trim()) {
    return (
      <div>
        <BuildIntro />
        <div className="border-border/60 bg-card mx-auto mt-10 max-w-lg rounded-2xl border px-6 py-12 text-center">
          <span className="border-border/70 bg-muted/30 mx-auto flex size-11 items-center justify-center rounded-xl border">
            <FileCode2 className="text-muted-foreground size-5" strokeWidth={1.75} />
          </span>
          <h2 className="mt-4 text-[17px] font-semibold">No Dockerfile to build</h2>
          <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed">
            Head back to the editor, paste a Dockerfile and press enter. Everything is parsed locally
            in this tab.
          </p>
          <Link
            href="/"
            className="bg-foreground text-background hover:bg-foreground/85 mt-5 inline-flex h-9 items-center gap-2 rounded-lg px-4 text-[12.5px] font-semibold transition-colors"
          >
            Open the editor
            <ChevronRight className="size-3.5" strokeWidth={2} />
          </Link>
          <p className="text-muted-foreground/50 mt-3 font-mono text-[10.5px]">
            or{" "}
            <Link href="/view?demo=1" className="text-foreground underline underline-offset-2">
              see an example build
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const step = model.instructions[current] ?? model.instructions[0];
  const activeStageIndex = step?.stage ?? 0;
  const activeStage = model.stages[activeStageIndex] ?? model.stages[0];

  const jumpToStage = (stage: Stage) => {
    setPlaying(false);
    setCurrent(stage.instructions[0]?.index ?? 0);
  };

  return (
    <div>
      <BuildIntro model={model} />

      <div className="border-border/60 bg-muted/20 relative isolate mt-4 h-[60vh] max-h-[600px] min-h-[420px] overflow-hidden rounded-2xl border lg:h-[68vh] lg:max-h-[780px] lg:min-h-[520px]">
        <div className="absolute inset-0">
          {step && (
            <BuildScene
              model={model}
              current={current}
              theme={theme}
              resetSignal={resetSignal}
              onSelectStep={selectStep}
            />
          )}
        </div>
        {step && activeStage && (
          <ViewportHud
            step={step}
            stage={activeStage}
            stageCount={model.stages.length}
            current={current}
            total={total}
            isPlaying={isPlaying}
            mode={mode}
            speed={speed}
            onSelectStep={selectStep}
            onSelectMode={selectMode}
            onTogglePlaying={togglePlaying}
            onPrev={goPrev}
            onNext={goNext}
            onCycleSpeed={cycleSpeed}
            onResetView={() => setResetSignal((value) => value + 1)}
          />
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {step && (
          <NowCard
            step={step}
            current={current}
            total={total}
            stage={activeStage}
          />
        )}

        <StepList
          model={model}
          current={current}
          activeStageIndex={activeStageIndex}
          onSelectStep={selectStep}
          onSelectStage={jumpToStage}
        />
      </div>

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-medium">Once the build finishes</h2>
          <p className="text-muted-foreground/50 text-[11.5px]">
            A quick look at the container this Dockerfile produces.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <RuntimeCard model={model} />
          <WarningsCard warnings={model.warnings} />
        </div>
      </section>
    </div>
  );
}

function SceneLoading() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <p className="text-muted-foreground/60 text-[12.5px]">Loading…</p>
    </div>
  );
}

function BuildIntro({ model }: { model?: DockerfileModel }) {
  return (
    <div className="border-border/60 flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          See what every line of your Dockerfile builds.
        </h1>
        <p className="text-muted-foreground mt-1.5 max-w-2xl text-[13.5px] leading-relaxed">
          Press play, or pick any step. Each line either adds a layer to your container or changes a
          setting. No Docker knowledge needed.
        </p>
      </div>
      {model && (
        <dl className="text-muted-foreground/60 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10.5px]">
          <div className="flex items-baseline gap-1.5">
            <dt>Stages</dt>
            <dd className="text-foreground/80 font-medium">{model.stats.stages}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt>Steps</dt>
            <dd className="text-foreground/80 font-medium">{model.stats.instructions}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt>Approx. size</dt>
            <dd className="text-foreground/80 font-medium">{formatSize(model.stats.sizeMb)}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}

function ViewportHud({
  step,
  stage,
  stageCount,
  current,
  total,
  isPlaying,
  mode,
  speed,
  onSelectStep,
  onSelectMode,
  onTogglePlaying,
  onPrev,
  onNext,
  onCycleSpeed,
  onResetView,
}: {
  step: Instruction;
  stage: Stage;
  stageCount: number;
  current: number;
  total: number;
  isPlaying: boolean;
  mode: PlaybackMode;
  speed: number;
  onSelectStep: (index: number) => void;
  onSelectMode: (mode: PlaybackMode) => void;
  onTogglePlaying: () => void;
  onPrev: () => void;
  onNext: () => void;
  onCycleSpeed: () => void;
  onResetView: () => void;
}) {
  const percent = total > 1 ? (current / (total - 1)) * 100 : 100;
  const isFinalStage = stage.index === stageCount - 1;
  const finalReady = isFinalStage && current >= total - 1;
  const stageName = stage.alias ?? (isFinalStage ? "final image" : "build stage");

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
        <div className="border-border/70 bg-background/85 pointer-events-auto flex min-w-0 max-w-full flex-col gap-1 rounded-xl border px-3 py-2 shadow-sm backdrop-blur-sm sm:max-w-[70%]">
          <span className="text-muted-foreground/70 flex items-center gap-1.5 font-mono text-[9.5px] tracking-[0.1em] uppercase">
            <span
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                finalReady ? "bg-[#008FE2]" : "bg-muted-foreground/40"
              )}
            />
            <span className="truncate">
              Stage {stage.index + 1} of {stageCount} · {stageName}
            </span>
          </span>
          <p className="text-[11.5px] leading-snug font-medium line-clamp-2">
            <span className="text-muted-foreground/70 mr-1.5 font-mono text-[10px] font-normal tabular-nums">
              Step {current + 1} of {total}
            </span>
            <span className="text-muted-foreground/40 mr-1.5">·</span>
            <span className="text-foreground/85">{step.title}</span>
          </p>
        </div>

        <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          {mode === "play" ? (
            <HudButton
              label={isPlaying ? "Pause build" : "Play build"}
              onClick={onTogglePlaying}
              active
            >
              {isPlaying ? (
                <Pause className="size-3.5 fill-current" />
              ) : (
                <Play className="size-3.5 fill-current" />
              )}
            </HudButton>
          ) : (
            <>
              <HudButton label="Previous step" onClick={onPrev} disabled={current === 0} wide>
                <ChevronLeft className="size-3.5" strokeWidth={2} />
                <span className="text-[10.5px] font-medium">Prev</span>
              </HudButton>
              <HudButton label="Next step" onClick={onNext} disabled={current === total - 1} wide>
                <span className="text-[10.5px] font-medium">Next</span>
                <ChevronRight className="size-3.5" strokeWidth={2} />
              </HudButton>
            </>
          )}

          <PlaybackModeMenu mode={mode} onSelectMode={onSelectMode} />

          <button
            type="button"
            onClick={onResetView}
            aria-label="Reset view"
            title="Reset view"
            className="border-border/70 bg-background/85 text-muted-foreground hover:text-foreground pointer-events-auto inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-[10.5px] font-medium shadow-sm backdrop-blur-sm transition-colors sm:px-2.5"
          >
            <Crosshair className="size-3.5" strokeWidth={1.8} />
            <span className="hidden sm:inline">Reset view</span>
          </button>

          <button
            type="button"
            onClick={onCycleSpeed}
            aria-label="Playback speed"
            title="Playback speed"
            className="border-border/70 bg-background/85 text-muted-foreground hover:text-foreground pointer-events-auto inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-[10.5px] font-medium shadow-sm backdrop-blur-sm transition-colors sm:px-2.5"
          >
            <Timer className="size-3.5" strokeWidth={1.9} />
            <span className="font-mono text-[10px]">{speed}×</span>
          </button>
        </div>
      </div>

      <div className="pointer-events-auto mx-4 mb-3 sm:mx-6 sm:mb-4">
        <input
          type="range"
          min={0}
          max={Math.max(0, total - 1)}
          step={1}
          value={current}
          aria-label="Build step"
          onChange={(event) => onSelectStep(Number(event.target.value))}
          className="build-scrubber block w-full min-w-0"
          style={{ "--progress": `${percent}%` } as CSSProperties}
        />
      </div>
    </div>
  );
}

function HudButton({
  children,
  label,
  onClick,
  disabled,
  active,
  wide,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      disabled={disabled}
      className={cn(
        "pointer-events-auto inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border shadow-sm backdrop-blur-sm transition-colors disabled:cursor-not-allowed disabled:opacity-35",
        wide ? "px-2" : "size-8",
        active
          ? "border-[#008FE2] bg-[#008FE2] text-white hover:bg-[#007fc9]"
          : "border-border/70 bg-background/85 text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function PlaybackModeMenu({
  mode,
  onSelectMode,
}: {
  mode: PlaybackMode;
  onSelectMode: (mode: PlaybackMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const options: { value: PlaybackMode; label: string; hint: string }[] = [
    { value: "play", label: "Play", hint: "Plays the build" },
    { value: "step", label: "Step", hint: "Use prev / next" },
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Playback mode: ${mode === "play" ? "Play" : "Step"}`}
        title="Change playback mode"
        className="border-border/70 bg-background/85 text-muted-foreground hover:text-foreground inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[10.5px] font-medium shadow-sm backdrop-blur-sm transition-colors"
      >
        <span>{mode === "play" ? "Play" : "Step"}</span>
        <ChevronDown
          className={cn("size-3.5 transition-transform", open && "rotate-180")}
          strokeWidth={1.8}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Playback mode"
          className="border-border/70 bg-background absolute top-full right-0 z-20 mt-1.5 w-44 rounded-lg border p-1 shadow-md"
        >
          {options.map((option) => {
            const selected = option.value === mode;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  onSelectMode(option.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
                  selected ? "bg-muted/60" : "hover:bg-muted/40"
                )}
              >
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-medium">{option.label}</span>
                  <span className="text-muted-foreground/60 block text-[10px]">
                    {option.hint}
                  </span>
                </span>
                <span className="flex size-3.5 shrink-0 items-center justify-center">
                  {selected && <Check className="size-3" strokeWidth={2.5} />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StepList({
  model,
  current,
  activeStageIndex,
  onSelectStep,
  onSelectStage,
}: {
  model: DockerfileModel;
  current: number;
  activeStageIndex: number;
  onSelectStep: (index: number) => void;
  onSelectStage: (stage: Stage) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const active = activeRef.current;
    if (!list || !active) return;
    const top = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2;
    list.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, [current]);

  const activeStage = model.stages[activeStageIndex];
  const stageTitle =
    activeStage?.alias ?? (activeStageIndex === model.stages.length - 1 ? "final image" : "build stage");

  return (
    <div className="border-border/60 bg-card flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border shadow-sm">
      <div className="border-border/60 flex items-center justify-between border-b px-4 py-3">
        <p className="text-[13px] font-medium">Build steps</p>
        <span className="text-muted-foreground/45 font-mono text-[10.5px]">
          {model.instructions.length}
        </span>
      </div>

      <div ref={listRef} className="build-scroll relative max-h-[280px] min-h-0 flex-1 overflow-y-auto">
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
                  "bg-muted/25 hover:bg-muted/40 flex w-full cursor-pointer items-center justify-between gap-2 border-y px-4 py-2 text-left transition-colors",
                  stageActive && "bg-muted/45"
                )}
              >
                <span
                  className={cn(
                    "truncate text-[11px] font-medium",
                    stageActive ? "text-foreground/85" : "text-muted-foreground/70"
                  )}
                >
                  Stage {stage.index + 1}
                  <span className="text-muted-foreground/50"> · {stageName}</span>
                </span>
                <span className="text-muted-foreground/40 hidden shrink-0 truncate font-mono text-[9.5px] sm:block">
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
                    aria-current={active ? "step" : undefined}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 border-l-2 px-4 py-2.5 text-left transition-colors",
                      active
                        ? "border-[#008FE2] bg-[#008FE2]/[0.055]"
                        : "hover:bg-muted/30 border-transparent"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full border font-mono text-[9px] transition-colors",
                        active
                          ? "border-[#008FE2]/45 bg-[#008FE2]/10 text-[#008FE2]"
                          : done
                            ? "border-border bg-muted/40 text-muted-foreground"
                            : "border-border/60 bg-muted/20 text-muted-foreground/45"
                      )}
                    >
                      {done ? <Check className="size-3" strokeWidth={2.5} /> : instruction.index + 1}
                    </span>

                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-[12px] leading-snug",
                        active
                          ? "text-foreground font-medium"
                          : done
                            ? "text-foreground/65"
                            : "text-foreground/55"
                      )}
                    >
                      {instruction.title}
                    </span>

                    {instruction.layer && (
                      <span className="text-muted-foreground/40 shrink-0 font-mono text-[9.5px]">
                        +{formatSize(instruction.sizeMb)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="border-border/60 bg-muted/10 text-muted-foreground/45 flex items-center justify-between gap-2 border-t px-4 py-2 font-mono text-[10px]">
        <span className="truncate">{stageTitle}</span>
        <span className="truncate">{activeStage?.base}</span>
      </div>
    </div>
  );
}

function NowCard({
  step,
  current,
  total,
  stage,
}: {
  step: Instruction;
  current: number;
  total: number;
  stage: Stage;
}) {
  const change = step.layer
    ? {
        label: "What changes",
        value: `A new layer is added · +${formatSize(step.sizeMb)}`,
      }
    : step.keyword === "FROM"
      ? {
          label: "What changes",
          value: `The starting point is ${stage.base || "an empty image"} · ${formatSize(step.sizeMb)}`,
        }
      : {
          label: "What changes",
          value: "A container setting is saved · no new layer",
        };

  return (
    <div className="border-border/60 bg-card flex min-w-0 shrink-0 flex-col overflow-hidden rounded-xl border shadow-sm">
      <div className="border-border/60 flex items-center justify-between border-b px-4 py-3">
        <p className="text-[13px] font-medium">What&apos;s happening</p>
        <span className="text-muted-foreground/45 font-mono text-[10.5px]">
          {current + 1} / {total}
        </span>
      </div>

      <div className="p-4">
        <div className="flex items-center gap-2">
          <span className="border-border/70 bg-muted/40 text-muted-foreground rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-medium tracking-wide">
            {step.keyword}
          </span>
          <span className="text-muted-foreground/50 font-mono text-[10px]">line {step.line}</span>
        </div>

        <h2 className="mt-2.5 text-[17px] leading-snug font-semibold tracking-tight">
          {step.title}
        </h2>

        <p className="text-muted-foreground mt-2 text-[13px] leading-relaxed">{step.detail}</p>

        <div className="border-border/50 bg-muted/25 mt-4 rounded-lg border px-3 py-2.5">
          <p className="text-muted-foreground/50 font-mono text-[9px] tracking-[0.09em] uppercase">
            {change.label}
          </p>
          <p className="text-foreground/80 mt-1 text-[12px] leading-snug">{change.value}</p>
        </div>

        <div className="mt-4">
          <p className="text-muted-foreground/45 font-mono text-[9.5px] tracking-wide">
            Dockerfile · line {step.line}
          </p>
          <pre className="border-border/50 bg-muted/25 mt-1.5 overflow-x-auto rounded-lg border px-3 py-2.5 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-foreground/75">
            {step.raw}
          </pre>
        </div>

        <p className="text-muted-foreground/45 mt-3 text-[11px] leading-relaxed">
          Tip: drag the 3D view to look around, or click a layer to jump to that step.
        </p>
      </div>
    </div>
  );
}

function RuntimeCard({ model }: { model: DockerfileModel }) {
  const { runtime } = model;
  const command = [runtime.entrypoint, runtime.cmd].filter(Boolean).join(" ");
  const isRoot = runtime.user === "root" || runtime.user === "0";

  const rows: { label: string; value: string }[] = [
    { label: "Base image", value: model.stats.base },
    {
      label: "Runs as",
      value: isRoot ? `${runtime.user} (root)` : runtime.user,
    },
    {
      label: "Opens ports",
      value: runtime.exposed.length > 0 ? runtime.exposed.join(", ") : "none",
    },
    { label: "Working folder", value: runtime.workdir },
  ];

  return (
    <div className="border-border/60 bg-card min-w-0 overflow-hidden rounded-xl border shadow-sm">
      <div className="border-border/60 flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Container className="text-muted-foreground/45 size-3.5" strokeWidth={1.9} />
          <p className="text-[13px] font-medium">Final container</p>
        </div>
        <span className="text-muted-foreground/45 font-mono text-[10px]">summary</span>
      </div>

      <div className="p-4">
        <dl className="border-border/50 divide-border/40 divide-y rounded-lg border">
          {rows.map((row) => (
            <div key={row.label} className="flex items-start justify-between gap-4 px-3 py-2">
              <dt className="text-muted-foreground/55 text-[11.5px]">{row.label}</dt>
              <dd className="text-foreground/80 min-w-0 truncate text-right font-mono text-[11.5px]">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="text-muted-foreground/55 mt-3.5 text-[11px]">When the container starts, it runs</p>
        <div className="border-border/60 bg-muted/25 mt-1.5 flex items-start gap-2 rounded-lg border px-3 py-2.5">
          <span className="text-muted-foreground/50 leading-5 select-none font-mono text-[10.5px]">$</span>
          <code className="text-foreground/80 min-w-0 flex-1 font-mono text-[10.5px] leading-5 break-all">
            {command || "no command defined"}
          </code>
        </div>
      </div>
    </div>
  );
}

function WarningsCard({ warnings }: { warnings: Warning[] }) {
  return (
    <div className="border-border/60 bg-card min-w-0 overflow-hidden rounded-xl border shadow-sm">
      <div className="border-border/60 flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="text-muted-foreground/45 size-3.5" strokeWidth={1.9} />
          <p className="text-[13px] font-medium">Build review</p>
        </div>
        <span className="text-muted-foreground/45 font-mono text-[10px]">
          {warnings.length} note{warnings.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="p-2.5">
        {warnings.length === 0 ? (
          <div className="border-border/60 bg-muted/20 flex items-start gap-2.5 rounded-lg border px-3 py-3">
            <Check className="text-muted-foreground mt-0.5 size-3.5 shrink-0" strokeWidth={2.2} />
            <div>
              <p className="text-[12.5px] font-medium">Nothing obvious to fix</p>
              <p className="text-muted-foreground/60 mt-1 text-[11.5px] leading-relaxed">
                Pinned base image, non-root user, a start command and clean layers. Nice.
              </p>
            </div>
          </div>
        ) : (
          <ul className="space-y-1">
            {warnings.map((warning) => {
              const warn = warning.level === "warn";
              return (
                <li
                  key={`${warning.title}-${warning.detail}`}
                  className="flex items-start gap-2.5 px-1.5 py-2"
                >
                  <span className="border-border/70 bg-muted/30 text-muted-foreground mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border">
                    {warn ? (
                      <AlertTriangle className="size-3" strokeWidth={2} />
                    ) : (
                      <Info className="size-3" strokeWidth={2} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] leading-snug font-medium">{warning.title}</p>
                    <p className="text-muted-foreground/60 mt-1 text-[11px] leading-relaxed">
                      {warning.detail}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
