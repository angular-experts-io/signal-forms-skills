# Signal Forms skills

Skills for coding agents that write **Angular Signal Forms in business apps**, and move old Reactive Forms and `ControlValueAccessor` controls to
Signal Forms. Written for Angular 22.

```sh
npx skills add angular-experts-io/signal-forms-skills
```

This works for Claude Code, Codex, Cursor, GitHub Copilot and others. Only one of them: add `--skill signal-forms-migrate`. Without `npx`: copy the folder of a
skill to `.claude/skills` or `.agents/skills`.

| Skill                                               | Use it when                                                                                              |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [signal-forms-build](skills/signal-forms-build)     | you write or change a form: structure, create and edit, unsaved changes, lists, custom controls, traps   |
| [signal-forms-migrate](skills/signal-forms-migrate) | you replace a Reactive Form or a `ControlValueAccessor`, and nobody may notice                           |
| [signal-forms-spec](skills/signal-forms-spec)       | you have a vague ticket                                                                                  |
| [signal-forms-test](skills/signal-forms-test)       | a form has no useful tests                                                                               |
| [signal-forms-review](skills/signal-forms-review)   | you get code, from a person or from an agent                                                             |
| [signal-forms-tutor](skills/signal-forms-tutor)     | you want to understand something, and not only get code                                                  |

Then ask your agent, for example:

> Use the skill signal-forms-migrate. Change only `rating.ts` from ControlValueAccessor to FormValueControl. The forms that use it stay as they are.

## Together with the skills of the Angular team

[angular/skills](https://github.com/angular/skills) knows the API of all of Angular. Use it, too. These skills add what we miss there for forms: a structure for
business forms, the edit pattern, what compiles but fails silently, moving old forms with a safety net, and custom controls.

In two places they say something else, on purpose: an empty number field is `null` here and `0` there, and here the save button is disabled only while saving,
not while the form is invalid. `signal-forms-build` explains why. Decide it for your team, and tell your agent. (Compared in December 2026.)

## Read them first

A skill is text that your agent believes. Read it before you install it, change what is different in your team, and commit it with your code.
`signal-forms-review` has one small script. It only reads files and prints lines that are worth a look.

The skills come from the workshop "Agentic Signal Forms" by [Angular Experts](https://angularexperts.io).

MIT
