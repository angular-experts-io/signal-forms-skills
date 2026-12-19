---
name: signal-forms-migrate
description: Migrates Angular Reactive Forms and custom controls (ControlValueAccessor) to Signal Forms (FormValueControl) step by step without changing what users see. Use when converting FormGroup, FormControl, FormArray, FormBuilder, NG_VALUE_ACCESSOR or writeValue code to @angular/forms/signals, or when planning such a migration.
---

# Migrate a Reactive Form

A migration is done when nobody notices it. So first record what the form does, then change how it does it.

## 1. List the behaviours

Read the form and write a list of what a user sees and what leaves the form: requests, storage, outputs,
navigation. Look especially for:

- disabled controls and whether `value` or `getRawValue()` is sent
- `updateOn`, `debounceTime`, `distinctUntilChanged`
- `valueChanges` and `statusChanges` subscriptions: each one is a behaviour
- validators that are switched on and off, `setErrors()`, `emitEvent: false`
- what is stored, in which format: old drafts must still open
- behaviour that looks like a bug. Ask. Do not fix it silently.

Show the list and let the person correct it.

## 2. Build the safety net

Write tests through the page for every line of the list, against the **old** form. They must not import
from `@angular/forms` or touch the form object. The skill `signal-forms-test` explains how, and brings a
helper. Then prove the net: break the old form in two or three
places and check that a test fails each time. Commit.

## 3. Choose the route

- **Outside in, `compatForm()`**: a Signal Form around the existing controls. For many fields, hard async
  logic or controls that others own.
- **Inside out, `SignalFormControl`**: single controls inside the existing `FormGroup`. If the parent has
  to stay.
- **In one go**: for small forms with a strong net.

Custom controls move on their own, **before or after** the form, without a bridge: an old `ControlValueAccessor` works with `[formField]`,
and (22.3, proven) a new `FormValueControl` works with `formControlName`. Start with them if the form is big: each one is a small, safe step.
See [references/custom-controls.md](references/custom-controls.md).

Bridges are temporary. Write down when they go away.

## 4. Move in small steps

One behaviour or group of fields per step. After each step run all tests and commit. If a step fails
twice, go back to the last commit and take a smaller one.

| Reactive Forms | Signal Forms |
| --- | --- |
| `FormGroup`, `FormBuilder` | a `signal` with the model and `form(model, schema)` |
| `FormArray` of strings | an array of **objects**, mapped back when sending or storing |
| `Validators.requiredTrue` | `required()`: it rejects `false` |
| group validator | `validate()` on the field that shows the error, with `valueOf()` |
| `setValidators()` in a subscription | a rule with `when`, or `hidden()` for a whole group |
| `control.disable()` | `disabled(path, …)`, and `value()` still contains the value |
| `updateOn: 'blur'` | `debounce(path, 'blur')` |
| async validator | `validateHttp()` or `validateAsync()`, plus `ignoreValidators: 'none'` |
| `setErrors()` after a request | return `{ kind, message, fieldTree }` from the `action` |
| error message after a failed request | a message in a signal, return nothing: a returned error blocks the next try |
| `Validators.maxLength()` | `maxLength()` also sets the `maxlength` attribute, so typing stops. To keep the old behaviour: `validate()` |
| `valueChanges` that sets another field | a handler, or `computed()` if nobody edits that field |
| `valueChanges` that saves something | `effect()` on the model. Skip its first run, otherwise opening the page already saves |
| `patchValue()`, `reset()` | `model.update()`, `form().reset(value)` |

With the bridges:
- `compatForm(...)().value()` contains the `FormControl` objects. `extractValue(form)` returns plain data.
- `SignalFormControl` throws on `disable()`, `setValidators()` and similar. Use rules. For errors of the
  server keep the refused value and its message in a signal, and return the error from a `validate()` rule
  while the value is still the same. Bind it with
  `[formField]="control.fieldTree"`, not with `formControlName`.

## 5. Finish

The new form has the structure of the project. If there is none yet, use the one of the skill `signal-forms-build`: server type, form model
with mapping, schema and component in separate files. Do not move one big file into another big file.

Remove the bridges and unused imports. Run the same tests again, unchanged. Report: what changed, what
stayed the same on purpose, which behaviour you found by surprise, and the test output.
