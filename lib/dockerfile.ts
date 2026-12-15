export const DOCKER_DRAFT_KEY = "dockerfile-draft";

export const EXAMPLE_DOCKERFILE = `# Build stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Runtime stage
FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
`;

export const DOCKERFILE_EXAMPLES = {
  node: EXAMPLE_DOCKERFILE,
  python: `FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["python", "app.py"]
`,
  go: `FROM golang:1.24-alpine AS builder
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 go build -o /out/app .

FROM scratch
COPY --from=builder /out/app /app
ENTRYPOINT ["/app"]
`,
  rust: `# Replace my-app with the binary name from Cargo.toml
FROM rust:1.86-slim AS builder
WORKDIR /app
COPY . .
RUN cargo build --release

FROM debian:bookworm-slim
WORKDIR /app
COPY --from=builder /app/target/release/my-app ./my-app
CMD ["./my-app"]
`,
  php: `FROM php:8.4-apache
RUN docker-php-ext-install pdo_mysql opcache
WORKDIR /var/www/html
COPY . .
EXPOSE 80
CMD ["apache2-foreground"]
`,
  java: `FROM maven:3.9-eclipse-temurin-21 AS builder
WORKDIR /app
COPY pom.xml ./
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=builder /app/target/*.jar ./app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
`,
  csharp: `FROM mcr.microsoft.com/dotnet/sdk:10.0 AS builder
WORKDIR /src
COPY *.csproj ./
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=builder /app/publish ./
EXPOSE 8080
ENTRYPOINT ["dotnet", "App.dll"]
`,
} as const;

export const DOCKERFILE_FILENAME_PATTERN =
  /^(Dockerfile|[a-zA-Z0-9_-]+\.Dockerfile|Dockerfile\.[a-zA-Z0-9_-]+)$/i;
const VALID_FROM_INSTRUCTION =
  /^FROM\s+(?:--platform(?:=\S+|\s+\S+)\s+)?(?!-)\S+(?:\s+AS\s+[A-Za-z0-9_][A-Za-z0-9_.-]*)?$/i;
const BINARY_CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;

export type DockerfileUploadResult =
  | { ok: true; filename: string; text: string }
  | { ok: false; errors: string[] };

export function validateDockerfileFilename(filename: string): string | null {
  if (DOCKERFILE_FILENAME_PATTERN.test(filename)) return null;

  const quoted = JSON.stringify(filename || "");
  if (/[/\\]/.test(filename) || filename.includes("..")) {
    return `${quoted} isn't a valid Dockerfile name. File names can't contain path separators or "..".`;
  }
  if (/\s/.test(filename)) {
    return `${quoted} isn't a valid Dockerfile name. File names can't contain spaces.`;
  }
  if (filename.startsWith(".") || filename.endsWith(".")) {
    return `${quoted} isn't a valid Dockerfile name. File names can't start or end with a dot.`;
  }

  return `${quoted} isn't a valid Dockerfile name. Use Dockerfile, <name>.Dockerfile, or Dockerfile.<name> with letters, numbers, underscores, or hyphens.`;
}

export function validateDockerfileContent(source: string): string | null {
  if (!source.trim()) {
    return "The Dockerfile is empty.";
  }

  if (BINARY_CONTROL_CHARACTERS.test(source)) {
    return "The file contains binary data. Upload a UTF-8 plain-text Dockerfile.";
  }

  const hasValidFrom = readLogicalLines(source).some(({ text }) =>
    VALID_FROM_INSTRUCTION.test(text)
  );
  if (!hasValidFrom) {
    return "The Dockerfile needs at least one valid FROM instruction, such as FROM alpine:3.20.";
  }

  return null;
}

/**
 * Validates an uploaded Dockerfile end to end: the filename must match the
 * supported patterns, the bytes must decode as UTF-8 plain text, and the
 * content must contain a valid FROM instruction. All failures are collected
 * so the caller can show every problem at once.
 */
