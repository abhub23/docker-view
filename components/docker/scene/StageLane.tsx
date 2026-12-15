"use client";

import { memo, useEffect, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { type Instruction, type Stage } from "@/lib/dockerfile";
import {
  SCENE_LAYOUT,
  configRailLayout,
  keywordColor,
  type ScenePalette,
  type SceneTheme,
  type StageConfigToken,
  type StageFrame,
} from "@/lib/dockerfile-scene";
import { SceneCaption } from "./Label";

const {
  padHeight,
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

function useHoverCursor() {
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
      },
      onPointerOut: (event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        setHovered(false);
      },
    },
  };
}

function Slab({
  instruction,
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
  onSelectStep,
}: {
  instruction: Instruction;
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
  onSelectStep: (index: number) => void;
}) {
  const { bind } = useHoverCursor();
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);

  useFrame((_, delta) => {
    if (progressRef.current >= 1) return;
    progressRef.current = Math.min(1, progressRef.current + Math.min(delta, 0.05) / 0.42);
    const eased = 1 - Math.pow(1 - progressRef.current, 3);
    const group = groupRef.current;
    if (!group) return;
    group.position.y = y + (1 - eased) * 0.6;
    const scale = 0.96 + 0.04 * eased;
    group.scale.setScalar(scale);
  });

  return (
    <group ref={groupRef} position={[0, y + 0.6, 0]}>
      <RoundedBox
        args={[width, height, depth]}
        radius={radius}
        smoothness={3}
        onClick={(event) => {
          event.stopPropagation();
          onSelectStep(instruction.index);
        }}
        {...bind}
      >
        <meshStandardMaterial
          color={color}
          roughness={0.62}
          metalness={0.08}
          transparent={dimmed}
          opacity={dimmed ? 0.5 : 1}
        />
      </RoundedBox>

      {label && (
        <SceneCaption
          text={label}
          color={labelColor}
          position={[0, 0, depth / 2 + 0.012]}
          worldHeight={0.2}
          opacity={active ? 0.95 : 0.85}
          renderOrder={9}
        />
      )}
    </group>
  );
}

