# Contributing to BuildTrack

Angular 22 single-page app for construction project management (projects, images, members,
dashboard). It talks to a Spring Boot backend at `http://localhost:8080/api` using
**cookie-based sessions** — every HTTP call must pass `{ withCredentials: true }`.

## Commands

| Task | Command |
| --- | --- |
| Dev server | `npm start` (ng serve --open) |
| Build | `npm run build` |
| Tests | `npm test` (Vitest) |
| Tests + coverage | `npm run test:coverage` |
| End-to-end | `npm run e2e` (Playwright; starts the dev server itself) |
| Format | `npx prettier --write <file>` |

Node/package manager: `npm@11.16.0`. TypeScript `~6.0`, Angular `^22.3`.

## Folder layout

```
src/app/
  core/          singletons: auth/, interceptors/, projects/ (services + models)
  features/      one folder per feature: <feature>.routes.ts + pages/<page-name>/
  layouts/       dashboard-layout (shell with sidebar/topbar)
  shared/ui/     reusable presentational components
src/styles/      _tokens.scss (CSS custom properties), _auth.scss
src/environments/ environment.example.ts (committed), environment.local.ts (gitignored)
```

A page is three files named after the folder, **without** a `.component` suffix:
`projects-list.ts` / `.html` / `.scss`, exporting `ProjectsListComponent`.
(`shared/ui/auth-layout` still uses the older `.component.ts` naming — leave it, don't copy it.)

## Angular conventions (follow these exactly)

- **Standalone components only.** No NgModules. `standalone: true` is written explicitly.
- **`ChangeDetectionStrategy.OnPush` on every component.** No exceptions.
- **`inject()` for dependencies**, declared as `private readonly x = inject(X);`. No constructor
  injection.
- **Signals for component state**: `readonly isLoading = signal(false);`,
  `readonly projects = signal<Project[]>([]);`. Derived state uses `computed()`.
  Prefer `.update()` over reading-then-setting.
- **Built-in control flow** in templates: `@if` / `@for` / `@switch`. Never `*ngIf` / `*ngFor`,
  and never import `CommonModule`, `NgIf` or `NgFor`.
- **Everything is lazy-loaded**: routes use `loadComponent` / `loadChildren`, and each route
  sets a `title` of the form `'<Page> | BuildTrack'`.
- **Reactive forms** via `FormBuilder` (`private readonly fb = inject(FormBuilder);`), typed with
  explicit nullable types (`[null as number | null]`). Never template-driven forms.
- Route protection: `authGuard` (a `CanActivateFn`) wraps the dashboard shell.

## HTTP / API layer

Every backend response is wrapped in the same envelope:

```ts
{ success: boolean; message: string; data: T | null }
```

Rules for services in `core/`:

- Service is `@Injectable({ providedIn: 'root' })`, holds `private readonly http = inject(HttpClient);`
  and reads its base URL from `environment.api.*` — **never hardcode a URL**.
- Methods return `Observable<...ApiResponse>` and do not swallow errors.
- Response types live next to the service in `*.models.ts` (`Project`, `ProjectsApiResponse`, …).
  Status-like fields are string unions (`ProjectStatus`), not enums.
- Dates cross the wire as ISO strings; format them in the component with `Intl.DateTimeFormat`.
- File uploads use `FormData`; a JSON part is appended as a `Blob` with
  `type: 'application/json'`.

In components, subscribe with the object form and always handle three things —
set `isLoading`, check `response.success`, and set an error signal in the `error` callback:

```ts
this.projectService.getAllProjects().subscribe({
  next: (response) => { /* check response.success first */ },
  error: () => this.loadError.set('Unable to load projects. Please try again.'),
});
```

User-facing strings are English sentences ending in a period, e.g. `'Unable to load projects.'`.

## Styling

- The design system is **plain SCSS + CSS custom properties** from `src/styles/_tokens.scss`:
  `--color-navy`, `--color-blue`, `--color-blue-hover`, `--color-white`, `--color-muted`,
  `--surface-page`, `--border-navy`, `--radius-lg`, `--radius-md`, `--shadow-none`.
  **Never hardcode a hex colour or a radius** — add a token if one is missing.
- Components use semantic class names (`.project-card`, `.auth-field`) in their own `.scss`.
- Angular Material is themed in `styles.scss` (`mat.theme`, azure palette) but is only used on
  the login page. Don't introduce new Material components without asking.
- Tailwind 4 is installed via `@tailwindcss/postcss` but the codebase does **not** use utility
  classes. Don't start adding them without asking.
- Fonts: Inter, falling back to Segoe UI / Roboto.

## Gotchas

- `environment.local.ts` is gitignored. Services import it directly, so if you add an endpoint,
  add it to **both** `environment.local.ts` and `environment.example.ts`. `npm test` runs
  `scripts/ensure-local-env.mjs` first, which seeds the file from the example when it is missing,
  so a fresh clone can run the suite.
- `core/interceptors/auth.interceptor.ts` exists but is empty and is not registered in
  `app.config.ts`. Auth relies on cookies, not an `Authorization` header.
- Roles come from `authService.session()?.role`; `'PROJECT_MANAGER'` is the one that can create
  projects. Always guard write actions in the UI with a `computed()` role check.
- `features/projects/pages/create-project/create-project.ts` and its template are empty
  placeholders that nothing routes to.

## Testing

- **Unit and component tests** live beside the file they cover as `<name>.spec.ts`, run on Vitest
  through `@angular/build:unit-test` (jsdom), and use `TestBed` with
  `provideZonelessChangeDetection()`.
- **Shared fixtures** are in `src/testing/`, imported as `@testing`: `ok()` / `okEmpty()` /
  `failure()` build the API envelope, `makeProject()`, `makeSession()`, `makeNotification()`,
  `makeInvitation()`, `makeInvitableUser()` build the response shapes, and `makeFile()` /
  `fileSelectEvent()` drive the image picker. Pass overrides, never rebuild a whole object.
- **Services** are tested with `provideHttpClientTesting`: assert the URL, the method,
  `withCredentials: true`, and the body — then `httpTesting.verify()` in `afterEach`.
- **Components** get hand-written service doubles (`vi.fn()` returning `of(...)` or
  `throwError(...)`), never a real HTTP call. Cover all three paths every time: success,
  `success: false`, and a transport error.
- TypeScript does not narrow a variable assigned inside a `subscribe` callback, so declare it
  `let error!: Error;` rather than seeding it with `null`.
- Coverage thresholds are enforced in `angular.json` (statements 93, branches 87, functions 97,
  lines 94). Raise them as coverage grows; don't lower them.
- Press the real control rather than calling the handler when the point of the test is that the
  template is wired up: each component spec ends with a `the template is wired to the component`
  block that clicks buttons and dispatches `input` / `change` events.
- **End-to-end tests** are in `e2e/`, run on Playwright against the real app, and answer every
  `/api/**` call from `e2e/support/api.ts` — so they need no backend. Give `mockApi(page, …)` the
  starting state, then read the state object back to assert what the app sent.

## Working agreements

- Keep diffs minimal and in the existing style; don't reformat untouched code.
- Prettier settings are fixed: 100 columns, single quotes, Angular parser for HTML.
- Don't commit or push unless asked.
