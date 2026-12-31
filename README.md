# <img src="docs/mark.svg" width="34" height="34" align="center" alt="">  Product Roadmap Planner

Move features between quarters and see how much time each team has left.

**[Plan a quarter →](https://ugur10.github.io/product-roadmap-planner/)** · [Offline ZIP](https://github.com/ugur10/product-roadmap-planner/releases/download/offline-2.5.0/Product-Roadmap-Planner.zip)

[![Dragging Export captions over a full quarter, dropping it where 20 hours will remain, then undoing the move](docs/demo.gif)](https://ugur10.github.io/product-roadmap-planner/)

<details>
<summary>Usage and local setup</summary>

Use **Review schedule** to trace dependencies and move planned work into a free quarter. Focus a card and press **Shift + ←** or **Shift + →**. Score features in **Priorities** and compare the plan with a saved baseline. Plans stay in this browser. Use **File → Download backup** to move one between devices.

[Workload](docs/workload.png) · [Mobile](docs/mobile.png)

Use Node.js 22.14+ and Go. Run `npm ci`, then `npm run dev`. Open [localhost](http://127.0.0.1:8080).

Check with `npm run check` and `npm run test:run`. Run `npm run build` to create the standalone HTML file.

For offline use, extract the ZIP and open the HTML file. The hosted and offline editions store data separately.

</details>

[MIT License](LICENSE) · [Font notices](src/type.css)
