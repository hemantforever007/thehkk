// Builds the 2D site (index.html and the live apps' index.html) from the same content the 3D garden uses.
// Run from anywhere: node tools/build-site.mjs
import { writeFileSync, mkdirSync, readdirSync, readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { SITE, APPS, ROLES, STATS, STACK, LEDE, EMAIL, LINKEDIN } from "../3d/content.js";
import { DETAILS } from "../3d/details.js";
import { INFO } from "./appinfo.js";
import { SEO, REDIRECTS } from "./seo.js";
process.chdir(new URL("..", import.meta.url).pathname);
const e = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), map = (a, f) => a.map(f).join("\n");
const live = APPS.filter(a => a.status === "On the App Store"), soon = APPS.filter(a => !live.includes(a)), num = n => ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"][n] ?? n;
// Canonical address, link previews and structured data. path is the page's address after the domain.
const head = (path, title, desc, img, big, ld) => `<link rel="canonical" href="${SITE}${path}"><meta property="og:type" content="website"><meta property="og:site_name" content="theHKK"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${SITE}${img}"><meta name="twitter:card" content="${big ? "summary_large_image" : "summary"}"><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...ld }).replace(/</g, "\\u003c")}</script>`;
const ME = { "@type": "Person", name: "Hemant Kumar Kaushik", url: SITE, sameAs: [LINKEDIN] };
const page = (r, title, desc, extra, body) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)}</title><meta name="description" content="${e(desc)}">${extra}<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%232a1d3b'/%3E%3Ctext x='16' y='23' font-family='sans-serif' font-weight='700' font-size='20' text-anchor='middle' fill='white'%3Eh%3C/text%3E%3C/svg%3E"><link rel="preload" href="${r}fonts/geist600.ttf" as="font" type="font/ttf" crossorigin><link rel="stylesheet" href="${r}assets/main.css"></head><body>
<header class="top"><nav class="w" aria-label="Main"><a class="me" href="${r || "./"}"><b aria-hidden="true">h</b>theHKK</a><a href="${r}#career">Career</a><a href="${r}#apps">Apps</a><a href="${r}#systems">Systems</a><a href="${r}assets/resume.pdf">Résumé</a><a href="${r}3d/">3D version</a></nav></header>
${body}
<footer><div class="w"><span>© 2026 Hemant Kumar Kaushik</span><a href="${r}3d/">3D version</a><a href="${LINKEDIN}">LinkedIn</a><a href="mailto:${EMAIL}">Email</a></div></footer><script src="${r}assets/consent.js" defer></script></body></html>
`;
const KIT = [["AI and LLM", "LLM integration, RAG pipelines, agentic workflows, prompt engineering"], ["Languages and backend", "Node.js, TypeScript, Python, NestJS, Express, gRPC"], ["Frontend and mobile", "React, Next.js, Redux, Swift for iOS"], ["Databases", "PostgreSQL, MySQL, MongoDB, Redis, DynamoDB"], ["Cloud and infrastructure", "AWS Lambda, SQS, API Gateway, CloudFormation, Docker, CI/CD"], ["Observability and leadership", "Datadog, OpenTelemetry, Splunk, mentoring, architecture reviews"]];
const LAYER = { EDGE: "Edge", COMPUTE: "Compute", DATA: "Data", AI: "AI", OBSERVE: "Observe" };
const homeTitle = "Hemant Kumar Kaushik — Engineer and iOS App Developer | theHKK", homeDesc = `Hemant Kumar Kaushik has been in love with code for 14 years: distributed systems at SEEK, OLX and Wood Mackenzie, AI in production, and ${live.length} iOS apps on the App Store.`;
writeFileSync("index.html", page("", homeTitle, homeDesc, head("", homeTitle, homeDesc, "img/og.jpg", true, { "@type": "WebSite", name: "theHKK", url: SITE, author: ME }), `<main>
<section class="hero"><picture><source media="(max-width:760px)" srcset="img/gate-m.webp"><img src="img/gate.webp" width="2400" height="1350" alt="A garden at dusk. An iron gate between stone pillars, with the name Hemant Kumar Kaushik above it and a lit glass hallway behind." fetchpriority="high"></picture>
<div class="say"><div class="w"><h1>I’m Hemant. I’ve been in love with code for 14 years.</h1><p>${e(LEDE)}</p><div class="row"><a class="btn main" href="3d/">Walk through in 3D</a><a class="btn" href="mailto:${EMAIL}">Get in touch</a></div></div></div></section>
<section class="nums" aria-label="In numbers"><dl class="w">${map(STATS, ([n, l]) => `<div><dt>${e(l)}</dt><dd>${e(n)}</dd></div>`)}</dl></section>
<section class="band" id="career"><div class="w"><div class="head"><div><h2>Career</h2><p>From early full-stack work in 2012 to running engineering in 2026.</p></div><a class="btn" style="background:#ece2f2" href="assets/resume.pdf">Résumé (PDF)</a></div>
${map(ROLES, o => `<article class="job"><time>${e(o.when.replace("—", "–"))}</time><div><h3>${e(o.co)}</h3><p class="t">${e(o.title)}</p></div><div class="d"><p>${e(o.blurb)}</p>${o.pts.length ? `<ul>${map(o.pts, p => `<li>${e(p)}</li>`)}</ul>` : ""}</div></article>`)}</div></section>
<img class="pic" src="img/hall.webp" width="2400" height="1000" loading="lazy" alt="The glass hallway in the 3D version, with a framed board for each job along the left side.">
<section class="band cab" id="apps"><div class="w"><div class="head"><div><h2>${num(live.length)} iOS apps live, ${num(soon.length).toLowerCase()} in progress</h2><p>Designed, engineered and shipped solo: interface, backend, App Store listing and all. Building for scale is the day job; building for delight is the hobby.</p></div><a class="btn" href="apps/">See all iPhone apps</a></div>
<div class="shelf">${map(APPS, a => live.includes(a) ? `<a class="cell" style="--c:${a.c}" href="apps/${a.id}/"><h3><img src="assets/${a.id}.png" width="44" height="44" alt="">${e(a.name)}</h3><p>${e(a.desc)}</p><img class="ph${a.id === "foldterminal" ? " wide" : ""}" src="img/${a.id}.webp" loading="lazy" alt=""></a>` : `<div class="cell wip"><h3><img src="assets/${a.id}.png" width="44" height="44" alt="">${e(a.name)}</h3><p>${e(a.desc)}</p><div class="tape">${a.tape ?? "Still being built"}</div></div>`)}</div></div></section>
<section class="band sys" id="systems"><div class="w"><div class="head"><div><h2>Systems that scale, AI that ships</h2><p>My current focus is AI infrastructure: prompt caching, vector search optimization, guardrails, and taming non-deterministic model outputs inside deterministic systems.</p></div></div>
<div class="two"><ul class="stack">${map(STACK, ([a, b]) => `<li><b>${LAYER[a]}</b><span>${e(b.replaceAll(" · ", ", "))}</span></li>`)}</ul><dl class="kit">${map(KIT, ([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`)}</dl></div></div></section>
<img class="pic" src="img/room.webp" width="2400" height="1200" loading="lazy" alt="The glass room in the 3D version: a curved sofa, a pink rug, hanging bulbs and the app cabinet.">
<section class="band end" id="contact"><div class="w two"><h2>Let’s build something</h2><div><p>I’ve spent 14 years owning systems from whiteboard to production: distributed microservices and serverless topologies on AWS, high-volume platforms serving 30–40M+ requests a day, and the observability to keep them honest.</p><p>Whether it’s a distributed system, an AI pipeline, or just a good conversation about engineering, my inbox is open. I’m based in Gurugram, India, and open to remote work.</p><div class="row"><a class="btn main" href="mailto:${EMAIL}">${EMAIL}</a><a class="btn" href="${LINKEDIN}">LinkedIn</a></div></div></div></section></main>`));
const DUO = { "foldterminal-01-laptop": "fold-1", "foldterminal-02-ask": "fold-2", "foldterminal-05-scrollpad": "fold-5" };
const more = (h, list) => list.length ? `<div class="head"><h2>${h}</h2></div><div class="more">${map(list, b => `<a href="../${b.id}/"><img src="../../assets/${b.id}.png" width="44" height="44" alt=""><span>${e(b.name)}<small>${e(SEO[b.id].cat)}</small></span></a>`)}</div>` : "";
for (const a of live) {
  const q = SEO[a.id], rel = q.related.map(id => live.find(b => b.id === id)), rest = live.filter(b => b !== a && !rel.includes(b)), path = `apps/${a.id}/`;
  const ld = { "@type": "SoftwareApplication", name: a.name, description: q.desc, url: SITE + path, image: `${SITE}assets/${a.id}.png`, operatingSystem: "iOS", softwareRequirements: q.os, applicationCategory: q.type, downloadUrl: DETAILS[a.id].store, author: ME, ...(q.offers ? { offers: q.offers.map(([price, name]) => ({ "@type": "Offer", name, price, priceCurrency: "USD" })) } : {}) };
  const d = DETAILS[a.id], i = INFO[a.id], fold = a.id === "foldterminal", s = d.shots.slice(1).map((n, k) => [n, d.caps[k]]).concat(fold ? [["@fold-6", "Folded: your servers, quick connect and pinned actions."], ["@fold-7", "Fully open: the terminal fills the whole display."]] : []); mkdirSync(`apps/${a.id}`, { recursive: true });
  writeFileSync(`apps/${a.id}/index.html`, page("../../", q.title, q.desc, head(path, q.title, q.desc, `assets/${a.id}.png`, false, ld), `<main>
<section class="app" style="--c:${a.c}"><div class="w two"><div><nav class="crumb" aria-label="Breadcrumb"><a href="../">All apps</a></nav><img class="ic" src="../../assets/${a.id}.png" width="84" height="84" alt=""><h1>${e(a.name)} <small>${e(q.cat)}</small></h1><p>${e(q.sum)}</p><div class="row"><a class="btn" href="${d.store}">Get ${e(a.name)} on the App Store</a></div></div><img class="big" src="../../img/${a.id}.webp" alt="${e(a.name)} running on an iPhone"></div></section>
<section class="band"><div class="w"><div class="head"><div><h2>${e(d.tag.replace(/\.$/, ""))}</h2><p>${e(d.intro)}</p></div></div><div class="shots${fold ? " duo" : ""}" tabindex="0" role="group" aria-label="Screenshots">${map(s, ([n, c]) => { const k = n[0] === "@" ? n.slice(1) : DUO[n]; return `<figure>${k ? `<img class="d" src="../../img/${k}.webp" loading="lazy" alt="${e(c)}">` : `<img class="f" ${fold ? 'style="width:166px" ' : ""}src="../../assets/screens/${n}-s.jpg" width="450" height="976" loading="lazy" alt="${e(c)}">`}<figcaption>${e(c)}</figcaption></figure>`; })}</div></div></section>
<section class="band" style="padding-top:0"><div class="w"><div class="head"><h2>${e(i.fh.replace(/\.$/, ""))}</h2></div><div class="feat">${map(i.f, ([t, b]) => `<div><h3>${e(t)}</h3><p>${e(b)}</p></div>`)}</div></div></section>
<section class="band sys"><div class="w two"><div><h2>${e(d.head.replace(/\.$/, ""))}</h2><p style="margin-top:20px;color:#cfc0dd">${e(d.body)}</p></div><dl class="facts">${map(i.facts, ([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`)}</dl></div></section>
<section class="band"><div class="w two price">${i.p.length ? `<h2>${e(i.ph.replace(/\.$/, ""))}</h2><div>${map(q.price ? [i.p[0], q.price, ...i.p.slice(1)] : i.p, p => `<p>${e(p)}</p>`)}` : `<h2>Questions?</h2><div><p>${e(a.foot)}.</p>`}<div class="row" style="margin-top:26px"><a class="btn" style="background:#ece2f2" href="support/">Support</a><a class="btn" style="background:#ece2f2" href="privacy/">Privacy</a></div></div></div></section>
<section class="band" style="padding-top:0"><div class="w">${more("Related apps", rel)}${more("More apps", rest)}<p class="all"><a href="../">See all apps by theHKK</a></p></div></section></main>`));
}
// Forwarding pages for short addresses
for (const [from, id] of Object.entries(REDIRECTS)) {
  const to = `${SITE}apps/${id}/`, name = APPS.find(a => a.id === id).name;
  mkdirSync(from, { recursive: true });
  writeFileSync(`${from}/index.html`, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${e(name)} | theHKK</title><meta http-equiv="refresh" content="0; url=/apps/${id}/"><link rel="canonical" href="${to}"></head><body><p>This page is at <a href="/apps/${id}/">${e(name)}</a>.</p></body></html>
`);
}
// Sitemap: the home page, the apps index and every app page found in apps/, including hand-written ones.
// A page marked noindex or that only forwards elsewhere is left out. The date is the page's last commit, or today if it has uncommitted changes.
const git = (...a) => { try { return execFileSync("git", a, { encoding: "utf8" }).trim(); } catch { return ""; } };
const paths = ["", "apps/", ...readdirSync("apps").sort().map(d => `apps/${d}/`)].filter(p => { const f = `${p}index.html`; return existsSync(f) && !/name="robots"[^>]*noindex|http-equiv="refresh"/i.test(readFileSync(f, "utf8")); });
const date = f => (!git("status", "--porcelain", "--", f) && git("log", "-1", "--format=%cs", "--", f)) || new Date().toLocaleDateString("sv");
writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${map(paths, p => `<url><loc>${SITE}${p}</loc><lastmod>${date(`${p}index.html`)}</lastmod></url>`)}
</urlset>
`);
writeFileSync("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
console.log("built", 1 + live.length, "pages,", Object.keys(REDIRECTS).length, "short addresses, and a sitemap of", paths.length);
