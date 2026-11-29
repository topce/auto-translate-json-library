#!/usr/bin/env node

import { existsSync, readFileSync, writeSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { InferenceProviderOrPolicy } from "@huggingface/inference";
import { config as dotenvConfig } from "dotenv";
import minimist from "minimist";
import c from "picocolors";
import type { Configuration } from "../config.js";

/**
 * Resolve the CLI version from the nearest package.json above this module.
 *
 * A static `import "../../package.json"` only works for one of the two
 * layouts the CLI runs in: `src/bin/cli.ts` under ts-node, or the shipped
 * `build/src/bin/cli.js` (one directory deeper). This lookup works for both,
 * so the build does not need to copy package.json into build/.
 */
function readVersion(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let depth = 0; depth < 6; depth += 1) {
    const candidate = path.join(dir, "package.json");
    if (existsSync(candidate)) {
      try {
        const pkg = JSON.parse(readFileSync(candidate, "utf8")) as {
          version?: string;
        };
        return pkg.version ?? "0.0.0";
      } catch {
        return "0.0.0";
      }
    }
    dir = path.dirname(dir);
  }
  return "0.0.0";
}

const version = readVersion();

dotenvConfig({ quiet: true });

const formatDetails = {
  json: { extensions: [".json"], description: "JSON translation files" },
  arb: {
    extensions: [".arb"],
    description: "Flutter Application Resource Bundle",
  },
  xml: { extensions: [".xml"], description: "Generic XML translation files" },
  "android-xml": {
    extensions: [".xml"],
    description: "Android strings.xml format",
  },
  "ios-xml": {
    extensions: [".xml"],
    description: "iOS localization XML format",
  },
  "generic-xml": { extensions: [".xml"], description: "Generic XML format" },
  xliff: {
    extensions: [".xlf", ".xliff"],
    description: "XLIFF 1.2 and 2.x translation files",
  },
  xmb: {
    extensions: [".xmb"],
    description: "XML Message Bundle source files",
  },
  xtb: { extensions: [".xtb"], description: "XML Translation Bundle files" },
  po: { extensions: [".po"], description: "GNU gettext PO files" },
  pot: {
    extensions: [".pot"],
    description: "GNU gettext POT template files",
  },
  yaml: {
    extensions: [".yaml", ".yml"],
    description: "YAML translation files",
  },
  properties: {
    extensions: [".properties"],
    description: "Java Properties files",
  },
  csv: { extensions: [".csv"], description: "Comma-separated values files" },
  tsv: { extensions: [".tsv"], description: "Tab-separated values files" },
} as const;

const supportedFormats = Object.keys(formatDetails);

