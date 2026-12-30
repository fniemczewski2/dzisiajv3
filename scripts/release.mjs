// scripts/release.mjs
//
// Wydanie: podbicie wersji, kontrole (CODEMAP, format, lint, typecheck, vitest, e2e, knip, deno check, build), opis commita i – po potwierdzeniu – git commit
// oraz git push. Przy odmowie lub Ctrl+C wersja wraca do poprzedniej. Po nieudanej kontroli można mimo to
// zatwierdzić wydanie (pytanie z domyślną odpowiedzią „nie”).
//
// Użycie (flagi z jednym myślnikiem, bez `--`):
//   npm run release                    # patch (1.4.8 -> 1.4.9)
//   npm run release -patch             # to samo, jawnie
//   npm run release -minor             # 1.4.8 -> 1.5.0
//   npm run release -major             # 1.4.8 -> 2.0.0
//   npm run release -notest            # pomija vitest (potwierdzenie domyślnie "nie")
//   npm run release -yes               # commit i push bez pytania; po błędzie i tak pyta
//   npm run release -dry-run           # same kontrole; bez zmian w plikach, commita i push
//   npm run release -tylko=lint,test   # wybrane kontrole do diagnozy; wydania nie wykonuje
//
// npm nie przekazuje takich flag do skryptu, tylko ustawia zmienne npm_config_* – skrypt czyta je stamtąd.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

// ---------------------------------------------------------------- konfiguracja repozytorium

/** Te same wartości zastępcze co w CI: build nie łączy się z bazą. */
const BUILD_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "ci-placeholder",
  NEXT_TELEMETRY_DISABLED: "1",
};

/** Next przepisuje next-env.d.ts przy buildzie i serwerze e2e – ta zmiana nie ma trafić do commita. */
async function keepNextEnv(task) {
  const file = "next-env.d.ts";
  const before = existsSync(file) ? readFileSync(file, "utf8") : null;
  if (before !== null) originals.set(file, before);
  const result = await task();
  if (before !== null) writeFileSync(file, before);
  return result;
}

/** Deno z PATH, DENO_BIN albo domyślnej lokalizacji instalatora; null = uruchomienie przez npx. */
function findDeno() {
  const installed = join(homedir(), ".deno", "bin", process.platform === "win32" ? "deno.exe" : "deno");
  return (
    ["deno", process.env.DENO_BIN, installed]
      .filter(Boolean)
      .find((candidate) => spawnSync(candidate, ["--version"]).status === 0) ?? null
  );
}

/** index.ts każdej funkcji oraz moduły _shared – te same punkty wejścia co w CI. */
function edgeEntryPoints() {
  const root = "supabase/functions";
  return readdirSync(root, { withFileTypes: true })
    .filter((dir) => dir.isDirectory())
    .flatMap((dir) => {
      if (dir.name === "_shared") {
        return readdirSync(join(root, dir.name))
          .filter((file) => file.endsWith(".ts"))
          .map((file) => `_shared/${file}`);
      }
      return existsSync(join(root, dir.name, "index.ts")) ? [`${dir.name}/index.ts`] : [];
    })
    .sort();
}

