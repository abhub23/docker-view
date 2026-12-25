"use client";

import { useMemo } from "react";
import * as THREE from "three";

let glowTexture: THREE.Texture | null = null;

/** A soft white radial falloff, tinted by the material that uses it. */
export function radialGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    glowTexture = new THREE.Texture();
    return glowTexture;
  }

  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,0.9)");
  gradient.addColorStop(0.28, "rgba(255,255,255,0.42)");
  gradient.addColorStop(0.55, "rgba(255,255,255,0.14)");
  gradient.addColorStop(0.8, "rgba(255,255,255,0.035)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  glowTexture = texture;
  return texture;
}

export type GlowSpriteProps = {
  color: string;
  size: number | [number, number];
  opacity?: number;
  position?: [number, number, number];
  renderOrder?: number;
  additive?: boolean;
};

export function GlowSprite({
  color,
  size,
  opacity = 0.4,
  position = [0, 0, 0],
  renderOrder = 4,
  additive = true,
}: GlowSpriteProps) {
  const map = useMemo(() => radialGlowTexture(), []);
  const [width, height] = Array.isArray(size) ? size : [size, size];

  return (
    <sprite position={position} scale={[width, height, 1]} renderOrder={renderOrder} raycast={() => null}>
      <spriteMaterial
        map={map}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        toneMapped={false}
        blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending}
      />
    </sprite>
  );
}
