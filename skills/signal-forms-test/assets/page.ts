import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

// Node 25+ has its own localStorage that is undefined without a flag and hides the one of jsdom.
if (!globalThis.localStorage) {
  const data = new Map<string, string>();
  const storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'clear'> = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * A page as a user sees it: controls are found by label, buttons by name.
 * Tests written with it do not care how the form is built, so they survive a rewrite.
 */
export class Page {
  constructor(
    readonly fixture: ComponentFixture<unknown>,
    private readonly scope?: () => HTMLElement,
  ) {}

  get root(): HTMLElement {
    return this.scope ? this.scope() : this.fixture.nativeElement;
  }

  /** Limits the search to one <fieldset>, found by its legend. */
  group(legend: string): Page {
    return new Page(this.fixture, () => {
      const found = this.groups().find((g) => g.legend === legend);
      if (!found) throw new Error(`No fieldset with the legend "${legend}"`);
      return found.element;
    });
  }

  groups(): { legend: string; element: HTMLElement }[] {
    const all = (this.fixture.nativeElement as HTMLElement).querySelectorAll('fieldset');
    return Array.from(all).map((element) => ({
      legend: element.querySelector('legend')?.textContent?.trim() ?? '',
      element,
    }));
  }

  /** Runs change detection and lets promises, timers and requests move on. */
  async settle(ms = 0) {
    for (const pause of [0, ms, 0]) {
      TestBed.tick();
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
    TestBed.tick();
  }

  query(label: string): Control | null {
    const clean = (s: string | null | undefined) => (s ?? '').replace(/[*\s]+/g, ' ').trim();
    for (const el of this.root.querySelectorAll<Control>('input, select, textarea')) {
      const labelledBy = el.getAttribute('aria-labelledby');
      const names = [
        ...Array.from(el.labels ?? []).map((l) => {
          const copy = l.cloneNode(true) as HTMLElement;
          copy
            .querySelectorAll('input, select, textarea, .error, .hint')
            .forEach((c) => c.remove());
          return copy.textContent;
        }),
        el.getAttribute('aria-label'),
        labelledBy && this.byIds(labelledBy),
      ];
      if (names.some((n) => clean(n) === label)) return el;
    }
    return null;
  }

  field(label: string): Control {
    const el = this.query(label);
    if (!el) throw new Error(`No control with the label "${label}"`);
    return el;
  }

  async type(label: string, value: string) {
    const el = this.field(label);
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await this.settle();
  }

  async toggle(label: string) {
    (this.field(label) as HTMLInputElement).click();
    await this.settle();
  }

  async leave(label: string) {
    const el = this.field(label);
    el.dispatchEvent(new FocusEvent('blur'));
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await this.settle();
  }

  button(name: string): HTMLButtonElement {
    const found = Array.from(this.root.querySelectorAll('button')).find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === name,
    );
    if (!found) throw new Error(`No button with the name "${name}"`);
    return found;
  }

  async click(name: string) {
    this.button(name).click();
    await this.settle();
  }

  /** The text the control points to with aria-describedby. */
  describedBy(label: string): string {
    return this.byIds(this.field(label).getAttribute('aria-describedby') ?? '');
  }

  isInvalid(label: string): boolean {
    return this.field(label).getAttribute('aria-invalid') === 'true';
  }

  /** Text of all live messages: role="status" and role="alert". */
  messages(): string {
    return Array.from(this.root.querySelectorAll('[role=status], [role=alert]'))
      .map((el) => el.textContent?.trim())
      .join(' ')
      .trim();
  }

  /** Takes the open requests whose "METHOD url?params" contains the text. */
  requests(text: string): TestRequest[] {
    return TestBed.inject(HttpTestingController).match(
      (r) => !!`${r.method} ${r.urlWithParams}`.includes(text),
    );
  }

  private byIds(ids: string): string {
    return ids
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => this.root.querySelector(`[id="${id}"]`)?.textContent?.trim() ?? '')
      .join(' ')
      .trim();
  }
}

export async function render(component: Type<unknown>): Promise<Page> {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(component);
  document.body.append(fixture.nativeElement);
  const page = new Page(fixture);
  await page.settle();
  return page;
}
