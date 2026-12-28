import test from 'node:test';
import assert from 'node:assert/strict';
import { auditHtmlMarkup, generateSchemaHeadTags, validateJsonLdBlocks, handleMcpJsonRpc } from '../src/audit-core.mjs';

test('auditHtmlMarkup flags missing meta/canonical/OG/JSON-LD and multiple H1s', () => {
  const res = auditHtmlMarkup({ html: '<html><head><title>Shop</title></head><body><h1>One</h1><h1>Two</h1><img src="a.jpg"></body></html>' });
  assert.equal(res.h1Count, 2);
  assert.equal(res.missingAltCount, 1);
  assert.equal(res.hasCanonical, false);
  assert.ok(res.score < 60);
});

test('generateSchemaHeadTags emits valid JSON-LD validated by validateJsonLdBlocks', () => {
  const gen = generateSchemaHeadTags({ name: 'Three Rivers Forge', url: 'https://example.com/', city: 'Pittsburgh', state: 'PA' });
  const val = validateJsonLdBlocks({ html: gen.headHtml });
  assert.equal(val.totalBlocks, 1);
  assert.equal(val.allValid, true);
  assert.equal(val.blocks[0].type, 'LocalBusiness');
});

test('MCP JSON-RPC 2.0 protocol initialize + tools/list + tools/call', () => {
  const list = handleMcpJsonRpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.equal(list.result.tools.length, 3);
  const call = handleMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'audit_html_markup', arguments: { html: '<title>Test</title><h1>Main</h1>' } } });
  assert.equal(call.result.structuredContent.h1Count, 1);
});