function SettingPeg({
  token,
  y,
  palette,
  theme,
  active,
  dimmed,
  onSelectStep,
}: {
  token: StageConfigToken;
  y: number;
  palette: ScenePalette;
  theme: SceneTheme;
  active: boolean;
  dimmed: boolean;
  onSelectStep: (index: number) => void;
}) {
  const { hovered, bind } = useHoverCursor();
  const { instruction } = token;
  const groupRef = useRef<THREE.Group>(null);
  const currentY = useRef(y + 0.25);
  const progressRef = useRef(0);

  useFrame((_, delta) => {
    progressRef.current = Math.min(1, progressRef.current + Math.min(delta, 0.05) / 0.3);
    const eased = 1 - Math.pow(1 - progressRef.current, 3);
    const group = groupRef.current;
    if (!group) return;
    currentY.current += (y - currentY.current) * (1 - Math.exp(-Math.min(delta, 0.05) * 12));
    group.position.y = currentY.current + (1 - eased) * 0.25;
    group.scale.setScalar(0.4 + 0.6 * eased);
  });

  return (
    <group ref={groupRef} position={[configX, y + 0.25, 0.1]}>
      <RoundedBox
        args={[0.2, 0.2, 0.2]}
        radius={0.045}
        smoothness={2}
        onClick={(event) => {
          event.stopPropagation();
          onSelectStep(instruction.index);
        }}
        {...bind}
      >
        <meshStandardMaterial
          color={active ? palette.active : keywordColor(instruction.keyword, theme)}
          roughness={0.55}
          metalness={0.08}
          transparent={dimmed}
          opacity={dimmed ? 0.45 : hovered ? 0.85 : 1}
        />
      </RoundedBox>
    </group>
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
};

export const StageLane = memo(function StageLane({
  stage,
  frame,
  x,
  theme,
  palette,
  current,
  onSelectStep,
}: StageLaneProps) {
  const { hovered: padHovered, bind: padBind } = useHoverCursor();
  const compact = useThree((state) => state.size.width < 520);
  const archived = frame.status === "complete" && !frame.isFinal;
  const queued = frame.status === "queued";
  const active = frame.status === "active";
  const fromInstruction = stage.instructions[0];

  const rail = configRailLayout(frame.configTokens.length, frame.topY);
  const stageName = stage.alias ?? (frame.isFinal ? "final image" : "build stage");
  const shortStageName =
    stageName.length > 20 ? `${stageName.slice(0, 19)}…` : stageName;
  const stageLabel = `Stage ${stage.index + 1} · ${shortStageName}`;
  const showLayerLabels = active && !compact;

  return (
    <group position={[x, 0, 0]}>
      <RoundedBox
        args={[4.4, padHeight, 2.9]}
        radius={0.04}
        smoothness={2}
        position={[0, padHeight / 2, 0]}
        onClick={(event) => {
          event.stopPropagation();
          if (fromInstruction) onSelectStep(fromInstruction.index);
        }}
        {...padBind}
      >
        <meshStandardMaterial
          color={palette.pad}
          roughness={0.85}
          metalness={0}
          transparent
          opacity={queued ? 0.55 : padHovered ? 1 : 0.9}
        />
      </RoundedBox>

      {!compact && (
        <SceneCaption
          text={stageLabel}
          color={palette.label}
          position={[0, padHeight / 2, 1.458]}
          worldHeight={0.26}
          opacity={active ? 0.95 : queued ? 0.5 : 0.7}
          renderOrder={10}
        />
      )}

      {frame.baseRevealed && fromInstruction && (
        <Slab
          instruction={fromInstruction}
          y={baseCenterY}
          width={baseWidth}
          height={baseHeight}
          depth={baseDepth}
          radius={0.06}
          color={
            fromInstruction.index === current
              ? palette.active
              : keywordColor(fromInstruction.keyword, theme)
          }
          label={
            showLayerLabels ? truncateLabel(fromInstruction.title) : undefined
          }
          labelColor={palette.label}
          active={fromInstruction.index === current}
          dimmed={archived}
          onSelectStep={onSelectStep}
        />
      )}

      {frame.layers.map((layer) => {
        if (!layer.revealed) return null;
        const isActive = layer.instruction.index === current;
        return (
          <Slab
            key={layer.instruction.id}
            instruction={layer.instruction}
            y={layer.y}
            width={layerWidth}
            height={layerHeight}
            depth={layerDepth}
            radius={0.05}
            color={isActive ? palette.active : keywordColor(layer.instruction.keyword, theme)}
            label={showLayerLabels ? truncateLabel(layer.instruction.title) : undefined}
            labelColor={palette.label}
            active={isActive}
            dimmed={archived}
            onSelectStep={onSelectStep}
          />
        );
      })}

      {frame.baseRevealed && frame.configTokens.length > 0 && (
        <>
          {frame.configTokens.length > 1 && (
            <mesh
              position={[configX, (rail.topY + rail.bottomY) / 2, 0.04]}
              raycast={() => null}
            >
              <cylinderGeometry
                args={[0.01, 0.01, Math.max(0.3, rail.topY - rail.bottomY + 0.12), 6]}
              />
              <meshBasicMaterial color={palette.rail} transparent opacity={0.6} toneMapped={false} />
            </mesh>
          )}

          {frame.configTokens.map((token, index) => (
            <SettingPeg
              key={token.instruction.id}
              token={token}
              y={rail.positions[index] ?? rail.centerY}
              palette={palette}
              theme={theme}
              active={token.instruction.index === current}
              dimmed={archived}
              onSelectStep={onSelectStep}
            />
          ))}
        </>
      )}
    </group>
  );
});
