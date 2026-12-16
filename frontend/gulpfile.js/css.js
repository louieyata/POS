const fs = require("node:fs");
const path = require("node:path");
const sass = require("sass");
const { publicDir } = require("./config");

function readCssFragment(url) {
  if (!fs.existsSync(url)) {
    console.warn("WARNING !!!" + url + " FILE NOT EXIST");
    return "";
  }
  if (path.basename(url).includes(".min.css")) {
    return fs.readFileSync(url, "utf8");
  }
  // A UTF-8 BOM in the middle of a bundle would become part of the following selector.
  return sass.compile(url, { style: "compressed", charset: false }).css;
}

async function buildAllCss() {
  const pages = JSON.parse(fs.readFileSync("pages_css_js_map.json", "utf8"));
  const directory = path.join(publicDir, "style");
  const fragments = new Map();
  fs.mkdirSync(directory, { recursive: true });

  for (const [page, assets] of Object.entries(pages)) {
    if (!assets.css) continue;
    const sources = Object.values(assets.css).filter((url) =>
      /\.(?:css|scss)$/.test(url),
    );
    const bundle = sources
      .map((url) => {
        if (!fragments.has(url)) {
          fragments.set(url, readCssFragment(url).replace(/^\uFEFF/, ""));
        }
        return fragments.get(url);
      })
      .join("\n");
    fs.writeFileSync(path.join(directory, page + ".css"), bundle, "utf8");
  }
}

exports.buildAllCss = buildAllCss;
