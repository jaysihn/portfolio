import { readFile, writeFile } from "node:fs/promises";
import vm from "node:vm";

const portfolioPath = new URL("../data/portfolio.js", import.meta.url);
const source = await readFile(portfolioPath, "utf8");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(source, sandbox);

const portfolio = sandbox.window.PORTFOLIO_DATA;

if (!portfolio?.media?.length) {
  throw new Error("No media entries found in data/portfolio.js.");
}

function extractMetaImage(html) {
  const patterns = [
    /<meta[^>]+(?:property|name)=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/i,
    /<meta[^>]+(?:property|name)=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']twitter:image(?::src)?["']/i,
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return match[1].trim();
  }

  return "";
}

async function extractImageUrl(entry) {
  const response = await fetch(entry.url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
    },
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  const html = await response.text();
  const imageUrl = extractMetaImage(html);
  return imageUrl ? new URL(imageUrl, entry.url).toString() : "";
}

for (const entry of portfolio.media) {
  try {
    const imageUrl = await extractImageUrl(entry);
    entry.imageUrl = imageUrl || entry.imageUrl || "";
    console.log(`${entry.source}: ${entry.imageUrl || "no preview image found"}`);
  } catch (error) {
    console.warn(`${entry.source}: ${error.message}`);
    entry.imageUrl = entry.imageUrl || "";
  }
}

const output = `window.PORTFOLIO_DATA = ${JSON.stringify(portfolio, null, 2)};\n`;
await writeFile(portfolioPath, output, "utf8");
