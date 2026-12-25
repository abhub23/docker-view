"use client";

import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const distanceVec = new THREE.Vector3();

const MONO_FONT = 'ui-monospace, "SFMono-Regular", "Cascadia Code", Menlo, monospace';
const FONT = `700 12px ${MONO_FONT}`;
const CANVAS_HEIGHT = 18;
const MIN_CANVAS_WIDTH = 64;
const TEXT_SCALE = 4;
const LETTER_SPACING = 0.65;
const PADDING_X = 8;

function measureSpaced(ctx: CanvasRenderingContext2D, text: string): number {
  let width = 0;
  for (const char of text) width += ctx.measureText(char).width + LETTER_SPACING;
  return Math.max(0, width - LETTER_SPACING);
}

function fillSpaced(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number
): void {
  const width = measureSpaced(ctx, text);
  let x = centerX - width / 2;
  ctx.textAlign = "left";
  for (const char of text) {
    ctx.fillText(char, x, centerY);
    x += ctx.measureText(char).width + LETTER_SPACING;
  }
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export type SceneCaptionProps = {
  text: string;
  color: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  worldHeight?: number;
  opacity?: number;
  renderOrder?: number;
  backdropColor?: string;
  backdropOpacity?: number;
};

export const SceneCaption = memo(function SceneCaption({
  text,
  color,
  position,
  rotation,
  worldHeight = 0.2,
  opacity = 0.85,
  renderOrder = 8,
  backdropColor,
  backdropOpacity = 0.7,
}: SceneCaptionProps) {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);

  // Keep captions legible when the camera pulls back to frame a wider row.
  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    group.getWorldPosition(distanceVec);
    const distance = camera.position.distanceTo(distanceVec);
    group.scale.setScalar(THREE.MathUtils.clamp(distance / 8.5, 1, 1.4));
  });

  const label = useMemo(() => {
    if (typeof document === "undefined") return null;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const content = text.toUpperCase();
    ctx.font = FONT;
    const textWidth = Math.ceil(measureSpaced(ctx, content));
    const padX = backdropColor ? PADDING_X : 2;
    const canvasWidth = Math.max(MIN_CANVAS_WIDTH, textWidth + padX * 2);

    canvas.width = canvasWidth * TEXT_SCALE;
    canvas.height = CANVAS_HEIGHT * TEXT_SCALE;
    ctx.scale(TEXT_SCALE, TEXT_SCALE);
    ctx.clearRect(0, 0, canvasWidth, CANVAS_HEIGHT);
    ctx.font = FONT;
    ctx.textBaseline = "middle";

    if (backdropColor) {
      ctx.fillStyle = backdropColor;
      ctx.globalAlpha = backdropOpacity;
      roundedRect(ctx, 0, 0, canvasWidth, CANVAS_HEIGHT, CANVAS_HEIGHT / 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = color;
    fillSpaced(ctx, content, canvasWidth / 2, CANVAS_HEIGHT / 2 + 0.5);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.anisotropy = 4;
    texture.needsUpdate = true;

    return { texture, aspect: canvasWidth / CANVAS_HEIGHT };
  }, [text, color, backdropColor, backdropOpacity]);

  useEffect(() => {
    return () => {
      label?.texture.dispose();
    };
  }, [label]);

  if (!label) return null;

  const width = worldHeight * label.aspect;

  return (
    <group ref={groupRef} position={position} rotation={rotation}>
      <mesh position={[0, 0, 0.003]} renderOrder={renderOrder} raycast={() => null}>
        <planeGeometry args={[width, worldHeight]} />
        <meshBasicMaterial
          map={label.texture}
          transparent
          opacity={opacity}
          depthWrite={false}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
});
