'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const { branding, escapeHtml } = require('../api/src/helpers/product-brand');

const root = path.resolve(__dirname, '..');

async function prepareBranding() {
  const { default: pngToIco } = await import('png-to-ico');
  const logo = path.join(root, branding.logo);
  const favicon = path.join(root, branding.favicon);
  const png = (source, size) => sharp(source)
    .resize(size, size, { fit: 'contain', background: '#00000000' }).png().toBuffer();
  const [small, large, faviconSizes, appSizes] = await Promise.all([
    png(logo, 256),
    png(logo, 512),
    Promise.all([16, 32, 48].map((size) => png(favicon, size))),
    Promise.all([16, 32, 48, 64, 128, 256].map((size) => png(logo, size))),
  ]);
  const [faviconIco, appIco] = await Promise.all([pngToIco(faviconSizes), pngToIco(appSizes)]);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img"><title>${escapeHtml(branding.applicationName)}</title><image width="256" height="256" href="data:image/png;base64,${small.toString('base64')}"/></svg>\n`;
  const outputs = {
    'builds/icon-256.png': small,
    'builds/512-posnic.png': large,
    'builds/app.ico': appIco,
    'frontend/static/images/favicon/favicon.ico': faviconIco,
    'frontend/static/images/logo/posnic-logo.svg': svg,
    'frontend/static/images/logo/posnic.svg': svg,
    'frontend/static/images/icons-pwa/icon-192.png': await png(logo, 192),
    'frontend/static/images/icons-pwa/icon-512.png': large,
    'frontend/static/images/icons-pwa/icon-maskable-512.png': await sharp(small)
      .extend({ top: 128, bottom: 128, left: 128, right: 128, background: '#ffffff' }).png().toBuffer(),
    'api/src/img/los-product-logo.png': small,
  };
  await Promise.all(Object.entries(outputs).map(([file, data]) => fs.writeFile(path.join(root, file), data)));

  const packageFile = path.join(root, 'package.json');
  const pkg = JSON.parse(await fs.readFile(packageFile, 'utf8'));
  pkg.description = branding.description;
  pkg.homepage = branding.websiteUrl;
  pkg.build.extraMetadata = { ...pkg.build.extraMetadata, author: { name: branding.companyName } };
  pkg.build.productName = branding.applicationName;
  pkg.build.protocols.find((protocol) => protocol.schemes.includes('posnic')).name = branding.applicationName;
  pkg.build.nsis.shortcutName = branding.applicationName;
  pkg.build.copyright = branding.copyrightText;
  await fs.writeFile(packageFile, JSON.stringify(pkg, null, 2) + '\n');

  const wizardFile = path.join(root, 'src/install-wizard.html');
  const wizard = await fs.readFile(wizardFile, 'utf8');
  await fs.writeFile(wizardFile, wizard.replace(/(<span class="setup-brand">).*?(<\/span>)/,
    (_, open, close) => open + escapeHtml(branding.applicationName) + close));

  const manifestFile = path.join(root, 'frontend/static/manifest.webmanifest');
  const manifest = JSON.parse(await fs.readFile(manifestFile, 'utf8'));
  manifest.name = branding.applicationName;
  manifest.short_name = branding.applicationName;
  await fs.writeFile(manifestFile, JSON.stringify(manifest, null, 2) + '\n');

  const metainfoFile = path.join(root, 'builds/linux/com.posnic.app.metainfo.xml');
  const metainfo = await fs.readFile(metainfoFile, 'utf8');
  await fs.writeFile(metainfoFile, metainfo
    .replace(/^(  <name>).*?(<\/name>)$/m, (_, open, close) => open + escapeHtml(branding.applicationName) + close)
    .replace(/^(    <name>).*?(<\/name>)$/m, (_, open, close) => open + escapeHtml(branding.companyName) + close));
}

prepareBranding().catch((error) => {
  console.error('[branding]', error);
  process.exitCode = 1;
});
