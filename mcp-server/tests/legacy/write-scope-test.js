import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const client = new Client({
  name: "stockly-write-scope-test",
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

  const ids = JSON.parse(
    warehouses.content[0].text
  ).map(w => w.id);

  assert.ok(ids.includes(1));
  assert.ok(!ids.includes(4));

  console.log("PASS: Atlas tenant verified");
  console.log("PASS: Read access preserved");

  const result = await client.callTool({
    name: "record_stock_movement",
    arguments: {
      warehouseId: 4,
      productId: 4,
      type: "IN",
      quantity: 1,
      confirmed: true,
      note: "Write scope rejection test"
    }
  });

  assert.equal(result.isError, true);
  assert.match(
    result.content[0].text,
    /denied/i
  );

  console.log(result.content[0].text);
  console.log("PASS: Atlas MCP write access denied");
  console.log("PASS: Write scope security");

} finally {
  await client.close();
}
