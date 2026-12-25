"use client";

import { useEffect, useMemo, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Grid, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import type { DockerfileModel } from "@/lib/dockerfile";
import {
  SCENE_LAYOUT,
  computeStageFrame,
  scenePalette,
  stageX,
  type SceneHover,
  type ScenePalette,
  type SceneTheme,
} from "@/lib/dockerfile-scene";
import { StageLane } from "./StageLane";
import { StepActors } from "./StepActors";
import { CameraRig } from "./CameraRig";
import { radialGlowTexture } from "./Glow";

function Floor({
  palette,
  theme,
  lowPower,
}: {
  palette: ScenePalette;
  theme: SceneTheme;
  lowPower: boolean;
}) {
  const glowMap = useMemo(() => radialGlowTexture(), []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} raycast={() => null}>
        <circleGeometry args={[72, 96]} />
        {theme === "dark" && !lowPower ? (
          <MeshReflectorMaterial
            resolution={512}
            blur={[360, 120]}
            mixBlur={1.15}
            mixStrength={2.5}
            mixContrast={1}
            mirror={0.55}
            depthScale={1.05}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color={palette.floor}
            roughness={0.86}
            metalness={0.28}
            envMapIntensity={0.4}
          />
        ) : (
          <meshStandardMaterial
            color={palette.floor}
            roughness={lowPower ? 0.92 : 0.68}
            metalness={0.05}
            envMapIntensity={0.5}
          />
        )}
      </mesh>

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.001, 0]}
        receiveShadow
        renderOrder={1}
        raycast={() => null}
      >
        <planeGeometry args={[110, 110]} />
        <shadowMaterial
          color={palette.shadow}
          transparent
          opacity={theme === "dark" ? 0.42 : 0.3}
          depthWrite={false}
        />
      </mesh>

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.003, 0]}
        renderOrder={2}
        raycast={() => null}
      >
        <planeGeometry args={[30, 22]} />
        <meshBasicMaterial
          map={glowMap}
          color={palette.active}
          transparent
          opacity={theme === "dark" ? 0.055 : 0.012}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <Grid
        position={[0, 0.006, 0]}
        args={[82, 82]}
        cellSize={1}
        cellThickness={0.55}
        cellColor={palette.grid}
        sectionSize={5}
        sectionThickness={0.75}
        sectionColor={palette.gridStrong}
        fadeDistance={36}
        fadeStrength={1.5}
        infiniteGrid={false}
        followCamera={false}
        renderOrder={3}
      />
    </group>
  );
}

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
  const shadowSpan = Math.max(11, (model.stages.length * SCENE_LAYOUT.stageSpacing) / 2 + 6);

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
      <fog attach="fog" args={[palette.bg, 30, 68]} />

      <ambientLight intensity={dark ? 0.32 : 0.5} />
      <directionalLight
        castShadow
        position={[7, 13, 8]}
        intensity={dark ? 2.5 : 1.65}
        color={dark ? "#eaf2ff" : "#ffffff"}
        shadow-mapSize-width={lowPower ? 1024 : 2048}
        shadow-mapSize-height={lowPower ? 1024 : 2048}
        shadow-camera-left={-shadowSpan}
        shadow-camera-right={shadowSpan}
        shadow-camera-top={shadowSpan * 0.75}
        shadow-camera-bottom={-shadowSpan * 0.75}
        shadow-camera-near={1}
        shadow-camera-far={48}
        shadow-bias={-0.0006}
        shadow-normalBias={0.035}
      />
      <directionalLight
        position={[-8, 6, -6]}
        intensity={dark ? 0.55 : 0.5}
        color={dark ? "#9fc4ff" : "#dfe9ff"}
      />
      <directionalLight
        position={[0, 3, -10]}
        intensity={dark ? 0.5 : 0.35}
        color={dark ? "#ffd7a8" : "#fff1dd"}
      />

      <Environment resolution={lowPower ? 64 : 128} frames={1} environmentIntensity={0.55}>
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#ffffff"
          scale={[12, 6, 1]}
          position={[0, 9, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color="#d4e8ff"
          scale={[9, 4, 1]}
          position={[-9, 3, 2]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.05}
          color="#ffe8cd"
          scale={[9, 4, 1]}
          position={[9, 2, 3]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.7}
          color="#ffffff"
          scale={[10, 6, 1]}
          position={[0, 2, -10]}
        />
      </Environment>

      <Floor palette={palette} theme={theme} lowPower={lowPower} />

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
        gl.toneMappingExposure = 1.06;
        gl.shadowMap.type = THREE.PCFShadowMap;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <SceneContents {...props} />
    </Canvas>
  );
}
