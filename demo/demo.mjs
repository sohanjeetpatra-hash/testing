// Records a walkthrough of the live DocLens app as video. Runs in GitHub Actions
// (see .github/workflows/demo-video.yml); needs only BASE_URL.
import { chromium } from "playwright";

const BASE = (process.env.BASE_URL || "").replace(/\/$/, "");
if (!BASE) throw new Error("BASE_URL is required");
const email = `demo+${Date.now()}@example.com`;
const password = "demo-password-123";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Free-tier services sleep and Render serves a "waking up" page meanwhile.
// Poll until the frontend serves the real app AND the backend (via the /api
// rewrite) answers, so the recording does not start on an interstitial.
for (let i = 0; i < 40; i++) {
  try {
    const html = await (await fetch(BASE, { signal: AbortSignal.timeout(30_000) })).text();
    const api = await fetch(`${BASE}/api/auth/me`, { signal: AbortSignal.timeout(30_000) });
    if (html.includes("DocLens") && api.status < 500) { console.log("services awake after", i, "tries"); break; }
  } catch {}
  await wait(8000);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: "videos", size: { width: 1280, height: 720 } },
});
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message));
page.on("console", (m) => m.type() === "error" && console.log("CONSOLE:", m.text()));
page.setDefaultTimeout(120_000); // free tier cold starts are slow

async function caption(text) {
  await page.evaluate((t) => {
    let el = document.getElementById("__cap");
    if (!el) {
      el = document.createElement("div");
      el.id = "__cap";
      el.style.cssText = "position:fixed;left:50%;bottom:96px;pointer-events:none;transform:translateX(-50%);z-index:99999;max-width:80%;padding:10px 18px;border-radius:8px;background:rgba(0,0,0,.82);color:#fff;font:600 18px system-ui;text-align:center";
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, text);
}
// Subtitles: each line stays on screen long enough to be read aloud (~2.6 words/sec).
async function say(...lines) {
  for (const l of lines) {
    await caption(l);
    await wait(Math.max(2200, l.split(/\s+/).length * 380));
  }
}
async function ask(q, note) {
  await say(...(Array.isArray(note) ? note : [note]));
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
  await say(
    "This is DocLens, a chat-with-your-documents app.",
    "You upload PDFs, ask questions, and every answer cites the page it came from.",
    "Next.js and Tailwind on the front end, Express and Postgres with pgvector behind it."
  );

  try {
    await page.getByRole("link", { name: "Get started" }).first().click({ timeout: 20_000 });
  } catch (e) {
    // Diagnose instead of silently timing out, then keep going via the URL.
    console.log("Get started not clickable. URL:", page.url());
    console.log("Body text:", (await page.locator("body").innerText().catch(() => "")).slice(0, 600));
    await page.screenshot({ path: "videos/landing-debug.png" }).catch(() => {});
    await page.goto(`${BASE}/signup`, { waitUntil: "load" });
  }
  await say("I'll create an account. Documents are private to each account.");
  await page.getByLabel("Email").pressSequentially(email, { delay: 40 });
  await page.getByLabel("Password", { exact: true }).pressSequentially(password, { delay: 40 });
  await wait(800);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/workspace", { timeout: 180_000 });
  await wait(1500);

  await say("Now I upload a two-page sample contract.");
  await page.getByRole("button", { name: "Upload PDF" }).first().click();
  await page.locator('input[type="file"]').setInputFiles("sample.pdf");
  await caption("It is read page by page, split into passages that keep their page number, then embedded.");
  await page.getByText("Ready to ask questions.").waitFor({ timeout: 240_000 });
  await say("Uploading, then processing, then ready.");
  await page.getByRole("button", { name: "Close" }).first().click();
  await wait(1000);

  await ask("What is the monthly platform fee?", "I ask for the monthly platform fee.");
  await say("The answer comes with numbered citations. I open one.");
  await page.getByRole("button", { name: /^Source 1:/ }).first().click().catch(async () => {
    await page.getByRole("button", { name: /northwind/i }).first().click();
  });
  await say("I see the document, the page and the exact passage, so I can check the claim.");

  await ask("What is the liability cap and what is excluded from it?", ["Now the liability cap.", "A model once misread this as the 12 months before termination. The contract says before the claim."]);
  await ask("What is the company's headquarters address?", ["Something that is not in the document.", "It should say so instead of guessing."]);

  await say("Now I delete the document. This is a real hard delete.");
  const del = page.getByRole("button", { name: /^Delete / }).first();
  await del.hover().catch(() => {});
  await del.click();
  await wait(2500);
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await wait(3500);
  await say(
    "The file, every text chunk and every vector are removed.",
    "The decision I would defend hardest: hard delete with no grace period.",
    "Otherwise private content stays searchable after you believe it is gone."
  );
} catch (err) {
  console.error("Demo step failed:", err);
  await page.screenshot({ path: "videos/failure.png" }).catch(() => {});
  process.exitCode = 1;
} finally {
  await ctx.close();
  await browser.close();
}