// Define a function to display the help message
function displayHelp() {
  console.log(`🔨 Auto translate json/xml cli v${version}`);
  console.log("Usage: atj [options] <inputPath>");
  console.log("");
  console.log("Options:");
  console.log("  --help, -h               Display this help message");
  console.log("  --version, -v            Print the CLI version and exit");
  console.log("  --list-formats           List all supported file formats");
  console.log(
    "  --json, -j               Output in JSON format (LLM-friendly)",
  );
  console.log(
    "  --debug, -d              Include stack traces in errors (JSON: `stack` field)",
  );
  console.log(
    "  --mode, -m <mode>        Specify the translation mode:file or folder",
  );
  console.log(
    "  --engine, -e <engine>    Specify the translation engine:aws,azure,google,deepLPro,deepLFree,openai,huggingface,huggingface-local",
  );
  console.log("  --sourceLocale, -s <locale>  Specify the source locale");
  console.log(
    "  --format, -f <format>    Manually specify the file format (overrides auto-detection)",
  );
  console.log(
    "  Note: inputPath can be a translation file in any supported format, or a folder structure",
  );
  console.log(
    "  --keepTranslations, --no-keepTranslations  Keep or retranslate existing translations",
  );
  console.log(
    "  --keepExtraTranslations, --no-keepExtraTranslations  Keep or remove extra translations",
  );
  console.log("");
  console.log("Supported formats:");
  const formatGroups = {
    "JSON-based": ["json", "arb"],
    "XML-based": [
      "xml",
      "android-xml",
      "ios-xml",
      "generic-xml",
      "xliff",
      "xmb",
      "xtb",
    ],
    "Text-based": ["po", "pot", "yaml", "properties"],
    Tabular: ["csv", "tsv"],
  };

  for (const [group, groupFormats] of Object.entries(formatGroups)) {
    const availableFormats = groupFormats.filter((f) =>
      supportedFormats.includes(f),
    );
    if (availableFormats.length > 0) {
      console.log(`  ${group}: ${availableFormats.join(", ")}`);
    }
  }
  console.log("");
  console.log("Format examples:");
  console.log("  JSON:        translations.json, app.arb (Flutter)");
  console.log(
    "  XML:         strings.xml (Android), messages.xlf (XLIFF), template.xmb (Google)",
  );
  console.log(
    "  Text:        messages.po (gettext), config.yaml, app.properties (Java)",
  );
  console.log("  Tabular:     translations.csv, data.tsv");
  console.log("");
  console.log("Usage examples:");
  console.log(
    "  atj translations.json                    # Auto-detect JSON format",
  );
  console.log("  atj --format xliff messages.xlf         # Force XLIFF format");
  console.log(
    "  atj --mode folder locales/               # Process entire folder",
  );
  console.log(
    "  atj --engine google --format po msgs.po  # Use Google Translate with PO files",
  );
  console.log(
    "  atj --engine huggingface-local demo.json # Use local Hugging Face model",
  );
  console.log(
    "  atj --engine openai --sourceLocale en --format yaml config.yaml",
  );
  console.log("  atj --engine huggingface --mode folder translations/");
  console.log("");
  console.log("Comprehensive examples:");
  console.log("  # Basic translation with auto-detection");
  console.log("  atj translations/en.json");
  console.log("");
  console.log("  # Specify engine and format");
  console.log("  atj --engine google --format json translations.json");
  console.log("  atj --engine azure --format xml strings.xml");
  console.log("  atj --engine openai --format yaml config.yaml");
  console.log("");
  console.log("  # Local inference (no API keys needed)");
  console.log("  atj --engine huggingface-local demo.json");
  console.log("  atj --engine openai --sourceLocale en messages.po");
  console.log("");
  console.log("  # Folder mode for project structure");
  console.log("  atj --mode folder --engine google locales/");
  console.log("  atj --mode folder --engine huggingface-local translations/");
  console.log("");
  console.log("  # Advanced options");
  console.log(
    "  atj --engine google --sourceLocale en --keepTranslations app.json",
  );
  console.log("  atj --engine azure --no-keepExtraTranslations strings.xml");
  console.log("");
  console.log("  # JSON output for LLM/automation");
  console.log("  atj --engine huggingface-local --json demo.json");
  console.log("  atj --engine google --json --format po messages.po");
  console.log("  atj --format xliff messages.xlf         # Force XLIFF format");
  console.log(
    "  atj --mode folder locales/               # Process entire folder",
  );
  console.log(
    "  atj --engine google --format po msgs.po  # Use Google Translate with PO files",
  );
  console.log(
    "  atj --engine huggingface-local demo.json # Use local Hugging Face model",
  );
  console.log(
    "  atj --engine openai --sourceLocale en --format yaml config.yaml",
  );
  console.log("  atj --engine huggingface --mode folder translations/");
  console.log("");
  console.log("Default values");
  console.log("  --mode, -m <mode>                                    file");
  console.log("  --engine, -e <engine>                                aws");
  console.log("  --sourceLocale, -s <locale>                          en");
  console.log(
    "  --format, -f <format>                                auto-detect",
  );
  console.log(
    "  --keepTranslations, --no-keepTranslations            --keepTranslations",
  );
  console.log(
    "  --keepExtraTranslations, --no-keepExtraTranslations  --no-keepExtraTranslations",
  );
  console.log("  --json, -j                                           false");
  console.log("");
  console.log("Engine details:");
  console.log(
    "  aws              - AWS Translate (requires ATJ_AWS_* env vars)",
  );
  console.log(
    "  azure            - Azure Translator (requires ATJ_AZURE_* env vars)",
  );
  console.log(
    "  google           - Google Translate (requires ATJ_GOOGLE_API_KEY)",
  );
  console.log(
    "  deepLPro         - DeepL Pro API (requires ATJ_DEEPL_PRO_SECRET_KEY)",
  );
  console.log(
    "  deepLFree        - DeepL Free API (requires ATJ_DEEPL_FREE_SECRET_KEY)",
  );
  console.log(
    "  openai           - OpenAI API or local Ollama (requires ATJ_OPEN_AI_SECRET_KEY)",
  );
  console.log(
    "  huggingface      - Hugging Face Cloud API (requires ATJ_HUGGING_FACE_API_KEY)",
  );
  console.log(
    "  huggingface-local - Hugging Face Local ONNX (requires ATJ_HUGGING_FACE_LOCAL_MODEL)",
  );
  console.log("");
  console.log(
    "Performance note: Engines use lazy loading - only the selected engine is loaded.",
  );
}

