"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  FileCode2,
  Loader2,
  PencilLine,
} from "lucide-react";
import { DockerLogo } from "@/components/docker/DockerLogo";
import { ThemeToggle } from "@/components/theme-toggle";
import { StepsPanel } from "@/components/docker/view/StepsPanel";
import { Viewport } from "@/components/docker/view/Viewport";
import { FinalImageCard, ReviewCard, StepCard } from "@/components/docker/view/Inspector";
import {
  type DockerfileModel,
  type Stage,
  analyzeDockerfile,
  DOCKER_DRAFT_KEY,
  EXAMPLE_DOCKERFILE,
  formatSize,
} from "@/lib/dockerfile";
import type { SceneTheme } from "@/lib/dockerfile-scene";

const PLAYBACK_MS = 1500;

export function DockerVisualizer() {
  const [source, setSource] = useState<string | null>(null);
  const [model, setModel] = useState<DockerfileModel | null>(null);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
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
    setPlaying(false);
    setCurrent(index);
  }, []);

  const goPrev = useCallback(() => {
    setPlaying(false);
    setCurrent((index) => Math.max(0, index - 1));
  }, []);

  const goNext = useCallback(() => {
    setPlaying(false);
    setCurrent((index) => Math.min(Math.max(0, total - 1), index + 1));
  }, [total]);

  const togglePlaying = useCallback(() => {
    if (isPlaying) {
      setPlaying(false);
      return;
    }
    if (total > 0 && current >= total - 1) setCurrent(0);
    setPlaying(true);
  }, [isPlaying, current, total]);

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

  const hasBuild =
    model !== null &&
    !model.empty &&
    Boolean(source?.trim()) &&
    model.instructions.length > 0 &&
    model.stages.length > 0;

  return (
    <div className="bg-background flex min-h-dvh flex-col xl:h-dvh xl:overflow-hidden">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border/60 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight"
          >
            <DockerLogo className="size-5" />
            docker view
          </Link>
          <span className="hidden h-4 w-px bg-border sm:block" />
          <h1 className="sr-only truncate text-sm font-medium text-muted-foreground sm:not-sr-only">
            Build view
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {hasBuild && model && (
            <div className="mr-1 hidden items-center gap-1.5 md:flex">
              <Stat
                value={model.stats.stages}
                label={model.stats.stages === 1 ? "stage" : "stages"}
              />
              <Stat
                value={model.stats.instructions}
                label={model.stats.instructions === 1 ? "step" : "steps"}
              />
              <span
                title="Rough size estimate"
                className="flex items-baseline rounded-md border border-border/60 bg-muted/40 px-2 py-1 font-mono text-[11px] font-semibold tabular-nums text-foreground"
              >
                ~{formatSize(model.stats.sizeMb)}
              </span>
            </div>
          )}
          <ThemeToggle />
          <Link
            href="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border/60 bg-card px-2.5 text-xs font-medium shadow-sm transition-colors hover:bg-muted"
          >
            <PencilLine className="size-3.5" strokeWidth={1.8} />
            <span className="hidden sm:inline">Edit Dockerfile</span>
            <span className="sm:hidden">Edit</span>
          </Link>
        </div>
      </header>

      {source === null ? (
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading build…
          </p>
        </main>
      ) : !hasBuild ? (
        <NoBuildState model={model} hasSource={Boolean(source.trim())} />
      ) : (
        <BuildWorkspace
          model={model}
          current={current}
          total={total}
          playing={isPlaying}
          speed={speed}
          theme={theme}
          resetSignal={resetSignal}
          onSelectStep={selectStep}
          onPrev={goPrev}
          onNext={goNext}
          onTogglePlaying={togglePlaying}
          onCycleSpeed={cycleSpeed}
          onResetView={() => setResetSignal((value) => value + 1)}
        />
      )}
    </div>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <span className="flex items-baseline gap-1 rounded-md border border-border/60 bg-muted/40 px-2 py-1">
      <span className="font-mono text-[11px] font-semibold tabular-nums text-foreground">
        {value}
      </span>
      <span className="text-[10.5px] text-muted-foreground">{label}</span>
    </span>
  );
}

