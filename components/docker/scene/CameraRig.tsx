"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { SCENE_LAYOUT } from "@/lib/dockerfile-scene";

const FOV = 38;
/** Slightly elevated three-quarter view, normalized. */
const VIEW_DIRECTION = new THREE.Vector3(0, 0.42, 1).normalize();
const MIN_DISTANCE = 6.5;
const MAX_DISTANCE = 32;
const HEIGHT_REFIT_THRESHOLD = 1.15;

type CameraGoal = {
  position: THREE.Vector3;
  target: THREE.Vector3;
  snap: boolean;
};

function computePose(
  stageX: number,
  topY: number,
  stageCount: number,
  width: number,
  height: number
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const aspect = width / Math.max(1, height);
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
  const spacing = SCENE_LAYOUT.stageSpacing;
  const sideMargin = SCENE_LAYOUT.padWidth / 2 + 0.6;

  let targetX = stageX;
  let halfWidth: number;

  if (stageCount <= 3) {
    // Frame the whole row so no stage is cropped.
    targetX = 0;
    halfWidth = ((stageCount - 1) / 2) * spacing + sideMargin;
  } else {
    // Many stages: keep the active stage plus half of each neighbour in view.
    halfWidth = spacing * 0.82 + sideMargin;
  }
  halfWidth = Math.max(2.9, halfWidth);

  const topBound = Math.max(2.4, topY + 1.0);
  const bottomBound = -0.75;
  const contentHeight = Math.max(3.6, topBound - bottomBound);
  const centerY = (topBound + bottomBound) / 2;
  // Bias the target low so the stack sits centred in the open area between the
  // top HUD controls and the playback scrubber.
  const target = new THREE.Vector3(targetX, Math.max(0, centerY - 0.6), 0.05);

  const verticalDistance = contentHeight / 2 / tanHalfFov;
  const horizontalDistance = halfWidth / (tanHalfFov * Math.max(0.45, aspect));
  const distance = THREE.MathUtils.clamp(
    Math.max(verticalDistance, horizontalDistance) * 1.06,
    MIN_DISTANCE,
    MAX_DISTANCE
  );

  const position = target.clone().addScaledVector(VIEW_DIRECTION, distance);
  return { position, target };
}

export type CameraRigProps = {
  stageX: number;
  topY: number;
  stageCount: number;
  resetSignal: number;
};

export function CameraRig({ stageX, topY, stageCount, resetSignal }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const goalRef = useRef<CameraGoal | null>(null);
  const initializedRef = useRef(false);
  const interactingRef = useRef(false);
  const lastResetRef = useRef(resetSignal);
  const lastStageXRef = useRef(stageX);
  const lastCountRef = useRef(stageCount);
  const lastSizeRef = useRef({ width: 0, height: 0 });
  const fitTopRef = useRef(topY);

  const { camera, size } = useThree();

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const reset = resetSignal !== lastResetRef.current;
    const stageChanged = stageX !== lastStageXRef.current || stageCount !== lastCountRef.current;
    const resized = size.width !== lastSizeRef.current.width || size.height !== lastSizeRef.current.height;
    const heightDrift = Math.abs(topY - fitTopRef.current) > HEIGHT_REFIT_THRESHOLD;

    lastResetRef.current = resetSignal;
    lastStageXRef.current = stageX;
    lastCountRef.current = stageCount;
    lastSizeRef.current = { width: size.width, height: size.height };

    if (!initializedRef.current) {
      initializedRef.current = true;
      fitTopRef.current = topY;
      const pose = computePose(stageX, topY, stageCount, size.width, size.height);
      goalRef.current = { ...pose, snap: true };
      return;
    }

    if (!reset && !stageChanged && !resized && !heightDrift) return;

    if (heightDrift) fitTopRef.current = topY;

    const pose = computePose(stageX, topY, stageCount, size.width, size.height);
    goalRef.current = { ...pose, snap: false };
  }, [stageX, topY, stageCount, resetSignal, size.width, size.height]);

  useFrame((_, delta) => {
    const goal = goalRef.current;
    const controls = controlsRef.current;
    if (!goal || !controls) return;

    if (goal.snap) {
      camera.position.copy(goal.position);
      controls.target.copy(goal.target);
      goalRef.current = null;
      controls.update();
      return;
    }

    if (interactingRef.current) {
      goalRef.current = null;
      return;
    }

    const step = Math.min(delta, 0.05);
    const alpha = 1 - Math.exp(-step * 5.2);
    camera.position.lerp(goal.position, alpha);
    controls.target.lerp(goal.target, alpha);
    controls.update();

    const positionSettled = camera.position.distanceToSquared(goal.position) < 0.0008;
    const targetSettled = controls.target.distanceToSquared(goal.target) < 0.0008;
    if (positionSettled && targetSettled) {
      camera.position.copy(goal.position);
      controls.target.copy(goal.target);
      controls.update();
      goalRef.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.09}
      rotateSpeed={0.65}
      zoomSpeed={0.75}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI / 2 - 0.015}
      onStart={() => {
        interactingRef.current = true;
      }}
      onEnd={() => {
        interactingRef.current = false;
      }}
    />
  );
}
