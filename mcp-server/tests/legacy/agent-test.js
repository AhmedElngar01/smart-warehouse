import assert from "node:assert/strict";
import { runAgent } from "../../src/agent/core.js";

const result = await runAgent({
  token: process.env.MCP_TEST_TOKEN,
  apiKey: process.env.GEMINI_API_KEY,
  message: [
    "Find the MCP Test Warehouse by name first.",
    "Then use its returned ID to check the stock.",
    "How many Wireless Keyboard units are available?",
    "Report the exact quantity."
  ].join(" ")
});

console.log("\n=== DISCOVERED TOOLS ===");
console.log(result.discoveredTools);

console.log("\n=== EXECUTION TRACE ===");
console.log(JSON.stringify(result.trace, null, 2));

console.log("\n=== AI ANSWER ===");
console.log(result.answer);

assert.equal(result.discoveredTools.length, 5);

const warehouseIndex = result.trace.findIndex(
  t => t.tool === "list_warehouses" && t.success
);

const stockIndex = result.trace.findIndex(
  t => t.tool === "check_stock" &&
       t.success &&
       t.arguments.warehouseId === 4
);

assert.ok(warehouseIndex >= 0);
assert.ok(stockIndex > warehouseIndex);
assert.match(result.answer, /\b50\b/);

assert.ok(
  result.trace.every(
    t => t.tool !== "record_stock_movement"
  )
);

console.log("\nPASS: Dynamic tool discovery");
console.log("PASS: Chained tool execution");
console.log("PASS: Correct stock quantity");
console.log("PASS: Read-only safety");
console.log("PASS: AI Agent end-to-end test");
