---
name: signal-forms-test
description: Writes behaviour tests for Angular forms through the page, as a user sees them, so they survive a rewrite and catch silent failures. Includes a small test helper. Use when an Angular form (Signal Forms, Reactive Forms or template-driven) needs tests, before refactoring or migrating one, or when its tests are green and the form is still broken.
---

# Test a form the way people use it

A test that calls `form.patchValue()` and reads `form.valid` tests Angular. A test that types into "Email"
and looks at the request tests **your** form, and still works after somebody rewrites it.

**Do not change the form in this skill.** If it cannot be tested without a change, say why and ask.

## Steps

1. **Read** the form, the types of the server and one existing test. Use the test runner, file names and
   helpers of the project. Look for a helper that finds controls by label (Testing Library, harnesses, or a
   `Page` class). If there is none, copy [assets/page.ts](assets/page.ts) next to the tests. It only needs
   `@angular/core/testing` and `@angular/common/http/testing`.
2. **List the behaviours** in words: what a user sees, and what leaves the form (requests, storage, outputs,
   navigation). Sort by damage: wrong or lost data first, missing messages second, comfort last. Mark what
   looks like a bug, and do not fix it. Show the list and wait for an answer if a person is there.
3. **Write the tests**, one behaviour each. The name says what a user gets: "does not book a hotel for
   somebody who stays at home".
4. **Prove that each test can fail.** Break the form on purpose, one place at a time, see the right test fail
   for the right reason, and restore the form. `git diff` on the form must be empty at the end.
5. **Report** the list with a mark for tested, not tested and unclear, which break was caught by which test,
   and the output of the last run.

## What is usually missing

- **The exact request body**, compared as a whole. This finds hidden values that are sent anyway.
- **Change your mind:** fill in a field, hide it, submit. Show it again: is the value still there?
- **A slow check:** submit while the async check is still open. Keep the request open in the test and do not
  flush it before the click.
- **A broken check:** answer with 503. What does the user see, and can they save?
- **A failed save:** with errors for a field, and with an empty answer. The input is still there.
- **Empty is not one thing:** `''`, three spaces, `0`, and a number input that has been cleared.
- **Editing:** load, do not touch, save: is the request equal to what was loaded? Discard: back to what?
- **Days:** run the date tests with `TZ=Europe/Zurich` and `TZ=America/New_York`.

## With the helper

```ts
it('does not save while the name is being checked', async () => {
  const page = await render(ConferenceForm);
  await page.type('Name', 'Angular Summit');
  await page.settle(400); // longer than the debounce
  const [check] = page.requests('/availability');
  expect(check, 'the check must be open, or this test proves nothing').toBeTruthy();

  await page.click('Create conference');
  expect(page.requests('POST')).toEqual([]);
  expect(page.messages()).not.toBe('');
});
```

`page.requests()` **takes** the open requests. Keep the result if you want to answer them later.

## Not worth a test

That Angular works (`required()` rejects `''`), CSS classes, private methods, and snapshots of the whole page.
