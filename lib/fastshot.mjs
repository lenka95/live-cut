// Fast frame pictures. `hyperframes snapshot` opens a browser and loads the whole composition for every single
// frame, which takes a long time on a big project. This keeps one hidden browser open on the same live preview the
// window shows, so a frame is a seek and a screenshot. No dependencies: Chrome's own remote-control line, spoken
// directly. Whenever it can't be sure of the picture it says so, and the caller takes it the slow way.
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/** A Chrome to drive: the one installed on the computer (it plays every video), else the one HyperFrames downloaded. */
export async function findBrowser() {
  // LIVE_CUT_CHROME=<path> names the browser to use (a Chrome or Chromium of your own).
  const own = process.env.LIVE_CUT_CHROME;
  if (own && existsSync(own)) return { bin: own, args: /headless-shell/i.test(own) ? [] : ["--headless=new"] };
  const home = os.homedir();
  const installed =
    process.platform === "darwin"
      ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", path.join(home, "Applications/Google Chrome.app/Contents/MacOS/Google Chrome")]
      : process.platform === "win32"
        ? [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean).map((d) => path.join(d, "Google", "Chrome", "Application", "chrome.exe"))
        : ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  for (const p of installed) if (existsSync(p)) return { bin: p, args: ["--headless=new"] };
  const base = path.join(home, ".cache", "hyperframes", "chrome", "chrome-headless-shell");
  const versions = (await readdir(base).catch(() => [])).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  for (const v of versions)
    for (const d of await readdir(path.join(base, v)).catch(() => [])) {
      const p = path.join(base, v, d, process.platform === "win32" ? "chrome-headless-shell.exe" : "chrome-headless-shell");
      if (existsSync(p)) return { bin: p, args: [] };
    }
  return null;
}

export function createFastShot({ origin, idleMs = 5 * 60 * 1000 }) {
  let browser = null; // { child, dir, pending, nextId, session, open }
  let starting = null;
  let loaded = null; // { entry, epoch, w, h }
  let chain = Promise.resolve();
  let idle = null;
  let strikes = 0;
  let last = ""; // why the last one didn't come out
  const usable = () => strikes < 3;

  async function start() {
    const found = await findBrowser();
    if (!found) throw new Error("no browser");
    const dir = await mkdtemp(path.join(os.tmpdir(), "live-cut-shot-"));
    // Chrome is told what to do over two pipes (not a network port): nothing else on the computer can reach it, and
    // a big picture comes back whole.
    const child = spawn(
      found.bin,
      [...found.args, "--remote-debugging-pipe", `--user-data-dir=${dir}`, "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--hide-scrollbars", "--no-first-run",
        "--no-default-browser-check", "--disable-extensions", "--force-device-scale-factor=1", "--force-color-profile=srgb", "about:blank"],
      { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"], windowsHide: true },
    );
    const b = { child, dir, pending: new Map(), nextId: 1, session: undefined, open: true };
    const gone = () => {
      b.open = false;
      if (browser === b) (browser = null), (loaded = null);
      for (const p of b.pending.values()) p.reject(new Error("browser closed"));
      b.pending.clear();
      void rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
    };
    child.on("exit", gone);
    child.on("error", gone);
    child.stdio[3].on("error", () => {});
    let buf = Buffer.alloc(0);
    child.stdio[4].on("data", (d) => {
      buf = buf.length ? Buffer.concat([buf, d]) : d;
      for (let i; (i = buf.indexOf(0)) >= 0; buf = buf.subarray(i + 1)) {
        let m;
        try {
          m = JSON.parse(buf.subarray(0, i).toString("utf8"));
        } catch {
          continue;
        }
        const p = m.id && b.pending.get(m.id);
        if (!p) continue;
        b.pending.delete(m.id);
        m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
      }
    });
    browser = b;
    try {
      const { targetInfos } = await send("Target.getTargets", {}, 20000);
      const page = targetInfos.find((t) => t.type === "page") ?? (await send("Target.createTarget", { url: "about:blank" }));
      b.session = (await send("Target.attachToTarget", { targetId: page.targetId, flatten: true })).sessionId;
      await send("Page.enable");
      await send("Page.navigate", { url: `${origin}/_lite/shot.html` });
      // The new page's script takes a moment to be there (and asking just as it arrives can miss).
      for (let i = 0; ; i++) {
        const ok = await evaluate("!!window.__lc", 3000).catch(() => false);
        if (ok) break;
        if (i > 150) throw new Error("the capture page didn't load");
        await new Promise((r) => setTimeout(r, 40));
      }
      return b;
    } catch (e) {
      child.kill();
      if (browser === b) browser = null;
      throw e;
    }
  }
  function send(method, params = {}, ms = 30000) {
    const b = browser;
    if (!b?.open) return Promise.reject(new Error("browser closed"));
    const id = b.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => (b.pending.delete(id), reject(new Error(`${method} timed out`))), ms);
      b.pending.set(id, { resolve: (v) => (clearTimeout(timer), resolve(v)), reject: (e) => (clearTimeout(timer), reject(e)) });
      b.child.stdio[3].write(JSON.stringify({ id, method, params, sessionId: method.startsWith("Target.") ? undefined : b.session }) + "\0");
    });
  }
  async function evaluate(expression, ms) {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, ms + 5000);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text ?? "page error");
    return r.result?.value;
  }
  function close() {
    clearTimeout(idle);
    browser?.child.kill();
    // Its throwaway profile goes with it (now, in case the tool itself is closing).
    try {
      if (browser) rmSync(browser.dir, { recursive: true, force: true });
    } catch {}
    browser = null;
    loaded = null;
  }

  /**
   * The picture of one frame, written to `dest`. Resolves to true, or false when it couldn't be sure of it (the
   * caller then takes it the slow way). `epoch` changes whenever the project's files may have: the page is reloaded.
   */
  function shot({ entry, time, w, h, fps, epoch, dest }) {
    if (!usable()) return Promise.resolve(false);
    const job = chain.then(async () => {
      clearTimeout(idle);
      try {
        if (!browser) await (starting ??= start().finally(() => (starting = null)));
        if (!loaded || loaded.w !== w || loaded.h !== h) await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
        const fresh = !loaded || loaded.entry !== entry || loaded.epoch !== epoch || loaded.w !== w || loaded.h !== h;
        if (fresh) {
          loaded = null;
          const src = `/p/${entry.split("/").map(encodeURIComponent).join("/")}?live=1&v=${epoch}-${Date.now()}`;
          await evaluate(`window.__lc.load(${JSON.stringify(src)}, ${w}, ${h})`, 5000);
        }
        const res = await evaluate(`window.__lc.seek(${Number(time)}, ${Number(fps) || 30}, 90000, 12000)`, 105000);
        if (res === "not-ready") throw new Error("the preview didn't load");
        loaded = { entry, epoch, w, h };
        if (res !== "ok") return (strikes++, (last = res), false);
        const png = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: w, height: h, scale: 1 }, captureBeyondViewport: false });
        if (!png?.data) return (strikes++, false);
        await mkdir(path.dirname(dest), { recursive: true });
        await writeFile(dest, Buffer.from(png.data, "base64"));
        strikes = 0;
        return true;
      } catch (e) {
        last = e.message;
        strikes++;
        close();
        return false;
      } finally {
        // Closed after a while with nothing to do: it holds the whole composition in memory.
        idle = setTimeout(close, idleMs);
        idle.unref?.();
      }
    });
    chain = job.catch(() => {});
    return job;
  }
  return { shot, close, usable, why: () => last };
}
