# Product Roadmap Planner

Decide what fits next quarter. Schedule features, spot overloaded quarters and compare impact against effort.

**[Open the planner](https://ugur10.github.io/product-roadmap-planner/)** · [Download ZIP](https://github.com/ugur10/product-roadmap-planner/releases/download/offline-1.0.0/Product-Roadmap-Planner.zip) · [Mobile view](docs/mobile.png) · [Checks](https://github.com/ugur10/product-roadmap-planner/actions/workflows/planner.yml)

![A working roadmap showing the backlog, three quarters and a suggested move to stay within capacity](docs/roadmap.png)

## Plan a release

1. Try the Fieldnotes example or choose **Start blank**. Select the plan name to set your quarterly hours.
2. Add a feature with an estimate and an optional due date. Undated work stays in Backlog. Dragging to a quarter sets its final day. Open the feature to set a precise date.
3. Review the capacity bars. When a planned feature can move to a later quarter without overloading it, the planner offers a move you can undo.
4. Use **List** for every date, **Priorities** to compare impact and effort, and **Progress** to review ownership, shipped work and overdue items.

Capacity includes all scheduled estimates, even shipped or filtered work. Hours left are measured against the full quarter. The ranking uses twice the impact rating minus the effort rating, both on a 1–5 scale. Manual priority stays independent.

## Offline edition

Extract the ZIP and open `Product-Roadmap-Planner.html` in a desktop browser. The offline file and hosted app have separate storage. Use a JSON backup to transfer your plan or before moving the file.

## Keep a copy

The planner stores one active plan in this browser. **File → Download backup** saves a JSON copy you can import on another device. Import checks every feature before asking to replace your plan. Export CSV for spreadsheets or print the current view.

There is no account or cloud sync. Clearing site data removes local saves. Anyone with access to this browser profile can read them.

## Development

Use Node.js 22.14+ and npm. Run `npm ci` and `npm run dev` to start locally. Run `npm run check`, `npm run test:run` and `npm run build` to verify the SvelteKit project.

The [workflow](.github/workflows/planner.yml) tests the production build in Chrome at four screen widths before publishing to GitHub Pages. For the same browser checks locally, install Chrome, then run `BASE_PATH=/product-roadmap-planner npm run build && node tests/browser.mjs`.
