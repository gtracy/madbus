import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const BUILD_DIR = resolve(ROOT_DIR, 'build');
const BASE_HTML_PATH = resolve(BUILD_DIR, 'index.html');
const STOPS_JSON_PATH = resolve(ROOT_DIR, 'public', 'stops.json');
const SITE_URL = 'https://madisonbus.org';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function serializeJsonLd(data) {
  return JSON.stringify(data, null, 2).replace(/</g, '\\u003c');
}

function getStopCount() {
  const raw = readFileSync(STOPS_JSON_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  const count = Array.isArray(parsed) ? parsed.length : Object.keys(parsed).length;
  return {
    count,
    formatted: count.toLocaleString('en-US'),
  };
}

function upsertTitle(html, title) {
  const tag = `<title>${escapeHtml(title)}</title>`;
  if (/<title\b[^>]*>[\s\S]*?<\/title>/i.test(html)) {
    return html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, () => tag);
  }
  return html.replace(/<\/head>/i, () => `    ${tag}\n  </head>`);
}

function upsertMeta(html, attrName, attrValue, content) {
  const escaped = escapeHtml(content);
  const tag = `<meta ${attrName}="${attrValue}" content="${escaped}" />`;
  const escapedAttrValue = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `<meta\\b[^>]*\\b${attrName}=["']${escapedAttrValue}["'][^>]*>`,
    'i'
  );
  if (pattern.test(html)) {
    return html.replace(pattern, () => tag);
  }
  return html.replace(/<\/head>/i, () => `    ${tag}\n  </head>`);
}

