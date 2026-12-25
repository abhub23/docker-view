"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Line, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { type Instruction, type Stage } from "@/lib/dockerfile";
import {
  SCENE_LAYOUT,
  configRailLayout,
  keywordColor,
  stageCompletion,
  type SceneHover,
  type ScenePalette,
  type SceneTheme,
  type StageConfigToken,
  type StageFrame,
} from "@/lib/dockerfile-scene";
import { radialGlowTexture } from "./Glow";
import { SceneCaption } from "./Label";

const {
  padHeight,
  padWidth,
  padDepth,
  padRadius,
  baseDepth,
  baseHeight,
  baseWidth,
  baseCenterY,
  layerDepth,
  layerHeight,
  layerWidth,
  configX,
} = SCENE_LAYOUT;

function truncateLabel(value: string, max = 32): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function useHoverCursor(onChange?: (hovered: boolean) => void) {
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!hovered) return;
    const previous = document.body.style.cursor;
    document.body.style.cursor = "pointer";
    return () => {
      document.body.style.cursor = previous;
    };
  }, [hovered]);

  return {
    hovered,
    bind: {
      onPointerOver: (event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        setHovered(true);
        onChange?.(true);
      },
      onPointerOut: (event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        setHovered(false);
        onChange?.(false);
      },
    },
  };
}

const SLAB_REVEAL_DURATION = 0.36;
const SLAB_REVEAL_OFFSET = 0.2;

function Slab({
  instruction,
  stageX,
  y,
  width,
  height,
  depth,
  radius,
  color,
  label,
  labelColor,
  active,
  dimmed,
  palette,
  theme,
  onSelectStep,
  onHover,
}: {
  instruction: Instruction;
  stageX: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  radius: number;
  color: string;
  label?: string;
  labelColor: string;
  active: boolean;
  dimmed: boolean;
  palette: ScenePalette;
  theme: SceneTheme;
  onSelectStep: (index: number) => void;
  onHover?: (hover: SceneHover | null) => void;
}) {
  const { hovered, bind } = useHoverCursor((isHovered) => {
    if (isHovered) {
      onHover?.({
        keyword: instruction.keyword,
        title: instruction.title,
        sizeMb: instruction.sizeMb,
        showSize: instruction.layer,
        anchor: [stageX, y + height / 2 + 0.34, depth * 0.3],
      });
    } else {
      onHover?.(null);
    }
  });
  const groupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const glowRef = useRef<THREE.SpriteMaterial>(null);
  const progressRef = useRef(0);
  const liftRef = useRef(0);
  const glowMap = useMemo(() => radialGlowTexture(), []);

  const surface = useMemo(() => {
    const base = new THREE.Color(color);
    if (dimmed) base.lerp(new THREE.Color(palette.pad), theme === "light" ? 0.38 : 0.52);
    return base;
  }, [color, dimmed, palette.pad, theme]);

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.05);
    progressRef.current = Math.min(1, progressRef.current + step / SLAB_REVEAL_DURATION);
    const eased = 1 - Math.pow(1 - progressRef.current, 3);
    liftRef.current += ((hovered ? 1 : 0) - liftRef.current) * (1 - Math.exp(-step * 14));

    const group = groupRef.current;
    if (!group) return;
    group.position.y = y + (1 - eased) * SLAB_REVEAL_OFFSET + liftRef.current * 0.035;
    group.scale.setScalar((0.975 + 0.025 * eased) * (1 + liftRef.current * 0.008));

    const material = materialRef.current;
    if (material) {
      material.color.lerp(surface, 1 - Math.exp(-step * 10));
      material.roughness +=
        ((active ? 0.36 : 0.46) - material.roughness) * (1 - Math.exp(-step * 10));
      const target = active ? 0.22 : hovered ? 0.1 : 0;
      material.emissiveIntensity += (target - material.emissiveIntensity) * (1 - Math.exp(-step * 10));
    }

    const glow = glowRef.current;
    if (glow) {
      const target = active ? 0.22 : 0;
      glow.opacity += (target - glow.opacity) * (1 - Math.exp(-step * 8));
    }
  });

  return (
    <group ref={groupRef} position={[0, y + SLAB_REVEAL_OFFSET, 0]}>
      <sprite
        position={[0, 0, -depth / 2 - 0.05]}
        scale={[width * 1.9, height * 8, 1]}
        renderOrder={4}
        raycast={() => null}
      >
        <spriteMaterial
          ref={glowRef}
          map={glowMap}
          color={palette.active}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      <RoundedBox
        args={[width, height, depth]}
        radius={radius}
        smoothness={4}
        castShadow
        receiveShadow
        onClick={(event) => {
          event.stopPropagation();
          onSelectStep(instruction.index);
        }}
        {...bind}
      >
        <meshStandardMaterial
          ref={materialRef}
          color={`#${surface.getHexString()}`}
          emissive={active ? palette.active : color}
          emissiveIntensity={0}
          roughness={active ? 0.36 : 0.46}
          metalness={0.18}
          envMapIntensity={dimmed ? 0.45 : 1.0}
        />
      </RoundedBox>

      {label && (
        <SceneCaption
          text={label}
          color={labelColor}
          position={[0, 0, depth / 2 + 0.012]}
          worldHeight={Math.min(0.26, height * 0.72)}
          maxWidth={width * 0.86}
          opacity={active ? 0.98 : 0.88}
          renderOrder={9}
        />
      )}
    </group>
  );
}

