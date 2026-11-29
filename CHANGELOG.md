# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.4.0] - 2026-11-29

> 2.3.2 was prepared but never published to npm; its changes are folded into this
> release together with the CLI/toolchain work.

### ⚠️ Upgrade notes

- **Node.js 22 or newer is required** (`engines` is now declared and enforced by
  npm). The floor was already implicit — `openai@7` requires Node 22 — but it is
  now stated.
- **Importing the package no longer has side effects.** `import { translate } from
  'auto-translate-json-library'` used to load `.env`, parse the *host process's*
  `process.argv`, and print the configuration to stdout. Pass configuration
  explicitly to `translate(file, config)`; the CLI still reads `.env` and argv.
- **`atj --json` output is now a stable contract** (see below). Anything that
  parsed stdout itself should now be able to just `JSON.parse` it.

### 🧹 Library Entry & Packaging

#### Fixed
- **`--json` now emits a single machine-readable document on *every* exit path.** The envelope used to be produced only inside `main()` after console capture was installed, so every pre-flight failure — missing API key, invalid `--engine`/`--format`/`--mode`, missing or unusable input path, credential errors for all eight engines — printed coloured human text (or nothing at all on stdout) and exited 1. Automation doing `atj --json … | jq .status` got a parse error instead of `"error"`.
- **One failure path (`exitWithError`) replaced ~17 scattered `console.error(...) + process.exit(1)` sites**, so text mode and JSON mode cannot drift apart again. The success envelope is unchanged; failures now use the same shape: `{ command, version, timestamp, input, status: "error", error, hints?, performance?, logs }`.
- **`--json --list-formats` returns data instead of a help screen**: `{ command: "list-formats", version, formats: [{ format, extensions, description }] }`. `--help` stays human-readable text by design.
- **Piped output can no longer be truncated**: the JSON document is written with `writeSync(1, …)` before `process.exit()`, so a slow reader of `atj --json … | …` cannot lose the tail (verified byte-identical through a 1 s-delayed consumer).
- **Captured `logs` are ANSI-free**, so the whole document stays valid JSON even under `FORCE_COLOR=1`.
- **Stack traces are opt-in** via the new `--debug` / `-d` flag; JSON payloads sent to agents/CI no longer leak absolute filesystem paths by default.
- **DeepL `deepLPro` credential errors went to stdout** (`console.log`) instead of stderr; unified with every other error.
- **`index.ts` no longer has import-time side effects**: importing the package used to run `.env` loading, `minimist` parsing of the *consumer's* `process.argv`, and `console.log(config)` — so a plain `import { translate } from 'auto-translate-json-library'` printed configuration noise into the host app's stdout and, if the host process happened to receive `--pivotTranslation`, could kick off a translation run. The entry point now only exports `translate` and the `Configuration` type. All environment/CLI wiring stays in the CLI (`src/bin/cli.ts`), which is where `process.argv` and `.env` belong.

#### Changed
- **`atj --json` stdout is now valid JSON**: the dotenv v17 banner (`◇ injected env ...`) and the `🔨 Auto translate json cli v…` banner used to be printed to stdout before the JSON envelope, so piping `--json` output into `jq`/an LLM failed to parse. dotenv is now loaded with `quiet: true`, the version banner is suppressed in JSON mode, and every exit path (success or failure) goes through one emitter.
- **`engines.node` is now `>=22.0.0`** (was undeclared). `openai@7` requires Node 22 and `yargs@18` requires `^20.19 || ^22.12 || >=23`, so Node 22 is the real floor; declaring it stops EBADENGINE warnings at install time.
- **Publish workflow now runs on Node 22** and gates the release on `npm run lint` + `npm test` before building and publishing.
- **Removed `NODE_AUTH_TOKEN` from the publish workflow**: the package publishes via npm trusted publishing (OIDC); an empty/expired `NPM_TOKEN` secret would silently break provenance publishing.
- **Removed `npm pkg fix` from the workflow**: it rewrote `package.json` after the packed-artifact dry run, so the tarball that was verified was not the tarball that shipped.

