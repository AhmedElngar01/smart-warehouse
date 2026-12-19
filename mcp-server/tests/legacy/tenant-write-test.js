import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const client = new Client({
  name: "stockly-tenant-write-test",
  version: "1.0.0"
});

const transport = new StreamableHTTPClientTransport(
  new URL("http://127.0.0.1:3100/mcp"),
  {
    requestInit: {
      headers: {
        Authorization: `Bearer ${process.env.MCP_TEST_TOKEN}`
      }
    }
  }
);

async function call(name, args, expectError = false) {
  const result = await client.callTool({
    name,
    arguments: args
  });

  assert.equal(
    Boolean(result.isError),
    expectError,
    JSON.stringify(result)
  );

  console.log(`PASS: ${name}`, JSON.stringify(args));
  console.log(result.content[0].text);

  return result.content[0].text;
}

try {
  await client.connect(transport);

  console.log("=== CROSS-COMPANY ISOLATION ===");

  const warehouses = JSON.parse(
    await call("list_warehouses", {})
  );

  assert.deepEqual(warehouses.map(w => w.id), [4]);

  const products = JSON.parse(
    await call("search_products", {})
  );

  assert.deepEqual(products.map(p => p.id), [4]);

  for (const warehouseId of [1, 2, 3]) {
    await call("check_stock", { warehouseId }, true);
    await call("get_warehouse_summary", {
      warehouseId
    }, true);
  }

  console.log("PASS: Cross-company read isolation");

  console.log("=== STOCK BEFORE WRITE ===");

  const before = JSON.parse(
    await call("check_stock", { warehouseId: 4 })
  );

  assert.ok(Array.isArray(before));

  const totalBefore = before.reduce(
    (sum, item) => sum + Number(item.quantity), 0
  );

  assert.equal(totalBefore, 0,
    "Expected empty test warehouse. Write cancelled.");

  console.log("Stock before:", totalBefore);

  console.log("=== CONFIRMED WRITE OPERATION ===");

  await call("record_stock_movement", {
    warehouseId: 4,
    productId: 4,
    type: "IN",
    quantity: 50,
    note: "Controlled MCP write test",
    confirmed: true
  });

  console.log("=== STOCK AFTER WRITE ===");

  const after = JSON.parse(
    await call("check_stock", { warehouseId: 4 })
  );

  const totalAfter = after.reduce(
    (sum, item) => sum + Number(item.quantity), 0
  );

  assert.equal(totalAfter, 50);

  console.log("Stock after:", totalAfter);
  console.log("PASS: Stock increased from 0 to 50");
  console.log("PASS: All tenant and write tests");

} finally {
  await client.close();
}
