import { mockFeeds } from "./fixtures.mjs";

const [client, scenario = "nominal"] = process.argv.slice(2);
if (!Object.hasOwn(mockFeeds, client) || !Object.hasOwn(mockFeeds[client], scenario)) {
  console.error("Usage: node --import tsx examples/client-sandbox/export-feeds.mjs <automaker|supplier|retailer|shop> [scenario]");
  process.exitCode = 2;
} else {
  console.log(JSON.stringify({ version: 1, client, data: mockFeeds[client][scenario] }, null, 2));
}