#### Packaging
- **Added a `LICENSE` file** (MIT). `package.json` declared MIT but the repository shipped no license text.
- **Stopped shipping `build/package.json`**: it was an untracked, gitignored leftover that duplicated `name`/`main`/`files` with a stale version and does not exist in a clean CI checkout, so the tarball was not reproducible. The root `package.json` already provides `"type": "module"`.
- **`CHANGELOG.md` is now included** in the published package.
- **`@types/js-yaml` moved to `devDependencies`** (it was leaking a type-only package to every consumer).
- **Added `homepage` and `bugs` metadata** so the npm page links to the repo and issue tracker.
- **`tsconfig.json` now sets `noEmitOnError: true`**, so a type error can no longer produce a broken-but-publishable build.
- **`build/` is cleaned before every compile** (`npm run build` = `clean` + `tsc`), and `pretest` rebuilds first, so the CLI integration tests can never run against stale `build/src/bin/cli.js` output.
- **Dev scripts now point at the CLI entry point** (`src/bin/cli.ts` / `build/src/bin/cli.js`) instead of `src/index.ts`, which no longer has CLI side effects.

#### Known issues (not fixed in this release)
- ~~`--json` only emits JSON on the success path~~ — **fixed**, see above.
- **`--json` can report `"status": "success"` even when nothing was translated.** `translate()` resolves after its validation/error-recovery layer skips or falls back per locale, so the CLI cannot tell "all locales translated" from "every locale skipped" (e.g. an unreachable provider still yields `success` with the recovery messages in `logs`). A truthful status needs `translate()` to return a result/summary object — a library API change, not a CLI fix.
- ~~The `overrides` workaround does not protect consumers~~ — **resolved** by the `@google-cloud/translate` 10 upgrade, which removed `google-gax`'s `rimraf → glob@10` chain: a clean consumer install of the tarball now audits clean. The remaining `glob`/`minimatch` overrides only cover the dev tree (Jest).

### ⬆️ Toolchain & Dependencies (TypeScript 7)

#### Toolchain
- **TypeScript `6.0.3` → `7.0.2`** (the native/Go compiler). `npm run build` is now `tsc` from TS 7; `noEmitOnError` keeps it a hard gate.
- **Removed `@topce/native-preview` and the `build:go` script** — the `tsgo` preview fork existed only because the native compiler was not yet released as `typescript`; TS 7 ships it directly, so the extra dependency is gone.
- **`ts-jest` → `@swc/jest`.** TypeScript 7's package root exports only `{ version, versionMajorMinor }` — it no longer exposes the JS compiler API (`ts.createProgram`, …) that ts-jest requires, and ts-jest's peer range is `>=4.3 <7`. Tests are now transpiled by SWC. Type checking is unchanged: `tsconfig.json` has no `include`/`exclude`, so `tsc` still type-checks `src/` **and** `tests/` on every build.
- **Removed `ts-node`** (same compiler-API dependency). `npm run debug` / `npm run start` / `npm run build:run` now run the compiled CLI (`node build/src/bin/cli.js`); `debug` rebuilds first.
- **`npm run test:watch` and `npm run test:coverage` were broken** (they invoked `jest` without `--experimental-vm-modules`, so every ESM suite failed to parse). All three jest scripts now use the same `node --experimental-vm-modules …` invocation.

#### Dependency majors
- **`@google-cloud/translate` `9.4.2` → `10.3.0`** (requires Node ≥22; the `v2` client API used here is unchanged)
- **`deepl-node` `1.28.1` → `2.0.0`** — `Translator` was renamed to `DeepLClient` (`src/deepl.ts`); `serverUrl`/`minTimeout`/`maxRetries` options and `translateText()` signature are unchanged
- **`js-yaml` `4.3.2` → `5.5.0`** — `DEFAULT_SCHEMA` no longer exists: loaders default to `CORE_SCHEMA`, and `DUMP_SCHEMA` is the safe dumping schema (`src/format/yaml-handler.ts`). Empty/whitespace/comment-only documents now throw instead of returning `undefined`, so that case is translated back into the existing "YAML file is empty" error.
- **`gettext-parser` `9.1.1` → `10.0.0`** (ESM-only; `po.parse` / `po.compile` unchanged)
- **`dotenv` `17.4.2` → `18.0.10`** (`config({ quiet: true })` still supported)
- **`@aws-sdk/client-translate` → `3.1179.0`**, **`openai` → `7.65.0`**, **`@huggingface/inference` → `^4.13.33`**, **`uuid` → `14.0.3`**, **`yargs` → `18.2.0`**
- **Dev**: `jest` → `30.5.2`, `@biomejs/biome` → `2.6.9`, `@types/node` → `26.6.11`
- **Removed `@types/js-yaml`** — js-yaml 5 ships its own type declarations, which would otherwise conflict

#### Overrides
- `glob` is now overridden for **all** versions (`^14.0.6`), not just `glob@^10`: Jest 30.5.2 pulls the vulnerable `glob@13` and `test-exclude` pulls `glob@10`, and both fall in the `9.0.0 - 14.0.1` advisory range.
- Added `minimatch: ^11.0.9`, which lifts the vulnerable `minimatch@10.x` under `test-exclude`.
- With these, a full `npm audit` (dev tree included, not just `--omit=dev`) reports **0 vulnerabilities**.

