"use client";

import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ChevronRight,
  Container,
  Info,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  formatSize,
  type DockerfileModel,
  type Instruction,
  type Stage,
  type Warning,
} from "@/lib/dockerfile";
import { keywordTone } from "./keyword-tone";

export type StepCardProps = {
  step: Instruction;
  stage: Stage;
  stageCount: number;
  current: number;
  total: number;
  nextStep: Instruction | null;
  onSelectStep: (index: number) => void;
};

export function StepCard({
  step,
  stage,
  stageCount,
  current,
  total,
  nextStep,
  onSelectStep,
}: StepCardProps) {
  const isFinalStage = stage.index === stageCount - 1;
  const stageName = stage.alias ?? (isFinalStage ? "final image" : "build stage");

  const change = step.layer
    ? {
        icon: Layers,
        label: "Adds a layer",
        value: `+${formatSize(step.sizeMb)} to the image`,
      }
    : step.keyword === "FROM"
      ? {
          icon: Box,
          label: "Starting point",
          value:
            step.sizeMb > 0
              ? `${stage.base || "scratch"} · about ${formatSize(step.sizeMb)}`
              : stage.base || "scratch",
        }
      : {
          icon: SlidersHorizontal,
          label: "Saves a setting",
          value: "No new layer — it configures the container",
        };

  return (
    <section className="min-w-0 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
      <header className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
        <h2 className="text-[13px] font-semibold tracking-tight">Current step</h2>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          {current + 1} / {total}
        </span>
      </header>

      <div className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "rounded-md px-2 py-0.5 font-mono text-[10.5px] font-semibold tracking-wide",
              keywordTone(step.keyword)
            )}
          >
            {step.keyword}
          </span>
          <span className="text-[11.5px] text-muted-foreground">
            Stage {stage.index + 1} · {stageName}
          </span>
          <span className="ml-auto font-mono text-[11px] text-muted-foreground">
            line {step.line}
          </span>
        </div>

        <h3 className="mt-3 text-[20px] leading-tight font-semibold tracking-tight text-balance">
          {step.title}
        </h3>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{step.detail}</p>

        <div className="mt-4 flex items-start gap-3 rounded-lg border border-border/60 bg-muted/40 p-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-background text-muted-foreground">
            <change.icon className="size-4" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
              {change.label}
            </p>
            <p className="mt-0.5 text-[13px] leading-snug font-medium">{change.value}</p>
          </div>
        </div>

        <div className="mt-4">
          <p className="font-mono text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
            Dockerfile
          </p>
          <pre className="mt-1.5 overflow-x-auto rounded-lg border border-border/60 bg-muted/40 px-3 py-2.5 font-mono text-[12px] leading-relaxed whitespace-pre-wrap">
            <code className="break-words">
              <span className="mr-3 inline-block w-5 text-right text-muted-foreground/60 select-none">
                {step.line}
              </span>
              <span className="font-semibold text-[#008FE2] dark:text-[#4db8f0]">
                {step.keyword}
              </span>
              {step.args ? <span className="text-foreground/90"> {step.args}</span> : null}
            </code>
          </pre>
        </div>

        {nextStep && (
          <button
            type="button"
            onClick={() => onSelectStep(nextStep.index)}
            className="group -mx-1.5 mt-4 flex w-[calc(100%+0.75rem)] cursor-pointer items-center justify-between gap-3 rounded-lg px-1.5 py-2 text-left transition-colors hover:bg-muted/50"
          >
            <span className="min-w-0">
              <span className="block font-mono text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                Up next
              </span>
              <span className="mt-0.5 block truncate text-[12.5px] font-medium">
                {nextStep.title}
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              strokeWidth={1.8}
            />
          </button>
        )}
      </div>
    </section>
  );
}

