import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkArchitecture } from './check-architecture.mjs';

function withFixture(files, run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiexpclub-arch-test-'));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(root, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content, 'utf8');
    }
    return run(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

const astro = (frontmatter, template = '<div>ok</div>') =>
  `---\n${frontmatter}\n---\n${template}\n`;

const baseFixture = {
  'src/features/home/index.ts':
    "export { default as HomePage } from './components/HomePage.astro';\n",
  'src/features/home/components/HomePage.astro': astro(
    "import Button from '@/shared/ui/Button.astro';",
    '<Button>hi</Button>',
  ),
  'src/shared/ui/Button.astro': '<button><slot /></button>\n',
  'src/shared/lib/theme.ts': "export const THEME_STORAGE_KEY = 'theme';\n",
  'src/layouts/BaseLayout.astro': astro(
    "import Button from '@/shared/ui/Button.astro';",
    '<slot />',
  ),
  'src/pages/index.astro': astro(
    "import BaseLayout from '@/layouts/BaseLayout.astro';\nimport { HomePage } from '@/features/home';",
    '<BaseLayout><HomePage /></BaseLayout>',
  ),
};

function check(files) {
  return withFixture(files, (root) => checkArchitecture(root));
}

function rulesFor(files) {
  return check(files).violations.map((violation) => violation.rule);
}

test('valid layering passes and counts scanned files', () => {
  const result = check(baseFixture);
  assert.deepEqual(result.violations, []);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.stats.filesScanned, 6);
});

test('shared/ cannot depend on features/', () => {
  const rules = rulesFor({
    ...baseFixture,
    'src/shared/ui/Bad.astro': astro("import { HomePage } from '@/features/home';", '<HomePage />'),
  });
  assert.ok(rules.includes('layer/direction'));
});

test('layouts/ cannot depend on features/', () => {
  const rules = rulesFor({
    ...baseFixture,
    'src/layouts/BadLayout.astro': astro(
      "import { HomePage } from '@/features/home';",
      '<HomePage />',
    ),
  });
  assert.ok(rules.includes('layer/direction'));
});

test('pages/ cannot deep-import feature internals', () => {
  const rules = rulesFor({
    ...baseFixture,
    'src/pages/bad.astro': astro(
      "import Hero from '@/features/home/components/HomePage.astro';",
      '<Hero />',
    ),
  });
  assert.ok(rules.includes('features/public-entry'));
});

test('a feature cannot deep-import another feature', () => {
  const rules = rulesFor({
    ...baseFixture,
    'src/features/events/index.ts':
      "export { default as EventsPage } from './components/EventsPage.astro';\n",
    'src/features/events/components/EventsPage.astro': astro(
      "import { HomePage } from '@/features/home';\nimport Hero from '@/features/home/components/HomePage.astro';",
      '<Hero />',
    ),
  });
  assert.ok(rules.includes('features/public-entry'));
});

test('cross-feature import through the public entry passes with a warning', () => {
  const result = check({
    ...baseFixture,
    'src/features/events/index.ts':
      "export { default as EventsPage } from './components/EventsPage.astro';\n",
    'src/features/events/components/EventsPage.astro': astro(
      "import { HomePage } from '@/features/home';",
      '<HomePage />',
    ),
  });
  assert.deepEqual(result.violations, []);
  assert.ok(result.warnings.some((warning) => warning.rule === 'features/cross-feature'));
});

test('shared/ and layouts/ cannot import astro:content (including inside <script>)', () => {
  const rules = rulesFor({
    ...baseFixture,
    'src/shared/lib/load.ts':
      "import { getCollection } from 'astro:content';\nexport { getCollection };\n",
    'src/shared/ui/Widget.astro':
      "<div>widget</div>\n<script>\nimport { getCollection } from 'astro:content';\nconsole.log(getCollection);\n</script>\n",
  });
  assert.equal(rules.filter((rule) => rule === 'layers/no-content-api').length, 2);
});

test('every feature requires index.ts and a kebab-case name', () => {
  const rules = rulesFor({
    ...baseFixture,
    'src/features/orphan/components/Thing.astro': '<div>orphan</div>\n',
    'src/features/Bad_Name/index.ts': 'export {};\n',
  });
  assert.ok(rules.includes('features/public-entry'));
  assert.ok(rules.includes('features/naming'));
});

test('content.config.ts may import feature schemas and shared modules', () => {
  const result = check({
    ...baseFixture,
    'src/features/events/index.ts': 'export {};\n',
    'src/features/events/schema.ts': 'export const eventSchema = {};\n',
    'src/content.config.ts':
      "import { eventSchema } from './features/events/schema';\nexport { eventSchema };\n",
  });
  assert.deepEqual(result.violations, []);
});

test('content.config.ts may not import feature UI or entry modules', () => {
  const rules = rulesFor({
    ...baseFixture,
    'src/features/events/index.ts': 'export {};\n',
    'src/content.config.ts':
      "import { EventsPage } from './features/events';\nexport { EventsPage };\n",
  });
  assert.ok(rules.includes('content/registry-only'));
});

test('undefined top-level layers are rejected', () => {
  const rules = rulesFor({
    ...baseFixture,
    'src/components/Card.astro': '<div>card</div>\n',
  });
  assert.ok(rules.includes('src/top-level-layer'));
});

test('unresolved local imports are rejected', () => {
  const rules = rulesFor({
    ...baseFixture,
    'src/pages/broken.astro': astro("import Nope from '@/features/nope';", '<Nope />'),
  });
  assert.ok(rules.includes('imports/resolved'));
});

test('commented-out imports are ignored, real dynamic imports are caught', () => {
  const commented = check({
    ...baseFixture,
    'src/shared/lib/comments.ts':
      "// import { HomePage } from '@/features/home';\n/* import { HomePage } from '@/features/home'; */\nexport const ok = true;\n",
  });
  assert.deepEqual(commented.violations, []);

  const dynamic = rulesFor({
    ...baseFixture,
    'src/shared/lib/loader.ts': "export const load = () => import('@/features/home');\n",
  });
  assert.ok(dynamic.includes('layer/direction'));
});
