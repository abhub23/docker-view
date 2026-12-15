"use client";

import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Grid } from "@react-three/drei";
import * as THREE from "three";
import type { DockerfileModel } from "@/lib/dockerfile";
import {
  computeStageFrame,
  scenePalette,
  stageX,
  type ScenePalette,
  type SceneTheme,
} from "@/lib/dockerfile-scene";
import { StageLane } from "./StageLane";
import { StepActors } from "./StepActors";
import { CameraRig } from "./CameraRig";

function Floor({ palette }: { palette: ScenePalette }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} raycast={() => null}>
        <circleGeometry args={[60, 64]} />
        <meshStandardMaterial color={palette.floor} roughness={0.98} metalness={0} />
      </mesh>
      <Grid
        position={[0, -0.02, 0]}
        args={[70, 70]}
        cellSize={1}
        cellThickness={0.5}
        cellColor={palette.grid}
        sectionSize={5}
        sectionThickness={0.6}
        sectionColor={palette.gridStrong}
        fadeDistance={32}
        fadeStrength={1.4}
        infiniteGrid={false}
        followCamera={false}
      />
    </group>
  );
}

function SceneContents({
  model,
  current,
  theme,
  resetSignal,
  onSelectStep,
}: BuildSceneProps) {
  const palette = scenePalette(theme);

  const frames = useMemo(
    () => model.stages.map((stage) => computeStageFrame(stage, current, model.stages.length)),
    [model, current]
  );

  const stageXs = useMemo(
    () => model.stages.map((_, index) => stageX(index, model.stages.length)),
    [model.stages]
  );

  const activeStep = model.instructions[current] ?? model.instructions[0];
  const activeFrame = activeStep ? frames[activeStep.stage] : undefined;
  const maxTopY = frames.reduce((max, frame) => Math.max(max, frame.topY), 0);

  if (!activeStep || !activeFrame) return null;

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.bg, 26, 54]} />

      <ambientLight intensity={theme === "dark" ? 0.9 : 1.15} />
      <directionalLight
        position={[7, 13, 9]}
        intensity={theme === "dark" ? 2.1 : 1.9}
        color="#ffffff"
      />
      <directionalLight position={[-8, 6, -5]} intensity={0.4} color="#ffffff" />

      <Floor palette={palette} />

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
        resetSignal={resetSignal}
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
};

export default function BuildScene(props: BuildSceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [6.5, 5.2, 9.4], fov: 38, near: 0.1, far: 130 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ touchAction: "none" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <SceneContents {...props} />
    </Canvas>
  );
}
