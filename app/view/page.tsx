import type { Metadata } from "next";
import Link from "next/link";
import { PencilLine } from "lucide-react";
import { DockerLogo } from "@/components/docker/DockerLogo";
import { DockerVisualizer } from "@/components/docker/DockerVisualizer";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "Docker Build Visualization",
  description:
    "An interactive 3D walkthrough of your Dockerfile: stages, layers, filesystem changes, metadata and the final runtime image.",
};

export default function DockerViewPage() {
  return (
    <div className="bg-background relative min-h-dvh overflow-hidden">
      <header className="border-border/60 relative border-b">
        <div className="mx-auto flex h-16 max-w-[1560px] items-center justify-between px-4 sm:px-6 lg:px-8">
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

      <main className="relative mx-auto max-w-[1560px] px-4 pb-8 sm:px-6 lg:px-8">
        <DockerVisualizer />
      </main>
    </div>
  );
}