### 🔒 Security & Dependency Updates

All open Dependabot alerts resolved (0 remaining). `npm audit` reports **0 vulnerabilities** both in this repository (dev tree included) and in a clean consumer install of the packed tarball — the `@google-cloud/translate` 10 upgrade dropped `google-gax`'s `rimraf → glob@10` chain, so the advisories that previously affected downstream installs are gone.

#### Updated Dependencies
- **axios**: `1.19.0` → `1.21.1` (with `follow-redirects` `1.16.0` → `1.16.3`)
- **fast-xml-parser**: `5.10.1` → `5.12.1`
- **sharp**: `0.35.3` → `0.35.6`
- **@huggingface/transformers**: `4.2.0` → `4.3.2` (removes the second, vulnerable `sharp@0.34.5` copy)
- **adm-zip**, **handlebars**, **brace-expansion**, **@grpc/grpc-js**: transitive updates from the Dependabot sweep
- Every package is now on its latest release; the majors are listed in the toolchain section above.

#### Verification
- `npm audit`: 0 vulnerabilities (repo, dev tree included) and 0 in a clean consumer install
- None of the 48 Dependabot alert ranges match an installed version
- `npm run build` (`tsc` 7.0.2, native compiler) succeeds
- All 486 tests pass (12 suites), also under `npm run test:coverage`
- `npm run release:check` (lint + build + tests + `npm pack --dry-run`) passes; tarball contains only `build/src`, `README.MD`, `CHANGELOG.md`, `LICENSE` and `package.json` (no sources, tests, coverage, demo or `.env` files)
- The packed `2.4.0` tarball was installed into an empty project and smoke-tested: `atj -v`, `atj --json -v`, `atj --list-formats`, `atj --json --list-formats`, and all failure paths (missing/invalid credentials, engine, format, mode, path) return `JSON.parse`-able documents with the right exit codes; `npm audit` in that consumer project reports 0 vulnerabilities.
- `import { translate } from 'auto-translate-json-library'` produces no stdout output; the installed `atj` / `auto-translate-json-library` binaries report `v2.3.2` and print valid help from a packed-and-installed tarball
- The packed tarball was installed into an empty project and smoke-tested (`--version`, `--help`, `--json`, library import)

## [2.3.1] - 2026-07-31

### 🐛 Dot-Key Collision Fix (JSON & YAML)

#### Fixed
- **Fixed crash on flat keys that collide under dot-nesting** (`src/format/json-handler.ts`, `src/format/yaml-handler.ts`): Serializing a translation set where one flat key is also a dot-boundary prefix of another (for example `admin.invite.circabc.admin` together with `admin.invite.circabc.admin.succeed`) threw `Failed to serialize JSON: Cannot create property 'succeed' on string '…'`. The same path cannot be both a string leaf and an object in a nested tree, and under ES module strict mode the assignment threw instead of failing silently.
  - `reconstructFromFlatStructure` is now collision-aware: keys involved in a dot-boundary prefix collision are preserved as literal (flat) keys, so the output stays lossless and valid. Non-colliding keys continue to nest exactly as before (backward compatible).
  - `setNestedValue` no longer throws on an incompatible shape; it reports the collision so the caller can keep the key literal, guarding against any residual mixed array/object cases.

#### Verification
- All 478 tests pass (12 suites), including new regression tests:
  - `tests/json-handler.test.ts`: 4 collision tests (no-throw, lossless preservation, mixed nest/flat, round-trip)
  - `tests/files-integration.test.ts`: end-to-end round-trip through `Files.load/saveJsonToLocale` (the real translate save path)
  - `tests/yaml-handler.test.ts`: 3 collision tests on the flat reconstruction path
- `npm run build` (tsc) succeeds
- Biome lint passes on changed source files
- `npm pack --dry-run` succeeds (91 files, 104.4 kB packed)

## [2.3.0] - 2026-07-31

### 🧹 Library Entry Cleanup & Dependency Updates

#### Fixed
- **Removed debug logging from production code**: Dropped the `🔍 DEBUG` `console.log` statements from the OpenAI translator (`src/openai.ts`) that were logging prompts and translation input/output.