export async function validateDockerfileUpload(file: File): Promise<DockerfileUploadResult> {
  const errors: string[] = [];
  const filenameError = validateDockerfileFilename(file.name);
  if (filenameError) errors.push(filenameError);

  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    return { ok: false, errors: [...errors, "The selected file could not be read."] };
  }

  let text: string | null = null;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    errors.push("The file isn't valid UTF-8 text. Upload a plain-text Dockerfile.");
  }

  if (text !== null) {
    const contentError = validateDockerfileContent(text);
    if (contentError) errors.push(contentError);
  }

  if (errors.length > 0 || text === null) {
    return { ok: false, errors };
  }

  return { ok: true, filename: file.name, text };
}


export type Instruction = {
  id: string;
  /** Position across the whole file. */
  index: number;
  /** 1-based line in the original source. */
  line: number;
  keyword: string;
  args: string;
  raw: string;
  stage: number;
  layer: boolean;
  sizeMb: number;
  title: string;
  detail: string;
  effect: string;
};

export type EnvEntry = { key: string; value: string };

export type Stage = {
  index: number;
  name: string;
  alias: string | null;
  base: string;
  instructions: Instruction[];
  workdir: string;
  user: string;
  exposed: string[];
  env: EnvEntry[];
  cmd: string | null;
  entrypoint: string | null;
  labels: number;
  layerCount: number;
  sizeMb: number;
};

export type Warning = {
  level: "warn" | "info";
  title: string;
  detail: string;
};

export type DockerfileModel = {
  stages: Stage[];
  instructions: Instruction[];
  warnings: Warning[];
  stats: {
    stages: number;
    instructions: number;
    layers: number;
    sizeMb: number;
    base: string;
    multistage: boolean;
  };
  runtime: {
    entrypoint: string | null;
    cmd: string | null;
    user: string;
    workdir: string;
    exposed: string[];
  };
  empty: boolean;
};

const LAYER_KEYWORDS = new Set(["RUN", "COPY", "ADD", "WORKDIR"]);

const KNOWN_KEYWORDS = new Set([
  "FROM",
  "RUN",
  "CMD",
  "LABEL",
  "EXPOSE",
  "ENV",
  "ADD",
  "COPY",
  "ENTRYPOINT",
  "VOLUME",
  "USER",
  "WORKDIR",
  "ARG",
  "ONBUILD",
  "STOPSIGNAL",
  "HEALTHCHECK",
  "SHELL",
  "MAINTAINER",
]);

export function formatSize(mb: number): string {
  if (mb <= 0) return "0 MB";
  if (mb < 1) return "<1 MB";
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
}

function formatInstructionArgs(args: string): string {
  if (!args.startsWith("[") || !args.endsWith("]")) return args;
  try {
    const parsed = JSON.parse(args) as unknown;
    if (Array.isArray(parsed) && parsed.every((item) => typeof item === "string")) {
      return `[${parsed.map((item) => JSON.stringify(item)).join(", ")}]`;
    }
  } catch {
    // Not JSON — leave the shell form untouched.
  }
  return args;
}

/**
 * Formats a Dockerfile without changing its meaning:
 * uppercase keywords, a single space after the keyword, four-space
 * continuation indents, normalized JSON arrays, collapsed blank runs
 * and one trailing newline. Heredocs are left untouched.
 */
