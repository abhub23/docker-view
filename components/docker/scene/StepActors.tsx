"use client";

import { memo, useMemo } from "react";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { type DockerfileModel } from "@/lib/dockerfile";
import {
  SCENE_LAYOUT,
  resolveCopySourceStage,
  type ScenePalette,
  type StageFrame,
} from "@/lib/dockerfile-scene";

type Vec3 = [number, number, number];

function StaticLink({
  start,
  end,
  color,
  opacity,
}: {
  start: Vec3;
  end: Vec3;
  color: string;
  opacity: number;
}) {
  const points = useMemo(() => {
    const startVector = new THREE.Vector3(...start);
    const endVector = new THREE.Vector3(...end);
    const control = new THREE.Vector3(
      (startVector.x + endVector.x) / 2,
      Math.max(startVector.y, endVector.y) + 0.8,
      (startVector.z + endVector.z) / 2
    );
    return new THREE.QuadraticBezierCurve3(startVector, control, endVector).getPoints(32);
  }, [start, end]);

  return (
    <Line
      points={points}
      color={color}
      lineWidth={1.2}
      transparent
      opacity={opacity}
      depthWrite={false}
    />
  );
}

export type StepActorsProps = {
  model: DockerfileModel;
  frames: StageFrame[];
  stageXs: number[];
  current: number;
  palette: ScenePalette;
};

export const StepActors = memo(function StepActors({
  model,
  frames,
  stageXs,
  current,
  palette,
}: StepActorsProps) {
  const links = useMemo(() => {
    const result: {
      key: string;
      start: Vec3;
      end: Vec3;
      active: boolean;
    }[] = [];

    for (const stageEntry of model.stages) {
      for (const instruction of stageEntry.instructions) {
        if (instruction.index > current) continue;
        const sourceIndex = resolveCopySourceStage(instruction, model);
        if (sourceIndex === null) continue;
        const sourceFrame = frames[sourceIndex];
        const destinationFrame = frames[instruction.stage];
        const destinationLayer = destinationFrame?.layers.find(
          (layer) => layer.instruction.index === instruction.index
        );
        if (!sourceFrame || !destinationLayer) continue;
        result.push({
          key: instruction.id,
          start: [stageXs[sourceIndex] ?? 0, sourceFrame.topY + 0.04, 0],
          end: [
            stageXs[instruction.stage] ?? 0,
            destinationLayer.y + SCENE_LAYOUT.layerHeight / 2 + 0.04,
            0,
          ],
          active: instruction.index === current,
        });
      }
    }
    return result;
  }, [model, frames, stageXs, current]);

  return (
    <group>
      {links.map((link) => (
        <StaticLink
          key={link.key}
          start={link.start}
          end={link.end}
          color={link.active ? palette.active : palette.line}
          opacity={link.active ? 0.7 : 0.22}
        />
      ))}
    </group>
  );
});
