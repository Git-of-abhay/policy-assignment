import { createApp } from "./app";
const port = Number(process.env.PORT ?? 3000);
const app = createApp();
console.log("Policy desk · http://localhost:" + port);
export default { hostname: "127.0.0.1", port, fetch: app.fetch };
