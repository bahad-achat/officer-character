# Officer Character

## Acknowledgements

- Culmus (DavidCLM font in resources/fonts): GPLv2, see https://culmus.sourceforge.io.
- David Libre (DavidLibre font in resources/fonts): SIL Open Font License, Version 1.1, see https://github.com/meirsadan/david-libre.

## The old site

`public/old` is a frozen build of commit `c553d0e`, for people who prefer the previous design. It reads the same documents from the browser's storage. These are its only changes: it uses `HashRouter` with the base `/old/`, has no service worker of its own, keeps images that were imported from Word, uses the smaller guide image, and has a button that returns to the new site.

The new site leads to it from three places: the link at the bottom of the documents and settings pages, a notice that is shown once to whoever has saved work from before (`RenewalNotice`), and, when the new site fails, the screen of `ErrorBoundary` and the offer that `index.html` shows when the site doesn't come up. The choice is kept in the storage as `Site Version`, and `index.html` sends whoever chose the old site straight to it.

## Safety copies

Everything that a browser has saved is copied to its IndexedDB (`safety-copies`) before the site changes it: once when the renewed site first opens there, and once on each of the last seven days that it changed. What a person had in Google before this site first changed it is kept there too. The settings page shows the copies, and brings back from them only what is missing. A copy is never changed after it was made, and the two from the renewal are emptied after three months.

## Checks

`bun run lint`, `bun run test` and `bun run build` run on every pull request. The tests are next to the code that they check, in `*.test.ts` files. The rules of syncing with Google are all in `src/sync/plan.ts`, which touches neither the browser nor the network, so every case has a test.