#### Updated Dependencies
- **@aws-sdk/client-translate**: `3.1032.0` → `3.1100.0`
- **@google-cloud/translate**: `9.3.0` → `9.4.2`
- **@huggingface/inference**: `4.13.15` → `4.13.24`
- **@huggingface/transformers**: `4.1.0` → `4.2.0`
- **axios**: `1.15.0` → `1.19.0`
- **csv-parser**: `3.2.0` → `3.2.1`
- **deepl-node**: `1.26.0` → `1.27.0`
- **fast-xml-parser**: `5.7.1` → `5.10.1`
- **form-data**: `4.0.5` → `4.0.6`
- **gettext-parser**: `9.0.2` → `9.1.1`
- **js-yaml**: `4.1.1` → `4.3.1`
- **openai**: `6.34.0` → `7.3.0` (major)
- **sharp**: `0.34.5` → `0.35.3`
- **uuid**: `13.0.0` → `14.0.1` (major)
- **yargs**: `18.0.0` → `18.1.0`

#### Updated Dev Dependencies
- **@biomejs/biome**: `2.4.12` → `2.5.6`
- **@topce/native-preview**: `7.0.0-dev.20260215` → `7.0.3`
- **@types/node**: `25.6.0` → `26.1.2`
- **jest**: `30.3.0` → `30.4.2`
- **ts-jest**: `29.4.9` → `29.4.12`

#### Verification
- All 470 tests pass (12 suites)
- `npm pack --dry-run` succeeds (91 files, 100.7 kB packed)

## [2.2.0] - 2026-04-18

### 🔧 Dependency Updates & Bug Fixes

#### Updated Dependencies
- **@biomejs/biome**: bumped to `2.4.12`
- **@types/node**: bumped to `25.6.0`
- **ts-jest**: bumped to `29.4.9`
- **typescript**: bumped to `6.0.3`
- **@aws-sdk/client-translate**: bumped to `3.1032.0`
- **@huggingface/transformers**: bumped to `^4.1.0`
- **axios**: bumped to `1.15.0`
- **deepl-node**: bumped to `1.26.0`
- **dotenv**: bumped to `17.4.2`
- **fast-xml-parser**: bumped to `5.7.1`
- **openai**: bumped to `6.34.0`

#### Fixed
- **TypeScript**: Added `"jest"` and `"node"` to `types` in `tsconfig.json` so Jest globals (`describe`, `it`, `expect`) are correctly recognized
- **Jest config**: Added `moduleResolution: 'bundler'`, `rootDir: '.'`, and `ignoreDeprecations: '6.0'` to ts-jest tsconfig override to fix TS5011 and TS5107 errors in test runs
- All 470 tests pass

## [2.1.0] - 2026-03-22

### ⚡ Performance & CLI Improvements Release

#### Added
- **Lazy Loading**: Translation engines now load on-demand instead of at startup
- **JSON Output Mode**: New `--json` flag for structured, LLM-friendly output
- **Enhanced CLI Help**: Comprehensive examples and engine documentation
- **Performance Metrics**: Execution timing in JSON output for monitoring

#### Enhanced
- **CLI User Experience**: Better error messages with helpful tips and links
- **Engine Documentation**: All engines (huggingface, huggingface-local) fully documented
- **Local Inference Support**: Improved documentation for huggingface-local and Ollama
- **Developer Experience**: 15+ comprehensive usage examples added

#### Performance Improvements
- **Startup Time**: Reduced from ~500ms to ~27ms (library import)
- **Memory Footprint**: Only selected engine's SDK loads into memory
- **CLI Response**: Help/version commands don't trigger SDK loading
- **Engine Loading**: Each provider SDK loads only when first used

#### Technical Improvements
- **Provider Factory**: New `provider-factory.ts` with dynamic imports
- **Console Capture**: JSON output captures all logs, errors, and warnings
- **Error Handling**: Enhanced error messages with configuration guidance
- **Type Safety**: Maintained full TypeScript compatibility

#### Backward Compatibility
- ✅ All existing functionality preserved
- ✅ All 470 tests pass
- ✅ No breaking API changes
- ✅ Existing environment variables unchanged
- ✅ Demo scripts continue to work

### Migration Notes
- No migration required - fully backward compatible
- New `--json` flag available for automation workflows
- Performance benefits automatic (no configuration needed)
- Existing scripts continue to work unchanged

## [2.0.0] - 2025-01-04

### 🚀 Major Release - Complete Rewrite and Enhancement

#### Breaking Changes
- **ES Modules Migration**: Project now uses ES modules (`"type": "module"`) instead of CommonJS
- **Node.js Compatibility**: Requires Node.js with ES modules support
- **API Changes**: Some internal APIs may have changed due to the comprehensive refactoring

