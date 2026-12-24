// Local ESLint rule `layer-boundaries/imports`.
//
// Resolves every static import specifier (`import …`, `import type …`, `export … from …`) to a
// project-root-relative path (relative specifiers against the importing file's folder, `@/…`
// against the root) and checks it against the matrix passed as options (see eslint.config.mjs).
// The target file does not need to exist. Dynamic `import()` and `require()` are not checked.
import path from 'node:path';

/**
 * @typedef {{ layers: string[], externals?: string[] }} LayerPolicy
 *   `layers`: other layers it may import (its own layer is always allowed).
 *   `externals`: marks a closed (core) layer. It is the allowlist of bare modules (subpaths
 *   included), and the layer may import no internal path outside its own and `layers`.
 * @typedef {{
 *   srcDir: string,
 *   layers: Record<string, LayerPolicy>,
 *   unimportable: string[],
 *   io: { modules: string[], allowedIn: string[] },
 *   ui: { dir: string, exclude: string[], typeOnlyFrom: string[] },
 * }} Options
 *   `unimportable`: layers that files in `srcDir` outside any layer may not import.
 */

const toPosix = (p) => p.split(path.sep).join('/');

/** `spec` equals `name` or is a subpath of it (`zod/v4` matches `zod`; `zod-x` does not). */
const matchesModule = (spec, name) => spec === name || spec.startsWith(`${name}/`);

/** `p` is `dir` itself or inside it. */
const isWithin = (p, dir) => p === dir || p.startsWith(`${dir}/`);

/** Root-relative posix path of an internal specifier, or null for a bare module. */
function resolveSpecifier(spec, fileRel) {
  if (spec.startsWith('@/')) return path.posix.normalize(spec.slice(2));
  if (spec === '.' || spec === '..' || spec.startsWith('./') || spec.startsWith('../')) {
    return path.posix.normalize(path.posix.join(path.posix.dirname(fileRel), spec));
  }
  return null;
}

/** The declared layer a root-relative path belongs to, or null. */
function layerOf(p, opts) {
  if (!p.startsWith(`${opts.srcDir}/`)) return null;
  const layer = p.slice(opts.srcDir.length + 1).split('/')[0];
  return Object.hasOwn(opts.layers, layer) ? layer : null;
}

/** True when the declaration only imports/exports types. */
function isTypeOnly(node) {
  if (node.importKind === 'type' || node.exportKind === 'type') return true;
  const specs = node.specifiers ?? [];
  return specs.length > 0 && specs.every((s) => s.importKind === 'type' || s.exportKind === 'type');
}

/** @type {import('eslint').Rule.RuleModule} */
export const importsRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Enforce layer boundaries on static imports' },
    schema: [{ type: 'object' }],
    messages: {
      layer: "'{{from}}' may not import from layer '{{to}}' ('{{spec}}').",
      internal: "Core layer '{{from}}' may not import '{{spec}}' (outside its allowed layers).",
      external: "Core layer '{{from}}' may not import '{{spec}}' (allowed: {{allowed}}).",
      io: "Only {{allowedIn}} may import '{{spec}}' (filesystem).",
      uiValue: "UI files may only use 'import type' from src ('{{spec}}').",
      uiTarget: "UI files may only import types from {{allowed}} ('{{spec}}').",
    },
  },
  create(context) {
    /** @type {Options} */
    const opts = context.options[0];
    const fileRel = toPosix(path.relative(context.cwd, context.filename));
    const inSrc = isWithin(fileRel, opts.srcDir);
    const inUi =
      isWithin(fileRel, opts.ui.dir) && !opts.ui.exclude.some((d) => isWithin(fileRel, d));
    if (!inSrc && !inUi) return {};

    const fromLayer = layerOf(fileRel, opts);
    const policy = fromLayer ? opts.layers[fromLayer] : null;
    const layerDir = (l) => `${opts.srcDir}/${l}`;
    // Shown in messages: the layer folder (`src/engine`) or, outside any layer, the file itself.
    const fromName = fromLayer ? layerDir(fromLayer) : fileRel;

    function check(node) {
      const spec = node.source?.value;
      if (typeof spec !== 'string') return;
      const report = (messageId, data) =>
        context.report({ node: node.source, messageId, data: { spec, from: fromName, ...data } });
      const resolved = resolveSpecifier(spec, fileRel);

      if (resolved === null) {
        const isIo = opts.io.modules.some((m) => matchesModule(spec, m));
        if (isIo && !opts.io.allowedIn.includes(fromLayer)) {
          report('io', { allowedIn: opts.io.allowedIn.map(layerDir).join(', ') });
        } else if (policy?.externals && !policy.externals.some((m) => matchesModule(spec, m))) {
          report('external', { allowed: policy.externals.join(', ') });
        }
        return;
      }

      const target = layerOf(resolved, opts);
      if (inUi) {
        if (!isWithin(resolved, opts.srcDir)) return;
        if (!opts.ui.typeOnlyFrom.includes(target)) {
          report('uiTarget', { allowed: opts.ui.typeOnlyFrom.map(layerDir).join(', ') });
        } else if (!isTypeOnly(node)) {
          report('uiValue');
        }
        return;
      }

      if (target !== null && target === fromLayer) return;
      if (policy?.externals) {
        // Closed layer: everything internal is forbidden unless it is an allowed layer.
        if (policy.layers.includes(target)) return;
        if (target === null) report('internal');
        else report('layer', { to: layerDir(target) });
        return;
      }
      if (target === null) return;
      const allowed = policy ? policy.layers.includes(target) : !opts.unimportable.includes(target);
      if (!allowed) report('layer', { to: layerDir(target) });
    }

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
    };
  },
};

export default { meta: { name: 'layer-boundaries' }, rules: { imports: importsRule } };
