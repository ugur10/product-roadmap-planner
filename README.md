# Product Roadmap Planner

What can you ship next quarter? See the hours change as you drag a feature across the board.

**[Open the planner →](https://ugur10.github.io/product-roadmap-planner/)** · [Offline ZIP](https://github.com/ugur10/product-roadmap-planner/releases/download/offline-2.2.0/Product-Roadmap-Planner.zip) · [Workload](docs/workload.png) · [Mobile](docs/mobile.png)

[![Fieldnotes roadmap with a backlog and three quarters of team capacity](docs/roadmap.png)](https://ugur10.github.io/product-roadmap-planner/)

Capture a baseline. Focus a card and press **Shift + ←** or **Shift + →** to move it. Open **Compare** to see what changed. Use **Priorities** for RICE and weighted scores.

Plans stay in this browser. Use **File → Download backup** to move a plan between devices.

<details>
<summary>Run locally</summary>

Use Node.js 22.14+ and Go. Run `npm ci`, then `npm run dev`. Open [localhost](http://127.0.0.1:8080).

Check with `npm run check` and `npm run test:run`. Run `npm run build` to create the standalone HTML file.

For offline use, extract the ZIP and open the HTML file. The hosted and offline editions store data separately.

</details>
