"use client";

import { memo, useMemo, useRef } from "react";
import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { type DockerfileModel } from "@/lib/dockerfile";
import {
  SCENE_LAYOUT,
  resolveCopySourceStage,
  type ScenePalette,
  type StageFrame,
} from "@/lib/dockerfile-scene";
import { GlowSprite } from "./Glow";

type Vec3 = [number, number, number];

function buildCurve(start: Vec3, end: Vec3): THREE.QuadraticBezierCurve3 {
  const startVector = new THREE.Vector3(...start);
  const endVector = new THREE.Vector3(...end);
  const control = new THREE.Vector3(
    (startVector.x + endVector.x) / 2,
    Math.max(startVector.y, endVector.y) + 0.9,
    0.45
  );
  return new THREE.QuadraticBezierCurve3(startVector, control, endVector);
}

function FlowPulse({ curve, color }: { curve: THREE.QuadraticBezierCurve3; color: string }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;
    const t = (clock.elapsedTime * 0.3) % 1;
    curve.getPoint(t, group.position);
    group.scale.setScalar(0.9 + Math.sin(t * Math.PI) * 0.16);
  });

  return (
    <group ref={groupRef} raycast={() => null}>
      <GlowSprite color={color} size={0.85} opacity={0.65} renderOrder={6} />
      <mesh raycast={() => null}>
        <sphereGeometry args={[0.045, 12, 12]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  );
}

function ArrowHead({
  curve,
  color,
  opacity,
}: {
  curve: THREE.QuadraticBezierCurve3;
  color: string;
  opacity: number;
}) {
  const { position, quaternion } = useMemo(() => {
    const end = curve.getPoint(1);
    const tangent = curve.getTangent(1).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    return { position: end.clone().addScaledVector(tangent, -0.08), quaternion: q };
  }, [curve]);

  return (
    <mesh position={position} quaternion={quaternion} raycast={() => null}>
      <coneGeometry args={[0.07, 0.18, 16]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
    </mesh>
  );
}

function StaticLink({
  start,
  end,
  color,
  opacity,
  active,
}: {
  start: Vec3;
  end: Vec3;
  color: string;
  opacity: number;
  active: boolean;
}) {
  const curve = useMemo(() => buildCurve(start, end), [start, end]);
  const points = useMemo(() => curve.getPoints(44), [curve]);

  return (
    <>
      <Line
        points={points}
        color={color}
        lineWidth={active ? 1.8 : 1.1}
        transparent
        opacity={opacity}
        depthWrite={false}
      />
      <ArrowHead curve={curve} color={color} opacity={active ? 0.95 : 0.35} />
      {active && <FlowPulse curve={curve} color={color} />}
    </>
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
          start: [stageXs[sourceIndex] ?? 0, sourceFrame.topY + 0.06, 0],
          end: [
            stageXs[instruction.stage] ?? 0,
            destinationLayer.y + SCENE_LAYOUT.layerHeight / 2 + 0.06,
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
          opacity={link.active ? 0.95 : 0.28}
          active={link.active}
        />
      ))}
    </group>
  );
});
