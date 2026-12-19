---
name: signal-forms-spec
description: Turns a vague request for a form into a short, testable specification and finds the decisions nobody has made yet. Use before building or changing a form in Angular, or when asked to check a form specification, ticket or brief for gaps.
---

# Specify a form

Agents rarely fail at the API of a form. They fail at decisions nobody told them about, and they fill the
gap without saying so. Find these gaps before code exists. **Do not write production code in this skill.**

## Steps

1. Read the request, the types the server accepts and one existing form of the project.
2. Go through the questions below. Skip what the material answers already.
3. Show the open decisions **sorted by what a wrong guess would cost**, at most seven, each with your
   suggestion: "Name check fails: block saving and offer a retry (my suggestion), or let it through?"
4. Wait for the answers. Then write the spec. Mark everything that is still a guess with **Assumption**.

If someone gives you a finished spec, only do steps 1 to 3 and report gaps. Do not rewrite their text.

## Questions that find gaps

**Each field**
- What does "empty" look like in the model? (`''`, `null` for a number input, `[]`, never `undefined`)
- Do spaces count? Does 0 count? What are the limits, and are the limits themselves allowed?
- Does it always apply? If it can be hidden: keep the value on screen? Send it?
- Is a date a calendar day or a moment in time? (A calendar day stays a string: `2027-03-12`.)

**Rules across fields**
- Which field shows the error? Are equal values fine?

**Server**
- What is sent, exactly? Write one example as JSON.
- Async check: what happens while it runs, when it fails, and when the user saves in between?
- Saving fails: which error belongs to which field? What about an error without a field? Is the input kept?
- Editing: what if the data cannot be loaded? What does "discard" go back to?

**People**
- When do errors appear? Where does the focus go after a failed save, after adding or removing a row?
- What are the exact labels?

## Format of the spec

Keep it on one page.

```md
# Spec: <form>
## Fields        (table: label | type | empty value | rules | applies when)
## Across fields (rule -> where the error is shown)
## Server        (example request; pending, failed, rejected)
## Proof         (list of checks in the form: do X -> user sees Y / server receives Z)
## Assumptions
```

"Proof" is the most important part. Each line must be something a test can do through the page, without
knowing how the form is built.