function BuildWorkspace({
  model,
  current,
  total,
  playing,
  speed,
  theme,
  resetSignal,
  onSelectStep,
  onPrev,
  onNext,
  onTogglePlaying,
  onCycleSpeed,
  onResetView,
}: {
  model: DockerfileModel;
  current: number;
  total: number;
  playing: boolean;
  speed: number;
  theme: SceneTheme;
  resetSignal: number;
  onSelectStep: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlaying: () => void;
  onCycleSpeed: () => void;
  onResetView: () => void;
}) {
  const step = model.instructions[current] ?? model.instructions[0];
  const activeStageIndex = step?.stage ?? 0;
  const activeStage = model.stages[activeStageIndex] ?? model.stages[0];
  const nextStep = model.instructions[current + 1] ?? null;

  if (!step || !activeStage) return null;

  const jumpToStage = (stage: Stage) => {
    onSelectStep(stage.instructions[0]?.index ?? 0);
  };

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-[1800px] flex-1 flex-col px-4 py-4 sm:px-6 xl:h-full xl:min-h-0 xl:px-0 xl:py-0">
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)] xl:h-full xl:grid-cols-[300px_minmax(0,1fr)_360px] xl:grid-rows-[auto_minmax(0,1fr)] xl:gap-0">
        <aside className="order-3 min-w-0 lg:order-none lg:col-start-1 lg:row-span-3 lg:row-start-1 xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:flex xl:min-h-0 xl:flex-col xl:border-r xl:border-border/60 xl:px-4 xl:py-4">
          <StepsPanel
            model={model}
            current={current}
            activeStageIndex={activeStageIndex}
            onSelectStep={onSelectStep}
            onSelectStage={jumpToStage}
          />
        </aside>

        <div className="order-1 min-w-0 lg:order-none lg:col-start-2 lg:row-start-1 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:flex xl:min-h-0 xl:flex-col xl:p-4">
          <Viewport
            model={model}
            stage={activeStage}
            current={current}
            total={total}
            theme={theme}
            isPlaying={playing}
            speed={speed}
            resetSignal={resetSignal}
            onSelectStep={onSelectStep}
            onTogglePlaying={onTogglePlaying}
            onPrev={onPrev}
            onNext={onNext}
            onCycleSpeed={onCycleSpeed}
            onResetView={onResetView}
          />
        </div>

        <div className="order-2 min-w-0 lg:order-none lg:col-start-2 lg:row-start-2 xl:col-start-3 xl:row-start-1 xl:border-l xl:border-border/60 xl:px-4 xl:pt-4">
          <StepCard
            step={step}
            stage={activeStage}
            stageCount={model.stages.length}
            current={current}
            total={total}
            nextStep={nextStep}
            onSelectStep={onSelectStep}
          />
        </div>

        <div className="build-scroll order-4 flex min-w-0 flex-col gap-4 lg:order-none lg:col-start-2 lg:row-start-3 xl:col-start-3 xl:row-start-2 xl:min-h-0 xl:overflow-y-auto xl:border-l xl:border-border/60 xl:px-4 xl:pt-4 xl:pb-4">
          <FinalImageCard model={model} />
          <ReviewCard
            warnings={model.warnings}
            instructions={model.instructions}
            onSelectStep={onSelectStep}
          />
        </div>
      </div>
    </main>
  );
}

function NoBuildState({
  model,
  hasSource,
}: {
  model: DockerfileModel | null;
  hasSource: boolean;
}) {
  const warnings = model?.warnings ?? [];
  const invalid = hasSource && warnings.length > 0;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="mx-auto w-full max-w-md text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-border/60 bg-card shadow-sm">
          {invalid ? (
            <AlertTriangle className="size-5 text-amber-600 dark:text-amber-400" strokeWidth={1.8} />
          ) : (
            <FileCode2 className="size-5 text-muted-foreground" strokeWidth={1.8} />
          )}
        </span>
        <h2 className="mt-5 text-xl font-semibold tracking-tight">
          {invalid ? "Nothing to build yet" : "No Dockerfile to build"}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {invalid
            ? "This Dockerfile doesn't have a valid FROM instruction yet, so there are no stages to show."
            : "Head back to the editor, paste a Dockerfile and press enter. Everything is parsed locally in this tab."}
        </p>

        {invalid && (
          <ul className="mt-5 space-y-2 text-left">
            {warnings.map((warning) => (
              <li
                key={`${warning.title}-${warning.detail}`}
                className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-card px-3 py-2.5 text-left"
              >
                <AlertTriangle
                  className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                  strokeWidth={2}
                />
                <span>
                  <span className="block text-[12.5px] font-medium">{warning.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    {warning.detail}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex flex-col items-center gap-3">
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#008FE2] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#007fc9]"
          >
            Open the editor
            <ArrowRight className="size-4" strokeWidth={2} />
          </Link>
          {!invalid && (
            <Link
              href="/view?demo=1"
              className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              or see an example build
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