const checks = [
  {
    name: "codemap",
    label: "CODEMAP",
    run: async () => {
      if (!DRY_RUN) {
        const build = await exec("npm run codemap");
        if (build.code !== 0)
          return { ok: false, summary: "regeneracja nieudana", ms: build.ms, detail: tail(build.output) };
      }
      return simple("npm run codemap:check", () => "aktualny", "niezgodny z kodem");
    },
  },
  { name: "format", label: "format (prettier)", run: formatChanged },
  {
    name: "lint",
    label: "lint (oxlint)",
    run: () => simple("npx oxlint", (o) => /Found [^\n]*?errors?/.exec(o)?.[0] ?? "bez błędów", "błędy lintera"),
  },
  {
    name: "typecheck",
    label: "typecheck (tsc)",
    run: () => simple("npx tsc --noEmit", () => "bez błędów", "błędy typów"),
  },
  { name: "test", label: "testy (vitest)", run: vitest },
  {
    name: "e2e",
    label: "e2e (Playwright)",
    run: () =>
      keepNextEnv(async () => {
        const progress = createProgress("e2e");
        const r = await exec("npm run e2e -- --reporter=list", { onLine: (line) => progress.onLine(line) });
        const failures = progress.finish();
        const passed = /^\s*(\d+) passed/m.exec(r.output)?.[1] ?? "?";
        const failed = /^\s*(\d+) failed/m.exec(r.output)?.[1] ?? "?";
        const noBrowser = /Executable doesn't exist/.test(r.output);
        const problem = noBrowser ? "brak przeglądarki (npm run e2e:install)" : `błąd (nieudanych: ${failed})`;
        return {
          ok: r.code === 0,
          summary: r.code === 0 ? `${passed} scenariuszy` : problem,
          ms: r.ms,
          failures,
          detail: r.code === 0 ? "" : tail(r.output, 5000),
        };
      }),
  },
  {
    name: "knip",
    label: "knip",
    run: () => simple("npx --yes knip@5.88.1", () => "brak nieużywanego kodu", "znaleziono nieużywany kod"),
  },
  {
    name: "deno",
    label: "deno check (Edge Functions)",
    run: async () => {
      const deno = findDeno();
      const files = edgeEntryPoints();
      const args = ["check", "--no-lock", "--node-modules-dir=none", ...files];
      // Bez lokalnej instalacji: npx pobiera Deno 2 raz i trzyma je w pamięci podręcznej npm (jak knip).
      return simple(
        deno ? [deno, ...args] : `npx --yes deno@2 ${args.join(" ")}`,
        () => `bez błędów, pliki: ${files.length}${deno ? "" : " (Deno z npx)"}`,
        "błędy typów Edge Functions lub nie udało się uruchomić Deno",
        { cwd: "supabase/functions" }
      );
    },
  },
  {
    name: "build",
    label: "build (next)",
    run: () => keepNextEnv(() => simple("npm run build", () => "zbudowano", "build nieudany", { env: BUILD_ENV })),
  },
];

/** Czynności, których wdrożenie na Vercelu nie wykona samo. */
function deploymentNotes(added, files) {
  const notes = [];
  const sql = added.filter((f) => f.startsWith("supabase/sql/")).map((f) => f.split("/").pop());
  if (sql.length) notes.push(`wykonaj SQL przed wdrożeniem: ${sql.join(", ")}`);
  const functions = new Set(files.filter((f) => f.startsWith("supabase/functions/")).map((f) => f.split("/")[2]));
  for (const name of functions) {
    if (name === "_shared") notes.push("zmienił się _shared: wdróż funkcje, które go importują");
    else notes.push(`supabase functions deploy ${name}`);
  }
  if (files.includes(".env.example")) notes.push("zmienił się .env.example: sprawdź zmienne w Vercelu");
  if (files.includes("vercel.json")) notes.push("zmienił się vercel.json: sprawdź nagłówki i cron po wdrożeniu");
  return notes;
}

// ---------------------------------------------------------------- flagi

const argv = process.argv.slice(2);

/** Flaga z npm_config_* (npm run release -x) albo z wiersza poleceń (node scripts/release.mjs -x). */
function hasFlag(...names) {
  return names.some((name) => {
    const env = process.env[`npm_config_${name.replaceAll("-", "_")}`];
    return env === "true" || argv.includes(`-${name}`) || argv.includes(`--${name}`);
  });
}