// Define a function to list supported formats
function listFormats() {
  if (jsonOutput) {
    emitJson({
      command: "list-formats",
      version,
      formats: [...supportedFormats].sort().map((format) => {
        const details = formatDetails[format as keyof typeof formatDetails];
        return {
          format,
          extensions: details?.extensions ?? [],
          description: details?.description ?? "",
        };
      }),
    });
    return;
  }

  console.log(`🔨 Auto translate json/xml cli v${version}`);
  console.log("");
  console.log("Supported file formats:");
  console.log("");

  for (const format of [...supportedFormats].sort()) {
    const details = formatDetails[format as keyof typeof formatDetails];
    if (details) {
      console.log(
        `  ${format.padEnd(15)} ${details.extensions.join(", ").padEnd(20)} ${details.description}`,
      );
    }
  }

  console.log("");
  console.log("Usage examples:");
  console.log("  atj --format json translations.json");
  console.log("  atj --format xliff messages.xlf");
  console.log("  atj --format po locales/messages.po");
  console.log("  atj --format yaml config/translations.yaml");
  console.log("  atj --format arb --engine google lib/l10n/app_en.arb");
  console.log(
    "  atj --format android-xml --sourceLocale en res/values/strings.xml",
  );
  console.log("  atj --engine huggingface-local demo.json");
  console.log("  atj --engine openai --format yaml config.yaml");
  console.log("  atj --engine huggingface --mode folder translations/");
  console.log("");
  console.log("Best practices:");
  console.log("  • Format is usually auto-detected from file extension");
  console.log("  • Use --format to override auto-detection when needed");
  console.log(
    "  • For XML files, specify the exact variant (android-xml, ios-xml, xliff)",
  );
  console.log("  • Use --keepTranslations to preserve existing translations");
  console.log("  • Test with a single file before processing entire folders");
  console.log("  • Engines use lazy loading - only needed SDKs are loaded");
  console.log(
    "  • For local inference: huggingface-local (ONNX) or openai (Ollama)",
  );
  console.log("  • Set environment variables in .env file for API keys");
}

const arguments_ = process.argv.slice(2);

if (arguments_.length === 0) {
  displayHelp();
  process.exit(0);
}

const flags = minimist(arguments_, {
  alias: {
    mode: ["m"],
    engine: ["e"],
    keepTranslations: ["kt"],
    keepExtraTranslations: ["ket"],
    sourceLocale: ["s"],
    format: ["f"],
    help: ["h"],
    version: ["v"],
    json: ["j"],
    debug: ["d"],
  },
  string: ["mode", "engine", "sourceLocale", "format"],
  boolean: [
    "keepTranslations",
    "keepExtraTranslations",
    "help",
    "version",
    "list-formats",
    "json",
    "debug",
  ],
  default: {
    engine: "aws",
    sourceLocale: "en",
    keepTranslations: true,
    keepExtraTranslations: false,
    mode: "file",
    json: false,
  },
});

// ---------------------------------------------------------------------------
// Output plumbing
//
// `--json` promises a single machine-readable document on stdout, so every
// exit path goes through `exitWithError()` / `exitCleanly()`:
//   * human output is buffered into `logs` while JSON mode is active,
//   * stdout is drained before exiting (process.exit() truncates pipe output),
//   * failures emit the same envelope shape as successes.
// ---------------------------------------------------------------------------

type LogLine = {
  type: "log" | "warn" | "error";
  message: string;
  timestamp: number;
};

const nativeConsole = {
  log: console.log.bind(console),
  warn: console.warn.bind(console),
  error: console.error.bind(console),
};

