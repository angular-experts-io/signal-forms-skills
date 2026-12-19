# From ControlValueAccessor to FormValueControl

## Before you start

| Question | Answer |
| --- | --- |
| Must all forms change at the same time? | No. `[formField]` accepts an old `ControlValueAccessor`, and since Angular 22.3 `formControlName` accepts a new `FormValueControl`. On older versions test the second one first |
| Is the control used with `ngModel`? | Find every use: `grep -rn "<app-rating" src`. Run the tests of each one |
| Does it come from a UI library? | Leave it. It works with `[formField]`. Wait for the library |

## What becomes what

| ControlValueAccessor | FormValueControl |
| --- | --- |
| `providers: [NG_VALUE_ACCESSOR …]`, `forwardRef` | delete |
| `writeValue()` and a private `value` | `readonly value = model<T>(…)` |
| `registerOnChange()`, `this.onChange(v)` | `this.value.set(v)` |
| `registerOnTouched()`, `this.onTouched()` | `readonly touch = output<void>()`, `this.touch.emit()` |
| `setDisabledState()` | `readonly disabled = input(false)` |
| `NG_VALIDATORS` in the control | a rule in the schema. Only what the control alone can know (text that cannot be parsed) stays inside |
| `injector.get(NgControl)` to show errors | `readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([])`, `invalid`, `touched` |
| `markForCheck()` | delete |
| boolean on or off | `FormCheckboxControl` with `checked = model(false)` |

```ts
/** The official type allows a control without `touch`. This one does not. */
type EditableControl<T> = FormValueControl<T> & { readonly touch: OutputRef<void> };

export class Rating implements EditableControl<number> {
  readonly value = model(0);
  readonly touch = output<void>();
  readonly disabled = input(false);
}
```

## Traps

- **`touch` is missing.** It compiles, saving works, and leaving the control shows no error. This is the most common mistake, and some
  guides and skills have it. Test it: leave the control without choosing anything, and expect the message.
- **`touched = model(false)`** is from Angular 21. Version 22 ignores it.
- **Touched too early.** In a group of buttons, emit only when the focus leaves the whole group:
  `if (!host.contains(event.relatedTarget)) this.touch.emit()`.
- **`null`.** `writeValue()` gets `null` after a reset. The new control gets what is in the model: keep `null` out of the form model, or put it
  into the type.
- **The whole control rebuilt.** Same look, same labels, same keyboard. Only the connection to the form changes.

## Steps

1. Write down what the control does: value, when it is touched, disabled, errors, keyboard. Test it through a page that uses it.
2. Change the class. Do not touch the forms that use it.
3. Run the tests of every form that uses it.
