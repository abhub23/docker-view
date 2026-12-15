import type { Metadata } from "next";
import Link from "next/link";
import { DockerInput } from "@/components/docker/DockerInput";
import { DockerLogo } from "@/components/docker/DockerLogo";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "Docker Build Visualizer",
  description:
    "Paste a Dockerfile and watch the build: stages, layers, filesystem changes, runtime config and the final image.",
};

export default function Home() {
  return (
    <div className="bg-background relative min-h-dvh overflow-hidden">
      <header className="border-border/60 relative border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link href="/" className="inline-flex items-center gap-2.5 text-sm font-semibold">
            <DockerLogo />
            docker view
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-3">
            <span className="text-muted-foreground/40 hidden font-mono text-[10px] tracking-[0.18em] uppercase sm:inline">
              Lab / Docker
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative mx-auto flex min-h-[calc(100dvh-4rem)] max-w-4xl flex-col justify-center px-5 py-14 sm:px-8 sm:py-20">
        <div className="text-center">
          <p className="text-muted-foreground/60 mb-3 text-xs">
            Your Dockerfile stays in your browser.
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Paste a{" "}
            <span className="inline-flex items-center gap-2 align-middle">
              <span className="text-[#2496ED]">Dockerfile</span>
              <DockerLogo className="size-[1em]" />
            </span>
            <br />
            <span>Watch it build.</span>
          </h1>

          <p className="text-muted-foreground mx-auto mt-4 max-w-xl text-[14px] leading-relaxed sm:text-[15px]">
            Every instruction becomes a step: base images, layers, filesystem changes, the final
            runtime config. Drop yours below and hit enter.
          </p>
        </div>

        <div className="mt-8 sm:mt-10">
          <DockerInput />
        </div>

        <div className="text-muted-foreground/40 mt-8 flex items-center justify-center gap-2 font-mono text-[10.5px]">
          <span>FROM</span>
          <span className="text-muted-foreground/20">→</span>
          <span>RUN</span>
          <span className="text-muted-foreground/20">→</span>
          <span>COPY</span>
          <span className="text-muted-foreground/20">→</span>
          <span>CMD</span>
          <span className="text-muted-foreground/20">→</span>
          <span className="text-[#008FE2]/70">image</span>
        </div>
      </main>
    </div>
  );
}