const PEG_REVEAL_DURATION = 0.26;
const PEG_REVEAL_OFFSET = 0.14;

function SettingPeg({
  token,
  stageX,
  y,
  palette,
  theme,
  active,
  dimmed,
  onSelectStep,
  onHover,
}: {
  token: StageConfigToken;
  stageX: number;
  y: number;
  palette: ScenePalette;
  theme: SceneTheme;
  active: boolean;
  dimmed: boolean;
  onSelectStep: (index: number) => void;
  onHover?: (hover: SceneHover | null) => void;
}) {
  const { instruction } = token;
  const { hovered, bind } = useHoverCursor((isHovered) => {
    if (isHovered) {
      onHover?.({
        keyword: instruction.keyword,
        title: truncateLabel(`${instruction.keyword} ${instruction.args}`.trim(), 34),
        sizeMb: 0,
        showSize: false,
        anchor: [stageX + configX, y + 0.36, 0.2],
      });
    } else {
      onHover?.(null);
    }
  });
  const groupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const glowRef = useRef<THREE.SpriteMaterial>(null);
  const currentY = useRef(y + PEG_REVEAL_OFFSET);
  const progressRef = useRef(0);
  const glowMap = useMemo(() => radialGlowTexture(), []);

  const surface = useMemo(() => {
    const base = new THREE.Color(
      active ? palette.active : keywordColor(instruction.keyword, theme)
    );
    if (dimmed) base.lerp(new THREE.Color(palette.pad), 0.5);
    return base;
  }, [active, dimmed, instruction.keyword, palette, theme]);

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.05);
    progressRef.current = Math.min(1, progressRef.current + step / PEG_REVEAL_DURATION);
    const eased = 1 - Math.pow(1 - progressRef.current, 3);
    const group = groupRef.current;
    if (!group) return;
    currentY.current += (y - currentY.current) * (1 - Math.exp(-step * 12));
    group.position.y = currentY.current + (1 - eased) * PEG_REVEAL_OFFSET;
    group.scale.setScalar((0.6 + 0.4 * eased) * (active ? 1.15 : hovered ? 1.1 : 1));

    const material = materialRef.current;
    if (material) {
      material.color.lerp(surface, 1 - Math.exp(-step * 10));
      const target = active ? 0.4 : hovered ? 0.2 : 0;
      material.emissiveIntensity += (target - material.emissiveIntensity) * (1 - Math.exp(-step * 10));
    }

    const glow = glowRef.current;
    if (glow) {
      const target = active ? 0.35 : 0;
      glow.opacity += (target - glow.opacity) * (1 - Math.exp(-step * 8));
    }
  });

  return (
    <group ref={groupRef} position={[configX, y + PEG_REVEAL_OFFSET, 0.1]}>
      <sprite position={[0, 0, -0.12]} scale={[0.7, 0.7, 1]} renderOrder={5} raycast={() => null}>
        <spriteMaterial
          ref={glowRef}
          map={glowMap}
          color={palette.active}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      <RoundedBox
        args={[0.2, 0.2, 0.2]}
        radius={0.06}
        smoothness={3}
        castShadow
        onClick={(event) => {
          event.stopPropagation();
          onSelectStep(instruction.index);
        }}
        {...bind}
      >
        <meshStandardMaterial
          ref={materialRef}
          color={`#${surface.getHexString()}`}
          emissive={active ? palette.active : keywordColor(instruction.keyword, theme)}
          emissiveIntensity={0}
          roughness={0.3}
          metalness={0.2}
          envMapIntensity={0.9}
        />
      </RoundedBox>
    </group>
  );
}

function PadGlow({ active, palette }: { active: boolean; palette: ScenePalette }) {
  const materialRef = useRef<THREE.MeshBasicMaterial>(null);
  const glowMap = useMemo(() => radialGlowTexture(), []);

  useFrame((_, delta) => {
    const material = materialRef.current;
    if (!material) return;
    const step = Math.min(delta, 0.05);
    const target = active ? 0.24 : 0;
    material.opacity += (target - material.opacity) * (1 - Math.exp(-step * 8));
  });

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.004, 0]}
      renderOrder={1}
      raycast={() => null}
    >
      <planeGeometry args={[padWidth * 1.9, padDepth * 1.9]} />
      <meshBasicMaterial
        ref={materialRef}
        map={glowMap}
        color={palette.active}
        transparent
        opacity={0}
        depthWrite={false}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

export type StageLaneProps = {
  stage: Stage;
  frame: StageFrame;
  x: number;
  theme: SceneTheme;
  palette: ScenePalette;
  current: number;
  onSelectStep: (index: number) => void;
  onHover?: (hover: SceneHover | null) => void;
};

