import type { Metadata } from "next";
import Link from "next/link";
import { PencilLine } from "lucide-react";
import { DockerLogo } from "@/components/docker/DockerLogo";
import { DockerVisualizer } from "@/components/docker/DockerVisualizer";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "Docker Build Visualization",
  description:
    "A step-by-step look at your Dockerfile: stages, layers, filesystem changes and the final runtime image.",
};

export default function DockerVisualizePage() {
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
            <Link
              href="/"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-[13px] transition-colors"
            >
              <PencilLine className="size-3.5" strokeWidth={1.75} />
              Edit
            </Link>
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl px-5 pb-28 sm:px-8 lg:px-10">
        <div className="border-border/60 border-b py-10 sm:py-12">
          <p className="font-mono text-[10px] tracking-[0.22em] text-[#008FE2] uppercase">
            <span className="text-foreground/20">{"//"}</span> docker build, x-rayed
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">
            Build, layer by layer.
          </h1>
          <p className="text-muted-foreground mt-3 max-w-2xl text-[14px] leading-relaxed sm:text-[15px]">
            Press play to walk the build. Every instruction adds a layer, mutates the image config,
            or does both — the stack on the right is what actually ships.
          </p>
        </div>

        <div className="mt-5 sm:mt-7">
          <DockerVisualizer />
        </div>
      </main>
    </div>
  );
}
