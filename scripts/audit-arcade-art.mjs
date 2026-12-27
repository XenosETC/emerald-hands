// On-demand visual review. Screenshots and poker state never enter the release.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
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
const readDoc = async name => JSON.parse(await readFile(join(root, "docs", name), "utf8"));
const review = await readDoc("arcade-art-review.json");
const prompts = await readDoc("arcade-art-prompts.json");
const decisions = new Map();
const generated = new Set(prompts.assets.flatMap(item => item.files));
const observed = new Map();
const isArt = file => /\.(png|webp|jpe?g|gif|svg|avif|glb)$/i.test(file);
const folders = ["assets/", ...library.games.filter(game => game.path.includes("/"))
  .map(game => game.path.split("/")[0] + "/")];
for (const [status, files] of Object.entries(review.groups)) {
  for (const file of files) {
    if (decisions.has(file)) issues.add("Duplicate art decision · " + file);
    decisions.set(file, status);
  }
}
for (const file of [...decisions.keys(), ...generated]) {
  if (!tracked.has(file)) issues.add("Art register path missing from Git · " + file);
}
for (const {id} of entries) {
  if (!review.games[id]) issues.add("Missing review notes · " + id);
}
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
      if (url.origin !== base || !isArt(url.pathname)) return;
      const file = decodeURIComponent(url.pathname.slice(1));
      local.add(file);
      assets.add(file);
      if (!observed.has(file)) observed.set(file,new Set());
      observed.get(file).add(id);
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
// Include tracked art outside the opening screenshot. A later boss, unlock,
// or alternate route can use a file the opening screen never requests.
const files = new Set([...assets, ...decisions.keys(), ...generated]);
for (const file of tracked) {
  if (isArt(file) && folders.some(prefix => file.startsWith(prefix))) files.add(file);
}
const inventory = [...files].sort().map(file => ({
  file,
  status: decisions.get(file) ?? (generated.has(file) ? "New candidate" : "Review"),
  observedOn: [...(observed.get(file) ?? [])]
}));
await writeFile(join(output, "inventory.json"), JSON.stringify(inventory, null, 2)+"\n");
const register = inventory.map(({file,status,observedOn}) =>
  '<tr><td>'+escape(status)+'</td><td><a href="../../../'+file.split("/").map(encodeURIComponent).join("/")+'">'+
  escape(file)+'</a></td><td>'+escape(observedOn.join(", ") || "Unseen")+'</td></tr>').join("");
const summary = library.games.length + " games and hub · " + screens.length + " sizes · " +
  assets.size + " image or model paths · " + issues.size + " issues";
const rows = entries.map(({title,id}) => {
  const shots = screens.map(([w,h]) => {
    const file = id + "-" + w + ".png";
    return '<a href="' + file + '"><img loading="lazy" src="' + file + '" alt="' + escape(title) +
      ' at ' + w + ' by ' + h + '">' + w + ' × ' + h + '</a>';
  });
  return "<section><h2>"+escape(title)+"</h2><p>"+escape(review.games[id] ?? "Needs review")+"</p><div>"+shots.join("")+"</div></section>";
});
await writeFile(join(output, "index.html"), `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Arcade art review</title>
<style>
table{width:100%;font-size:14px}td{padding:4px;border-bottom:1px solid #243839;overflow-wrap:anywhere}th{text-align:left}
summary{cursor:pointer;color:#74ecbb}
body{background:#071114;color:#f5fffb;max-width:1300px;margin:3vw auto;padding:0 3vw;font:16px system-ui}
h1,h2{letter-spacing:-.04em}h2{margin-top:36px}div{display:grid;grid-template-columns:18fr 36fr 46fr;gap:14px}
a{color:#74ecbb;text-decoration:none;font-size:13px}img{width:100%;display:block;border-radius:7px;margin-bottom:8px}
li{color:#ffb289;overflow-wrap:anywhere}@media(max-width:650px){div{display:block}img{max-height:60vh;object-fit:contain;object-position:left}a{display:block;margin-top:14px}}
</style><h1>Arcade art review</h1><p>${summary}</p>
<p>Opening screens in Chromium. Select an image for the full capture. Review placement and readability by eye.</p>
<details><summary>Art register · ${inventory.length} paths</summary>
<p>Unseen files may appear during play. Keep identity preserves the original designs. New candidates and previews still need art review.</p>
<a href="inventory.json">Open the JSON register</a>
<table><thead><tr><th>Review status</th><th>File</th><th>Observed on opening</th></tr></thead><tbody>${register}</tbody></table></details>
<ul>${[...issues].map(s=>"<li>"+escape(s)+"</li>").join("")}</ul>${rows.join("")}</html>`);
console.log(summary);
if (issues.size) {
  console.error([...issues].join("\n"));
  process.exitCode = 1;
}