function onlyChecks() {
  const inline = argv.find((a) => /^--?tylko=/.test(a));
  const value = inline ? inline.slice(inline.indexOf("=") + 1) : process.env.npm_config_tylko;
  return value
    ? new Set(
        value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    : null;
}

const DRY_RUN = hasFlag("dry-run", "dry", "dryrun");
const ASSUME_YES = hasFlag("yes");
const NO_TEST = hasFlag("notest");
const ONLY = onlyChecks();

function bumpKind() {
  const selected = ["major", "minor", "patch"].filter((kind) => hasFlag(kind));
  if (selected.length > 1) throw new Error(`Sprzeczne flagi wersji: -${selected.join(", -")}`);
  return selected[0] ?? "patch";
}

// ---------------------------------------------------------------- terminal

const COLOR = !process.env.NO_COLOR && Boolean(stdout.isTTY || process.env.FORCE_COLOR);
const ESC = String.fromCodePoint(27);
const paint = (code) => (text) => (COLOR ? `${ESC}[${code}m${text}${ESC}[0m` : text);
const green = paint(32);
const red = paint(31);
const yellow = paint(33);
const ANSI = new RegExp(String.raw`${ESC}\[[0-9;]*m`, "g");

const say = (line = "") => stdout.write(`${line}\n`);
const heading = (title) => say(`\n== ${title} ==`);
const tail = (text, length = 3000) => text.slice(-length);

// ---------------------------------------------------------------- postęp testów

/** Wynik testu: reporter verbose (vitest) albo list (Playwright; w Windows „ok” i „x”). */
// Przed ścieżką pliku bywa etykieta projektu: „|dom|”, a przy włączonych kolorach (domyślnie w Windows) samo „dom”.
const VITEST_RESULT = /^\s*(✓|×|↓)\s+(?:.*?\s)??(\S+\.(?:test|spec)\.[cm]?[jt]sx?\s+>\s.*)$/;
/** Plik testów, który się nie załadował – nie ma wtedy wyników pojedynczych testów. */
const VITEST_BROKEN_FILE = /^\s*FAIL\s+.*?(\S+\.(?:test|spec)\.[cm]?[jt]sx?) \[/;
const PLAYWRIGHT_RESULT = /^\s*(✓|✘|ok|x|-)\s+\d+\s+(.*)$/;
const PLAYWRIGHT_TOTAL = /^\s*Running (\d+) tests? using/;
const PROGRESS_PAINT_MS = 200;
const PROGRESS_LOG_MS = 10_000;

/**
 * Postęp w jednej, nadpisywanej linii: wykonane, pozostałe (także w %), nieudane i ostatni test.
 * Poza terminalem interaktywnym (log, CI) wiersz co PROGRESS_LOG_MS. `approximate` = łączna liczba to szacunek.
 */
function createProgress(name, { total = 0, approximate = false } = {}) {
  const started = Date.now();
  const failures = new Set();
  let done = 0;
  let current = "";

  const text = () => {
    const seconds = Math.round((Date.now() - started) / 1000);
    if (!done) return `      ${name}: przygotowanie… ${seconds} s`;
    const failed = failures.size ? ` | nieudane ${failures.size}` : "";
    // Szacunek okazał się za niski (albo go brak): procentów nie zgadujemy.
    const unknown = !total || (approximate && done > total);
    const all = Math.max(total, done);
    const percent = Math.floor((done / all) * 100);
    const count = unknown
      ? `${done} wykonanych`
      : `${done}/${approximate ? "~" : ""}${all} (${percent}%), zostało ${all - done} (${100 - percent}%)`;
    return `      ${name}: ${count}${failed} | ${seconds} s | ${current}`;
  };

  const paint = () => {
    if (!stdout.isTTY) return say(text());
    // Krócej niż szerokość okna: zawinięta linia nie dałaby się nadpisać.
    const width = Math.max((stdout.columns || 100) - 1, 20);
    stdout.write(`\r${text().slice(0, width).padEnd(width)}`);
  };
  const timer = setInterval(paint, stdout.isTTY ? PROGRESS_PAINT_MS : PROGRESS_LOG_MS);

  return {
    onLine(line) {
      const expected = PLAYWRIGHT_TOTAL.exec(line);
      if (expected) total = Number(expected[1]);
      const broken = VITEST_BROKEN_FILE.exec(line);
      if (broken) failures.add(`${broken[1]} (plik się nie załadował)`);
      const result = VITEST_RESULT.exec(line) ?? PLAYWRIGHT_RESULT.exec(line);
      if (!result) return;
      done += 1;
      current = result[2].replace(/^__tests__\//, "").replace(/\s+\(?[\d.]+m?s\)?$/, "");
      if (["×", "✘", "x"].includes(result[1])) failures.add(current);
    },
    finish() {
      clearInterval(timer);
      paint();
      if (stdout.isTTY) stdout.write("\n");
      return [...failures];
    },
  };
}

// ---------------------------------------------------------------- procesy

/** Bez npm_config_*: inaczej np. -dry-run lub -yes przeszłyby do potomnych poleceń npm i npx. */
function childEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  for (const key of Object.keys(env)) if (/^npm_config_/i.test(key)) delete env[key];
  delete env.FORCE_COLOR;
  return env;
}

const HEARTBEAT_MS = 10_000;

/** `command` jako tekst idzie przez powłokę, jako tablica [plik, ...argumenty] – bez powłoki. */
function exec(command, { cwd, env, onLine } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    const options = { cwd, env: childEnv(env) };
    const child = Array.isArray(command)
      ? spawn(command[0], command.slice(1), options)
      : spawn(command, { ...options, shell: true });
    let output = "";
    let pending = "";
    const collect = (chunk) => {
      output += chunk;
      if (!onLine) return;
      const lines = (pending + chunk).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) onLine(line.replace(ANSI, "").replace(/\r$/, ""));
    };
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    const timer = onLine
      ? null
      : setInterval(() => say(`      … trwa ${Math.round((Date.now() - started) / 1000)} s`), HEARTBEAT_MS);
    const finish = (code, text) => {
      if (timer) clearInterval(timer);
      if (onLine && pending) onLine(pending.replace(ANSI, ""));
      resolve({ code, output: text.replace(ANSI, ""), ms: Date.now() - started });
    };
    child.on("error", (error) => finish(1, String(error)));
    child.on("close", (code) => finish(code ?? 1, output));
  });
}

