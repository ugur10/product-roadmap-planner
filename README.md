# Product Roadmap Planner

Which quarter has room for one more feature? Drag a card to see the hours left before you drop it.

**[Open the planner →](https://ugur10.github.io/product-roadmap-planner/)** · [Offline ZIP](https://github.com/ugur10/product-roadmap-planner/releases/download/offline-2.3.0/Product-Roadmap-Planner.zip) · [Workload](docs/workload.png) · [Mobile](docs/mobile.png)

[![Dragging Export captions over a full quarter, dropping it where 20 hours will remain, then undoing the move](docs/demo.gif)](https://ugur10.github.io/product-roadmap-planner/)

Focus a card and press **Shift + ←** or **Shift + →** to move it. Score features in **Priorities** and compare the plan with a saved baseline.

Plans stay in this browser. Use **File → Download backup** to move one between devices.

<details>
<summary>Run locally</summary>

Use Node.js 22.14+ and Go. Run `npm ci`, then `npm run dev`. Open [localhost](http://127.0.0.1:8080).

Check with `npm run check` and `npm run test:run`. Run `npm run build` to create the standalone HTML file.

For offline use, extract the ZIP and open the HTML file. The hosted and offline editions store data separately.

</details>