#### Added
- **Comprehensive Validation System**: New validation framework with enhanced error detection and recovery
  - `ValidationService` for centralized validation logic
  - `EnhancedValidationResult` with detailed error reporting
  - `ErrorRecovery` system for automatic error correction
  - Format-specific validation rules and error messages
- **Demo System**: Complete demo setup with example files and automation scripts
  - Interactive demo with multiple format examples
  - Reset and run scripts for easy testing
  - Sample files in JSON, XML, YAML, ARB, PO, Properties, and CSV formats
- **Enhanced Format Support**: Expanded format handlers with improved validation
  - Better ARB (Flutter) file handling with metadata preservation
  - Enhanced CSV/TSV support with configurable column mapping
  - Improved XLIFF 1.2 and 2.x support
  - Advanced PO/POT file handling with plural forms
  - Enhanced Properties file support with Unicode handling
  - Robust XML handling for Android, iOS, and generic formats
  - Comprehensive YAML support with nested structures
- **Advanced Testing Suite**: Extensive test coverage across all format handlers
  - Integration tests for CLI functionality
  - Error handling and edge case testing
  - Format-specific validation testing
  - Cross-format compatibility testing

#### Enhanced
- **Code Quality**: Complete codebase formatting and linting with Biome
  - Consistent code style across all modules
  - Enhanced TypeScript configurations
  - Improved error handling and type safety
- **CLI Interface**: Enhanced command-line interface with better error reporting
  - Improved argument parsing and validation
  - Better progress reporting and user feedback
  - Enhanced format detection and override capabilities
- **Performance**: Optimized file processing and translation workflows
  - Improved memory usage for large files
  - Better error recovery and continuation
  - Enhanced parallel processing capabilities
- **Documentation**: Updated examples and usage patterns throughout codebase

#### Fixed
- **Dependency Security**: Updated all dependencies to latest secure versions
  - Axios updated to 1.13.2 (from 1.12.1)
  - JWS updated to 4.0.1 (security fix)
  - All dev dependencies updated to latest versions
- **Format Handling**: Resolved various format-specific parsing and serialization issues
- **Error Handling**: Improved error messages and recovery mechanisms
- **Type Safety**: Enhanced TypeScript definitions and type checking

#### Technical Improvements
- **Module System**: Complete migration to ES modules with proper import/export syntax
- **Build System**: Updated build configuration for ES modules compatibility
- **Testing Framework**: Enhanced Jest configuration for ES modules support
- **Development Tools**: Improved development workflow with better tooling integration

### Migration Guide for v2.0.0
- Update Node.js to a version that supports ES modules
- Update import statements from `require()` to `import` syntax
- Review any custom integrations for API compatibility
- Test thoroughly with your specific file formats and workflows

## [1.5.5] - 2024-11-02

### Enhanced - XML Handler Improvements

#### Added
- **Enhanced Format Detection**: XML format detection now properly handles XML with attributes and namespaces (e.g., `<resources xmlns:android="...">`)
- **Generic XML Support**: Added support for generic XML formats with automatic structure flattening
  - Example: `<messages><greeting>Hello</greeting></messages>` becomes `messages.greeting: "Hello"`
- **Robust Validation**: Improved validation system that properly detects invalid Android/iOS XML structures
- **Malformed XML Detection**: Added validation for malformed XML with unclosed tags and proper error reporting

#### Fixed
- **XML Serialization**: Fixed iOS XML serialization to properly update translated values in plist structure
- **Validation Logic**: Fixed validation to correctly identify invalid XML structures instead of treating them as generic XML
- **Error Handling**: XML parser now properly throws errors for malformed XML content
- **Attribute Parsing**: Fixed parsing of XML elements with attributes like `translatable="false"`

#### Improved
- **Test Coverage**: All 40 XML handler tests now pass (100% success rate)
- **Android XML**: Enhanced support for resource groups and CDATA sections
- **iOS XML**: Improved plist format handling with proper key-value pair processing
- **Round-trip Translation**: Ensured translated content maintains XML structure integrity

### Technical Details
- Enhanced `detectXmlFormat()` to check both content and parsed structure
- Improved `transformGenericXml()` to properly flatten nested XML structures
- Added `validateXmlStructure()` for malformed XML detection
- Enhanced validation with `looksLikeAndroidXml()` and `looksLikeIosXml()` helpers
- Fixed `updateTranslatedValues()` for proper iOS plist serialization

## [Previous Versions]

### [1.5.4] and earlier
- Comprehensive multi-format support (JSON, XML, XLIFF, ARB, PO/POT, YAML, Properties, CSV/TSV)
- Multiple translation engine support (Google, AWS, Azure, DeepL, OpenAI)
- CLI interface with format detection
- Format-specific validation and error handling