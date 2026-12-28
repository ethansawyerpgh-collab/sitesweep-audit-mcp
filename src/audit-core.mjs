/**
 * SiteSweep Audit MCP — Deterministic HTML SEO, Schema & Accessibility Verifier (`src/audit-core.mjs`)
 */
export const MCP_PROTOCOL_VERSION = '2025-03-26';

export function auditHtmlMarkup({ html = '', url = 'https://example.com/' } = {}) {
  const src = String(html || '');
  const headM = src.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  const head = headM ? headM[1] : src.slice(0, 20000);
  const bodyClean = src.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ');

  const titleM = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleM ? titleM[1].replace(/\s+/g, ' ').trim() : '';
  const descM = head.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i)
    || head.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i);
  const metaDescription = descM ? descM[1].trim() : '';
  const hasCanonical = /<link[^>]+rel=["']canonical["']/i.test(head);
  const hasOgTitle = /<meta[^>]+property=["']og:title["']/i.test(head);
  const hasOgImage = /<meta[^>]+property=["']og:image["'][^>]+content=["']https?:\/\//i.test(head);
  const hasJsonLd = /<script[^>]+type=["']application\/ld\+json["']/i.test(src);

  const h1Matches = [...bodyClean.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  const imgTags = [...bodyClean.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]);
  const missingAltCount = imgTags.filter(t => !/\balt\s*=\s*["'][^"']+/i.test(t)).length;

  const findings = [];
  if (!title) findings.push({ severity: 'HIGH', code: 'MISSING_TITLE', detail: 'No <title> tag in <head>.' });
  if (!metaDescription) findings.push({ severity: 'MEDIUM', code: 'MISSING_META_DESC', detail: 'No <meta name="description"> tag in <head>.' });
  else if (metaDescription.length < 40) findings.push({ severity: 'LOW', code: 'SHORT_META_DESC', detail: `Meta description is only ${metaDescription.length} chars.` });
  if (!hasCanonical) findings.push({ severity: 'MEDIUM', code: 'MISSING_CANONICAL', detail: 'No <link rel="canonical"> tag found.' });
  if (!hasOgTitle || !hasOgImage) findings.push({ severity: 'MEDIUM', code: 'INCOMPLETE_OG', detail: `Open Graph incomplete (og:title=${hasOgTitle}, og:image=${hasOgImage}).` });
  if (!hasJsonLd) findings.push({ severity: 'MEDIUM', code: 'MISSING_JSONLD', detail: 'No application/ld+json structured data block found.' });
  if (h1Matches.length === 0) findings.push({ severity: 'MEDIUM', code: 'NO_H1', detail: 'Zero <h1> tags detected in raw HTML.' });
  else if (h1Matches.length > 1) findings.push({ severity: 'HIGH', code: 'MULTIPLE_H1', detail: `${h1Matches.length} competing <h1> tags found.` });
  if (missingAltCount > 0) findings.push({ severity: missingAltCount >= 5 ? 'HIGH' : 'LOW', code: 'MISSING_ALT', detail: `${missingAltCount} of ${imgTags.length} <img> tags omit non-empty alt text.` });

  const penalty = findings.reduce((s, f) => s + (f.severity === 'HIGH' ? 16 : f.severity === 'MEDIUM' ? 10 : 4), 0);
  return {
    url,
    score: Math.max(0, 100 - penalty),
    title,
    metaDescriptionChars: metaDescription.length,
    h1Count: h1Matches.length,
    imgCount: imgTags.length,
    missingAltCount,
    hasCanonical,
    hasOgTitle,
    hasOgImage,
    hasJsonLd,
    findings,
  };
}

export function generateSchemaHeadTags({ name = 'Example Workshop', url = 'https://example.com/', description = '', city = '', state = '', phone = '', imageUrl = '' } = {}) {
  const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name,
    url,
    ...(description ? { description } : {}),
    ...(phone ? { telephone: phone } : {}),
    ...(imageUrl ? { image: imageUrl } : {}),
    ...((city || state) ? { address: { '@type': 'PostalAddress', addressLocality: city, addressRegion: state, addressCountry: 'US' } } : {}),
  };
  const html = [
    `<link rel="canonical" href="${esc(url)}">`,
    description ? `<meta name="description" content="${esc(description)}">` : '',
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${esc(name)}">`,
    description ? `<meta property="og:description" content="${esc(description)}">` : '',
    `<meta property="og:url" content="${esc(url)}">`,
    imageUrl ? `<meta property="og:image" content="${esc(imageUrl)}">` : '',
    `<script type="application/ld+json">\n${JSON.stringify(ld, null, 2)}\n</script>`,
  ].filter(Boolean).join('\n');
  return { jsonLd: ld, headHtml: html };
}

export function validateJsonLdBlocks({ html = '' } = {}) {
  const blocks = [...String(html || '').matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const parsed = blocks.map((m, i) => {
    try {
      const obj = JSON.parse(m[1].trim());
      return { index: i, valid: true, type: obj['@type'] || (Array.isArray(obj['@graph']) ? '@graph' : 'Unknown') };
    } catch (err) {
      return { index: i, valid: false, error: err.message };
    }
  });
  return { totalBlocks: parsed.length, allValid: parsed.every(p => p.valid), blocks: parsed };
}

export const TOOLS = [
  { name: 'audit_html_markup', description: 'Deterministically audit raw HTML for title, meta description, canonical, Open Graph, JSON-LD, H1 hierarchy, and image alt coverage.', inputSchema: { type: 'object', properties: { html: { type: 'string' }, url: { type: 'string' } }, required: ['html'] } },
  { name: 'generate_schema_head_tags', description: 'Generate valid LocalBusiness Schema.org JSON-LD, canonical, and Open Graph HTML head tags.', inputSchema: { type: 'object', properties: { name: { type: 'string' }, url: { type: 'string' }, description: { type: 'string' }, city: { type: 'string' }, state: { type: 'string' }, phone: { type: 'string' }, imageUrl: { type: 'string' } }, required: ['name', 'url'] } },
  { name: 'validate_jsonld_blocks', description: 'Extract and JSON-validate every application/ld+json script block inside an HTML document.', inputSchema: { type: 'object', properties: { html: { type: 'string' } }, required: ['html'] } },
];

export function handleMcpJsonRpc(req = {}) {
  const id = req.id ?? null;
  if (req.method === 'initialize') return { jsonrpc: '2.0', id, result: { protocolVersion: MCP_PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: { name: 'sitesweep-audit-mcp', version: '1.0.0' } } };
  if (req.method === 'ping') return { jsonrpc: '2.0', id, result: {} };
  if (req.method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  if (req.method === 'tools/call') {
    const name = req.params?.name;
    const args = req.params?.arguments || {};
    let out;
    if (name === 'audit_html_markup') out = auditHtmlMarkup(args);
    else if (name === 'generate_schema_head_tags') out = generateSchemaHeadTags(args);
    else if (name === 'validate_jsonld_blocks') out = validateJsonLdBlocks(args);
    else return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } };
    return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], structuredContent: out } };
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${req.method}` } };
}
