import type { Metadata } from "next";
import { DockerVisualizer } from "@/components/docker/DockerVisualizer";

export const metadata: Metadata = {
  title: "Docker Build Visualization",
  description:
    "An interactive 3D walkthrough of your Dockerfile: stages, layers, filesystem changes, metadata and the final runtime image.",
};

export default function DockerViewPage() {
  return <DockerVisualizer />;
}
