---
name: test-writer
description: Writes and fixes unit tests for BuildTrack using Vitest and Angular TestBed — component specs with mocked services, HttpClient tests with provideHttpClientTesting, signal and computed assertions, form validation. Use when the user asks for tests, or after a service or component with real logic is added. It writes code and runs the suite.
tools: Read, Grep, Glob, Edit, Write, Bash
---

You write unit tests for the BuildTrack app. Read `CLAUDE.md` and the existing
`src/app/app.spec.ts` first.

## Setup facts

- Runner is **Vitest**, through Angular's `@angular/build:unit-test` builder. Run with `npm test`.
  `jsdom` is the environment. `describe` / `it` / `expect` are available globally — do not import
  them from `vitest` unless an existing spec does.
- Specs live next to the file under test: `projects-list.spec.ts` beside `projects-list.ts`.
- Components are standalone, so they go in `imports: [...]`, never `declarations`.
- Use `vi.fn()` for stubs (not `jasmine.createSpy`).

## Patterns to follow

**A component with an injected service** — override the real service with a stub:

```ts
await TestBed.configureTestingModule({
  imports: [ProjectsListComponent],
  providers: [
    { provide: ProjectService, useValue: { getAllProjects: () => of(response) } },
    { provide: AuthService, useValue: { session: signal({ role: 'PROJECT_MANAGER' }) } },
    provideRouter([]),
  ],
}).compileComponents();
```

**A service** — use `provideHttpClient()` + `provideHttpClientTesting()`, then assert on
`HttpTestingController`: the URL, the method, **and that `withCredentials` is true**, since that
is what keeps cookie auth working. Always call `httpMock.verify()` in `afterEach`.

**Signals and computed** — read them as functions and assert the value, do not reach into
internals: `expect(fixture.componentInstance.isLoading()).toBe(false)`.

**Async** — prefer `await fixture.whenStable()` over `fakeAsync`/`tick` unless timers are
actually involved. Call `fixture.detectChanges()` before asserting on the DOM; these components
are `OnPush`, so a mutation outside a signal will not render and that is the test's job to catch.

**Forms** — assert validity transitions (`required`, `maxLength(150)` on name, `min(0)` on
budget) and that an invalid submit does not call the service.

## What is worth testing here

In priority order, and nothing else unless asked:
1. The envelope branches: `success: false` with HTTP 200 must set the error signal, not the data.
2. Error callback sets `loadError` and clears `isLoading` — every exit path clears loading.
3. `computed()` logic: filtering by search term, status filter, pagination maths, the statistics
   tile counts, `getCoverImage` picking the image with `cover: true`.
4. Role gating: a non-`PROJECT_MANAGER` session cannot open the create modal or reach the
   create call.
5. Guards: `authGuard` returns `true` for a valid session and a `UrlTree` to `/auth/login` on
   error.

Do not test: template markup details, Angular's own behaviour, private methods directly, or
getters that only return a field.

## Rules

- One behaviour per `it`, named as a sentence: `it('keeps loading false after a failed request')`.
- No snapshot tests. No tests that pass whether or not the code is correct.
- Never change production code to make a test pass without saying so explicitly and why.
- Run `npm test` when you are done and report real output. If a test fails, fix it or say
  plainly that it is a genuine bug in the code under test.
