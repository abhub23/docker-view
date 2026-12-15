"use client";

import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Editor from "react-simple-code-editor";
import Prism from "prismjs";
import "prismjs/components/prism-docker";
import { cn } from "@/lib/cn";
import { DockerLogo } from "@/components/docker/DockerLogo";
import { LanguageLogo } from "@/components/docker/LanguageLogo";
import {
  AlignLeft,
  ArrowRight,
  Check,
  ChevronDown,
  FileCode2,
  Loader2,
  Trash2,
  TriangleAlert,
  Upload,
} from "lucide-react";
import {
  analyzeDockerfile,
  DOCKERFILE_EXAMPLES,
  DOCKER_DRAFT_KEY,
  formatDockerfile,
  validateDockerfileUpload,
} from "@/lib/dockerfile";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function DockerInput() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formatted, setFormatted] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(DOCKER_DRAFT_KEY);
      /* eslint-disable react-hooks/set-state-in-effect -- storage is only readable after mount */
      if (stored) setValue(stored);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      // Storage can be unavailable in private modes — start blank instead.
    }
  }, []);

  useEffect(() => {
    return () => {
      if (formatTimer.current) clearTimeout(formatTimer.current);
    };
  }, []);

  const summary = useMemo(() => {
    const model = analyzeDockerfile(value);
    return { instructions: model.stats.instructions, stages: model.stats.stages };
  }, [value]);

  const lineCount = Math.max(12, value.split("\n").length);
  const lineNumbers = Array.from({ length: lineCount }, (_, index) => index + 1);

  const focusEditor = () => {
    editorRef.current?.querySelector("textarea")?.focus();
  };

  const loadExample = (language: keyof typeof DOCKERFILE_EXAMPLES) => {
    setValue(DOCKERFILE_EXAMPLES[language]);
    setFileName(null);
    setError(null);
    setFormatted(false);
    focusEditor();
  };

  const loadUploadedDockerfile = async (file: File) => {
    const result = await validateDockerfileUpload(file);

    if (!result.ok) {
      setError(result.errors.join("\n"));
      focusEditor();
      return;
    }

    setValue(result.text);
    setFileName(result.filename);
    setError(null);
    setFormatted(false);
    focusEditor();
  };

  const openDockerfilePicker = () => {
    const input = fileInputRef.current;
    if (!input) return;

    input.value = "";
    input.click();
  };

  const handleDockerfileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";

    if (file) await loadUploadedDockerfile(file);
  };

  const format = () => {
    if (!value.trim()) {
      focusEditor();
      return;
    }

    const next = formatDockerfile(value);
    if (next !== value) setValue(next);
    setError(null);
    setFormatted(true);

    if (formatTimer.current) clearTimeout(formatTimer.current);
    formatTimer.current = setTimeout(() => setFormatted(false), 1400);
  };

  const submit = () => {
    if (!value.trim()) {
      setError("Paste a Dockerfile first — the visualizer needs something to build.");
      focusEditor();
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      sessionStorage.setItem(DOCKER_DRAFT_KEY, value);
    } catch {
      // Navigation still works for this tab even if storage is unavailable.
    }
    router.push("/view");
  };

  return (
    <div className="w-full">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="border-border/60 bg-card overflow-hidden rounded-2xl border shadow-[0_24px_80px_-40px_rgba(0,0,0,0.45)]"
      >
        <div className="border-border/60 bg-muted/20 flex items-center justify-between gap-3 border-b px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <DockerLogo />
            <span className="font-mono text-[11.5px] font-medium">Dockerfile</span>
            <span className="text-muted-foreground/30 hidden font-mono text-[10.5px] sm:inline">
              /
            </span>
            <span className="text-muted-foreground/45 hidden max-w-40 truncate font-mono text-[10.5px] sm:inline">
              {fileName ?? "untitled"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <input
              ref={fileInputRef}
              id="dockerfile-upload"
              type="file"
              className="hidden"
              onChange={handleDockerfileUpload}
            />
            <button
              type="button"
              aria-label="Upload a Dockerfile"
              title="Upload a Dockerfile"
              onClick={() => void openDockerfilePicker()}
              className="text-muted-foreground hover:border-border hover:text-foreground inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2 text-[11.5px] font-medium transition-colors"
            >
              <Upload className="size-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Upload</span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger className="text-muted-foreground hover:border-border hover:text-foreground inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2 text-[11.5px] font-medium transition-colors">
                <FileCode2 className="size-3.5" strokeWidth={1.75} />
                Example
                <ChevronDown className="size-3" strokeWidth={1.75} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-36">
                <DropdownMenuItem
                  className="cursor-pointer justify-between gap-3"
                  onClick={() => loadExample("node")}
                >
                  Node
                  <LanguageLogo language="node" />
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer justify-between gap-3"
                  onClick={() => loadExample("python")}
                >
                  Python
                  <LanguageLogo language="python" />
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer justify-between gap-3"
                  onClick={() => loadExample("go")}
                >
                  Go
                  <LanguageLogo language="go" />
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer justify-between gap-3"
                  onClick={() => loadExample("rust")}
                >
                  Rust
                  <LanguageLogo language="rust" />
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer justify-between gap-3"
                  onClick={() => loadExample("php")}
                >
                  PHP
                  <LanguageLogo language="php" />
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer justify-between gap-3"
                  onClick={() => loadExample("java")}
                >
                  Java
                  <LanguageLogo language="java" />
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer justify-between gap-3"
                  onClick={() => loadExample("csharp")}
                >
                  C#
                  <LanguageLogo language="csharp" />
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <button
              type="button"
              onClick={format}
              disabled={!value.trim()}
              aria-label="Format Dockerfile"
              title="Format Dockerfile (Shift + Alt + F)"
              className="text-muted-foreground hover:border-border hover:text-foreground inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2 text-[11.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-transparent disabled:hover:text-muted-foreground"
            >
              {formatted ? (
                <Check
                  className="size-3.5 text-emerald-600 dark:text-emerald-400"
                  strokeWidth={2}
                />
              ) : (
                <AlignLeft className="size-3.5" strokeWidth={1.75} />
              )}
              {formatted ? "Formatted" : "Format"}
            </button>
            <button
              type="button"
              onClick={() => {
                setValue("");
                setFileName(null);
                setError(null);
                focusEditor();
              }}
              aria-label="Clear the editor"
              className="text-muted-foreground/60 hover:bg-muted hover:text-foreground inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors"
            >
              <Trash2 className="size-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="docker-editor-scroll relative flex overflow-x-auto">
          <div
            aria-hidden="true"
            className="docker-gutter border-border/50 text-muted-foreground/30 sticky left-0 z-10 w-12 shrink-0 overflow-hidden border-r py-4 pr-3 text-right font-mono text-[13px] leading-6 select-none"
          >
            {lineNumbers.map((line) => (
              <div key={line} className="h-6">
                {line}
              </div>
            ))}
          </div>

          <div
            ref={editorRef}
            onClick={focusEditor}
            className="min-h-80 min-w-0 flex-1 cursor-text py-4 pr-4 pl-4 font-mono text-[13px] leading-6"
          >
            <label htmlFor="dockerfile-source" className="sr-only">
              Dockerfile source
            </label>
            <Editor
              value={value}
              onValueChange={(next) => {
                setValue(next);
                if (error) setError(null);
              }}
              highlight={(code) =>
                Prism.highlight(code, Prism.languages.docker ?? Prism.languages.clike, "docker")
              }
              padding={0}
              tabSize={2}
              insertSpaces
              placeholder={'FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci && npm run build\nCMD ["node", "server.js"]'}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.preventDefault();
                  submit();
                }
                if (event.shiftKey && event.altKey && event.key.toLowerCase() === "f") {
                  event.preventDefault();
                  format();
                }
              }}
              className="docker-editor"
              textareaClassName="docker-editor-input"
              textareaId="dockerfile-source"
            />
          </div>
        </div>

        <div className="border-border/60 bg-muted/10 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="text-foreground/80 inline-flex items-center gap-1.5 font-mono text-[10.5px]">
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  value.trim() ? "bg-emerald-500" : "bg-muted-foreground/25"
                )}
              />
              {summary.instructions}{" "}
              {summary.instructions === 1 ? "instruction" : "instructions"} · {summary.stages}{" "}
              {summary.stages === 1 ? "stage" : "stages"}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="group inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#008FE2] px-5 text-[13px] font-semibold text-white transition-all hover:-translate-y-px hover:bg-[#007fc9] disabled:cursor-not-allowed disabled:opacity-70"
          >
            Visualize
            {submitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            )}
          </button>
        </div>
      </form>

      {error ? (
        <p
          className="mt-3 flex items-start gap-2 text-[12.5px] whitespace-pre-line text-red-500"
          aria-live="polite"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} />
          {error}
        </p>
      ) : (
        <p className="text-muted-foreground/45 mt-3 text-center font-mono text-[10.5px]">
          {value.trim() ? "press ⌘/ctrl + enter" : "or press ⌘/ctrl + enter"}
        </p>
      )}
    </div>
  );
}
