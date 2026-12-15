"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Container,
  FileCode2,
  Info,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Terminal,
  Timer,
} from "lucide-react";
import {
  type DockerfileModel,
  type Instruction,
  type Stage,
  type Warning,
  analyzeDockerfile,
  DOCKER_DRAFT_KEY,
  estimateBaseSizeMb,
  EXAMPLE_DOCKERFILE,
  formatSize,
} from "@/lib/dockerfile";

export function DockerVisualizer() {
  const [source, setSource] = useState<string | null>(null);
  const [model, setModel] = useState<DockerfileModel | null>(null);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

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

  const total = model?.instructions.length ?? 0;
  const isPlaying = playing && current < total - 1;

  useEffect(() => {
    if (!playing || total === 0 || current >= total - 1) return;

    const timer = setTimeout(
      () => setCurrent((step) => Math.min(step + 1, total - 1)),
      950 / speed
    );
    return () => clearTimeout(timer);
  }, [playing, current, total, speed]);

  if (source === null) {
    return (
      <div>
        <BuildIntro />
        <div className="flex min-h-105 items-center justify-center">
          <Loader2 className="text-muted-foreground/50 size-5 animate-spin" />
        </div>
      </div>
    );
  }

  if (!model || model.empty || !source.trim()) {
    return (
      <div>
        <BuildIntro />
        <div className="border-border/60 bg-card mx-auto mt-10 max-w-lg rounded-2xl border px-6 py-12 text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-xl border border-[#008FE2]/25 bg-[#008FE2]/10">
            <FileCode2 className="size-5 text-[#008FE2]" strokeWidth={1.75} />
          </span>
          <h2 className="mt-4 text-[17px] font-semibold">No Dockerfile to build</h2>
          <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed">
            Head back to the editor, paste a Dockerfile and press enter. Everything is parsed locally
            in this tab.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-[#008FE2] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#007fc9]"
          >
            Open the editor
            <ChevronRight className="size-3.5" strokeWidth={2} />
          </Link>
          <p className="text-muted-foreground/45 mt-3 font-mono text-[10.5px]">
            or{" "}
            <Link href="/view?demo=1" className="text-[#008FE2] hover:underline">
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

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,248px)_minmax(0,1fr)_minmax(0,318px)] xl:items-start">
        <StageRail stages={model.stages} activeIndex={activeStageIndex} onSelect={jumpToStage} />

        <BuildTimeline
          model={model}
          current={current}
          playing={isPlaying}
          speed={speed}
          onSelect={(index) => {
            setPlaying(false);
            setCurrent(index);
          }}
          onTogglePlaying={() => {
            if (isPlaying) {
              setPlaying(false);
              return;
            }
            if (current >= total - 1) setCurrent(0);
            setPlaying(true);
          }}
          onPrev={() => {
            setPlaying(false);
            setCurrent((index) => Math.max(0, index - 1));
          }}
          onNext={() => {
            setPlaying(false);
            setCurrent((index) => Math.min(total - 1, index + 1));
          }}
          onRestart={() => {
            setPlaying(false);
            setCurrent(0);
          }}
          onCycleSpeed={() => {
            setSpeed((value) => (value === 1 ? 2 : value === 2 ? 0.5 : 1));
          }}
        />

        <div className="grid gap-5">
          {step && <StepInspector step={step} total={total} />}
          {activeStage && (
            <LayerStack
              stage={activeStage}
              discarded={model.stats.multistage && activeStageIndex !== model.stages.length - 1}
            />
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <RuntimeCard model={model} />
        <WarningsCard warnings={model.warnings} />
      </div>
    </div>
  );
}

function BuildIntro({ model }: { model?: DockerfileModel }) {
  const items = [
    ...(model
      ? [
          {
            label: "Stages",
            value: String(model.stats.stages),
            hint: model.stats.multistage ? "multi-stage build" : "single stage",
            icon: Layers,
          },
          {
            label: "Instructions",
            value: String(model.stats.instructions),
            hint: "parsed build steps",
            icon: Terminal,
          },
          {
            label: "Layers",
            value: String(model.stats.layers),
            hint: "in the final stage",
            icon: CircleDot,
          },
          {
            label: "Est. image",
            value: formatSize(model.stats.sizeMb),
            hint: model.stats.base,
            icon: Container,
          },
        ]
      : []),
  ];

  return (
    <div className="border-border/60 grid gap-6 border-b py-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(260px,310px)] lg:items-center">
      <div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
          Build, layer by layer.
        </h1>
        <p className="text-muted-foreground mt-3 max-w-2xl text-[14px] leading-relaxed sm:text-[15px]">
          Press play to walk the build. Every instruction adds a layer, mutates the image config,
          or does both — the stack on the right is what actually ships.
        </p>
      </div>
      {model && (
        <dl className="border-border/60 bg-card divide-border/50 divide-y overflow-hidden rounded-xl border">
          {items.map(({ label, value, hint, icon: Icon }) => (
            <div key={label} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <Icon className="text-muted-foreground/60 size-3.5 shrink-0" strokeWidth={1.75} />
                <div className="min-w-0">
                  <dt className="text-foreground/75 font-mono text-[10px] font-semibold tracking-[0.1em] uppercase">
                    {label}
                  </dt>
                  <dd className="text-muted-foreground mt-0.5 truncate font-mono text-[11px] font-medium">
                    {hint}
                  </dd>
                </div>
              </div>
              <dd className="shrink-0 text-[19px] font-medium tracking-tight tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function StageRail({
  stages,
  activeIndex,
  onSelect,
}: {
  stages: Stage[];
  activeIndex: number;
  onSelect: (stage: Stage) => void;
}) {
  return (
    <div className="border-border/60 bg-card overflow-hidden rounded-xl border shadow-sm">
      <div className="border-border/60 flex items-center justify-between border-b px-4 py-3">
        <p className="text-[13px] font-medium">Build stages</p>
        <span className="text-muted-foreground/45 font-mono text-[10.5px]">{stages.length}</span>
      </div>

      <div className="space-y-1.5 p-2.5">
        {stages.map((stage, index) => {
          const active = index === activeIndex;
          const isFinal = index === stages.length - 1;

          return (
            <div key={stage.index}>
              <button
                type="button"
                onClick={() => onSelect(stage)}
                className={cn(
                  "w-full cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-colors",
                  active
                    ? "border-[#008FE2]/35 bg-[#008FE2]/[0.06]"
                    : "hover:bg-muted/40 border-transparent"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-md border font-mono text-[10.5px] font-medium",
                      active
                        ? "border-[#008FE2]/40 bg-[#008FE2]/15 text-[#008FE2]"
                        : "border-border/60 bg-muted/30 text-muted-foreground/60"
                    )}
                  >
                    {index}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] leading-none font-medium">
                      {stage.alias ? stage.alias : `stage ${index}`}
                    </p>
                    <p className="text-muted-foreground/50 mt-1.5 truncate font-mono text-[10px]">
                      {stage.base}
                    </p>
                  </div>
                  {isFinal && (
                    <span className="shrink-0 rounded border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[8.5px] tracking-wide text-emerald-600 uppercase dark:text-emerald-400">
                      final
                    </span>
                  )}
                </div>

                <div className="text-muted-foreground/45 mt-2 flex items-center gap-2 font-mono text-[10px]">
                  <span>{stage.layerCount} layers</span>
                  <span className="text-muted-foreground/20">·</span>
                  <span>{formatSize(stage.sizeMb)}</span>
                </div>
              </button>

              {index < stages.length - 1 && (
                <div className="flex items-center gap-1.5 px-3 py-1">
                  <span className="bg-border/70 h-3 w-px" />
                  <span className="text-muted-foreground/35 font-mono text-[9px]">
                    next stage
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function keywordTone(keyword: string) {
  switch (keyword) {
    case "FROM":
      return "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400";
    case "RUN":
      return "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400";
    case "COPY":
    case "ADD":
      return "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400";
    case "WORKDIR":
      return "border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400";
    case "ENV":
    case "ARG":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    case "EXPOSE":
      return "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400";
    case "USER":
      return "border-pink-500/30 bg-pink-500/10 text-pink-600 dark:text-pink-400";
    case "CMD":
    case "ENTRYPOINT":
      return "border-[#008FE2]/35 bg-[#008FE2]/10 text-[#008FE2]";
    default:
      return "border-border/60 bg-muted/30 text-muted-foreground/70";
  }
}

function layerBarTone(keyword: string) {
  switch (keyword) {
    case "RUN":
      return "border-amber-500/25 bg-amber-500/[0.08]";
    case "COPY":
    case "ADD":
      return "border-sky-500/25 bg-sky-500/[0.08]";
    case "WORKDIR":
      return "border-cyan-500/25 bg-cyan-500/[0.08]";
    default:
      return "border-border/60 bg-muted/20";
  }
}

type TimelineProps = {
  model: DockerfileModel;
  current: number;
  playing: boolean;
  speed: number;
  onSelect: (index: number) => void;
  onTogglePlaying: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRestart: () => void;
  onCycleSpeed: () => void;
};

function BuildTimeline({
  model,
  current,
  playing,
  speed,
  onSelect,
  onTogglePlaying,
  onPrev,
  onNext,
  onRestart,
  onCycleSpeed,
}: TimelineProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const total = model.instructions.length;
  const percent = total > 0 ? ((current + 1) / total) * 100 : 0;

  useEffect(() => {
    const list = listRef.current;
    const active = activeRef.current;
    if (!list || !active) return;
    const top = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2;
    list.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, [current]);

  return (
    <div className="border-border/60 bg-card min-w-0 overflow-hidden rounded-xl border shadow-sm">
      <div className="border-border/60 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-md border border-[#008FE2]/25 bg-[#008FE2]/10">
            <Terminal className="size-3.5 text-[#008FE2]" strokeWidth={1.9} />
          </span>
          <p className="text-[13px] font-medium">Build timeline</p>
          <span className="text-muted-foreground/45 font-mono text-[10.5px] tabular-nums">
            {current + 1}/{total}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <ControlButton label="Restart build" onClick={onRestart}>
            <RotateCcw className="size-3.5" strokeWidth={1.9} />
          </ControlButton>
          <ControlButton label="Previous step" onClick={onPrev} disabled={current === 0}>
            <ChevronLeft className="size-4" strokeWidth={2} />
          </ControlButton>
          <button
            type="button"
            onClick={onTogglePlaying}
            aria-label={playing ? "Pause build" : "Play build"}
            className="flex size-8 cursor-pointer items-center justify-center rounded-md bg-[#008FE2] text-white shadow-[0_6px_18px_-8px_rgba(0,143,226,0.9)] transition-colors hover:bg-[#007fc9]"
          >
            {playing ? (
              <Pause className="size-3.5 fill-current" />
            ) : (
              <Play className="size-3.5 fill-current" />
            )}
          </button>
          <ControlButton label="Next step" onClick={onNext} disabled={current === total - 1}>
            <ChevronRight className="size-4" strokeWidth={2} />
          </ControlButton>
          <ControlButton label="Playback speed" onClick={onCycleSpeed} wide>
            <Timer className="size-3.5" strokeWidth={1.9} />
            <span className="font-mono text-[10px]">{speed}×</span>
          </ControlButton>
        </div>
      </div>

      <div className="bg-muted/40 h-0.5 w-full">
        <div
          className="h-full bg-[#008FE2] transition-[width] duration-300 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div ref={listRef} className="relative max-h-[600px] overflow-y-auto">
        {model.instructions.map((instruction) => {
          const state =
            instruction.index === current
              ? "active"
              : instruction.index < current
                ? "done"
                : "pending";

          return (
            <button
              key={instruction.id}
              ref={state === "active" ? activeRef : undefined}
              type="button"
              onClick={() => onSelect(instruction.index)}
              aria-current={state === "active" ? "step" : undefined}
              className={cn(
                "flex w-full cursor-pointer items-start gap-3 border-l-2 px-4 py-2.5 text-left transition-colors",
                state === "active" && "border-[#008FE2] bg-[#008FE2]/[0.055]",
                state === "done" && "border-transparent hover:bg-muted/30",
                state === "pending" && "border-transparent opacity-60 hover:bg-muted/30"
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                  state === "active" && "border-[#008FE2]/45 bg-[#008FE2]/10",
                  state === "done" && "border-emerald-500/30 bg-emerald-500/10",
                  state === "pending" && "border-border/60 bg-muted/20"
                )}
              >
                {state === "done" ? (
                  <Check
                    className="size-3 text-emerald-600 dark:text-emerald-400"
                    strokeWidth={2.4}
                  />
                ) : state === "active" ? (
                  <span
                    className={cn(
                      "size-1.5 rounded-full bg-[#008FE2]",
                      playing && "animate-pulse"
                    )}
                  />
                ) : (
                  <span className="text-muted-foreground/35 font-mono text-[8.5px]">
                    {instruction.index + 1}
                  </span>
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] leading-[14px] font-medium tracking-wide",
                      keywordTone(instruction.keyword)
                    )}
                  >
                    {instruction.keyword}
                  </span>
                  <span className="text-foreground/80 truncate font-mono text-[11.5px]">
                    {instruction.args || "—"}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <p className="text-muted-foreground/55 truncate text-[11px]">
                    {instruction.title}
                  </p>
                  <span className="text-muted-foreground/25 ml-auto shrink-0 font-mono text-[9.5px]">
                    L{instruction.line}
                  </span>
                </div>
              </div>

              {instruction.layer && (
                <span className="text-muted-foreground/40 mt-0.5 shrink-0 rounded border border-border/50 bg-background/40 px-1.5 py-0.5 font-mono text-[9px]">
                  +{formatSize(instruction.sizeMb)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="border-border/60 bg-muted/10 flex items-center justify-between gap-2 border-t px-4 py-2">
        <p className="text-muted-foreground/45 font-mono text-[10px]">
          stage {model.instructions[current]?.stage ?? 0}
        </p>
        <p className="text-muted-foreground/45 truncate font-mono text-[10px]">
          {model.stages[model.instructions[current]?.stage ?? 0]?.base}
        </p>
      </div>
    </div>
  );
}

function ControlButton({
  children,
  label,
  onClick,
  disabled,
  wide,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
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
        "border-border/60 bg-background text-muted-foreground hover:text-foreground inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-35",
        wide ? "px-2" : "w-8"
      )}
    >
      {children}
    </button>
  );
}

function StepInspector({ step, total }: { step: Instruction; total: number }) {
  return (
    <motion.div
      key={step.id}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="border-border/60 bg-card min-w-0 overflow-hidden rounded-xl border shadow-sm"
    >
      <div className="border-border/60 flex items-center justify-between border-b px-4 py-3">
        <p className="text-[13px] font-medium">Step inspector</p>
        <span className="text-muted-foreground/45 font-mono text-[10.5px]">
          {step.index + 1} / {total}
        </span>
      </div>

      <div className="p-4">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-medium tracking-wide",
              keywordTone(step.keyword)
            )}
          >
            {step.keyword}
          </span>
          <span className="text-muted-foreground/45 font-mono text-[10px]">line {step.line}</span>
        </div>

        <h3 className="mt-2.5 text-[14px] leading-snug font-medium">{step.title}</h3>

        <pre className="border-border/50 bg-muted/25 mt-3 overflow-x-auto rounded-lg border px-3 py-2.5 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-foreground/80">
          {step.raw}
        </pre>

        <p className="text-muted-foreground mt-3 text-[12.5px] leading-relaxed">{step.detail}</p>

        <dl className="border-border/50 mt-3 divide-border/40 divide-y rounded-lg border">
          <div className="flex items-center justify-between gap-3 px-3 py-2">
            <dt className="text-muted-foreground/55 text-[11px]">Adds</dt>
            <dd className="text-foreground/80 text-right text-[11.5px]">{step.effect}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-3 py-2">
            <dt className="text-muted-foreground/55 text-[11px]">Layer</dt>
            <dd
              className={cn(
                "text-right font-mono text-[11.5px]",
                step.layer ? "text-foreground/80" : "text-muted-foreground/50"
              )}
            >
              {step.keyword === "FROM"
                ? `base · ${formatSize(step.sizeMb)}`
                : step.layer
                  ? `new · +${formatSize(step.sizeMb)}`
                  : "metadata only"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-3 py-2">
            <dt className="text-muted-foreground/55 text-[11px]">Stage</dt>
            <dd className="text-foreground/80 text-right font-mono text-[11.5px]">
              {step.stage}
            </dd>
          </div>
        </dl>
      </div>
    </motion.div>
  );
}

function LayerStack({ stage, discarded }: { stage: Stage; discarded: boolean }) {
  const layers = stage.instructions.filter((instruction) => instruction.layer);
  const baseSize = estimateBaseSizeMb(stage.base);
  const total = Math.max(stage.sizeMb, 1);

  const stack = layers
    .map((instruction, index) => {
      const cumulative = layers
        .slice(0, index + 1)
        .reduce((sum, layer) => sum + layer.sizeMb, 0);
      return {
        instruction,
        width: Math.max(48, 100 - (cumulative / total) * 52),
      };
    })
    .reverse();

  return (
    <div className="border-border/60 bg-card min-w-0 overflow-hidden rounded-xl border shadow-sm">
      <div className="border-border/60 flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Layers className="text-muted-foreground/45 size-3.5" strokeWidth={1.9} />
          <p className="text-[13px] font-medium">Layer stack</p>
        </div>
        <span className="text-muted-foreground/45 font-mono text-[10px]">{stage.name}</span>
      </div>

      <div className="p-4">
        <div className="flex max-h-[260px] flex-col items-center gap-1.5 overflow-y-auto pr-0.5">
          {stack.map(({ instruction, width }) => (
            <motion.div
              key={instruction.id}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              style={{ width: `${width}%` }}
              title={instruction.raw}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-md border px-2.5 py-1.5",
                layerBarTone(instruction.keyword)
              )}
            >
              <span className="text-muted-foreground/60 shrink-0 font-mono text-[8.5px] font-medium tracking-wide">
                {instruction.keyword}
              </span>
              <span className="text-muted-foreground/55 truncate font-mono text-[9.5px]">
                {instruction.args.replace(/\s+/g, " ")}
              </span>
              <span className="text-muted-foreground/40 ml-auto shrink-0 font-mono text-[9px]">
                {formatSize(instruction.sizeMb)}
              </span>
            </motion.div>
          ))}

          <div className="flex w-full items-center gap-2 rounded-md border border-violet-500/25 bg-violet-500/[0.08] px-3 py-2">
            <span className="shrink-0 font-mono text-[9px] font-medium tracking-wide text-violet-600 dark:text-violet-400">
              BASE
            </span>
            <span className="text-muted-foreground/70 truncate font-mono text-[10px]">
              {stage.base}
            </span>
            <span className="text-muted-foreground/45 ml-auto shrink-0 font-mono text-[9.5px]">
              {formatSize(baseSize)}
            </span>
          </div>
        </div>

        <div className="border-border/50 mt-3 flex items-center justify-between border-t pt-2.5">
          <p className="text-muted-foreground/45 text-[10.5px]">
            {discarded
              ? "discarded — not in final image"
              : `${layers.length} layer${layers.length === 1 ? "" : "s"} on the base`}
          </p>
          <p className="text-[11px] font-medium">{formatSize(stage.sizeMb)}</p>
        </div>
      </div>
    </div>
  );
}

function RuntimeCard({ model }: { model: DockerfileModel }) {
  const { runtime } = model;
  const command = [runtime.entrypoint, runtime.cmd].filter(Boolean).join(" ");
  const isRoot = runtime.user === "root" || runtime.user === "0";

  const rows: { label: string; value: string; tone?: "warn" | "normal" }[] = [
    { label: "FROM", value: model.stats.base },
    {
      label: "USER",
      value: runtime.user,
      tone: isRoot ? "warn" : "normal",
    },
    {
      label: "EXPOSE",
      value: runtime.exposed.length > 0 ? runtime.exposed.join(", ") : "none",
    },
    { label: "WORKDIR", value: runtime.workdir },
    { label: "ENTRYPOINT", value: runtime.entrypoint ?? "—" },
    { label: "CMD", value: runtime.cmd ?? "—" },
  ];

  return (
    <div className="border-border/60 bg-card min-w-0 overflow-hidden rounded-xl border shadow-sm">
      <div className="border-border/60 flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Container className="text-muted-foreground/45 size-3.5" strokeWidth={1.9} />
          <p className="text-[13px] font-medium">Final image</p>
        </div>
        <span className="text-muted-foreground/45 font-mono text-[10px]">runtime config</span>
      </div>

      <div className="p-4">
        <pre className="border-border/50 bg-muted/25 overflow-x-auto rounded-lg border px-3 py-2.5 font-mono text-[10.5px] text-foreground/75">
          docker build -t app:latest .
        </pre>

        <dl className="border-border/50 divide-border/40 mt-3 divide-y rounded-lg border">
          {rows.map((row) => (
            <div key={row.label} className="flex items-start justify-between gap-4 px-3 py-2">
              <dt className="text-muted-foreground/50 shrink-0 font-mono text-[10px] tracking-wide">
                {row.label}
              </dt>
              <dd
                className={cn(
                  "min-w-0 truncate text-right font-mono text-[11.5px]",
                  row.tone === "warn" ? "text-amber-600 dark:text-amber-400" : "text-foreground/80"
                )}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="text-muted-foreground/40 mt-3 font-mono text-[9.5px]">container starts with</p>
        <div className="mt-1.5 flex items-start gap-2 rounded-lg border border-[#008FE2]/20 bg-[#008FE2]/[0.045] px-3 py-2.5">
          <span className="text-[#008FE2] select-none font-mono text-[10.5px] leading-5">$</span>
          <code className="min-w-0 flex-1 font-mono text-[10.5px] leading-5 break-all text-foreground/80">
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
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-3">
            <Check
              className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
              strokeWidth={2.2}
            />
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
                <li key={`${warning.title}-${warning.detail}`} className="flex items-start gap-2.5 px-1.5 py-2">
                  <span
                    className={cn(
                      "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border",
                      warn
                        ? "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        : "border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400"
                    )}
                  >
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