export function formatDockerfile(source: string): string {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const output: string[] = [];
  let continuation = false;
  let heredoc: string | null = null;
  let blankPending = false;

  for (const rawLine of lines) {
    if (heredoc) {
      output.push(rawLine.trimEnd());
      if (rawLine.trim() === heredoc) heredoc = null;
      continue;
    }

    const trimmed = rawLine.trim();

    if (continuation) {
      if (!trimmed) continue;
      if (trimmed.startsWith("#")) {
        output.push(`    ${trimmed}`);
        continue;
      }
      output.push(`    ${trimmed}`.trimEnd());
      continuation = trimmed.endsWith("\\");
      continue;
    }

    if (!trimmed) {
      if (output.length > 0) blankPending = true;
      continue;
    }

    if (trimmed.startsWith("#")) {
      if (blankPending) {
        output.push("");
        blankPending = false;
      }
      output.push(trimmed.trimEnd());
      continue;
    }

    if (blankPending) {
      output.push("");
      blankPending = false;
    }

    const match = /^([A-Za-z][A-Za-z0-9]*)\s*([\s\S]*)$/.exec(trimmed);
    if (!match) {
      output.push(trimmed.trimEnd());
      continue;
    }

    const keyword = (match[1] ?? "").toUpperCase();
    let args = formatInstructionArgs((match[2] ?? "").trim());
    if (keyword === "FROM") {
      args = args
        .replace(/\s+/g, " ")
        .trim()
        .replace(/(^|\s)as(?=\s|$)/i, "$1AS");
    }
    const marker = /<<-?\s*(?:"([^"]+)"|'([^']+)'|([A-Za-z_][A-Za-z0-9_]*))/.exec(args);
    if (marker) heredoc = marker[1] ?? marker[2] ?? marker[3] ?? null;

    output.push((args ? `${keyword} ${args}` : keyword).trimEnd());
    continuation = args.endsWith("\\");
  }

  if (output.length === 0) return "";
  return `${output.join("\n").trimEnd()}\n`;
}

/** Rough uncompressed footprint of a base image, in MB. */
export function estimateBaseSizeMb(image: string): number {
  const ref = image.toLowerCase().split("@")[0] ?? image.toLowerCase();
  const repo = ref.replace(/:[^/]*$/, "");
  const last = repo.split("/").pop() ?? repo;
  const slim = ref.includes("slim");

  if (last === "scratch") return 0;
  if (repo.includes("distroless")) return 22;
  if (ref.includes("alpine")) {
    if (last.includes("node")) return 140;
    if (last.includes("python")) return 60;
    if (last.includes("go")) return 260;
    if (last.includes("nginx")) return 50;
    if (last.includes("rust")) return 300;
    return 8;
  }
  if (last.includes("node")) return slim ? 240 : 1120;
  if (last.includes("python")) return slim ? 130 : 1050;
  if (/^(go|golang)$/.test(last)) return 850;
  if (last.includes("rust")) return 1300;
  if (last.includes("nginx")) return 190;
  if (last.includes("redis")) return 130;
  if (last.includes("postgres")) return 440;
  if (last.includes("mysql") || last.includes("mariadb")) return 600;
  if (last.includes("php")) return 500;
  if (last.includes("java") || last.includes("jdk") || last.includes("temurin")) return 470;
  if (last.includes("ubuntu")) return 78;
  if (last.includes("debian")) return 124;
  if (last.includes("busybox")) return 5;
  if (last.includes("dotnet") || last.includes("aspnet")) return 800;
  if (last.includes("httpd")) return 150;
  return 160;
}

function estimateRunMb(command: string): number {
  const c = command.toLowerCase();
  if (/apt-get|apt install/.test(c)) return 120;
  if (/apk (add|update)/.test(c)) return 30;
  if (/(npm (ci|install)|yarn( install)?|pnpm install|bun install)/.test(c)) return 240;
  if (/pip3? install/.test(c)) return 90;
  if (/go (build|install|mod download)/.test(c)) return 320;
  if (/cargo (build|install)/.test(c)) return 480;
  if (/mvn|gradle/.test(c)) return 300;
  if (/composer install/.test(c)) return 120;
  return 8;
}

function estimateCopyMb(args: string): number {
  if (/--from=/.test(args)) return 15;
  if (/(^|\s)(\.|\*)(\s|$)/.test(args)) return 24;
  return 6;
}

