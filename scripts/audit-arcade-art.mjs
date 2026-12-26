// On-demand visual review. Screenshots and poker state never enter the release.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createArcadeServer } from "./dev-server.mjs";
import library from "../arcade-library.js";

const root = resolve(import.meta.dirname, "..");
const output = join(root, "output/arcade-art/review");
const tracked = new Set(execFileSync("git", ["ls-files", "-z"], {
  cwd:root, encoding:"utf8", maxBuffer:16*1024*1024,
}).split("\0"));
const screens = [[390,844], [844,390], [1366,768]];
const entries = [{id:"hub",title:"Emerald Arcade",path:"index.html"}, ...library.games];
const assets = new Set();
const issues = new Set();
const server = createArcadeServer({pokerDataDirectory:null,pokerOnly:false});
await mkdir(output, {recursive:true});
const browser = await chromium.launch({channel:process.env.ARCADE_BROWSER_TEST_CHANNEL || undefined});
try {
  await new Promise((ready,fail) => server.once("error",fail).listen(0,"127.0.0.1",ready));
  const base = "http://127.0.0.1:" + server.address().port;
  for (const {id,path} of entries) {
    const local = new Set();
    const page = await browser.newPage({reducedMotion:"reduce",hasTouch:true});
    const report = message => issues.add(id + " · " + message);
    page.on("pageerror", error => report(error.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      return route.continue();
    });
    page.on("response", response => {
      const url = new URL(response.url());
      if (url.origin !== base || !/\.(png|webp|jpe?g|gif|svg|avif|glb)$/i.test(url.pathname)) return;
      const file = decodeURIComponent(url.pathname.slice(1));
      local.add(file);
      assets.add(file);
      if (!tracked.has(file)) report("Not tracked with this exact case · " + file);
      if (!response.ok()) report("HTTP " + response.status() + " · " + file);
    });
    page.on("requestfailed", request => {
      if (request.url().startsWith(base+"/") && request.resourceType()==="image"
        && request.failure()?.errorText!=="net::ERR_ABORTED") report("Failed request · " + request.url());
    });
    try {
      for (const [width,height] of screens) {
        await page.setViewportSize({width,height});
        await page.goto(base + "/" + path);
        // A hidden cabinet with loading=lazy can otherwise wait forever to decode.
        await page.evaluate(()=>{ for (const im of document.images) im.loading="eager"; });
        await page.waitForFunction(()=>document.fonts.status==="loaded" &&
          [...document.images].every(im=>!im.currentSrc || im.complete), null, {timeout:15000});
        await page.screenshot({path:join(output, id + "-" + width + ".png"),animations:"disabled"});
        const broken = await page.evaluate(()=>[...document.images]
          .filter(im=>im.currentSrc && im.complete && !im.naturalWidth).map(im=>im.currentSrc));
        for (const src of broken) report("Cannot decode · " + src);
      }
      console.log(id, local.size, "image or model paths");
    } catch (error) { report(error.message); }
    finally { await page.close(); }
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}

const escape = text => text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const summary = library.games.length + " games and hub · " + screens.length + " sizes · " +
  assets.size + " image or model paths · " + issues.size + " issues";
const rows = entries.map(({title,id}) => {
  const shots = screens.map(([w,h]) => {
    const file = id + "-" + w + ".png";
    return '<a href="' + file + '"><img loading="lazy" src="' + file + '" alt="' + escape(title) +
      ' at ' + w + ' by ' + h + '">' + w + ' × ' + h + '</a>';
  });
  return "<section><h2>"+escape(title)+"</h2><div>"+shots.join("")+"</div></section>";
});
await writeFile(join(output, "index.html"), `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Arcade art review</title>
<style>
body{background:#071114;color:#f5fffb;max-width:1300px;margin:3vw auto;padding:0 3vw;font:16px system-ui}
h1,h2{letter-spacing:-.04em}h2{margin-top:36px}div{display:grid;grid-template-columns:18fr 36fr 46fr;gap:14px}
a{color:#74ecbb;text-decoration:none;font-size:13px}img{width:100%;display:block;border-radius:7px;margin-bottom:8px}
li{color:#ffb289;overflow-wrap:anywhere}@media(max-width:650px){div{display:block}img{max-height:60vh;object-fit:contain;object-position:left}a{display:block;margin-top:14px}}
</style><h1>Arcade art review</h1><p>${summary}</p>
<p>Opening screens in Chromium. Select an image for the full capture. Review placement and readability by eye.</p>
<ul>${[...issues].map(s=>"<li>"+escape(s)+"</li>").join("")}</ul>${rows.join("")}</html>`);
console.log(summary);
if (issues.size) {
  console.error([...issues].join("\n"));
  process.exitCode = 1;
}
