---
name: signal-forms-review
description: Reviews Angular Signal Forms code for problems that users would notice and proves each finding instead of guessing. Use when asked to review a form, a pull request or a diff that touches @angular/forms/signals, or to check a form before merging or releasing it.
---

# Review a Signal Form

Clean code, a confident description and green tests say little about a form. Its typical bugs are silent:
nothing crashes, the user simply loses data or gets no answer.

## Steps

1. **List the claims** from the description and the spec. Each is open until proven.
2. **Read the existing tests.** Which claims do they not touch? Usually: slow or failing servers, switching
   back and forth, editing existing data, other time zones.
3. **Collect suspects.** Run `node <this skill>/scripts/suspects.mjs <files or folder>`, then add what you
   find with the list below. Keep every suspect in a table until it has a result.
4. **Test each suspect** through the page or in the running app. If you may not change files, put tests
   into a temporary file and remove it afterwards. Each suspect ends as one of:
   - **Finding:** a test fails, and for the expected reason.
   - **Cleared:** a test passes, *and you showed that it can fail*. Break the code on purpose, or print
     the state in between: was the check really pending, was the request really open? A test that never
     reaches the situation also passes.
   - **Question:** you could not decide. Say what is missing. Never drop a suspect silently.
5. **Report** all three lists, findings first, worst first.

## Suspects

**Does the right data reach the server?**
- Values of hidden or disabled fields: `value()` still contains them.
- Calendar days as `Date`: load, do not touch, save. Same day? Try it with `TZ=Europe/Zurich` and
  `TZ=America/New_York`.
- Numbers after clearing the input (`null`), text with only spaces, `0`.

**What happens when the server is slow?**
- Save while an async check is running. Without `ignoreValidators: 'none'` the action runs while pending.
- Double click on save. Reload while there are edits.

**What happens when the server fails?**
- The load fails: is there a message?
- The check fails: does `onError` return `null`? Then every value passes and nobody is told.
- Saving fails without a list of errors (500, offline): is there a message? Press save **again** without a change: is there a second request?
  A returned error keeps the form invalid until a value changes.
- The server names a field: does the error show up there? Is that field visible?

**Do errors reach the user?**
- Errors with the key `field` instead of `fieldTree` land on the parent. The compiler only notices it if
  the rule has the return type `TreeValidationResult`.
- Each error is shown once, at the field it belongs to, connected with `aria-describedby`, and
  `aria-invalid` is set.
- Custom controls: a `touch` output, and `implements FormValueControl`.

**Does it stay correct while editing?**
- "Discard" without a value keeps the edits: `reset()` versus `reset(saved)`.
- Adding or removing rows: dirty? Focus? Do errors stay with their row? Is a duplicate independent?

**Will the next person find their way?** At most three remarks, after the findings, and only if it costs the team something:
- The server type is used as the form model, or the mapping is spread over several places.
- Rules live in handlers or effects and not in the schema. An `effect()` copies one field into another.
- Two components for create and edit of the same thing.

## Not a problem

Do not report these, they are how Signal Forms works:
- `required()` without a condition on a field that is hidden: rules are skipped while hidden.
- No unsubscribe and no manual `markAllAsTouched()`: submitting marks everything as touched.

## Report

For each finding: **what the user experiences**, how you proved it (test or steps, with the result), where
it is, and the smallest fix. Then the questions, then one line for each cleared suspect with the proof.
End with a verdict in one sentence. No style remarks.