function readLogicalLines(source: string): { text: string; line: number }[] {
  const rawLines = source.replace(/\r\n?/g, "\n").split("\n");
  const result: { text: string; line: number }[] = [];
  let buffer: string[] = [];
  let start = 0;

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i] ?? "";
    const trimmed = raw.trim();

    if (buffer.length > 0) {
      if (!trimmed || trimmed.startsWith("#")) continue;
      if (trimmed.endsWith("\\")) {
        buffer.push(trimmed.slice(0, -1).trimEnd());
        continue;
      }
      buffer.push(trimmed);
      result.push({ text: buffer.join(" "), line: start });
      buffer = [];
      continue;
    }

    if (!trimmed || trimmed.startsWith("#")) continue;

    if (trimmed.endsWith("\\")) {
      buffer = [trimmed.slice(0, -1).trimEnd()];
      start = i + 1;
      continue;
    }

    result.push({ text: trimmed, line: i + 1 });
  }

  if (buffer.length > 0) result.push({ text: buffer.join(" "), line: start });
  return result;
}

function parseFrom(args: string): { image: string; alias: string | null; platform: string | null } {
  const tokens = args.split(/\s+/).filter(Boolean);
  let platform: string | null = null;
  let i = 0;

  while (i < tokens.length && (tokens[i] ?? "").startsWith("--")) {
    const token = tokens[i] as string;
    if (token.startsWith("--platform")) {
      platform = token.includes("=") ? token.split("=").slice(1).join("=") : (tokens[i + 1] ?? null);
      if (!token.includes("=")) i++;
    }
    i++;
  }

  const image = tokens[i] ?? "";
  let alias: string | null = null;
  if ((tokens[i + 1] ?? "").toLowerCase() === "as") alias = tokens[i + 2] ?? null;

  return { image, alias, platform };
}

