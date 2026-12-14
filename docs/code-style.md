# Code style

Write code for the next human reader first. Prefer a few plain lines over a clever one, and stop when the code is clear. Do not add layers, options or abstractions that no current caller needs.

Run `bun run format` before committing, and `bun run check` to type check, lint and check formatting.

## Layout

- Put a blank line after the imports and between top-level declarations. Short related constants can sit together.
- Group imports: packages, then `@/` imports, then relative imports, with a blank line between groups.
- Inside a function, separate the steps (check input, do the work, build the result) with blank lines.
- Use braces and early returns rather than long `&&`/`||` chains or nested ternaries. Move a long condition into a named function or variable.
- Keep functions small enough to read in one screen. Split a long component into named subcomponents in the same file before creating new files.

## Names and files

- Name things after what they do in the domain, using [glossary](../GLOSSARY.md) terms: `readPublishedFaqs`, `ownerContacts`, `ImageSelect`.
- Component files are PascalCase and export a named component. Other files are kebab-case. Keep tool-defined names such as `page.tsx`, `route.ts` and shadcn files as they are.
- Use named exports. Next.js route files are the only default exports.
- Use `@/` for imports across folders and `./` within one feature.

## Where code goes

- Routes in `src/app` stay thin: read data, check access, render a feature component.
- Code for one kind of content lives in its `src/features/<name>/` folder. Move code to `src/lib` or `src/components` only when two or more features use it.
- Check the owner beside the data access, never only in a layout or the proxy.

## Validation

- Describe content with a Zod schema in `contract.ts` and infer the type from it. Build the contract with `schemaContract()`.
- Data from another service is the exception: validate it with a plain Zod schema where it enters, as `concerts/feed.ts` does for Bookie's feed, and mirror that service's published schema.
- Give user-facing fields a Swedish error message where the default would be unclear.
- Handle older stored shapes with an explicit `.transform` and a comment that says which data still has that shape.

## UI

- Admin screens use shadcn components from `src/components/ui` and Tailwind classes. Do not add admin CSS files.
- Build editors on `PublicationForm`. Use `EditDialogCard` for fields edited together, `ImageSelect` for library images and `SwitchField` for switches.
- The public site keeps its stylesheets in `src/app/styles/` and follows [the design notes](design.md).
- Every control needs a visible label or an accessible name. Use semantic elements and keep keyboard focus visible.

## Comments

- Comment the why, not the what: a constraint, a non-obvious decision, a legacy shape. A short JSDoc on exported functions helps when the name alone does not say enough.
- Delete comments that restate the code.

## Tests

- `tests/unit`: pure rules and component rendering with `bun test`, no database.
- `tests/integration`: real PostgreSQL through the disposable database, run by `test:server`.
- `tests/e2e`: Playwright journeys. Prefer roles and labels over CSS selectors.
- Name a test after the behavior it checks. When you add a test file, make sure `test:unit` or `scripts/test-server.ts` runs it.
