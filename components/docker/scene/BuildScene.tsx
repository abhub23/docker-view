"use client";

import { useEffect, useMemo, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import type { DockerfileModel } from "@/lib/dockerfile";
import {
  SCENE_LAYOUT,
  computeStageFrame,
  scenePalette,
  stageX,
  type SceneHover,
  type SceneTheme,
} from "@/lib/dockerfile-scene";
import { StageLane } from "./StageLane";
import { StepActors } from "./StepActors";
import { CameraRig } from "./CameraRig";

function OverlayProjector({
  labelPositions,
  labelRefs,
  tooltipAnchor,
  tooltipRef,
}: {
  labelPositions: [number, number, number][];
  labelRefs?: RefObject<(HTMLDivElement | null)[]>;
  tooltipAnchor: [number, number, number] | null;
  tooltipRef?: RefObject<HTMLDivElement | null>;
}) {
  const vec = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera, size }) => {
    const project = (position: [number, number, number]) => {
      vec.set(position[0], position[1], position[2]).project(camera);
      return {
        x: (vec.x * 0.5 + 0.5) * size.width,
        y: (-vec.y * 0.5 + 0.5) * size.height,
        visible: vec.z > -1 && vec.z < 1,
      };
    };

    if (labelRefs?.current) {
      labelPositions.forEach((position, index) => {
        const el = labelRefs.current?.[index];
        if (!el) return;
        const point = project(position);
        el.style.transform = `translate3d(${point.x}px, ${point.y}px, 0) translate(-50%, -50%)`;
        el.style.opacity = point.visible ? "1" : "0";
      });
    }

    if (tooltipRef?.current && tooltipAnchor) {
      const point = project(tooltipAnchor);
      tooltipRef.current.style.transform = `translate3d(${point.x}px, ${point.y - 12}px, 0) translate(-50%, -100%)`;
      tooltipRef.current.style.opacity = point.visible ? "1" : "0";
    }
  });

  return null;
}

function SceneContents({
  model,
  current,
  theme,
  resetSignal,
  onSelectStep,
  onHover,
  labelRefs,
  tooltipRef,
  tooltipAnchor = null,
}: BuildSceneProps) {
  const palette = scenePalette(theme);
  const lowPower = useThree((state) => state.size.width < 700);
  const dark = theme === "dark";

  const frames = useMemo(
    () => model.stages.map((stage) => computeStageFrame(stage, current, model.stages.length)),
    [model, current]
  );
  const stageXs = useMemo(
    () => model.stages.map((_, index) => stageX(index, model.stages.length)),
    [model.stages]
  );

  useEffect(() => {
    onHover?.(null);
  }, [current, onHover]);

  const activeStep = model.instructions[current] ?? model.instructions[0];
  const activeFrame = activeStep ? frames[activeStep.stage] : undefined;
  const maxTopY = frames.reduce((max, frame) => Math.max(max, frame.topY), 0);
  const shadowSpan = Math.max(8, (model.stages.length * SCENE_LAYOUT.stageSpacing) / 2 + 4);

  const labelPositions = useMemo(
    () =>
      model.stages.map(
        (_, index) =>
          [stageXs[index] ?? 0, (frames[index]?.topY ?? 0) + 0.62, 0] as [number, number, number]
      ),
    [model.stages, stageXs, frames]
  );

  if (!activeStep || !activeFrame) return null;

  return (
    <>
      <ambientLight intensity={dark ? 0.55 : 0.7} />
      <hemisphereLight
        args={[dark ? "#cfe2ff" : "#ffffff", dark ? "#0b0c0e" : "#e7e9ed", dark ? 0.35 : 0.45]}
      />
      <directionalLight
        castShadow
        position={[6, 11, 7]}
        intensity={dark ? 2.1 : 1.55}
        color={dark ? "#eaf2ff" : "#ffffff"}
        shadow-mapSize-width={lowPower ? 1024 : 2048}
        shadow-mapSize-height={lowPower ? 1024 : 2048}
        shadow-camera-left={-shadowSpan}
        shadow-camera-right={shadowSpan}
        shadow-camera-top={shadowSpan * 0.75}
        shadow-camera-bottom={-shadowSpan * 0.75}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <directionalLight
        position={[-7, 5, -5]}
        intensity={dark ? 0.5 : 0.4}
        color={dark ? "#9fc4ff" : "#dfe9ff"}
      />
      <directionalLight
        position={[0, 3, -9]}
        intensity={dark ? 0.45 : 0.3}
        color={dark ? "#ffd7a8" : "#fff1dd"}
      />

      <ContactShadows
        position={[0, 0.001, 0]}
        opacity={dark ? 0.55 : 0.32}
        scale={Math.max(12, model.stages.length * SCENE_LAYOUT.stageSpacing + 6)}
        blur={2.4}
        far={4}
        resolution={lowPower ? 256 : 512}
        color={dark ? "#000000" : "#1f2733"}
      />

      {model.stages.map((stage, index) => {
        const frame = frames[index];
        if (!frame) return null;
        return (
          <StageLane
            key={stage.index}
            stage={stage}
            frame={frame}
            x={stageXs[index] ?? 0}
            theme={theme}
            palette={palette}
            current={current}
            onSelectStep={onSelectStep}
            onHover={onHover}
          />
        );
      })}

      <StepActors
        model={model}
        frames={frames}
        stageXs={stageXs}
        current={current}
        palette={palette}
      />

      <CameraRig
        stageX={stageXs[activeStep.stage] ?? 0}
        topY={maxTopY}
        stageCount={model.stages.length}
        resetSignal={resetSignal}
      />

      <OverlayProjector
        labelPositions={labelPositions}
        labelRefs={labelRefs}
        tooltipAnchor={tooltipAnchor}
        tooltipRef={tooltipRef}
      />
    </>
  );
}

export type BuildSceneProps = {
  model: DockerfileModel;
  current: number;
  theme: SceneTheme;
  resetSignal: number;
  onSelectStep: (index: number) => void;
  onHover?: (hover: SceneHover | null) => void;
  labelRefs?: RefObject<(HTMLDivElement | null)[]>;
  tooltipRef?: RefObject<HTMLDivElement | null>;
  tooltipAnchor?: [number, number, number] | null;
};

export default function BuildScene(props: BuildSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [6.5, 5.2, 9.4], fov: 38, near: 0.1, far: 150 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ touchAction: "none" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.04;
        gl.shadowMap.type = THREE.PCFShadowMap;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <SceneContents {...props} />
    </Canvas>
  );
}
