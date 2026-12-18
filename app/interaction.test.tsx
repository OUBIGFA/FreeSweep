import { expect, open, test } from "nsh/test";
import type { Scan, Status } from "./types";

// A controlled bridge exercises UI time and failure states; real filesystem operations
// remain covered by the private-desktop flow and the Rust cleaner tests.
async function workspace(defaultFolder: string | null = null) {
  const scan: Scan = { root: "C:\\fixture", scanned: 4, skipped: [], cancelled: false,
    groups: [
      { hash: "a", size: 100, files: [1, 2].map(id => ({ id, path: `C:\\fixture\\${id}.txt`, name: `${id}.txt`, size: 100, modified_ms: 0 })) },
      { hash: "b", size: 200, files: [3, 4].map(id => ({ id, path: `C:\\fixture\\${id}.png`, name: `${id}.png`, size: 200, modified_ms: 0 })) },
    ] };
  let state: Status = { busy: false, phase: "扫描完成", done: 4, total: 4, revision: 1, error: null, summary: null };
  const calls: { route: string; body: unknown }[] = [];
  const app = await open("./App.tsx", { width: 920, height: 640, clock: {}, modules: {
    "freesweep-native": {
      "Cleaner.syncWindowIcons": null,
      "Cleaner.request": (route: string, body: string) => {
        if (route === "default") return JSON.stringify(defaultFolder);
        if (route === "status") return JSON.stringify(state);
        if (route === "results") return JSON.stringify(scan);
        if (route === "report") return JSON.stringify({ failed: scan.skipped });
        calls.push({ route, body: JSON.parse(body) });
        if (route === "clean") state = { ...state, busy: true, phase: "正在移到回收站", summary: null };
        return "null";
      },
    },
  } });
  await app.waitFor("id:select-duplicates");
  return { app, calls, scan, setStatus: (value: Partial<Status>) => { state = { ...state, ...value }; } };
}

test("recycle can be undone before the deadline, then sends exactly one captured selection", async () => {
  const { app, calls } = await workspace();
  await app.press("id:select-duplicates");
  await app.press("id:clean");
  await app.wait(3000);
  expect(calls.filter(call => call.route === "clean").length).toBe(0);
  await app.press("text:撤销回收");
  await app.wait(6000);
  expect(calls.filter(call => call.route === "clean").length).toBe(0);
  expect(app.enabled("id:clean")).toBe(true);
  await app.press("id:clean");
  await app.wait(5100);
  expect(calls.filter(call => call.route === "clean")).toEqual([{ route: "clean", body: { ids: [2, 4], mode: "recycle" } }]);
  expect(app.dialogs().length).toBe(0);
  await app.wait(6000);
  expect(calls.filter(call => call.route === "clean").length).toBe(1);
});

test("hidden selections stay explicit, and command selection respects the current category", async () => {
  const { app } = await workspace();
  await app.press("id:nav-image");
  await app.keyboard.press("mod+shift+a");
  expect(app.texts().some(text => text.startsWith("已选 1 个文件"))).toBe(true);
  await app.press("id:nav-document");
  expect(app.texts()).toContain("含筛选外 1 个 · 查看全部所选");
  await app.press("id:review-selection");
  expect(app.count("id:file-4")).toBe(1);
  expect(app.count("id:file-2")).toBe(0);
  await app.keyboard.press("mod+z");
  expect(app.enabled("id:clean")).toBe(false);
  await app.press("id:nav-all");
  await app.press("id:select-duplicates");
  await app.keyboard.press("mod+k");
  await app.type("id:commands", "清空全部");
  await app.keyboard.press("enter");
  expect(app.count("id:commands")).toBe(0);
  expect(app.enabled("id:clean")).toBe(false);
});

test("partial cleanup keeps failed files selected and reports all failures in a scrollable view", async () => {
  const { app, scan, setStatus } = await workspace();
  await app.press("id:select-duplicates");
  scan.groups = scan.groups.slice(1);
  scan.skipped = Array.from({ length: 24 }, (_, index) => ({ path: `C:\\fixture\\failed-${index}.txt`, reason: "文件已变化，请重新扫描" }));
  setStatus({ revision: 2, phase: "清理完成", summary: { total: 2, succeeded: 1, failed: 1, pending: 0, bytes: 100, cancelled: false } });
  await app.waitFor("text:成功 1 个 · 失败 1 个 · 未处理 0 个");
  await app.waitUntil(() => app.texts().some(text => text.startsWith("已选 1 个文件")));
  expect(app.texts().some(text => text.startsWith("已选 1 个文件"))).toBe(true);
  expect(app.enabled("id:clean")).toBe(true);
  await app.press("text:查看失败原因");
  await app.waitFor("id:failure-list");
  await app.scroll("id:failure-list", 4000);
  expect(app.texts()).toContain("C:\\fixture\\failed-23.txt");
});

test("stop responds immediately and a stopped scan says its results are incomplete", async () => {
  const { app, calls, scan, setStatus } = await workspace();
  setStatus({ busy: true, phase: "正在校验文件" });
  await app.waitFor("id:cancel");
  await app.press("id:cancel");
  expect(app.texts()).toContain("正在停止");
  expect(app.enabled("id:cancel")).toBe(false);
  expect(calls.filter(call => call.route === "cancel").length).toBe(1);
  scan.cancelled = true;
  setStatus({ busy: false, revision: 2, phase: "扫描已停止" });
  await app.waitFor("text:扫描已停止，当前仅显示已检查的部分结果");
  expect(app.texts()).toContain("扫描已停止，当前仅显示已检查的部分结果");
});

test("offers one-click WeChat folder shortcut only when detected", async () => {
  const empty = await workspace(null);
  expect(empty.app.count("id:quick-wechat")).toBe(0);

  const { app, calls } = await workspace("C:\\Users\\demo\\Documents\\WeChat Files");
  await app.waitFor("id:quick-wechat");
  await app.press("id:quick-wechat");
  await app.press("id:scan");
  expect(calls).toContainEqual({ route: "scan", body: "C:\\Users\\demo\\Documents\\WeChat Files" });
});
