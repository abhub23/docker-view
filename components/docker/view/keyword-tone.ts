const TONES: Record<string, string> = {
  FROM: "bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300",
  RUN: "bg-amber-500/10 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
  COPY: "bg-cyan-500/10 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300",
  ADD: "bg-cyan-500/10 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300",
  WORKDIR: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
  ENV: "bg-violet-500/10 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
  ARG: "bg-violet-500/10 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
  EXPOSE: "bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300",
  USER: "bg-rose-500/10 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300",
  CMD: "bg-teal-500/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300",
  ENTRYPOINT: "bg-teal-500/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300",
};

export function keywordTone(keyword: string): string {
  return TONES[keyword] ?? "bg-muted text-muted-foreground";
}