const capturedLogs: LogLine[] = [];
let jsonOutput = false;

/** Strip ANSI escapes so captured log lines stay valid JSON text. */
function stripAnsi(value: string): string {
  // eslint-disable-next-line no-control-regex -- ANSI escapes
  return value.replace(/\u001B\[[0-9;]*m/g, "");
}

function stringifyArg(arg: unknown): string {
  if (typeof arg === "string") {
    return stripAnsi(arg);
  }
  if (arg instanceof Error) {
    return stripAnsi(arg.message);
  }
  try {
    return stripAnsi(JSON.stringify(arg) ?? String(arg));
  } catch {
    return stripAnsi(String(arg));
  }
}

function captureConsoleOutput(): void {
  jsonOutput = true;
  const record =
    (type: LogLine["type"]) =>
    (...args: unknown[]): void => {
      capturedLogs.push({
        type,
        message: args.map(stringifyArg).join(" "),
        timestamp: Date.now(),
      });
    };
  console.log = record("log");
  console.warn = record("warn");
  console.error = record("error");
}

function restoreConsole(): void {
  console.log = nativeConsole.log;
  console.warn = nativeConsole.warn;
  console.error = nativeConsole.error;
}

/** process.exit() drops buffered pipe output; write the document synchronously. */
function writeStdout(text: string): void {
  const payload = text.endsWith("\n") ? text : `${text}\n`;
  try {
    writeSync(1, payload);
  } catch {
    // Fall back to the stream if the descriptor cannot be written directly.
    process.stdout.write(payload);
  }
}

function currentInput(): Record<string, unknown> {
  return {
    path: inputPath ? path.join(process.cwd(), inputPath) : null,
    mode,
    engine,
    sourceLocale,
    format: format || "auto",
    keepTranslations,
    keepExtraTranslations,
  };
}

function emitJson(payload: Record<string, unknown>): void {
  restoreConsole();
  writeStdout(JSON.stringify(payload, null, 2));
}

/**
 * The single failure path: a JSON envelope in --json mode, coloured text
 * otherwise. Always exits with status 1.
 */
function exitWithError(
  message: string,
  hints: string[] = [],
  extra: Record<string, unknown> = {},
): never {
  if (jsonOutput) {
    const payload: Record<string, unknown> = {
      command: "translate",
      version,
      timestamp: new Date().toISOString(),
      input: currentInput(),
      status: "error",
      error: message,
      ...extra,
      logs: capturedLogs,
    };
    if (hints.length > 0) {
      payload.hints = hints;
    }
    emitJson(payload);
  } else {
    nativeConsole.error(c.red(`❌ ${message}`));
    for (const hint of hints) {
      nativeConsole.error(c.yellow(`💡 ${hint}`));
    }
    if (debug && extra.stack) {
      nativeConsole.error(extra.stack);
    }
  }
  process.exit(1);
}

// Keep stdout parseable in --json mode: the machine-readable result is the
// only thing that may go to stdout there.
if (flags.help) {
  displayHelp();
  process.exit(0);
}

if (flags.version) {
  // Machine-readable when combined with --json, human-readable otherwise.
  console.log(
    flags.json ? JSON.stringify({ command: "version", version }) : version,
  );
  process.exit(0);
}

if (!flags.json) {
  console.log(c.green(`🔨 Auto translate json cli v${version}`));
}

if (flags["list-formats"]) {
  // Capture before printing so the JSON listing goes through emitJson().
  if (flags.json) {
    captureConsoleOutput();
  }
  listFormats();
  process.exit(0);
}

const inputPath = flags._[0];
const {
  mode,
  engine,
  sourceLocale,
  keepTranslations,
  keepExtraTranslations,
  format,
  json,
  debug,
} = flags;

if (json) {
  captureConsoleOutput();
}

// Validate input path
if (!inputPath) {
  exitWithError("Input path is required", ["Usage: atj [options] <inputPath>"]);
}

// Validate format if specified
if (format && !supportedFormats.includes(format)) {
  exitWithError(`Unsupported format: ${format}`, [
    "Use --list-formats to see all supported formats",
  ]);
}

// Validate mode
if (mode && !["file", "folder"].includes(mode)) {
  exitWithError(`Invalid mode: ${mode}`, [
    "Mode must be either 'file' or 'folder'",
  ]);
}

// Validate engine
const validEngines = [
  "aws",
  "azure",
  "google",
  "deepLPro",
  "deepLFree",
  "openai",
  "huggingface",
  "huggingface-local",
];
if (engine && !validEngines.includes(engine)) {
  exitWithError(`Invalid engine: ${engine}`, [
    `Supported engines: ${validEngines.join(", ")}`,
  ]);
}

// Check if input path exists
if (!existsSync(inputPath)) {
  exitWithError(`Input path does not exist: ${inputPath}`);
}

const config: Configuration = {} as Configuration;

// set translate engine config
switch (engine) {
  case "google": {
    const googleApiKey = process.env.ATJ_GOOGLE_API_KEY;
    if (!googleApiKey) {
      exitWithError(
        "Google API key not found in environment variable ATJ_GOOGLE_API_KEY",
        [
          "Get API key: https://cloud.google.com/translate/docs/setup",
          "Set ATJ_GOOGLE_API_KEY in .env file or environment",
        ],
      );
    }
    config.translationKeyInfo = {
      kind: "google",
      apiKey: googleApiKey,
    };
    break;
  }
  case "aws": {
    const awsAccessKeyId = process.env.ATJ_AWS_ACCESS_KEY_ID;
    const awsSecretAccessKey = process.env.ATJ_AWS_SECRET_ACCESS_KEY;
    const awsRegion = process.env.ATJ_AWS_REGION;
    if (!awsAccessKeyId || !awsSecretAccessKey || !awsRegion) {
      exitWithError(
        "AWS credentials not found in environment variables ATJ_AWS_ACCESS_KEY_ID, ATJ_AWS_SECRET_ACCESS_KEY, ATJ_AWS_REGION",
      );
    }
    config.translationKeyInfo = {
      kind: "aws",
      accessKeyId: awsAccessKeyId,
      secretAccessKey: awsSecretAccessKey,
      region: awsRegion,
    };
    break;
  }
  case "azure": {
    const azureSecretKey = process.env.ATJ_AZURE_SECRET_KEY;
    const azureRegion = process.env.ATJ_AZURE_REGION;
    if (!azureSecretKey || !azureRegion) {
      exitWithError(
        "Azure credentials not found in environment variables ATJ_AZURE_SECRET_KEY, ATJ_AZURE_REGION",
      );
    }
    config.translationKeyInfo = {
      kind: "azure",
      secretKey: azureSecretKey,
      region: azureRegion,
    };
    break;
  }
  case "openai": {
    const openaiApiKey = process.env.ATJ_OPEN_AI_SECRET_KEY;
    if (!openaiApiKey) {
      exitWithError(
        "OpenAI API key not found in environment variable ATJ_OPEN_AI_SECRET_KEY",
        [
          "For OpenAI: Set ATJ_OPEN_AI_SECRET_KEY to your OpenAI API key",
          "For local Ollama: Set ATJ_OPEN_AI_SECRET_KEY to 'ollama' and ATJ_OPEN_AI_BASE_URL to 'http://localhost:11434'",
          "Example for Ollama: ATJ_OPEN_AI_SECRET_KEY=ollama ATJ_OPEN_AI_BASE_URL=http://localhost:11434",
        ],
      );
    }
    config.translationKeyInfo = {
      kind: "openai",
      apiKey: openaiApiKey,
      baseUrl: process.env.ATJ_OPEN_AI_BASE_URL ?? "https://api.openai.com/v1",
      model: process.env.ATJ_OPEN_AI_MODEL ?? "gpt-3.5-turbo",
      maxTokens: Number(process.env.ATJ_OPEN_AI_MAX_TOKENS ?? "256"),
      temperature: Number(process.env.ATJ_OPEN_AI_TEMPERATURE ?? "0.7"),
      topP: Number(process.env.ATJ_OPEN_AI_TOP_P ?? "0.9"),
      n: Number(process.env.ATJ_OPEN_AI_N ?? "1"),
      frequencyPenalty: Number(
        process.env.ATJ_OPEN_AI_FREQUENCY_PENALTY ?? "0",
      ),
      presencePenalty: Number(process.env.ATJ_OPEN_AI_PRESENCE_PENALTY ?? "0"),
    };
    break;
  }
  case "deepLPro": {
    const deepLProSecretKey = process.env.ATJ_DEEPL_PRO_SECRET_KEY;
    if (!deepLProSecretKey) {
      exitWithError(
        "DeepL pro api key not found in environment variable ATJ_DEEPL_PRO_SECRET_KEY",
      );
    }
    config.translationKeyInfo = {
      kind: "deepLPro",
      secretKey: deepLProSecretKey,
    };
    break;
  }
  case "deepLFree": {
    const deepLFreeSecretKey = process.env.ATJ_DEEPL_FREE_SECRET_KEY;
    if (!deepLFreeSecretKey) {
      exitWithError(
        "DeepL free api key not found in environment variable ATJ_DEEPL_FREE_SECRET_KEY",
      );
    }
    config.translationKeyInfo = {
      kind: "deepLFree",
      secretKey: deepLFreeSecretKey,
    };
    break;
  }
  case "huggingface": {
    const huggingFaceApiKey = process.env.ATJ_HUGGING_FACE_API_KEY;
    if (!huggingFaceApiKey) {
      exitWithError(
        "Hugging Face API key not found in environment variable ATJ_HUGGING_FACE_API_KEY",
      );
    }
    config.translationKeyInfo = {
      kind: "huggingface",
      apiKey: huggingFaceApiKey,
      model: process.env.ATJ_HUGGING_FACE_MODEL ?? "Helsinki-NLP/opus-mt-en-fr",
      provider: process.env.ATJ_HUGGING_FACE_PROVIDER as
        | InferenceProviderOrPolicy
        | undefined,
    };
    break;
  }
  case "huggingface-local": {
    const huggingFaceLocalModel = process.env.ATJ_HUGGING_FACE_LOCAL_MODEL;
    if (!huggingFaceLocalModel) {
      exitWithError(
        "Hugging Face local model not found in environment variable ATJ_HUGGING_FACE_LOCAL_MODEL",
        [
          "Set ATJ_HUGGING_FACE_LOCAL_MODEL in .env file or environment",
          "Example: ATJ_HUGGING_FACE_LOCAL_MODEL=Xenova/opus-mt-en-fr",
          "Available models: https://huggingface.co/models?pipeline_tag=translation",
        ],
      );
    }
    config.translationKeyInfo = {
      kind: "huggingface-local",
      model: huggingFaceLocalModel,
    };
    break;
  }
  default:
    exitWithError(`Engine ${engine} not supported`);
}

if (process.env.ATJ_START_DELIMITER) {
  config.startDelimiter = process.env.ATJ_START_DELIMITER;
}

if (process.env.ATJ_END_DELIMITER) {
  config.endDelimiter = process.env.ATJ_END_DELIMITER;
}

config.sourceLocale = sourceLocale;
config.keepTranslations = keepTranslations ? "keep" : "retranslate";
config.keepExtraTranslations = keepExtraTranslations ? "keep" : "remove";
config.mode = mode;
if (format) {
  config.format = format;
}

async function main() {
  // Load the translation runtime only when an actual translation command is executed.
  await import("../format/index.js");
  const { translate } = await import("../lib.js");

  const sourcePath = path.join(process.cwd(), inputPath);
  const startTime = Date.now();

  if (!json) {
    // Normal output mode
    console.log(c.green(`🌐 Translating ${sourcePath}`));
  }

  try {
    await translate(sourcePath, config);
  } catch (error) {
    const errorTime = Date.now();
    exitWithError(error instanceof Error ? error.message : String(error), [], {
      performance: {
        startTime,
        errorTime,
        totalMs: errorTime - startTime,
      },
      ...(debug && error instanceof Error ? { stack: error.stack } : {}),
    });
  }

  if (json) {
    const endTime = Date.now();
    emitJson({
      command: "translate",
      version,
      timestamp: new Date().toISOString(),
      input: currentInput(),
      performance: {
        startTime,
        endTime,
        totalMs: endTime - startTime,
      },
      logs: capturedLogs,
      status: "success",
      message: "Translation completed successfully",
    });
  }
}

main().catch((error) => {
  exitWithError(
    error instanceof Error ? error.message : String(error),
    [],
    error instanceof Error && debug ? { stack: error.stack } : {},
  );
});
