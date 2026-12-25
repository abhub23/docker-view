"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, Line, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { formatSize, type Instruction, type Stage } from "@/lib/dockerfile";
import {
  SCENE_LAYOUT,
  configRailLayout,
  keywordColor,
  stageCompletion,
  type ScenePalette,
  type SceneTheme,
  type StageConfigToken,
  type StageFrame,
} from "@/lib/dockerfile-scene";
import { SceneCaption } from "./Label";
import { radialGlowTexture } from "./Glow";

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

const MONO_FONT = 'ui-monospace, "SFMono-Regular", "Cascadia Code", Menlo, monospace';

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

function StepTooltip({
  keyword,
  title,
  sizeMb,
  position,
  palette,
  theme,
  showSize,
}: {
  keyword: string;
  title: string;
  sizeMb: number;
  position: [number, number, number];
  palette: ScenePalette;
  theme: SceneTheme;
  showSize: boolean;
}) {
  const accent = keywordColor(keyword, theme);
  return (
    <Html
      position={position}
      center
      distanceFactor={7}
      zIndexRange={[8, 0]}
      style={{ pointerEvents: "none", userSelect: "none" }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 3,
          width: "max-content",
          maxWidth: 230,
          padding: "6px 9px",
          borderRadius: 8,
          border: `1px solid ${theme === "dark" ? "rgba(255,255,255,0.11)" : "rgba(15,23,42,0.10)"}`,
          background: theme === "dark" ? "rgba(18,20,24,0.94)" : "rgba(255,255,255,0.96)",
          boxShadow: "0 8px 24px rgba(0,0,0,0.28)",
          backdropFilter: "blur(8px)",
          color: palette.label,
          whiteSpace: "nowrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              fontFamily: MONO_FONT,
              fontSize: 9,
              fontWeight: 600,
              letterSpacing: "0.08em",
              color: accent,
            }}
          >
            {keyword}
          </span>
          {showSize && (
            <span
              style={{
                fontFamily: MONO_FONT,
                fontSize: 9,
                color: palette.caption,
                marginLeft: "auto",
              }}
            >
              +{formatSize(sizeMb)}
            </span>
          )}
        </div>
        <span
          style={{
            fontSize: 11,
            fontWeight: 500,
            lineHeight: 1.3,
            whiteSpace: "normal",
          }}
        >
          {title}
        </span>
      </div>
    </Html>
  );
}

const SLAB_REVEAL_DURATION = 0.36;
const SLAB_REVEAL_OFFSET = 0.22;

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
  palette,
  theme,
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
  palette: ScenePalette;
  theme: SceneTheme;
  onSelectStep: (index: number) => void;
}) {
  const { hovered, bind } = useHoverCursor();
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
    group.position.y = y + (1 - eased) * SLAB_REVEAL_OFFSET + liftRef.current * 0.04;
    group.scale.setScalar((0.97 + 0.03 * eased) * (1 + liftRef.current * 0.01));

    const material = materialRef.current;
    if (material) {
      material.color.lerp(surface, 1 - Math.exp(-step * 10));
      material.roughness += ((active ? 0.36 : 0.46) - material.roughness) * (1 - Math.exp(-step * 10));
      const target = active ? 0.26 : hovered ? 0.12 : 0;
      material.emissiveIntensity += (target - material.emissiveIntensity) * (1 - Math.exp(-step * 10));
    }

    const glow = glowRef.current;
    if (glow) {
      const target = active ? 0.26 : 0;
      glow.opacity += (target - glow.opacity) * (1 - Math.exp(-step * 8));
    }
  });

  return (
    <group ref={groupRef} position={[0, y + SLAB_REVEAL_OFFSET, 0]}>
      <sprite
        position={[0, 0, -depth / 2 - 0.06]}
        scale={[width * 2.0, height * 9, 1]}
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
          worldHeight={0.265}
          opacity={active ? 0.98 : 0.88}
          renderOrder={9}
        />
      )}

      {hovered && (
        <StepTooltip
          keyword={instruction.keyword}
          title={instruction.title}
          sizeMb={instruction.sizeMb}
          position={[0, height / 2 + 0.26, depth * 0.35]}
          palette={palette}
          theme={theme}
          showSize={instruction.layer}
        />
      )}
    </group>
  );
}

