import { type DockerfileModel, type Instruction, type Stage } from "@/lib/dockerfile";

export type SceneTheme = "light" | "dark";

export type SceneHover = {
  keyword: string;
  title: string;
  sizeMb: number;
  showSize: boolean;
  anchor: [number, number, number];
};

export const SCENE_LAYOUT = {
  stageSpacing: 4.8,
  padWidth: 3.6,
  padDepth: 2.5,
  padHeight: 0.18,
  padRadius: 0.12,
  baseWidth: 3.0,
  baseDepth: 1.9,
  baseHeight: 0.34,
  baseCenterY: 0.35,
  baseTopY: 0.52,
  layerWidth: 2.8,
  layerDepth: 1.7,
  layerHeight: 0.22,
  layerGap: 0.06,
  layerStep: 0.28,
  firstLayerCenterY: 0.69,
  configX: 1.95,
} as const;

export type StageConfigToken = {
  instruction: Instruction;
  slot: number;
};

export type StageFrame = {
  stageIndex: number;
  baseRevealed: boolean;
  revealedInstructions: Instruction[];
  allRevealed: boolean;
  layers: {
    instruction: Instruction;
    order: number;
    y: number;
    revealed: boolean;
  }[];
  revealedLayerCount: number;
  topY: number;
  configTokens: StageConfigToken[];
  activeInstruction: Instruction | null;
  status: "queued" | "active" | "complete";
  isFinal: boolean;
  ready: boolean;
};

export const CONFIG_KEYWORDS = new Set([
  "ENV",
  "ARG",
  "EXPOSE",
  "USER",
  "CMD",
  "ENTRYPOINT",
  "WORKDIR",
  "LABEL",
  "VOLUME",
  "HEALTHCHECK",
  "SHELL",
  "ONBUILD",
  "STOPSIGNAL",
  "MAINTAINER",
]);

export function stageX(index: number, count: number): number {
  return (index - (count - 1) / 2) * SCENE_LAYOUT.stageSpacing;
}

export function layerCenterY(order: number): number {
  return SCENE_LAYOUT.firstLayerCenterY + order * SCENE_LAYOUT.layerStep;
}

/** Height of the stack once every layer of the stage is built. */
export function fullStageTopY(stage: Stage): number {
  const layerCount = stage.instructions.filter((instruction) => instruction.layer).length;
  if (layerCount === 0) return SCENE_LAYOUT.baseTopY;
  return layerCenterY(layerCount - 1) + SCENE_LAYOUT.layerHeight / 2;
}

export function stageCompletion(stage: Stage, currentInstructionIndex: number): number {
  if (stage.instructions.length === 0) return 0;
  const done = stage.instructions.filter(
    (instruction) => instruction.index <= currentInstructionIndex
  ).length;
  return done / stage.instructions.length;
}

export function computeStageFrame(
  stage: Stage,
  currentInstructionIndex: number,
  stageCount: number
): StageFrame {
  const baseRevealed = stage.instructions[0]?.index <= currentInstructionIndex;
  const revealedInstructions = stage.instructions.filter(
    (instruction) => instruction.index <= currentInstructionIndex
  );
  const allRevealed =
    stage.instructions.length > 0 && revealedInstructions.length === stage.instructions.length;

  const layerInstructions = stage.instructions.filter((instruction) => instruction.layer);
  const layers = layerInstructions.map((instruction, order) => ({
    instruction,
    order,
    y: layerCenterY(order),
    revealed: instruction.index <= currentInstructionIndex,
  }));
  const revealedLayers = layers.filter((layer) => layer.revealed);

  const topY =
    revealedLayers.length > 0
      ? (revealedLayers[revealedLayers.length - 1]?.y ?? 0) + SCENE_LAYOUT.layerHeight / 2
      : baseRevealed
        ? SCENE_LAYOUT.baseTopY
        : SCENE_LAYOUT.padHeight;

  const configTokens: StageConfigToken[] = revealedInstructions
    .filter((instruction) => CONFIG_KEYWORDS.has(instruction.keyword))
    .map((instruction, slot) => ({ instruction, slot }));

  const activeInstruction =
    stage.instructions.find((instruction) => instruction.index === currentInstructionIndex) ?? null;
  const isFinal = stage.index === stageCount - 1;

  const status: StageFrame["status"] = !baseRevealed
    ? "queued"
    : activeInstruction
      ? "active"
      : "complete";

  return {
    stageIndex: stage.index,
    baseRevealed,
    revealedInstructions,
    allRevealed,
    layers,
    revealedLayerCount: revealedLayers.length,
    topY,
    configTokens,
    activeInstruction,
    status,
    isFinal,
    ready: isFinal && allRevealed,
  };
}

