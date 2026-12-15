"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

const FOV = 38;
const OFFSET_DIRECTION = new THREE.Vector3(0, 0, 1);

function computePose(
  stageX: number,
  topY: number,
  width: number,
  height: number
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const aspect = width / Math.max(1, height);
  const fovRadians = THREE.MathUtils.degToRad(FOV);
  const tanHalfFov = Math.tan(fovRadians / 2);

  const topBound = Math.max(2.2, topY + 1.4);
  const bottomBound = -0.15;
  const contentHeight = Math.max(3.6, topBound - bottomBound);
  const centerY = (topBound + bottomBound) / 2;
  // Bias the target down slightly so the stage clears the bottom playback bar.
  const target = new THREE.Vector3(stageX + 0.1, Math.max(1.05, centerY - 0.18), 0.05);

  const halfWidth = 3.0;
  const verticalDistance = contentHeight / 2 / tanHalfFov;
  const horizontalDistance = halfWidth / (tanHalfFov * Math.max(0.35, aspect));
  const distance = Math.min(27, Math.max(7, Math.max(verticalDistance, horizontalDistance) * 1.05));

  const position = target.clone().addScaledVector(OFFSET_DIRECTION, distance);
  return { position, target };
}

export type CameraRigProps = {
  stageX: number;
  topY: number;
  resetSignal: number;
};

export function CameraRig({ stageX, topY, resetSignal }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size } = useThree();

  const latestRef = useRef({ topY, width: size.width, height: size.height });
  const initializedRef = useRef(false);
  const prevStageXRef = useRef(stageX);
  const lastResetRef = useRef(resetSignal);

  useEffect(() => {
    latestRef.current = { topY, width: size.width, height: size.height };
  }, [topY, size.width, size.height]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const { topY: latestTopY, width, height } = latestRef.current;
    const pose = computePose(stageX, latestTopY, width, height);
    const resetRequested = resetSignal !== lastResetRef.current;
    const stageChanged = prevStageXRef.current !== stageX;
    lastResetRef.current = resetSignal;
    prevStageXRef.current = stageX;

    if (!initializedRef.current || resetRequested) {
      initializedRef.current = true;
      camera.position.copy(pose.position);
      controls.target.copy(pose.target);
      controls.update();
      return;
    }

    if (stageChanged) {
      const offset = camera.position.clone().sub(controls.target);
      const distance = offset.length();
      if (distance > 0.01) {
        camera.position.copy(pose.target).addScaledVector(offset.normalize(), distance);
      } else {
        camera.position.copy(pose.position);
      }
      controls.target.copy(pose.target);
      controls.update();
    }
  }, [stageX, resetSignal, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.12}
      rotateSpeed={0.7}
      zoomSpeed={0.8}
      minDistance={5.5}
      maxDistance={26}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2}
    />
  );
}