export function FinalImageCard({ model }: { model: DockerfileModel }) {
  const { runtime } = model;
  const command = [runtime.entrypoint, runtime.cmd].filter(Boolean).join(" ");
  const isRoot = runtime.user === "root" || runtime.user === "0";

  const rows: { label: string; value: string; warn?: boolean }[] = [
    { label: "Base image", value: model.stats.base },
    { label: "Runs as", value: runtime.user, warn: isRoot },
    {
      label: "Ports",
      value: runtime.exposed.length > 0 ? runtime.exposed.join(", ") : "none",
    },
    { label: "Working folder", value: runtime.workdir },
  ];

  return (
    <section className="min-w-0 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
      <header className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <Container className="size-4 text-muted-foreground" strokeWidth={1.8} />
          <h2 className="text-[13px] font-semibold tracking-tight">Final image</h2>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          ~{formatSize(model.stats.sizeMb)}
        </span>
      </header>

      <div className="p-4">
        <dl className="divide-y divide-border/50">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 py-2 first:pt-0">
              <dt className="shrink-0 text-xs text-muted-foreground">{row.label}</dt>
              <dd className="flex min-w-0 items-center gap-1.5 text-right font-mono text-[12px] font-medium">
                {row.warn ? (
                  <span
                    title="Runs as root — consider switching to a non-root user"
                    className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                  >
                    {row.value}
                  </span>
                ) : (
                  <span className="truncate">{row.value}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-3">
          <p className="font-mono text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
            Start command
          </p>
          <div className="mt-1.5 flex items-start gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2.5">
            <span className="shrink-0 font-mono text-[12px] leading-relaxed text-[#008FE2] select-none">
              $
            </span>
            <code className="min-w-0 flex-1 font-mono text-[12px] leading-relaxed break-words text-foreground/90">
              {command || (
                <span className="text-muted-foreground">No start command defined</span>
              )}
            </code>
          </div>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
          Size is a rough estimate from the base image and layer sizes.
        </p>
      </div>
    </section>
  );
}

export type ReviewCardProps = {
  warnings: Warning[];
  instructions: Instruction[];
  onSelectStep: (index: number) => void;
};

export function ReviewCard({ warnings, instructions, onSelectStep }: ReviewCardProps) {
  const warnCount = warnings.filter((warning) => warning.level === "warn").length;
  const tipCount = warnings.length - warnCount;
  const summary = [
    warnCount > 0 ? `${warnCount} warning${warnCount === 1 ? "" : "s"}` : null,
    tipCount > 0 ? `${tipCount} tip${tipCount === 1 ? "" : "s"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="min-w-0 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
      <header className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-muted-foreground" strokeWidth={1.8} />
          <h2 className="text-[13px] font-semibold tracking-tight">Build review</h2>
        </div>
        {warnings.length === 0 ? (
          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300">
            All clear
          </span>
        ) : (
          <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground">
            {summary}
          </span>
        )}
      </header>

      {warnings.length === 0 ? (
        <div className="p-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3">
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              strokeWidth={2}
            />
            <div>
              <p className="text-[12.5px] font-medium">Nothing obvious to fix</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Pinned base image, non-root user, a start command and clean layers. Nice.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border/50">
          {warnings.map((warning) => {
            const warn = warning.level === "warn";
            const lineMatch = /Line (\d+)/.exec(warning.detail);
            const target = lineMatch
              ? instructions.find((instruction) => instruction.line === Number(lineMatch[1]))
              : undefined;

            const body = (
              <>
                <span
                  className={cn(
                    "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md",
                    warn
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      : "bg-sky-500/10 text-sky-600 dark:text-sky-400"
                  )}
                >
                  {warn ? (
                    <AlertTriangle className="size-3.5" strokeWidth={2} />
                  ) : (
                    <Info className="size-3.5" strokeWidth={2} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] leading-snug font-medium">
                    {warning.title}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    {warning.detail}
                  </span>
                </span>
                {target && (
                  <ChevronRight
                    className="mt-1 size-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5"
                    strokeWidth={1.8}
                  />
                )}
              </>
            );

            return (
              <li key={`${warning.title}-${warning.detail}`}>
                {target ? (
                  <button
                    type="button"
                    onClick={() => onSelectStep(target.index)}
                    title={`Jump to step ${target.index + 1}`}
                    className="group flex w-full cursor-pointer items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-muted/40"
                  >
                    {body}
                  </button>
                ) : (
                  <div className="flex items-start gap-2.5 px-4 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
