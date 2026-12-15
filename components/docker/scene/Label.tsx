"use client";

import { memo, useEffect, useMemo } from "react";
import * as THREE from "three";

const MONO_FONT = 'ui-monospace, "SFMono-Regular", "Cascadia Code", Menlo, monospace';
const CANVAS_HEIGHT = 26;
const MIN_CANVAS_WIDTH = 84;
const TEXT_SCALE = 4;
const FONT = `600 12px ${MONO_FONT}`;

export type SceneCaptionProps = {
  text: string;
  color: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  worldHeight?: number;
  opacity?: number;
  renderOrder?: number;
};

export const SceneCaption = memo(function SceneCaption({
  text,
  color,
  position,
  rotation,
  worldHeight = 0.2,
  opacity = 0.85,
  renderOrder = 8,
}: SceneCaptionProps) {
  const label = useMemo(() => {
    if (typeof document === "undefined") return null;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.font = FONT;
    const textWidth = Math.ceil(ctx.measureText(text.toUpperCase()).width);
    const canvasWidth = Math.max(MIN_CANVAS_WIDTH, textWidth + 8);

    canvas.width = canvasWidth * TEXT_SCALE;
    canvas.height = CANVAS_HEIGHT * TEXT_SCALE;
    ctx.scale(TEXT_SCALE, TEXT_SCALE);
    ctx.clearRect(0, 0, canvasWidth, CANVAS_HEIGHT);
    ctx.font = FONT;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text.toUpperCase(), canvasWidth / 2, CANVAS_HEIGHT / 2 + 1);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;

    return { texture, aspect: canvasWidth / CANVAS_HEIGHT };
  }, [text, color]);

  useEffect(() => {
    return () => {
      label?.texture.dispose();
    };
  }, [label]);

  if (!label) return null;

  const width = worldHeight * label.aspect;

  return (
    <group position={position} rotation={rotation}>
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