export type ConfigRailLayout = {
  positions: number[];
  gap: number;
  centerY: number;
  topY: number;
  bottomY: number;
};

export function configRailLayout(count: number, stackTopY: number): ConfigRailLayout {
  const centerY = Math.max(1.15, Math.min(2.5, stackTopY * 0.75 + 0.45));
  if (count <= 0) {
    return { positions: [], gap: 0, centerY, topY: centerY, bottomY: centerY };
  }

  const gap = count > 1 ? Math.min(0.4, 1.8 / (count - 1)) : 0;
  const total = gap * (count - 1);
  const startY = centerY + total / 2;
  return {
    positions: Array.from({ length: count }, (_, index) => startY - index * gap),
    gap,
    centerY,
    topY: startY,
    bottomY: startY - total,
  };
}

export function parseCopyFrom(args: string): string | null {
  const match = /--from=(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(args);
  const value = match?.[1] ?? match?.[2] ?? match?.[3] ?? null;
  return value ? value.replace(/^["']|["']$/g, "") : null;
}

export function resolveCopySourceStage(
  instruction: Instruction,
  model: DockerfileModel
): number | null {
  if (instruction.keyword !== "COPY" && instruction.keyword !== "ADD") return null;
  const ref = parseCopyFrom(instruction.args);
  if (!ref) return null;

  if (/^\d+$/.test(ref)) {
    const index = Number(ref);
    if (index >= 0 && index < instruction.stage) return index;
    return null;
  }

  const match = model.stages.find(
    (stage) => stage.alias?.toLowerCase() === ref.toLowerCase()
  );
  if (!match || match.index >= instruction.stage) return null;
  return match.index;
}

export type ScenePalette = {
  theme: SceneTheme;
  bg: string;
  bgTop: string;
  bgBottom: string;
  floor: string;
  grid: string;
  gridStrong: string;
  pad: string;
  padTop: string;
  base: string;
  layer: string;
  edge: string;
  active: string;
  activeEdge: string;
  pin: string;
  rail: string;
  line: string;
  caption: string;
  label: string;
  shadow: string;
};

const PALETTES: Record<SceneTheme, ScenePalette> = {
  dark: {
    theme: "dark",
    bg: "#0b0c0e",
    bgTop: "#1a1e24",
    bgBottom: "#08090b",
    floor: "#111419",
    grid: "#39414e",
    gridStrong: "#5d697b",
    pad: "#1b1f25",
    padTop: "#252a32",
    base: "#4a515b",
    layer: "#5f6772",
    edge: "#d4d4d8",
    active: "#0b93e8",
    activeEdge: "#9ad4f8",
    pin: "#8a9099",
    rail: "#4d5765",
    line: "#7d8592",
    caption: "#aab1bb",
    label: "#f7f8f9",
    shadow: "#000000",
  },
  light: {
    theme: "light",
    bg: "#f4f5f7",
    bgTop: "#ffffff",
    bgBottom: "#e7e9ed",
    floor: "#f2f4f7",
    grid: "#d9dee6",
    gridStrong: "#b7bfcc",
    pad: "#e2e5ea",
    padTop: "#eef0f3",
    base: "#8b9099",
    layer: "#b3b8c1",
    edge: "#3f3f46",
    active: "#008fe2",
    activeEdge: "#00629b",
    pin: "#98a0a9",
    rail: "#b3bac5",
    line: "#98a0a9",
    caption: "#666d78",
    label: "#141518",
    shadow: "#1f2733",
  },
};

export function scenePalette(theme: SceneTheme): ScenePalette {
  return PALETTES[theme];
}

const KEYWORD_COLORS: Record<SceneTheme, Record<string, string>> = {
  dark: {
    FROM: "#8b95a5",
    RUN: "#cfa164",
    COPY: "#66adb7",
    ADD: "#66adb7",
    WORKDIR: "#9cb185",
    ENV: "#a79bc7",
    ARG: "#a79bc7",
    EXPOSE: "#7aa6d4",
    USER: "#c99aaa",
    CMD: "#87ab95",
    ENTRYPOINT: "#87ab95",
    default: "#8a9099",
  },
  light: {
    FROM: "#7c8798",
    RUN: "#c49353",
    COPY: "#58a0aa",
    ADD: "#58a0aa",
    WORKDIR: "#8fa578",
    ENV: "#9a8dbb",
    ARG: "#9a8dbb",
    EXPOSE: "#6b98c9",
    USER: "#bd8c9d",
    CMD: "#6f9b7f",
    ENTRYPOINT: "#6f9b7f",
    default: "#9aa0a8",
  },
};

export function keywordColor(keyword: string, theme: SceneTheme): string {
  const tones = KEYWORD_COLORS[theme];
  return tones[keyword] ?? tones.default;
}
