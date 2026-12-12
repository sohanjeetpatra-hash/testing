// Records a walkthrough of the live DocLens app as video. Runs in GitHub Actions
// (see .github/workflows/demo-video.yml); needs only BASE_URL.
import { chromium } from "playwright";

const BASE = (process.env.BASE_URL || "").replace(/\/$/, "");
if (!BASE) throw new Error("BASE_URL is required");
const email = `demo+${Date.now()}@example.com`;
const password = "demo-password-123";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: "videos", size: { width: 1280, height: 720 } },
});
const page = await ctx.newPage();
page.setDefaultTimeout(120_000); // free tier cold starts are slow

async function caption(text) {
  await page.evaluate((t) => {
    let el = document.getElementById("__cap");
    if (!el) {
      el = document.createElement("div");
      el.id = "__cap";
      el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;max-width:80%;padding:10px 18px;border-radius:8px;background:rgba(0,0,0,.82);color:#fff;font:600 18px system-ui;text-align:center";
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, text);
}
async function ask(q, note) {
  await caption(note);
  const before = await page.getByRole("button", { name: "Copy answer" }).count();
  const box = page.getByLabel("Ask a question about your documents");
  await box.click();
  await box.pressSequentially(q, { delay: 45 });
  await wait(500);
  await box.press("Enter");
  await page.waitForFunction(
    (n) => [...document.querySelectorAll('button[aria-label="Copy answer"]')].length > n || document.querySelector('[role="alert"]'),
    before
  );
  await wait(3500);
}

try {
  // Warm the free-tier services before recording the interesting part.
  await page.goto(BASE, { waitUntil: "load" });
  await caption("DocLens: chat with your documents, with citations");
  await wait(3500);

  await page.getByRole("link", { name: "Get started" }).first().click();
  await caption("Sign up (documents are private per account)");
  await page.getByLabel("Email").pressSequentially(email, { delay: 40 });
  await page.getByLabel("Password").pressSequentially(password, { delay: 40 });
  await wait(800);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/app", { timeout: 180_000 });
  await wait(1500);

  await caption("Upload a PDF");
  await page.getByRole("button", { name: "Upload PDF" }).first().click();
  await page.locator('input[type="file"]').setInputFiles("sample.pdf");
  await page.getByText("Ready to ask questions.").waitFor({ timeout: 240_000 });
  await caption("Parsed, chunked and embedded. Ready.");
  await wait(2500);
  await page.getByRole("button", { name: "Close" }).first().click();
  await wait(1000);

  await ask("What is the monthly platform fee?", "Ask a question");
  await caption("Click a citation to see the exact source passage");
  await page.getByRole("button", { name: /^Source 1:/ }).first().click().catch(async () => {
    await page.getByRole("button", { name: /northwind/i }).first().click();
  });
  await wait(4500);

  await ask("What is the liability cap and what is excluded from it?", "Another question, answered from the document");
  await ask("What is the company's headquarters address?", "Not in the document: it should say so instead of guessing");

  await caption("Hard delete: removes the file, text chunks and vectors");
  await page.getByRole("button", { name: /^Delete / }).first().click();
  await wait(2500);
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await wait(3500);
  await caption("Decision I'd defend hardest: real deletion, no grace period");
  await wait(4000);
} catch (err) {
  console.error("Demo step failed:", err);
  await page.screenshot({ path: "videos/failure.png" }).catch(() => {});
  process.exitCode = 1;
} finally {
  await ctx.close();
  await browser.close();
}
