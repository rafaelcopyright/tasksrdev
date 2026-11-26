import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

// Isolated browser fixture: validates UI behavior, not PHP/MySQL or live Google.
const baseURL = process.env.SMOKE_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_EXE ? { executablePath: process.env.BROWSER_EXE } : {}),
});
const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
let authenticated = false;
let tasks = [];
let failSave = false;
await page.route("**/api/index.php?*", async (route) => {
  const action = new URL(route.request().url()).searchParams.get("action");
  let data = {};
  let status = 200;
  if (action === "session") data = { authenticated, csrf: "browser-test" };
  else if (action === "login") {
    authenticated = true;
    data = { csrf: "browser-authenticated" };
  } else if (action === "calendar-status")
    data = { configured: false, connected: false, calendar: "primary" };
  else if (action === "tasks") data = { tasks };
  else if (action === "save") {
    if (failSave) {
      status = 409;
      data = { error: "Esta tarefa mudou em outro dispositivo." };
    } else {
      const task = route.request().postDataJSON();
      task._version = (task._version || 0) + 1;
      tasks = [...tasks.filter((t) => t.id !== task.id), task];
      data = { task, warning: null };
    }
  }
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data) });
});
try {
  await mkdir("reports/browser", { recursive: true });
  await page.goto(baseURL);
  await page.getByLabel("E-mail", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Instalar aplicativo", exact: true }).click();
  await page.getByRole("dialog", { name: "Instalar Rafael.tasks" }).waitFor();
  await page.getByRole("button", { name: "Entendi", exact: true }).click();
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        window.installPromptCalled = true;
      },
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    window.dispatchEvent(event);
  });
  await page.getByRole("button", { name: "Instalar aplicativo", exact: true }).click();
  assert.equal(
    await page.evaluate(() => window.installPromptCalled),
    true,
    "Native install prompt delegated",
  );
  await page.screenshot({ path: "reports/browser/login-desktop.png", fullPage: true });
  await page.getByLabel("E-mail", { exact: true }).fill("fixture@example.test");
  await page.getByLabel("Senha", { exact: true }).fill("fixture-only");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.getByRole("button", { name: "Nova tarefa", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Título da tarefa").fill("Tarefa de verificação");
  await page
    .getByLabel("Novo item: Critérios de aceite", { exact: true })
    .fill("Critério adicionado pelo botão");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await page.getByText("Critério adicionado pelo botão", { exact: true }).waitFor();
  await page.screenshot({ path: "reports/browser/checklist-mobile.png" });
  assert.equal(
    await page.getByRole("checkbox", { name: /Enviar para minha agenda/ }).isChecked(),
    true,
  );
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.deepEqual(tasks[0].acceptance, [{ text: "Critério adicionado pelo botão", done: false }]);
  await page.getByRole("button", { name: "Tarefa de verificação", exact: true }).waitFor();
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.reload();
  await page.getByRole("button", { name: "Tarefa de verificação", exact: true }).waitFor();
  await page.screenshot({ path: "reports/browser/app-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
    "Mobile overflow",
  );
  await page.screenshot({ path: "reports/browser/app-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Tarefa de verificação", exact: true }).click();
  failSave = true;
  await page.getByLabel("Título da tarefa").fill("Edição não salva");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await page.getByRole("dialog").getByRole("alert").waitFor();
  assert.equal(await page.getByLabel("Título da tarefa").inputValue(), "Edição não salva");
  await page.screenshot({ path: "reports/browser/conflict-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Close", exact: true }).click();
  for (const view of ["Kanban", "Calendário"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      `Mobile overflow: ${view}`,
    );
  }
  assert.deepEqual(errors, [], "Browser runtime errors");
  if (process.env.VERIFY_PWA === "1") {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    const manifest = await page.request.get(`${baseURL}/manifest.php`);
    assert.match(manifest.headers()["content-type"], /application\/manifest\+json/);
    const devtools = await context.newCDPSession(page);
    const installability = await devtools.send("Page.getInstallabilityErrors");
    assert.deepEqual(installability.installabilityErrors, [], "PWA installability");
    const cached = await page.evaluate(async () => {
      const names = await caches.keys();
      const urls = [];
      for (const name of names) {
        const cache = await caches.open(name);
        urls.push(...(await cache.keys()).map((request) => new URL(request.url).pathname));
      }
      return { controlled: !!navigator.serviceWorker.controller, urls };
    });
    assert.equal(cached.controlled, true, "PWA controller");
    assert.equal(
      cached.urls.some((url) => url.endsWith(".js")),
      true,
      "Precached JS",
    );
    assert.equal(
      cached.urls.some((url) => url.startsWith("/api/")),
      false,
      "No private API cache",
    );
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    assert.equal(await page.title(), "Rafael.tasks", "Offline shell");
  }
  await writeFile(
    "reports/browser/summary.json",
    JSON.stringify(
      {
        passed: true,
        backend: "mocked",
        pwaVerified: process.env.VERIFY_PWA === "1",
        checks: [
          "login",
          "load",
          "create",
          "reload",
          "calendar-default",
          "checklist-add-button-mobile",
          "install-fallback-and-native-prompt",
          "mobile-overflow-all-views",
          "save-conflict-keeps-form",
          "runtime-errors",
        ],
        screenshots: 5,
      },
      null,
      2,
    ),
  );
  console.log(
    "Browser smoke passed: login, task creation, mobile layout and conflict preservation (mock API).",
  );
} finally {
  await browser.close();
}