const PEG_REVEAL_DURATION = 0.26;
const PEG_REVEAL_OFFSET = 0.16;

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
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const currentY = useRef(y + PEG_REVEAL_OFFSET);
  const progressRef = useRef(0);

  const surface = useMemo(() => {
    const base = new THREE.Color(
      active ? palette.active : keywordColor(instruction.keyword, theme)
    );
    if (dimmed) base.lerp(new THREE.Color(palette.pad), 0.45);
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
    group.scale.setScalar((0.55 + 0.45 * eased) * (hovered ? 1.08 : 1));

    const material = materialRef.current;
    if (!material) return;
    material.color.lerp(surface, 1 - Math.exp(-step * 10));
    const target = active ? 0.45 : hovered ? 0.22 : 0;
    material.emissiveIntensity += (target - material.emissiveIntensity) * (1 - Math.exp(-step * 10));
  });

  return (
    <group ref={groupRef} position={[configX, y + PEG_REVEAL_OFFSET, 0.1]}>
      <RoundedBox
        args={[0.2, 0.2, 0.2]}
        radius={0.055}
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

      {hovered && (
        <StepTooltip
          keyword={instruction.keyword}
          title={truncateLabel(`${instruction.keyword} ${instruction.args}`.trim(), 34)}
          sizeMb={0}
          position={[0, 0.34, 0.1]}
          palette={palette}
          theme={theme}
          showSize={false}
        />
      )}
    </group>
  );
}

function PadGlow({ active, palette }: { active: boolean; palette: ScenePalette }) {
  const materialRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame((_, delta) => {
    const material = materialRef.current;
    if (!material) return;
    const step = Math.min(delta, 0.05);
    const target = active ? 0.32 : 0;
    material.opacity += (target - material.opacity) * (1 - Math.exp(-step * 10));
  });

  return (
    <RoundedBox
      args={[padWidth + 0.08, 0.05, padDepth + 0.08]}
      radius={0.045}
      smoothness={2}
      position={[0, 0.02, 0]}
      raycast={() => null}
    >
      <meshBasicMaterial
        ref={materialRef}
        color={palette.active}
        transparent
        opacity={0}
        toneMapped={false}
        depthWrite={false}
      />
    </RoundedBox>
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
  const shortStageName = stageName.length > 20 ? `${stageName.slice(0, 19)}…` : stageName;
  const stageLabel = `Stage ${stage.index + 1} · ${shortStageName}`;

  const completion = stageCompletion(stage, current);
  const barWidth = 2.4;
  const activeLabel = theme === "light" ? "#ffffff" : palette.label;

  return (
    <group position={[x, 0, 0]}>
      <PadGlow active={active} palette={palette} />

      <RoundedBox
        args={[padWidth, padHeight, padDepth]}
        radius={padRadius}
        smoothness={3}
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
        args={[padWidth - 0.26, 0.05, padDepth - 0.26]}
        radius={0.035}
        smoothness={2}
        position={[0, padHeight + 0.012, 0]}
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

      {!compact && (
        <SceneCaption
          text={stageLabel}
          color={palette.label}
          position={[0, padHeight * 0.66, padDepth / 2 + 0.006]}
          worldHeight={0.255}
          opacity={active ? 0.98 : queued ? 0.45 : 0.72}
          renderOrder={10}
        />
      )}

      <group position={[0, padHeight * 0.14, padDepth / 2 + 0.008]}>
        <mesh raycast={() => null}>
          <planeGeometry args={[barWidth, 0.036]} />
          <meshBasicMaterial
            color={palette.rail}
            transparent
            opacity={queued ? 0.35 : 0.6}
            toneMapped={false}
          />
        </mesh>
        {completion > 0 && (
          <mesh
            position={[-barWidth / 2 + (barWidth * completion) / 2, 0, 0.002]}
            raycast={() => null}
          >
            <planeGeometry args={[Math.max(0.01, barWidth * completion), 0.036]} />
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
          y={baseCenterY}
          width={baseWidth}
          height={baseHeight}
          depth={baseDepth}
          radius={0.07}
          color={
            fromInstruction.index === current
              ? palette.active
              : keywordColor(fromInstruction.keyword, theme)
          }
          label={
            fromInstruction.index === current && !compact
              ? truncateLabel(fromInstruction.title, 24)
              : undefined
          }
          labelColor={theme === "light" ? "#ffffff" : palette.label}
          active={fromInstruction.index === current}
          dimmed={archived}
          palette={palette}
          theme={theme}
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
            radius={0.055}
            color={isActive ? palette.active : keywordColor(layer.instruction.keyword, theme)}
            label={
              isActive && !compact ? truncateLabel(layer.instruction.title, 24) : undefined
            }
            labelColor={isActive ? activeLabel : palette.label}
            active={isActive}
            dimmed={archived}
            palette={palette}
            theme={theme}
            onSelectStep={onSelectStep}
          />
        );
      })}

      {frame.baseRevealed && frame.configTokens.length > 0 && (
        <>
          <Line
            points={[
              [configX, rail.bottomY - 0.14, 0.06],
              [configX, rail.topY + 0.14, 0.06],
            ]}
            color={palette.rail}
            lineWidth={1.8}
            dashed
            dashSize={0.08}
            gapSize={0.055}
            transparent
            opacity={archived ? 0.45 : 0.95}
          />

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
