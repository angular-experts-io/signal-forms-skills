---
name: signal-forms-build
description: Builds or changes Angular forms with Signal Forms (@angular/forms/signals, Angular 22) and avoids its silent failures, such as submitting during async validation, outdated custom control contracts and errors at the wrong field. Use when writing, extending or fixing a Signal Form, a custom form control or a form schema.
---

# Build with Signal Forms

Written for Angular 22. Check the version in `package.json` first. On 21 some names differ; trust the type
definitions in `node_modules/@angular/forms/types/` over memory and over this file.

## Steps

1. Find the spec or the brief. If a decision is missing (limits, what is sent, what happens when a check
   fails), list it and ask, or mark it clearly as an assumption in your report.
2. Write tests through the page first: labels, buttons, messages and requests (skill `signal-forms-test`). Run them, see them fail.
3. Build in this order: model, schema, mapping to the server, template, submission.
4. Run the tests and the type check. Fix and repeat until both are clean.
5. Report: the test output, your assumptions, and what you did **not** check.

## Structure

Follow the project if it already has a form with a clear structure. Otherwise:

**A small form stays in one file**: only a few fields, and the server wants exactly the data of the form. Model, schema, template
and submission are together in `x-form.ts`.

**Split it when it grows**: the server wants another shape than the form, the rules need their own tests, or a second form needs
the same rules.

- `x.model.ts`: the server type. `x-api.ts`: the requests.
- `x-form.model.ts`: the form type, the empty form, `toFormModel()` (load) and `toNewX()` (save).
- `x-form.schema.ts`: `schema<XFormModel>((path) => …)`. It can be tested without a component.
- `x-form.ts`: template, loading and submission.

Keep the form model separate from the server type. Form controls want `''`, servers want `null`. Drop hidden fields in `toNewX()`.

**Create and edit are one component.** `input()` for the id, `httpResource` that returns `undefined` without an id,
`computed` for the saved state in the shape of the form, `linkedSignal` on it as the model, one action that creates or updates.
Show the form only when loading has worked. The code is in [references/recipes.md](references/recipes.md#create-and-edit-with-one-form).

## What fails silently

These compile and look right. Check each one that applies.

| Looks right | What happens | Do this |
| --- | --- | --- |
| `submit()` or `[formRoot]` with an async rule | The action runs while the check is still **pending** | `ignoreValidators: 'none'`, and tell the user to wait in `onInvalid` |
| `onError: () => null` in an async rule | A broken server makes every value valid | Return an error and offer `field().reloadValidation()`, or write down why letting it through is fine |
| `hidden()` or `disabled()` | Validation stops, but `value()` still contains the value | Leave it out in the mapping to the server |
| `required()` on text, numbers, lists | Accepts `'   '`, `0` and `[]` | `validate()` with `trim()`, `min()`, `minLength(list, 1)` |
| `type="number"` with `number` in the model | Clearing it writes `null` | Type it as `number \| null` |
| `Date` with `type="date"` | Read and shown in UTC, so the day can shift | Keep calendar days as `YYYY-MM-DD` strings |
| `{ kind, field: … }` in an error | `field` is ignored, the error lands on the parent | `fieldTree: …` |
| Returning `[]`, `null` or nothing from the action | Counts as success, the user sees nothing | Show a message for **every** failure, also without a text from the server |
| Returning an error when the server is down | The form stays invalid until a value changes: "try again" does nothing | Return errors only for wrong data. Otherwise set a message and return nothing |
| `maxLength()` | Sets the `maxlength` attribute: the browser stops the typing, nobody sees the message | Use `validate()` if people should see that the text is too long, for example after pasting |
| An error thrown in the action | Never reaches the form | Catch it. Wrong data: return an error. Anything else: set a message and return nothing |
| `form().reset()` | Clears touched and dirty, keeps the values | `form().reset(savedValue)` |
| `model.update(…)` to add or remove a row | The form does not become dirty | `form.rows().markAsDirty()` |
| `{ ...row }` to duplicate a row | Both rows are the **same** field | Build a new object from its properties |
| `touched = model(false)` in a custom control | Never marks the field as touched | `touch = output<void>()`, emit when focus leaves |
| `linkedSignal` from a resource | A reload overwrites edits | Block the reload while `dirty()` |

## Make mistakes loud

- `implements FormValueControl<T>` on every custom control: the compiler checks `value` and the types of the
  rest. It does **not** notice a missing `touch`, because that is optional. If the project has several
  controls, add a stricter type: `type EditableControl<T> = FormValueControl<T> & { readonly touch: OutputRef<void> }`.
- Annotate the result of tree rules: `({ fieldTree }): TreeValidationResult => …`. Without it the compiler
  accepts any key, such as the old `field`.

## Next to the skill of the Angular team

The official skill (`angular-developer`) knows the API. Use both. In two places this one says something else, on purpose:

- **Empty number field.** There: never `null` in the model, use `0`. Here: `number | null`, and `null` for "empty". A number input writes `null` when the
  user clears it, whatever the type says, and a `0` that nobody typed looks like an answer. For text and lists both say the same: `''` and `[]`.
- **Save button.** There: disabled while the form is invalid or pending. Here: disabled only while saving. A click shows what is missing, or
  says that a check is still running. A grey button does not tell anybody why.

If the project has decided one of them already, follow the project.

## Accessibility

`[formField]` sets `required`, `disabled` and similar attributes, but **not** `aria-invalid` or
`aria-describedby`. Connect every control to its error text. After a failed submit move the focus:
`f().errorSummary()[0]?.fieldTree().focusBoundControl()`. After adding or removing a row, put it somewhere
useful.

## Patterns

Code for each one is in [references/recipes.md](references/recipes.md): create and edit, unsaved changes, two people editing, read-only for
some users, the same section in two forms, dependent fields, several pages, server errors, async rules, lists, custom controls.
