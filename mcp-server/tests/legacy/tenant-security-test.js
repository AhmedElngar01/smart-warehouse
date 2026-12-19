import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const client = new Client({
  name: "stockly-tenant-security-test",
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

try {
  await client.connect(transport);

  const warehouses = await client.callTool({
    name: "list_warehouses",
    arguments: {}
  });

  assert.ok(!warehouses.isError);

  assert.deepEqual(
    JSON.parse(warehouses.content[0].text).map(w => w.id),
    [4]
  );

  console.log("PASS: Test tenant verified");

  const tests = [
    { warehouseId: 1, productId: 4 },
    { warehouseId: 4, productId: 1 }
  ];

  for (const test of tests) {
    const result = await client.callTool({
      name: "record_stock_movement",
      arguments: {
        ...test,
        type: "IN",
        quantity: 1,
        note: "Cross-tenant rejection test",
        confirmed: true
      }
    });

    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /not found/i);

    console.log("PASS: Unauthorized write rejected", test);
    console.log(result.content[0].text);
  }

  console.log("PASS: All cross-company write security tests");

} finally {
  await client.close();
}
