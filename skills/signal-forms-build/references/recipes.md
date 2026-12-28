# Patterns for business forms (Angular 22)

Use a pattern when the form needs it, not before.

- [Create and edit with one form](#create-and-edit-with-one-form)
- [Leave with unsaved changes](#leave-with-unsaved-changes)
- [Two people edit the same record](#two-people-edit-the-same-record)
- [Who may edit](#who-may-edit)
- [The same section in two forms](#the-same-section-in-two-forms)
- [One field depends on another](#one-field-depends-on-another)
- [A form on several pages](#a-form-on-several-pages)
- [Submission with server errors](#submission-with-server-errors)
- [Async rule that can fail](#async-rule-that-can-fail)
- [Fields that only sometimes apply](#fields-that-only-sometimes-apply)
- [Rule between rows of a list](#rule-between-rows-of-a-list)
- [Custom control](#custom-control)
- [Schema test without a component](#schema-test-without-a-component)

## Create and edit with one form

```ts
export class PassengerForm {
  // 1. Which one? Empty means: a new passenger. The router fills it in (withComponentInputBinding()).
  readonly passengerId = input<string>();

  // 2. Load it. No id, no request.
  protected readonly passenger = httpResource<Passenger>(() =>
    this.passengerId() ? `/api/passengers/${this.passengerId()}` : undefined,
  );

  // 3. What is saved right now, in the shape of the form.
  private readonly saved = computed(() =>
    this.passenger.hasValue() ? toFormModel(this.passenger.value()) : emptyPassenger,
  );

  // 4. The copy that the user edits.
  private readonly model = linkedSignal(() => this.saved());

  protected readonly message = signal(''); // shown when saving has failed

  // 5. The form. One action for both.
  readonly passengerForm = form(this.model, passengerSchema, {
    submission: {
      action: async () => {
        this.message.set('');
        const passenger = toNewPassenger(this.passengerForm().value());
        const id = this.passengerId();
        try {
          await firstValueFrom(id ? this.api.update(id, passenger) : this.api.create(passenger));
        } catch {
          // A message, not a form error: an error would block the next try.
          this.message.set('We could not save this passenger. Please try again.');
          return;
        }
        await this.router.navigateByUrl('/');
      },
    },
  });

  protected discard() {
    this.passengerForm().reset(this.saved());
  }
}
```

- Template: `@if (passenger.error())` message, `@else if (passenger.isLoading())` loading, `@else` the form. Otherwise a failed request
  shows an empty form, and saving overwrites the data.
- A check such as "is this name free?" must leave out the own record. Make the schema a function and pass the signal:
  `passengerSchema(this.passengerId)`, with `params: { name: value(), exclude: id() ?? '' }`.
- Do not reload the resource while `passengerForm().dirty()`: the `linkedSignal` would replace what the user has typed.

## Leave with unsaved changes

```ts
export const askBeforeLeaving: CanDeactivateFn<{ hasChanges(): boolean }> = (page) =>
  !page.hasChanges() || confirm('You have unsaved changes. Leave anyway?');

// in the component
hasChanges() {
  return this.passengerForm().dirty();
}

// in the routes, for every route with this form: without this line the guard never runs
{ path: 'edit/:passengerId', component: PassengerForm, canDeactivate: [askBeforeLeaving] },

// in the action, after saving and BEFORE navigating
this.passengerForm().reset(this.passengerForm().value());
```

A form stays `dirty` after it was saved. Without the `reset()` the guard asks people who have just saved. The guard does not see a
reload or a closed tab: that needs `beforeunload`. Typing something and typing it back leaves the form dirty, too. If that matters,
compare `toNewX(value)` with the saved state.

## Two people edit the same record

Load a version with the record, keep it outside of the form model, send it back (`If-Match` header or a field, as the API wants).

```ts
} catch (e) {
  if (e instanceof HttpErrorResponse && e.status === 409)
    this.message.set('Somebody else changed this order. Copy your changes, then reload.');
  else this.message.set('We could not save this order. Please try again.');
}
```

Never reload by yourself: the input of the user would be gone. No version in the API? Then the last one who saves wins. Say so in the report.

## Who may edit

```ts
export const orderSchema = (canEdit: Signal<boolean>) =>
  schema<OrderFormModel>((path) => {
    readonly(path, { when: () => !canEdit() }); // the whole form
    disabled(path.discount, { when: ({ valueOf }) => valueOf(path.total) < 100 }); // one field
  });
```

`readonly()` and `disabled()` on a group apply to everything inside. Fields with them are not validated, so the form counts as valid:
hide the save button, too. The server must check the permission again.

## The same section in two forms

One schema and one component for the section. Both know nothing about the rest of the form.

```ts
export const addressSchema = schema<AddressModel>((path) => {
  required(path.city, { message: 'Please enter a city.' });
});

// in the schema of the form
apply(path.delivery, addressSchema);
applyWhen(path.invoice, ({ valueOf }) => !valueOf(path.sameInvoice), addressSchema);
```

```ts
@Component({
  selector: 'app-address-fields',
  imports: [FormField],
  template: `<input [id]="prefix() + '-city'" [formField]="address().city" />`,
})
export class AddressFields {
  readonly address = input.required<FieldTree<AddressModel>>();
  readonly prefix = input.required<string>(); // ids must be unique on the page
}
```

Section or custom control? **Many fields: a section** with `FieldTree`. **One value: a custom control** with `FormValueControl`.

## One field depends on another

- Nobody edits it (a total): `computed()`. It is not part of the form model.
- It only applies sometimes: `hidden()`, see below.
- It gets a new start value (country changes, region must be cleared): set it in the handler of the change. Do not use an `effect()`: it
  also runs when the record is loaded, and clears the saved region.

## A form on several pages

One model and one `form()` in the parent or in a service that is provided on the route. Every page gets its part as a `FieldTree`.

```ts
next() {
  const step = this.steps[this.index()]; // for example f.person
  step().markAsTouched(); // shows the errors of this step only
  if (step().valid()) this.index.update((i) => i + 1);
}
```

`valid()` is `false` while a check is running. Tell the user to wait. Submit the whole form on the last page.

## Submission with server errors

```ts
message = signal('');
// Somebody saved while a check was running. Off again as soon as the check has finished.
tooEarly = linkedSignal({ source: () => this.f().pending(), computation: () => false });

f = form(this.model, orderSchema, {
  submission: {
    ignoreValidators: 'none',
    action: async (f) => {
      this.message.set('');
      try {
        await firstValueFrom(this.http.post('/api/orders', toNewOrder(f().value())));
        return;
      } catch (e) {
        const errors = toFormErrors(f, e); // [{ kind: 'server', message, fieldTree: f.address }]
        if (!errors.length) this.message.set('We could not save this order. Please try again.');
        return errors;
      }
    },
    onInvalid: (f) => {
      if (f().pending()) this.tooEarly.set(true);
      else f().errorSummary()[0]?.fieldTree().focusBoundControl();
    },
  },
});
```

```html
<form [formRoot]="f">…</form>
<p role="status">{{ tooEarly() ? 'Please wait until the check has finished.' : message() }}</p>
```

Two kinds of failure, two answers:

- **The data is wrong** (422, name taken): return an error with `fieldTree`. The form is invalid until the user changes that field.
- **The server is the problem** (500, offline, 409): set a message and return nothing. A returned error would keep the form invalid, and "try again"
  would do nothing.

An error with `fieldTree: f.address` shows up in `f.address().errors()` and disappears when that value
changes. An error without `fieldTree` lands on the submitted form. A server error for a hidden field must
go to the form, otherwise nobody sees it.

## Async rule that can fail

```ts
validateHttp(path.name, {
  debounce: 300, // delays only the request
  request: ({ value }) => `/api/available?name=${encodeURIComponent(value().trim())}`,
  onSuccess: (r: { available: boolean }) =>
    r.available ? null : { kind: 'taken', message: 'This name is already taken.' },
  onError: () => ({ kind: 'unchecked', message: 'We could not check this name.' }),
});
```

It starts only when all synchronous rules of the field pass. `debounce(path.name, 300)` is something else:
it delays the value itself, so every rule and every reader waits. `debounce(path.name, 'blur')` is the
replacement for `updateOn: 'blur'`.

## Fields that only sometimes apply

```ts
hidden(path.address, { when: ({ valueOf }) => valueOf(path.pickUp) });
required(path.address); // skipped while hidden, no second condition needed
```

```html
@if (!f.address().hidden()) { <input [formField]="f.address" /> }
```

`hidden()` does not remove anything from the page or from the value. You do both.

## Rule between rows of a list

```ts
applyEach(path.shifts, shiftSchema);
validateTree(path.shifts, ({ value, fieldTree }) =>
  overlapping(value()).map((index) => ({
    kind: 'overlap',
    message: 'This shift starts before another one has ended.',
    fieldTree: fieldTree[index].start,
  })),
);
```

In the template use `@for (row of f.shifts; track row)`. Rows should be objects: for plain strings the
field state belongs to the position, not to the row.

## Custom control

```ts
/** The official type allows a control without `touch`. This one does not. */
export type EditableControl<T> = FormValueControl<T> & { readonly touch: OutputRef<void> };

export class RatingInput implements EditableControl<number> {
  readonly value = model(0);
  readonly touch = output<void>();
  readonly disabled = input(false);
  readonly invalid = input(false);
  readonly touched = input(false);
  focus() { /* focus the right element, used by focusBoundControl() */ }
}
```

`[formField]` connects all of them. For a group of elements listen to `(focusout)` and emit `touch` only if
`event.relatedTarget` is outside of the group.

An old control with `ControlValueAccessor` works with `[formField]` as it is, and this new one works with `formControlName`. How to
change an old one: skill `signal-forms-migrate`.

## Schema test without a component

```ts
const f = TestBed.runInInjectionContext(() => form(signal(emptyOrder), orderSchema));
f.until().value.set('2027-01-01');
expect(f.until().errors()).toEqual([…]);
```
