# TheaterMax notes

## Writing style
- Always use the serial (Oxford) comma in lists: "lottery, rush, TKTS, or the box office".
- Say "No tickets" (not "Sold out") when no seller lists tickets; resale can bring seats back.

## Code changes
- Every change comes with tests: add or update tests in `tests/` for the behavior you changed, and run `npm test` before pushing.
- Put logic you want to test in `shared.js` (site) or `scripts/lib/` (updaters), not inline in `app.js` or a script's top level.
- For changes to show pages, also run `npm run test:e2e` (Playwright: opens every show page in a browser; locally `PW_CHANNEL=chrome npm run test:e2e`).
