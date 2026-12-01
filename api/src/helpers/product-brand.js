'use strict';

const branding = require('../../branding.json');

function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character]
  );
}

function renderBranding(html) {
  const website = branding.websiteUrl
    ? `<a href="${escapeHtml(branding.websiteUrl)}">${escapeHtml(branding.companyName)}</a>`
    : '';
  const support = branding.supportEmail
    ? `<a href="mailto:${escapeHtml(branding.supportEmail)}">${escapeHtml(branding.supportEmail)}</a>`
    : '';
  return html
    .replaceAll('{{brand.websiteLink}}', () => website)
    .replaceAll('{{brand.supportLink}}', () => support)
    .replaceAll('{{brand.applicationNameJson}}', () =>
      JSON.stringify(branding.applicationName).replaceAll('<', '\\u003c')
    )
    .replace(/\{\{brand\.(applicationName|companyName|copyrightText)\}\}/g, (_, field) =>
      escapeHtml(branding[field])
    );
}

module.exports = { branding, escapeHtml, renderBranding };
