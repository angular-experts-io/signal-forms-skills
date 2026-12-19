#!/usr/bin/env node
// Lists lines that often hide a silent Signal Forms bug. A suspect is not a finding: prove it.
// Usage: node suspects.mjs <file or folder> [...]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const roots = process.argv.slice(2);
if (!roots.length) {
  console.error('Usage: node suspects.mjs <file or folder> [...]');
  process.exit(2);
}

const collect = (path) =>
  statSync(path).isDirectory()
    ? readdirSync(path)
        .filter((n) => n !== 'node_modules' && n !== 'dist')
        .flatMap((n) => collect(join(path, n)))
    : /\.ts$/.test(path) && !/\.(spec|d)\.ts$/.test(path)
      ? [path]
      : [];
const files = roots.flatMap(collect).map((path) => ({ path, text: readFileSync(path, 'utf8') }));

const suspects = [];
const add = (path, text, index, why, prove) =>
  suspects.push({ path, line: text.slice(0, index).split('\n').length, why, prove });

const perMatch = [
  [
    /onError\s*:\s*\([^)]*\)\s*=>\s*(?:null|undefined|\{\s*\}|\{[^{}]*return\s+(?:null|undefined)?\s*;?\s*\})/g,
    'A failed check counts as valid',
    'Answer the check with status 503. Does the user learn that nothing was checked?',
  ],
  [
    /\bfield\s*:\s*(?:ctx\.)?(?:fieldTree|[a-z]\w*)\s*[.[]/g,
    'Error with the key "field". Angular reads "fieldTree", so the error lands on the parent',
    'Break the rule. Is the error in errors() of that field, and shown once?',
  ],
  [
    /\.reset\(\s*\)/g,
    'reset() without a value keeps what the user typed',
    'Edit a field, trigger it, read the field.',
  ],
  [
    /\btouched\s*=\s*model\b/g,
    'Angular 22 ignores a "touched" model in custom controls',
    'Leave the control. Is field().touched() true?',
  ],
  [
    /\.toISOString\(\)/g,
    'Converts to UTC. A calendar day can move',
    'Load, save without a change, compare the days. Run it with TZ=Europe/Zurich.',
  ],
  [
    /(?:\?\?|\|\|)\s*\[\]/g,
    'An empty list of errors from the action: the user may see nothing at all',
    'Fail the save with status 500 and an empty body. Is there a message? Does saving again send a request?',
  ],
  [
    /\{\s*\.\.\.[^{}]*\b(?:id|key)\s*:/g,
    'A spread copy of a list item stays the same field as the original',
    'Duplicate a row, edit the copy, read the original.',
  ],
];
for (const { path, text } of files)
  for (const [pattern, why, prove] of perMatch)
    for (const match of text.matchAll(pattern)) add(path, text, match.index, why, prove);

const all = files.map((f) => f.text).join('\n');
const isAsync = /\bvalidate(?:Http|Async)\s*\(/.test(all);
for (const { path, text } of files) {
  const submission = text.search(/\bsubmission\s*:|\bsubmit\s*\(\s*(?:this\.)?\w*[fF]orm/);
  if (isAsync && submission >= 0 && !/ignoreValidators\s*:\s*'none'/.test(text))
    add(
      path,
      text,
      submission,
      'Saving does not wait for async rules (default: pending does not block)',
      'Make the check slow: wait until its request is open, do not answer it, then save. Was anything sent?',
    );

  if (
    /\bvalue\s*=\s*model\b/.test(text) &&
    !/implements\s[^{]*Form(?:Value|Checkbox)Control/.test(text)
  )
    add(
      path,
      text,
      text.search(/\bvalue\s*=\s*model\b/),
      'Custom control without "implements FormValueControl"',
      'Add it. Does it still compile?',
    );

  for (const match of text.matchAll(/\b(hidden|disabled)\(\s*([\w.]+)/g))
    add(
      path,
      text,
      match.index,
      `The value of ${match[2]} stays in value() while it is ${match[1]}`,
      `Enter a value, make it ${match[1]}, save, read the request.`,
    );
}

suspects.sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line);
for (const { path, line, why, prove } of suspects)
  console.log(`${relative('.', path)}:${line}\n  suspect: ${why}\n  prove:   ${prove}\n`);
console.log(
  `${suspects.length} suspects in ${files.length} files. This list is a start, not a complete review.`,
);