function upsertCanonical(html, url) {
  const tag = `<link rel="canonical" href="${escapeHtml(url)}" />`;
  const pattern = /<link\b[^>]*\brel=["']canonical["'][^>]*>/i;
  if (pattern.test(html)) {
    return html.replace(pattern, () => tag);
  }
  return html.replace(/<\/head>/i, () => `    ${tag}\n  </head>`);
}

function removeTagLines(html, pattern) {
  // Drop the whole line (including indentation) so the output stays tidy.
  const linePattern = new RegExp(`^[ \\t]*${pattern.source}[ \\t]*\\r?\\n?`, 'gim');
  return html.replace(linePattern, '').replace(new RegExp(pattern.source, 'gi'), '');
}

function removeCanonical(html) {
  return removeTagLines(html, /<link\b[^>]*\brel=["']canonical["'][^>]*>/);
}

function removeMeta(html, attrName, attrValue) {
  const escapedAttrValue = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return removeTagLines(
    html,
    new RegExp(`<meta\\b[^>]*\\b${attrName}=["']${escapedAttrValue}["'][^>]*>`)
  );
}

const PRERENDER_LD_START = '<!--prerender-ld-start-->';
const PRERENDER_LD_END = '<!--prerender-ld-end-->';

function stripMarkedBlock(html, startMarker, endMarker) {
  let result = html;
  while (true) {
    const startIdx = result.indexOf(startMarker);
    if (startIdx === -1) break;
    const endIdx = result.indexOf(endMarker, startIdx + startMarker.length);
    if (endIdx === -1) break;
    let sliceStart = startIdx;
    while (sliceStart > 0 && (result[sliceStart - 1] === ' ' || result[sliceStart - 1] === '\t')) {
      sliceStart -= 1;
    }
    if (sliceStart > 0 && result[sliceStart - 1] === '\n') {
      sliceStart -= 1;
    }
    result = result.slice(0, sliceStart) + result.slice(endIdx + endMarker.length);
  }
  return result;
}

function upsertPrerenderJsonLd(html, routeKey, data, { skipIfAnyLdExists = false } = {}) {
  const cleaned = stripMarkedBlock(html, PRERENDER_LD_START, PRERENDER_LD_END);

  if (skipIfAnyLdExists && /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>/i.test(cleaned)) {
    return cleaned;
  }

  const block = `    ${PRERENDER_LD_START}\n    <script type="application/ld+json" data-prerender-ld="${routeKey}">\n${serializeJsonLd(data)}\n    </script>\n    ${PRERENDER_LD_END}`;
  return cleaned.replace(/<\/head>/i, () => `${block}\n  </head>`);
}

function replaceNoscript(html, innerHtml) {
  const tag = `<noscript>${innerHtml}</noscript>`;
  if (/<noscript\b[^>]*>[\s\S]*?<\/noscript>/i.test(html)) {
    return html.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/i, () => tag);
  }
  return html.replace(/<body\b[^>]*>/i, (match) => `${match}\n    ${tag}`);
}

function injectRootHtml(html, innerHtml) {
  const wrapped = `<div id="root"><!--prerender-start-->${innerHtml}<!--prerender-end--></div>`;
  const rootPattern = /<div\s+id=["']root["']>(?:<!--prerender-start-->[\s\S]*?<!--prerender-end-->)?<\/div>/i;
  if (!rootPattern.test(html)) {
    throw new Error('Could not find <div id="root"></div> in build/index.html');
  }
  return html.replace(rootPattern, () => wrapped);
}

const SHELL_STYLES = {
  wrapper:
    'min-height:100vh;display:flex;flex-direction:column;background:#1f355a;color:#ffffff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.5;',
  header:
    'padding:16px 20px;border-bottom:1px solid rgba(255,255,255,0.14);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;',
  brand: 'color:#ffffff;text-decoration:none;font-weight:700;font-size:1.125rem;',
  nav: 'display:flex;gap:16px;flex-wrap:wrap;',
  navLink: 'color:#BDF7C1;text-decoration:none;font-weight:500;',
  main: 'flex:1;max-width:760px;width:100%;margin:0 auto;padding:32px 20px;box-sizing:border-box;',
  mainLight:
    'flex:1;background:#ffffff;color:#212121;width:100%;box-sizing:border-box;',
  mainLightInner: 'max-width:760px;margin:0 auto;padding:32px 20px;',
  footer:
    'padding:16px 20px;border-top:1px solid rgba(255,255,255,0.14);font-size:0.875rem;color:rgba(255,255,255,0.85);display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;',
  ctaLink:
    'display:inline-block;padding:10px 16px;border-radius:6px;background:#BDF7C1;color:#1f355a;text-decoration:none;font-weight:600;margin-right:12px;margin-top:8px;',
  secondaryLink:
    'display:inline-block;padding:10px 16px;border-radius:6px;border:1px solid #BDF7C1;color:#BDF7C1;text-decoration:none;font-weight:600;margin-top:8px;',
};

function buildFaqEntries(stopCountFormatted) {
  return [
    {
      question: 'What is MadTransit?',
      answer:
        'MadTransit is a minimalist, commuter-built real-time bus arrival tracker for Madison Metro Transit in Madison, WI. It is designed to show your next bus countdown immediately without clutter or extra taps.',
    },
    {
      question: 'How do I find and bookmark Madison Metro bus stops?',
      answer: `Open the stop picker in the top bar and select Add, or visit the interactive stop map to browse all ${stopCountFormatted} Madison Metro stops. Tap any stop marker on the map to bookmark it for one-tap access on the arrivals screen.`,
    },
    {
      question: 'How often do arrival times update?',
      answer:
        'Arrival countdowns refresh automatically every 30 seconds, tracked by the circular countdown timer in the top-right corner of the arrivals screen.',
    },
    {
      question: 'How do I install MadTransit on my phone?',
      answer:
        'MadTransit is a Progressive Web App (PWA) you can add to your home screen without an app store. On iOS Safari, tap the Share button and choose Add to Home Screen. On Android Chrome, tap the browser menu (or the Install button in the footer) and choose Add to Home screen or Install app.',
    },
    {
      question: 'Does MadTransit require an account or track my bookmarks?',
      answer:
        'No account or sign-in is required. Your bookmarked bus stops are stored locally in your browser using localStorage and stay on your device.',
    },
    {
      question: 'Is MadTransit affiliated with Madison Metro Transit?',
      answer:
        'No. MadTransit is an independent, unofficial project built by a Madison commuter and is not affiliated with or endorsed by Madison Metro Transit or the City of Madison. Real-time arrival predictions and stop information are sourced from Madison Metro Transit public transit data.',
    },
  ];
}

function buildHomeHtml() {
  return `
<div style="display:flex;flex-direction:column;min-height:100vh;background-color:#ffffff;font-family:'source-sans-pro','Source Sans Pro','Helvetica Neue',Helvetica,Arial,sans-serif;">
  <header style="position:fixed;top:0;left:0;right:0;height:64px;background-color:#1f355a;"></header>
  <main style="flex-grow:1;padding-top:70px;background-color:#ffffff;color:#212121;"></main>
  <footer style="position:fixed;bottom:0;left:0;right:0;height:48px;background-color:#1f355a;color:#f0ebd8;display:flex;align-items:center;padding:0 8px;font-size:0.875rem;gap:12px;">
    <span><a href="mailto:feedback@madisonbus.org?subject=MadTransit%20feedback" style="color:#f0ebd8;">feedback</a> &#x1F64F;</span>
    <a href="/about/" style="color:#f0ebd8;">about</a>
  </footer>
</div>`.trim();
}

function buildHomeNoscript(stopCountFormatted) {
  return `<section style="max-width:760px;margin:80px auto;padding:0 20px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#212121;"><h1>MadTransit — Real-Time Madison Metro Bus Arrivals</h1><p>Check live Madison Metro Transit bus arrival times in Madison, Wisconsin across all ${escapeHtml(stopCountFormatted)} stops with 30-second auto-refresh, local stop bookmarks, and an interactive stop map. JavaScript is required to load live arrival predictions.</p><p><a href="/map/" style="color:#1f355a;">Explore the Bus Stop Map</a> · <a href="/about/" style="color:#1f355a;">About MadTransit &amp; FAQ</a></p></section>`;
}

function buildMapHtml() {
  return `
<div style="display:flex;flex-direction:column;min-height:100vh;background-color:#ffffff;font-family:'source-sans-pro','Source Sans Pro','Helvetica Neue',Helvetica,Arial,sans-serif;">
  <header style="height:56px;background-color:#1f355a;color:#f0ebd8;display:flex;align-items:center;padding:0 16px;gap:8px;">
    <a href="/" aria-label="Back to bus arrivals" style="color:#BDF7C1;text-decoration:none;font-size:1.25rem;padding:8px;">&#x2039;</a>
    <h1 style="margin:0;font-size:1.1rem;font-weight:600;color:#f0ebd8;">Madison Metro Bus Stop Map</h1>
  </header>
  <main style="flex-grow:1;background-color:#ffffff;"></main>
</div>`.trim();
}

function buildMapNoscript(stopCountFormatted) {
  return `<section style="max-width:760px;margin:24px auto;padding:0 20px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#212121;"><p>Browse all ${escapeHtml(stopCountFormatted)} Madison Metro Transit bus stops across Madison, Wisconsin on an interactive map. JavaScript is required to display the map.</p><p><a href="/" style="color:#1f355a;">Back to Bus Arrivals</a> · <a href="/about/" style="color:#1f355a;">About MadTransit &amp; FAQ</a></p></section>`;
}

function buildAboutHtml(stopCountFormatted, faqEntries) {
  const faqItemsHtml = faqEntries
    .map(
      (item) => `
      <article style="margin-bottom:24px;">
        <h3 style="margin:0 0 8px 0;color:#1f355a;">${escapeHtml(item.question)}</h3>
        <p style="margin:0;">${escapeHtml(item.answer)}</p>
      </article>`
    )
    .join('\n');

  return `
<div style="${SHELL_STYLES.wrapper}">
  <header style="${SHELL_STYLES.header}">
    <a href="/" style="${SHELL_STYLES.brand}">MadTransit</a>
    <nav aria-label="Primary navigation" style="${SHELL_STYLES.nav}">
      <a href="/" style="${SHELL_STYLES.navLink}">Live Arrivals</a>
      <a href="/map/" style="${SHELL_STYLES.navLink}">Stop Map</a>
    </nav>
  </header>
  <main style="${SHELL_STYLES.mainLight}">
    <div style="${SHELL_STYLES.mainLightInner}">
      <h1 style="color:#1f355a;margin-top:0;">About MadTransit</h1>
      <p>MadTransit is a fast, minimalist real-time bus arrival tracker for Madison Metro Transit in Madison, Wisconsin. Built for daily commuters, it gives you instant arrival countdowns across all ${escapeHtml(stopCountFormatted)} Madison Metro bus stops without clutter, ads, or accounts.</p>
      <section aria-labelledby="faq-heading" style="margin-top:32px;">
        <h2 id="faq-heading" style="color:#1f355a;">Frequently Asked Questions</h2>
${faqItemsHtml}
      </section>
      <p style="margin-top:32px;">
        <a href="/" style="color:#1f355a;font-weight:600;margin-right:16px;">View Live Bus Arrivals</a>
        <a href="/map/" style="color:#1f355a;font-weight:600;">Open the Madison Metro Stop Map</a>
      </p>
    </div>
  </main>
  <footer style="${SHELL_STYLES.footer}">
    <span>MadTransit — Independent commuter-built Madison Metro bus tracker</span>
    <nav aria-label="Footer navigation" style="${SHELL_STYLES.nav}">
      <a href="/" style="${SHELL_STYLES.navLink}">Arrivals</a>
      <a href="/map/" style="${SHELL_STYLES.navLink}">Stop Map</a>
    </nav>
  </footer>
</div>`.trim();
}

function renderRoute(baseHtml, route) {
  let html = baseHtml;
  html = upsertTitle(html, route.title);
  html = upsertMeta(html, 'name', 'description', route.description);
  if (route.canonical) {
    html = upsertCanonical(html, route.canonical);
    html = upsertMeta(html, 'property', 'og:url', route.canonical);
  } else {
    // Noindex shells must not point a canonical at another page — Google
    // reports those as "Alternate page with proper canonical tag".
    html = removeCanonical(html);
    html = removeMeta(html, 'property', 'og:url');
  }
  if (route.robots) {
    html = upsertMeta(html, 'name', 'robots', route.robots);
  }
  html = upsertMeta(html, 'property', 'og:title', route.title);
  html = upsertMeta(html, 'property', 'og:description', route.description);
  html = upsertMeta(html, 'name', 'twitter:title', route.title);
  html = upsertMeta(html, 'name', 'twitter:description', route.description);

  if (route.jsonLd) {
    html = upsertPrerenderJsonLd(html, route.key, route.jsonLd, {
      skipIfAnyLdExists: Boolean(route.skipJsonLdIfExists),
    });
  }

  if (route.noscript) {
    html = replaceNoscript(html, route.noscript);
  }

  html = injectRootHtml(html, route.rootHtml);
  return html;
}

function main() {
  const baseHtml = readFileSync(BASE_HTML_PATH, 'utf8');
  const { formatted: stopCountFormatted } = getStopCount();
  const faqEntries = buildFaqEntries(stopCountFormatted);

  const routes = [
    {
      key: 'home',
      outputPath: resolve(BUILD_DIR, 'index.html'),
      title: 'MadTransit — Real-Time Madison Metro Bus Tracker (Madison, WI)',
      description: `Real-time Madison Metro Transit bus arrivals in Madison, WI. Track upcoming buses across ${stopCountFormatted} stops, bookmark daily stops, and install as a PWA.`,
      canonical: `${SITE_URL}/`,
      noscript: buildHomeNoscript(stopCountFormatted),
      skipJsonLdIfExists: true,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'MadTransit',
        alternateName: 'Madison Metro Bus Finder',
        url: SITE_URL,
        applicationCategory: 'TravelApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        areaServed: {
          '@type': 'City',
          name: 'Madison, Wisconsin',
        },
      },
      rootHtml: buildHomeHtml(),
    },
    {
      key: 'map',
      outputPath: resolve(BUILD_DIR, 'map', 'index.html'),
      title: 'Madison Metro Bus Stop Map — MadTransit',
      description: `Explore all ${stopCountFormatted} Madison Metro Transit bus stops on an interactive map and bookmark your daily stops in MadTransit.`,
      canonical: `${SITE_URL}/map/`,
      noscript: buildMapNoscript(stopCountFormatted),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Madison Metro Bus Stop Map — MadTransit',
        url: `${SITE_URL}/map/`,
        description: `Interactive map of all ${stopCountFormatted} Madison Metro Transit bus stops in Madison, Wisconsin.`,
        isPartOf: {
          '@type': 'WebSite',
          name: 'MadTransit',
          url: `${SITE_URL}/`,
        },
      },
      rootHtml: buildMapHtml(),
    },
    {
      key: 'about',
      outputPath: resolve(BUILD_DIR, 'about', 'index.html'),
      title: 'About MadTransit — Madison Metro Bus Tracker FAQ',
      description: `Learn how MadTransit tracks real-time Madison Metro Transit bus arrivals across ${stopCountFormatted} stops in Madison, WI, with local bookmarks and PWA support.`,
      canonical: `${SITE_URL}/about/`,
      noscript: escapeHtml(
        'JavaScript is required for live Madison Metro bus arrivals and the interactive map, while this About & FAQ page remains readable without JavaScript.'
      ),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        name: 'About MadTransit — Madison Metro Bus Tracker FAQ',
        url: `${SITE_URL}/about/`,
        mainEntity: faqEntries.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
      rootHtml: buildAboutHtml(stopCountFormatted, faqEntries),
    },
    {
      // Shell for /stop/:stopCode. Served via the Amplify rewrite
      // `/stop/<*>` -> `/stop-shell.html` (200). The shell lives outside /stop/
      // so the rewrite target can't match its own source pattern. Stop pages are intentionally
      // excluded from the index, so this shell has a static noindex and no
      // canonical (which previously pointed at the home page).
      key: 'stop',
      outputPath: resolve(BUILD_DIR, 'stop-shell.html'),
      title: 'Madison Metro Stop Arrivals — MadTransit',
      description: 'Real-time Madison Metro bus arrival times for a single stop in Madison, WI.',
      canonical: null,
      robots: 'noindex, follow',
      noscript: buildHomeNoscript(stopCountFormatted),
      rootHtml: buildHomeHtml(),
    },
  ];

  for (const route of routes) {
    const rendered = renderRoute(baseHtml, route);
    mkdirSync(dirname(route.outputPath), { recursive: true });
    writeFileSync(route.outputPath, rendered, 'utf8');
    console.log(`[prerender] Wrote ${route.outputPath}`);
  }
}

main();