export const StageLane = memo(function StageLane({
  stage,
  frame,
  x,
  theme,
  palette,
  current,
  onSelectStep,
  onHover,
}: StageLaneProps) {
  const { hovered: padHovered, bind: padBind } = useHoverCursor();
  const compact = useThree((state) => state.size.width < 520);
  const archived = frame.status === "complete" && !frame.isFinal;
  const queued = frame.status === "queued";
  const active = frame.status === "active";
  const fromInstruction = stage.instructions[0];

  const rail = configRailLayout(frame.configTokens.length, frame.topY);
  const completion = stageCompletion(stage, current);
  const barWidth = 2.2;
  const showLayerLabels = active && !compact;
  const activeLabel = theme === "light" ? "#ffffff" : palette.label;

  return (
    <group position={[x, 0, 0]}>
      <PadGlow active={active} palette={palette} />

      <RoundedBox
        args={[padWidth, padHeight, padDepth]}
        radius={Math.min(padRadius, padHeight / 2 - 0.01)}
        smoothness={4}
        position={[0, padHeight / 2, 0]}
        castShadow
        receiveShadow
        onClick={(event) => {
          event.stopPropagation();
          if (fromInstruction) onSelectStep(fromInstruction.index);
        }}
        {...padBind}
      >
        <meshStandardMaterial
          color={palette.pad}
          roughness={0.42}
          metalness={0.32}
          envMapIntensity={0.8}
          transparent
          opacity={queued ? 0.72 : padHovered ? 1 : 0.96}
        />
      </RoundedBox>

      <RoundedBox
        args={[padWidth - 0.24, 0.03, padDepth - 0.24]}
        radius={0.014}
        smoothness={3}
        position={[0, padHeight - 0.005, 0]}
        raycast={() => null}
        receiveShadow
      >
        <meshStandardMaterial
          color={palette.padTop}
          roughness={0.36}
          metalness={0.28}
          envMapIntensity={0.72}
          transparent
          opacity={queued ? 0.6 : 1}
        />
      </RoundedBox>

      <group position={[0, padHeight * 0.5, padDepth / 2 + 0.004]}>
        <mesh raycast={() => null}>
          <planeGeometry args={[barWidth, 0.032]} />
          <meshBasicMaterial
            color={palette.rail}
            transparent
            opacity={queued ? 0.3 : 0.5}
            toneMapped={false}
          />
        </mesh>
        {completion > 0 && (
          <mesh
            position={[-barWidth / 2 + (barWidth * completion) / 2, 0, 0.002]}
            raycast={() => null}
          >
            <planeGeometry args={[Math.max(0.01, barWidth * completion), 0.032]} />
            <meshBasicMaterial
              color={frame.isFinal && frame.ready ? palette.active : palette.activeEdge}
              toneMapped={false}
            />
          </mesh>
        )}
      </group>

      {frame.baseRevealed && fromInstruction && (
        <Slab
          instruction={fromInstruction}
          stageX={x}
          y={baseCenterY}
          width={baseWidth}
          height={baseHeight}
          depth={baseDepth}
          radius={0.08}
          color={
            fromInstruction.index === current
              ? palette.active
              : keywordColor(fromInstruction.keyword, theme)
          }
          label={
            showLayerLabels ? truncateLabel(fromInstruction.title, 32) : undefined
          }
          labelColor={theme === "light" ? "#ffffff" : palette.label}
          active={fromInstruction.index === current}
          dimmed={archived}
          palette={palette}
          theme={theme}
          onSelectStep={onSelectStep}
          onHover={onHover}
        />
      )}

      {frame.layers.map((layer) => {
        if (!layer.revealed) return null;
        const isActive = layer.instruction.index === current;
        return (
          <Slab
            key={layer.instruction.id}
            instruction={layer.instruction}
            stageX={x}
            y={layer.y}
            width={layerWidth}
            height={layerHeight}
            depth={layerDepth}
            radius={0.06}
            color={isActive ? palette.active : keywordColor(layer.instruction.keyword, theme)}
            label={showLayerLabels ? truncateLabel(layer.instruction.title, 32) : undefined}
            labelColor={isActive ? activeLabel : palette.label}
            active={isActive}
            dimmed={archived}
            palette={palette}
            theme={theme}
            onSelectStep={onSelectStep}
            onHover={onHover}
          />
        );
      })}

      {frame.baseRevealed && frame.configTokens.length > 0 && (
        <>
          <Line
            points={[
              [configX, rail.bottomY - 0.12, 0.1],
              [configX, rail.topY + 0.12, 0.1],
            ]}
            color={palette.rail}
            lineWidth={1.2}
            transparent
            opacity={archived ? 0.35 : 0.7}
          />

          {frame.configTokens.map((token, index) => (
            <SettingPeg
              key={token.instruction.id}
              token={token}
              stageX={x}
              y={rail.positions[index] ?? rail.centerY}
              palette={palette}
              theme={theme}
              active={token.instruction.index === current}
              dimmed={archived}
              onSelectStep={onSelectStep}
              onHover={onHover}
            />
          ))}
        </>
      )}
    </group>
  );
});