/** Kontrola oparta na jednym poleceniu: zielona przy kodzie 0. */
async function simple(command, okText, failText, options) {
  const r = await exec(command, options);
  return {
    ok: r.code === 0,
    summary: r.code === 0 ? okText(r.output) : failText,
    ms: r.ms,
    detail: r.code === 0 ? "" : tail(r.output),
  };
}

function git(...args) {
  const r = spawnSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

function gitOut(...args) {
  const r = git(...args);
  if (r.code !== 0) throw new Error(`git ${args.join(" ")} nie powiódł się:\n${r.stderr}`);
  return r.stdout;
}

// ---------------------------------------------------------------- wersja i przywracanie

/** Treść plików sprzed zmian skryptu oraz stan indeksu git – do przywrócenia. */
const originals = new Map();
let indexTree = null;
let committed = false;

function rollback() {
  if (committed) return;
  for (const [file, text] of originals) writeFileSync(file, text);
  originals.clear();
  if (indexTree) git("read-tree", indexTree);
  indexTree = null;
}

function interrupt() {
  rollback();
  say(
    red(
      committed
        ? "\nPrzerwano po commicie: commit został lokalnie, wykonaj git push."
        : "\nPrzerwano. Wersja przywrócona, nic nie zostało zacommitowane."
    )
  );
  process.exit(130);
}

function bumpVersion(version, kind) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Nieprawidłowa wersja w package.json: ${version}`);
  const [major, minor, patch] = match.slice(1).map(Number);
  if (kind === "major") return `${major + 1}.0.0`;
  if (kind === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/** Podmienia tylko wartość pola "version" (bez formatowania JSON od nowa). */
function replaceVersion(text, from, version, label) {
  const pattern = /("version"\s*:\s*")[^"]*(")/g;
  pattern.lastIndex = from;
  const match = pattern.exec(text);
  if (!match) throw new Error(`${label}: nie znaleziono pola "version"`);
  return text.slice(0, match.index) + match[1] + version + match[2] + text.slice(pattern.lastIndex);
}

function applyVersion(version) {
  const pkg = readFileSync("package.json", "utf8");
  const lock = readFileSync("package-lock.json", "utf8");
  const nextPkg = replaceVersion(pkg, 0, version, "package.json");
  const rootDone = replaceVersion(lock, 0, version, "package-lock.json");
  const rootEntry = rootDone.indexOf('"": {');
  if (rootEntry === -1) throw new Error('package-lock.json: brak wpisu packages[""]');
  const nextLock = replaceVersion(rootDone, rootEntry, version, 'package-lock.json (packages[""])');
  const parsed = JSON.parse(nextLock);
  if (
    JSON.parse(nextPkg).version !== version ||
    parsed.version !== version ||
    parsed.packages[""].version !== version
  ) {
    throw new Error("Wersje po podbiciu się nie zgadzają – przerywam");
  }
  originals.set("package.json", pkg);
  originals.set("package-lock.json", lock);
  writeFileSync("package.json", nextPkg);
  writeFileSync("package-lock.json", nextLock);
}

// ---------------------------------------------------------------- pliki i sekrety

/** Wszystkie zmienione i nowe pliki; -z nie cytuje nazw ze spacjami i polskimi znakami. */
function changedFiles() {
  const parts = gitOut("status", "--porcelain=v1", "-z", "-uall").split("\0");
  const files = [];
  for (let i = 0; i < parts.length; i += 1) {
    if (!parts[i]) continue;
    files.push(parts[i].slice(3));
    // Przy zmianie nazwy i kopii następne pole to stara ścieżka.
    if (/[RC]/.test(parts[i].slice(0, 2))) i += 1;
  }
  return files;
}

const SECRET_TEMPLATES = /\.(example|sample|template|dist)$/i;
const SECRET_PATTERNS = [/(^|\/)\.env(\..*)?$/, /\.pem$/, /\.key$/, /(^|\/)credentials/i, /service[-_]account/i];
const secretLike = (files) => files.filter((f) => !SECRET_TEMPLATES.test(f) && SECRET_PATTERNS.some((p) => p.test(f)));

// ---------------------------------------------------------------- formatowanie i testy

const PRETTIER = "node_modules/prettier/bin/prettier.cjs";
const FORMAT_FILES = /\.(?:[cm]?[jt]sx?|json|css|md|ya?ml|html)$/i;
/** Limit długości wiersza poleceń w Windows. */
const FORMAT_BATCH = 50;

/** Prettier wyłącznie na zmienionych plikach; w dry-run tylko sprawdzenie. */
async function formatChanged() {
  const files = changedFiles().filter((f) => FORMAT_FILES.test(f) && existsSync(f));
  let ms = 0;
  let output = "";
  let code = 0;
  for (let i = 0; i < files.length; i += FORMAT_BATCH) {
    const mode = DRY_RUN ? "--check" : "--write";
    const batch = files.slice(i, i + FORMAT_BATCH);
    const r = await exec([process.execPath, PRETTIER, mode, "--ignore-unknown", ...batch]);
    ms += r.ms;
    output += r.output;
    code ||= r.code;
  }
  return {
    ok: code === 0,
    summary: code === 0 ? `zmienione pliki: ${files.length}` : "błąd formatowania",
    ms,
    detail: code === 0 ? "" : tail(output),
  };
}

const VITEST = "node_modules/vitest/vitest.mjs";
const TEST_TOTAL_FILE = ".git/RELEASE_TEST_TOTAL";

/** Liczba testów do paska postępu: z poprzedniego wydania, a za pierwszym razem z `vitest list` (szacunek). */
async function vitestTotal() {
  if (existsSync(TEST_TOTAL_FILE)) {
    const saved = Number(readFileSync(TEST_TOTAL_FILE, "utf8"));
    if (saved > 0) return saved;
  }
  say("      liczę testy…");
  const r = await exec([process.execPath, VITEST, "list", "--json", "--staticParse=false"], { onLine: () => {} });
  try {
    return JSON.parse(r.output.slice(r.output.search(/^\[/m))).length;
  } catch {
    return 0;
  }
}

async function vitest() {
  const progress = createProgress("testy", { total: await vitestTotal(), approximate: true });
  const r = await exec([process.execPath, VITEST, "run", "--reporter=verbose"], {
    onLine: (line) => progress.onLine(line),
  });
  const failures = progress.finish();
  const totals = /^\s*Tests\s+(.+)$/m.exec(r.output)?.[1] ?? "";
  const passed = Number(/(\d+) passed/.exec(totals)?.[1] ?? 0);
  const failed = Number(/(\d+) failed/.exec(totals)?.[1] ?? 0);
  const all = Number(/\((\d+)\)/.exec(totals)?.[1] ?? 0);
  if (all && existsSync(".git")) writeFileSync(TEST_TOTAL_FILE, `${all}\n`);
  const ok = r.code === 0 && Boolean(totals);
  return {
    ok,
    summary: totals ? `${passed} przeszło, ${failed} nieudanych` : "brak wyniku",
    ms: r.ms,
    failures,
    // Sam blok błędów, bez powtarzania listy wszystkich testów.
    detail: ok ? "" : tail(r.output.slice(Math.max(r.output.indexOf("Failed "), 0)), 5000),
  };
}

// ---------------------------------------------------------------- opis commita

function plural(count) {
  if (count === 1) return "plik";
  const lastTwo = count % 100;
  const last = count % 10;
  return last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14) ? "pliki" : "plików";
}

function areaLines(files) {
  const areas = new Map();
  for (const file of files) {
    const area = file.includes("/") ? file.split("/")[0] : "(główny katalog)";
    areas.set(area, [...(areas.get(area) ?? []), file]);
  }
  return [...areas]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([area, list]) => {
      const shown = list.slice(0, 4).join(", ");
      return `- ${area}: ${list.length} ${plural(list.length)} (${shown}${list.length > 4 ? ", …" : ""})`;
    });
}

function buildCommitMessage(version, results) {
  const staged = (...filter) =>
    gitOut("diff", "--cached", "--name-only", "-z", ...filter)
      .split("\0")
      .filter(Boolean);
  const files = staged();
  const notes = deploymentNotes(staged("--diff-filter=A"), files);
  return [
    `Ver ${version}`,
    "",
    "Obszary:",
    ...areaLines(files),
    "",
    "Wdrożenie:",
    ...(notes.length ? notes : ["brak czynności ręcznych"]).map((note) => `- ${note}`),
    "",
    "Kontrole:",
    ...results.map((r) => `- ${r.label}: ${r.summary}${r.ok === false ? " (BŁĄD, wydanie zatwierdzone ręcznie)" : ""}`),
    "",
  ].join("\n");
}

// ---------------------------------------------------------------- przebieg

async function runChecks() {
  const unknown = [...(ONLY ?? [])].filter((name) => !checks.some((c) => c.name === name));
  if (unknown.length) {
    throw new Error(
      `Nieznane kontrole w -tylko: ${unknown.join(", ")}. Dostępne: ${checks.map((c) => c.name).join(", ")}`
    );
  }
  const results = [];
  for (const [index, check] of checks.entries()) {
    const step = `[${index + 1}/${checks.length}] ${check.label}`;
    const skipReason = (ONLY && !ONLY.has(check.name) && "-tylko") || (NO_TEST && check.name === "test" && "-notest");
    if (skipReason) {
      results.push({ label: check.label, skipped: true, summary: `pominięto (${skipReason})` });
      say(yellow(`- ${step}: pominięto (${skipReason})`));
      continue;
    }
    say(`${step} …`);
    const r = await check.run();
    results.push({ label: check.label, ...r });
    const line = `${step}: ${r.summary} (${(r.ms / 1000).toFixed(1)} s)`;
    say(r.ok ? green(`✓ ${line}`) : red(`✗ ${line}`));
    if (!r.ok && r.detail) say(r.detail);
  }
  return results;
}

function printSummary(results) {
  heading("Podsumowanie kontroli");
  for (const r of results) {
    if (r.skipped) say(yellow(`- ${r.label}: ${r.summary}`));
    else say(r.ok ? green(`✓ ${r.label}: ${r.summary}`) : red(`✗ ${r.label}: ${r.summary}`));
  }
  for (const r of results.filter((x) => x.failures?.length)) {
    say(red(`\nNieudane – ${r.label} (${r.failures.length}):`));
    for (const failure of r.failures) say(red(`  ✗ ${failure}`));
  }
}

/** Enter = `byDefault`. Zamknięte wejście to "nie"; Ctrl+C przerywa i przywraca wersję. */
function confirm(question, byDefault) {
  const rl = createInterface({ input: stdin, output: stdout });
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      rl.close();
      resolve(value);
    };
    rl.on("SIGINT", interrupt);
    rl.on("close", () => finish(false));
    rl.question(`${question} ${byDefault ? "[T/n]" : "[t/N]"} `).then(
      (raw) => {
        const answer = raw.trim().toLowerCase();
        finish(answer === "" ? byDefault : ["t", "tak", "y", "yes"].includes(answer));
      },
      () => finish(false)
    );
  });
}

async function release() {
  if (git("rev-parse", "--is-inside-work-tree").code !== 0) throw new Error("To nie jest repozytorium git.");
  const branch = gitOut("branch", "--show-current").trim();
  if (!branch) throw new Error("Detached HEAD. Przełącz się na gałąź przed wydaniem.");
  const files = changedFiles();
  if (files.length === 0) throw new Error("Brak zmian do wydania.");
  const secrets = secretLike(files);
  if (secrets.length) throw new Error(`Pliki wyglądają na sekrety – nie wydaję: ${secrets.join(", ")}`);

  const kind = bumpKind();
  const current = JSON.parse(readFileSync("package.json", "utf8")).version;
  const version = bumpVersion(current, kind);
  say(`Gałąź: ${branch}   Wersja: ${current} -> ${version} (${kind})${DRY_RUN ? "   [dry-run]" : ""}`);
  if (!DRY_RUN) applyVersion(version);

  heading("Kontrole");
  const results = await runChecks();
  printSummary(results);

  const failed = results.filter((r) => !r.skipped && !r.ok);
  const failedNames = failed.map((f) => f.label).join(", ");
  if (failed.length && (ONLY || DRY_RUN)) throw new Error(`Nieudane kontrole: ${failedNames}.`);
  if (ONLY) return say(yellow("\n-tylko służy do diagnozy: wydanie nie zostało wykonane."));
  if (DRY_RUN) return say(green("\nDry-run zakończony. Nic nie zostało zacommitowane."));

  indexTree = gitOut("write-tree").trim();
  gitOut("add", "-A");
  const message = buildCommitMessage(version, results);
  heading("Opis commita");
  say(message);

  const allPassed = results.every((r) => r.ok);
  // Po nieudanej kontroli zawsze pytamy (domyślnie „nie”), także przy -yes.
  const question = failed.length
    ? `Nieudane: ${failedNames}. Zatwierdzić commit i push na "${branch}" MIMO BŁĘDÓW?`
    : `Zatwierdzić commit i push na "${branch}"?`;
  if ((failed.length || !ASSUME_YES) && !(await confirm(question, allPassed))) {
    if (failed.length) process.exitCode = 1;
    return say(yellow("Anulowano. Wersja przywrócona, nic nie zostało zacommitowane."));
  }

  const commit = spawnSync("git", ["commit", "-F", "-"], { input: message, encoding: "utf8" });
  if (commit.status !== 0) throw new Error(`git commit nie powiódł się:\n${commit.stdout}${commit.stderr}`);
  committed = true;
  say(green(`Zacommitowano: Ver ${version}`));

  const hasUpstream = git("rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}").code === 0;
  const push = spawnSync("git", hasUpstream ? ["push"] : ["push", "-u", "origin", branch], { stdio: "inherit" });
  if (push.status !== 0) throw new Error("git push nie powiódł się: commit został lokalnie, wykonaj git push.");
  say(green(`Wypchnięto na ${branch}.`));
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, interrupt);

try {
  await release();
} catch (error) {
  say(red(`\n${error.message}`));
  if (!committed && originals.size) say("Wersja przywrócona, nic nie zostało zacommitowane.");
  process.exitCode = 1;
} finally {
  rollback();
}