function parseEnv(args: string): EnvEntry[] {
  const entries: EnvEntry[] = [];
  const pairPattern = /([A-Za-z_][A-Za-z0-9_]*)=("[^"]*"|'[^']*'|[^\s]+)/g;
  let match = pairPattern.exec(args);

  while (match) {
    const key = match[1] ?? "";
    const value = (match[2] ?? "").replace(/^["']|["']$/g, "");
    entries.push({ key, value });
    match = pairPattern.exec(args);
  }

  if (entries.length === 0) {
    const space = args.indexOf(" ");
    if (space > 0) {
      entries.push({
        key: args.slice(0, space),
        value: args.slice(space + 1).replace(/^["']|["']$/g, ""),
      });
    }
  }

  return entries;
}

function parseCommand(args: string): string {
  const trimmed = args.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) return parsed.map(String).join(" ");
    } catch {
      // Not valid JSON, fall through to the raw form.
    }
  }
  return trimmed;
}

function displayArgs(args: string, max = 92): string {
  const single = args.replace(/\s+/g, " ").trim();
  return single.length > max ? `${single.slice(0, max - 1)}…` : single;
}

function describe(keyword: string, args: string): {
  title: string;
  detail: string;
  effect: string;
  sizeMb: number;
  layer: boolean;
} {
  const layer = LAYER_KEYWORDS.has(keyword);
  const sizeMb = layer ? (keyword === "RUN" ? estimateRunMb(args) : estimateCopyMb(args)) : 0;

  switch (keyword) {
    case "FROM": {
      const parsed = parseFrom(args);
      return {
        title: parsed.alias ? `Start stage “${parsed.alias}”` : "Start a new build stage",
        detail: parsed.alias
          ? `Docker pulls ${parsed.image} and names this stage “${parsed.alias}” so later stages can copy from it.`
          : `Docker pulls ${parsed.image} and uses it as the starting filesystem for this stage.`,
        effect: "base filesystem",
        sizeMb: estimateBaseSizeMb(parsed.image),
        layer: false,
      };
    }

    case "RUN": {
      const c = args.toLowerCase();
      let title = "Run a command in a fresh layer";
      let effect = "filesystem changes";

      if (/apt-get|apt install|\bapt\b/.test(c)) {
        title = "Install Debian packages";
        effect = "system packages";
      } else if (/apk add/.test(c)) {
        title = "Install Alpine packages";
        effect = "system packages";
      } else if (/(npm (ci|install)|yarn( install)?|pnpm install|bun install)/.test(c)) {
        title = "Install JavaScript dependencies";
        effect = "node_modules";
      } else if (/pip3? install/.test(c)) {
        title = "Install Python packages";
        effect = "site-packages";
      } else if (/go (build|install)/.test(c)) {
        title = "Compile the Go binary";
        effect = "compiled binary";
      } else if (/cargo (build|install)/.test(c)) {
        title = "Compile the Rust crate";
        effect = "compiled binary";
      } else if (/npm run build|next build|vite build|yarn build/.test(c)) {
        title = "Build application assets";
        effect = "build output";
      } else if (/mkdir|chmod|chown|ln -s/.test(c)) {
        title = "Adjust the filesystem layout";
        effect = "permissions";
      }

      return {
        title,
        detail:
          "Runs inside a temporary container on top of the previous layer. Whatever it writes — packages, compiled output, files — is frozen into a new read-only layer.",
        effect,
        sizeMb,
        layer: true,
      };
    }

    case "COPY": {
      const from = /--from=(\S+)/.exec(args)?.[1];
      const tokens = args
        .replace(/--\S+(\s+\S+)?/g, " ")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      const dest = tokens.length > 1 ? tokens[tokens.length - 1] : tokens[0];
      return {
        title: from ? `Copy from the “${from}” stage` : "Copy files into the image",
        detail: from
          ? `Takes already-built files from the “${from}” stage and writes them into this stage. The builder's packages and toolchain stay behind.`
          : `Reads files from the build context on your machine and writes them to ${dest ?? "the image"}. A new layer records exactly what changed.`,
        effect: from ? `files copied from ${from}` : "files from build context",
        sizeMb,
        layer: true,
      };
    }

    case "ADD": {
      const remote = /^https?:\/\//m.test(args) || /[\s]https?:\/\//.test(args);
      return {
        title: remote ? "Download a remote archive" : "Add files into the image",
        detail: remote
          ? "ADD fetches the URL inside the builder and extracts archives automatically. Prefer COPY plus an explicit RUN when you want reproducibility."
          : "Like COPY, but ADD also unpacks local tar archives. COPY is usually the more predictable choice.",
        effect: remote ? "downloaded archive" : "files from build context",
        sizeMb: Math.max(sizeMb, 12),
        layer: true,
      };
    }

    case "WORKDIR": {
      return {
        title: "Set the working directory",
        detail: `Creates ${args} if it does not exist and makes it the current directory for every later RUN, COPY, CMD and ENTRYPOINT.`,
        effect: "directory",
        sizeMb: 0,
        layer: false,
      };
    }

    case "ENV": {
      const entries = parseEnv(args);
      const names = entries.map((entry) => entry.key).join(", ") || args;
      return {
        title: "Bake an environment variable",
        detail: `Sets ${names} for the rest of the build and for the running container. Stored as image metadata, so it does not add a filesystem layer.`,
        effect: "image config",
        sizeMb: 0,
        layer: false,
      };
    }

    case "ARG": {
      return {
        title: "Declare a build argument",
        detail: `Defines ${args} only for the build. It is visible to RUN steps but is not stored in the final image config, unlike ENV.`,
        effect: "build-time only",
        sizeMb: 0,
        layer: false,
      };
    }

    case "EXPOSE": {
      return {
        title: "Document a listening port",
        detail: `Marks ${args} as intended for publishing. EXPOSE is metadata — you still need -p or a compose port mapping to reach it.`,
        effect: "image metadata",
        sizeMb: 0,
        layer: false,
      };
    }

    case "USER": {
      return {
        title: "Switch the runtime user",
        detail: `Every later instruction and the container itself run as ${args}. Dropping root is the single biggest runtime hardening step.`,
        effect: "process identity",
        sizeMb: 0,
        layer: false,
      };
    }

    case "CMD": {
      return {
        title: "Set the default command",
        detail: `Runs ${displayArgs(parseCommand(args), 80)} when the container starts unless the caller overrides it. Only the last CMD in a stage wins.`,
        effect: "run command",
        sizeMb: 0,
        layer: false,
      };
    }

    case "ENTRYPOINT": {
      return {
        title: "Fix the container entrypoint",
        detail: "The entrypoint always runs. CMD becomes its default arguments, which makes this the usual spot for the actual executable.",
        effect: "run command",
        sizeMb: 0,
        layer: false,
      };
    }

    case "LABEL": {
      return {
        title: "Attach image metadata",
        detail: "Stored in the image config — author, version, source URL. Useful for registries and tooling; costs no filesystem space.",
        effect: "image metadata",
        sizeMb: 0,
        layer: false,
      };
    }

    case "VOLUME": {
      return {
        title: "Declare a volume mount",
        detail: "Tells Docker that this path holds persistent data. Data written there lives outside the image layer.",
        effect: "volume declaration",
        sizeMb: 0,
        layer: false,
      };
    }

    case "HEALTHCHECK": {
      return {
        title: "Define a health probe",
        detail: "Docker runs this command periodically and reports healthy or unhealthy. Compose and orchestrators can act on that state.",
        effect: "image metadata",
        sizeMb: 0,
        layer: false,
      };
    }

    case "SHELL": {
      return {
        title: "Change the RUN shell",
        detail: "Swaps /bin/sh -c for another shell or option set, affecting every later RUN in this stage.",
        effect: "image metadata",
        sizeMb: 0,
        layer: false,
      };
    }

    case "ONBUILD": {
      return {
        title: "Defer an instruction",
        detail: "Stores the instruction in the image config so it runs when this image is used as a base for another build.",
        effect: "image metadata",
        sizeMb: 0,
        layer: false,
      };
    }

    case "STOPSIGNAL": {
      return {
        title: "Set the stop signal",
        detail: "Changes the signal Docker sends when stopping the container.",
        effect: "image metadata",
        sizeMb: 0,
        layer: false,
      };
    }

    case "MAINTAINER": {
      return {
        title: "Set the image author",
        detail: "Legacy metadata field. LABEL org.opencontainers.image.authors is the modern replacement.",
        effect: "image metadata",
        sizeMb: 0,
        layer: false,
      };
    }

    default: {
      return {
        title: "Unknown instruction",
        detail: "Docker does not recognise this instruction and the build would fail here.",
        effect: "build error",
        sizeMb: 0,
        layer: false,
      };
    }
  }
}

function freshStage(index: number, image: string, alias: string | null): Stage {
  return {
    index,
    name: alias ?? String(index),
    alias,
    base: image || "scratch",
    instructions: [],
    workdir: "/",
    user: "root",
    exposed: [],
    env: [],
    cmd: null,
    entrypoint: null,
    labels: 0,
    layerCount: 0,
    sizeMb: estimateBaseSizeMb(image || "scratch"),
  };
}

export function analyzeDockerfile(source: string): DockerfileModel {
  const logical = readLogicalLines(source);
  const stages: Stage[] = [];
  const instructions: Instruction[] = [];
  const warnings: Warning[] = [];
  const aliases = new Map<string, number>();

  for (const { text, line } of logical) {
    const match = /^([A-Za-z][A-Za-z0-9]*)\s*([\s\S]*)$/.exec(text);
    if (!match) continue;

    const keyword = (match[1] ?? "").toUpperCase();
    const args = (match[2] ?? "").trim();

    if (!KNOWN_KEYWORDS.has(keyword)) {
      warnings.push({
        level: "warn",
        title: `Unknown instruction “${keyword}”`,
        detail: `Line ${line} is not a Dockerfile keyword. The build would fail here.`,
      });
      continue;
    }

    if (keyword === "FROM") {
      const parsed = parseFrom(args);
      const stage = freshStage(stages.length, parsed.image, parsed.alias);
      stages.push(stage);
      if (parsed.alias) aliases.set(parsed.alias.toLowerCase(), stage.index);

      const fromInfo = describe(keyword, args);
      const instruction: Instruction = {
        id: `s${stage.index}-i0`,
        index: instructions.length,
        line,
        keyword,
        args,
        raw: text,
        stage: stage.index,
        layer: false,
        sizeMb: fromInfo.sizeMb,
        title: fromInfo.title,
        detail: fromInfo.detail,
        effect: fromInfo.effect,
      };
      stage.instructions.push(instruction);
      instructions.push(instruction);
      continue;
    }

    if (stages.length === 0) {
      if (keyword === "ARG") continue; // Global build arg — valid before FROM.
      warnings.push({
        level: "warn",
        title: "Instruction before the first FROM",
        detail: `Line ${line} has no base image yet. Docker requires FROM before anything else.`,
      });
      continue;
    }

    const stage = stages[stages.length - 1] as Stage;
    const info = describe(keyword, args);

    const instruction: Instruction = {
      id: `s${stage.index}-i${stage.instructions.length}`,
      index: instructions.length,
      line,
      keyword,
      args,
      raw: text,
      stage: stage.index,
      layer: info.layer,
      sizeMb: info.sizeMb,
      title: info.title,
      detail: info.detail,
      effect: info.effect,
    };

    stage.instructions.push(instruction);
    instructions.push(instruction);

    if (info.layer) stage.layerCount += 1;

    switch (keyword) {
      case "WORKDIR": {
        const target = args.trim();
        stage.workdir = target.startsWith("/")
          ? target.replace(/\/+$/, "") || "/"
          : `${stage.workdir.replace(/\/+$/, "")}/${target}`.replace(/\/+/g, "/");
        break;
      }
      case "USER":
        stage.user = args.trim();
        break;
      case "EXPOSE":
        stage.exposed.push(...args.split(/\s+/).filter(Boolean));
        break;
      case "ENV": {
        for (const entry of parseEnv(args)) {
          const existing = stage.env.findIndex((item) => item.key === entry.key);
          if (existing >= 0) stage.env[existing] = entry;
          else stage.env.push(entry);
        }
        break;
      }
      case "CMD":
        stage.cmd = parseCommand(args);
        break;
      case "ENTRYPOINT":
        stage.entrypoint = parseCommand(args);
        break;
      case "LABEL":
        stage.labels += 1;
        break;
      case "COPY":
      case "ADD": {
        const from = /--from=(\S+)/.exec(args)?.[1];
        if (from && !/^\d+$/.test(from) && !aliases.has(from.toLowerCase())) {
          warnings.push({
            level: "warn",
            title: `“${from}” never gets defined`,
            detail: `Line ${line} copies from a stage that does not exist yet. Docker only allows COPY --from for earlier stages.`,
          });
        }
        break;
      }
      default:
        break;
    }
  }

  const finalStage = stages[stages.length - 1];

  for (const stage of stages) {
    stage.sizeMb =
      estimateBaseSizeMb(stage.base) +
      stage.instructions.reduce((total, instruction) => {
        return total + (instruction.layer ? instruction.sizeMb : 0);
      }, 0);
    stage.layerCount = stage.instructions.filter((instruction) => instruction.layer).length;
  }

  if (stages.length === 0 && logical.length > 0) {
    warnings.push({
      level: "warn",
      title: "No FROM instruction",
      detail: "A Dockerfile needs at least one FROM to describe a base image.",
    });
  }

  for (const stage of stages) {
    if (stage.base !== "scratch") {
      const lastSegment = stage.base.split("/").pop() ?? stage.base;
      const pinned = lastSegment.includes(":") || stage.base.includes("@");
      if (!pinned) {
        warnings.push({
          level: "warn",
          title: `“${stage.base}” floats on latest`,
          detail: `Stage ${stage.index + 1} uses an untagged image. Pin a version or digest so builds are reproducible.`,
        });
      }
    }

    for (const instruction of stage.instructions) {
      if (
        instruction.keyword === "RUN" &&
        /apt-get|apt install/.test(instruction.args) &&
        !/rm -rf \/var\/lib\/apt\/lists/.test(instruction.args)
      ) {
        warnings.push({
          level: "info",
          title: "Package lists stay in the layer",
          detail: `Line ${instruction.line} installs packages without cleaning /var/lib/apt/lists. Add the cleanup to the same RUN and the layer gets smaller.`,
        });
      }

      if (
        instruction.keyword === "ENV" &&
        /(SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY)/i.test(instruction.args)
      ) {
        warnings.push({
          level: "warn",
          title: "Possible secret baked into the image",
          detail: `Line ${instruction.line} puts a credential-looking value in ENV. Anyone who pulls the image can read it; pass secrets at runtime instead.`,
        });
      }
    }

    const runSteps = stage.instructions.filter((instruction) => instruction.keyword === "RUN");
    if (runSteps.length >= 3) {
      warnings.push({
        level: "info",
        title: `${runSteps.length} separate RUN layers`,
        detail: `Stage ${stage.index + 1} could chain related RUN steps with && to ship fewer layers and a smaller image.`,
      });
    }

    const copyAllIndex = stage.instructions.findIndex(
      (instruction) =>
        instruction.keyword === "COPY" &&
        !instruction.args.includes("--from") &&
        /(^|\s)(\.|\*)(\s|$)/.test(instruction.args)
    );
    if (copyAllIndex >= 0) {
      const installAfter = stage.instructions.find(
        (instruction, index) =>
          index > copyAllIndex &&
          instruction.keyword === "RUN" &&
          /(npm|yarn|pnpm|bun) (ci|install)/i.test(instruction.args)
      );
      if (installAfter) {
        warnings.push({
          level: "info",
          title: "Dependency cache gets busted",
          detail: "COPY . . comes before installing dependencies, so any source change re-downloads packages. Copy the manifest files first, install, then copy the rest.",
        });
      }
    }
  }

  if (finalStage) {
    if (finalStage.base !== "scratch" && !finalStage.instructions.some((i) => i.keyword === "USER")) {
      warnings.push({
        level: "warn",
        title: "Final image runs as root",
        detail: "No USER in the last stage, so the container starts as root. Create a user and switch to it before the CMD.",
      });
    } else if (finalStage.user === "root" || finalStage.user === "0") {
      warnings.push({
        level: "warn",
        title: "Final image runs as root",
        detail: "The last USER resolves to root. Use an unprivileged user for production workloads.",
      });
    }

    if (!finalStage.cmd && !finalStage.entrypoint) {
      warnings.push({
        level: "warn",
        title: "No start command",
        detail: "The last stage has neither CMD nor ENTRYPOINT, so the image has no default process to run.",
      });
    }

    const addLocal = finalStage.instructions.find(
      (instruction) => instruction.keyword === "ADD" && !/^https?:/.test(instruction.args)
    );
    if (addLocal) {
      warnings.push({
        level: "info",
        title: "ADD where COPY would do",
        detail: "COPY is more explicit and avoids surprising archive extraction. Add is only needed for tarballs or remote URLs.",
      });
    }

    if (finalStage.sizeMb > 1536) {
      warnings.push({
        level: "info",
        title: "Large final image",
        detail: `Rough estimate is ${formatSize(finalStage.sizeMb)}. Consider a slimmer base, multi-stage builds, or cleaning package caches.`,
      });
    }
  }

  const seen = new Set<string>();
  const uniqueWarnings = warnings.filter((warning) => {
    const key = `${warning.title}-${warning.detail}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const layers = finalStage ? finalStage.layerCount : 0;

  return {
    stages,
    instructions,
    warnings: uniqueWarnings,
    stats: {
      stages: stages.length,
      instructions: instructions.length,
      layers,
      sizeMb: finalStage?.sizeMb ?? 0,
      base: finalStage?.base ?? "—",
      multistage: stages.length > 1,
    },
    runtime: {
      entrypoint: finalStage?.entrypoint ?? null,
      cmd: finalStage?.cmd ?? null,
      user: finalStage?.user ?? "root",
      workdir: finalStage?.workdir ?? "/",
      exposed: finalStage?.exposed ?? [],
    },
    empty: logical.length === 0,
  };
}
