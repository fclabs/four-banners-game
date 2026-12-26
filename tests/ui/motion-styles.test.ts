// @vitest-environment node
// VC-613 (stylesheets) and VC-618: motion is CSS only, moves and fades nothing but `transform` and
// `opacity`, and is off under reduced motion.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = path.resolve(__dirname, '../../app');
const REDUCE = '@media (prefers-reduced-motion: reduce)';

const filesOf = (dir: string, pattern: RegExp) =>
  readdirSync(path.join(APP, dir), { recursive: true, encoding: 'utf8' })
    .filter((name) => pattern.test(name))
    .map((name) => path.join(APP, dir, name));

interface Rule {
  file: string;
  /** The at-rules around it, outermost first. */
  within: string[];
  selectors: string[];
  declarations: [property: string, value: string][];
}

/** The style rules of a stylesheet, those inside at-rules included. */
function rulesOf(file: string): Rule[] {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: Rule[] = [];
  const open: string[] = [];
  let text = '';
  for (const char of css) {
    if (char === '{') {
      open.push(text.trim().replace(/\s+/g, ' '));
      text = '';
    } else if (char === '}') {
      const header = open.pop()!;
      if (!header.startsWith('@')) {
        const declarations = text
          .split(';')
          .filter((line) => line.includes(':'))
          .map((line): [string, string] => {
            const colon = line.indexOf(':');
            return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
          });
        const selectors = header.split(',').map((selector) => selector.trim());
        rules.push({ file: path.relative(APP, file), within: [...open], selectors, declarations });
      }
      text = '';
    } else text += char;
  }
  return rules;
}

const rules = filesOf('.', /\.css$/).flatMap(rulesOf);
const inKeyframes = (rule: Rule) => rule.within.some((header) => header.startsWith('@keyframes'));
const reduced = (rule: Rule) => rule.within.includes(REDUCE);

/** Each `selector` that sets a property matching `pattern` to something other than `none`. */
const setting = (pattern: RegExp) =>
  rules
    .filter((rule) => !reduced(rule) && !inKeyframes(rule))
    .flatMap((rule) =>
      rule.declarations
        .filter(([property, value]) => pattern.test(property) && value !== 'none')
        .flatMap(([, value]) =>
          rule.selectors.map((selector) => ({ file: rule.file, selector, value })),
        ),
    );

/** Whether the reduced-motion block of `file` sets `property: value` for `selector`. */
const offUnderReduce = (file: string, selector: string, property: string, value = 'none') =>
  rules.some(
    (rule) =>
      reduced(rule) &&
      rule.file === file &&
      rule.selectors.includes(selector) &&
      rule.declarations.some(([name, set]) => name === property && set === value),
  );

describe('VC-613: reduced motion', () => {
  it('disables every animation', () => {
    const animated = setting(/^animation(-name)?$/);
    expect(animated.length).toBeGreaterThanOrEqual(5);

    expect(
      animated.filter(({ file, selector }) => !offUnderReduce(file, selector, 'animation')),
    ).toEqual([]);
  });

  it('disables every transition of a transform', () => {
    const moving = setting(/^transition/).filter(({ value }) => /\b(transform|all)\b/.test(value));

    expect(
      moving.filter(({ file, selector }) => !offUnderReduce(file, selector, 'transition')),
    ).toEqual([]);
  });

  it('hides the 3-second bar', () => {
    expect(offUnderReduce('_client/side-panel.module.css', '.bar', 'display')).toBe(true);
  });
});

describe('VC-618: CSS only, transform and opacity only', () => {
  it('has no script that reads the viewport', () => {
    const files = filesOf('_client', /\.(ts|tsx)$/);
    expect(files.length).toBeGreaterThan(20);

    const offenders = files.filter((file) =>
      /matchMedia|innerWidth|\bresize\b/.test(readFileSync(file, 'utf8')),
    );

    expect(offenders).toEqual([]);
  });

  it('animates only transform and opacity in keyframes', () => {
    const frames = rules.filter(inKeyframes);
    expect(frames.length).toBeGreaterThanOrEqual(8);

    const others = frames.flatMap((rule) =>
      rule.declarations.filter(([property]) => !['transform', 'opacity'].includes(property)),
    );

    expect(others).toEqual([]);
  });

  it('transitions only transform and opacity', () => {
    const others = setting(/^transition(-property)?$/).filter(({ value }) =>
      value.split(',').some((part) => !/^(transform|opacity)\b/.test(part.trim())),
    );

    expect(others).toEqual([]);
  });
});
