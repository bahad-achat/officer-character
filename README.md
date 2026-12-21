# Officer Character

## Acknowledgements

- Culmus (DavidCLM font in resources/fonts): GPLv2, see https://culmus.sourceforge.io.
- David Libre (DavidLibre font in resources/fonts): SIL Open Font License, Version 1.1, see https://github.com/meirsadan/david-libre.

## The old site

`public/old` is a frozen build of commit `c553d0e`, for people who prefer the previous design. It reads the same documents from the browser's storage. These are its only changes: it uses `HashRouter` with the base `/old/`, has no service worker of its own, keeps images that were imported from Word, uses the smaller guide image, and has a button that returns to the new site.

## Checks

`bun run lint`, `bun run test` and `bun run build` run on every pull request. The tests are next to the code that they check, in `*.test.ts` files. The rules of syncing with Google are all in `src/sync/plan.ts`, which touches neither the browser nor the network, so every case has a test.
