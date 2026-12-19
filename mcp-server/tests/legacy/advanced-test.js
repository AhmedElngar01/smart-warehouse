import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const token = process.env.MCP_TEST_TOKEN;

if (!token) throw new Error('Missing test token');

const client = new Client({
  name: 'stockly-advanced-test',
  version: '1.0.0'
});

const transport = new StreamableHTTPClientTransport(
  new URL('http://127.0.0.1:3100/mcp'),
  {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  }
);

async function test(name, args, expectedError = false) {
  const result = await client.callTool({
    name,
    arguments: args
  });

  console.log('\nTOOL:', name);
  console.log(JSON.stringify(result, null, 2));

  if (Boolean(result.isError) !== expectedError) {
    throw new Error(`FAIL: ${name}`);
  }

  console.log(`PASS: ${name}`);
  return result;
}

try {
  await client.connect(transport);

  await test('check_stock', {
    warehouseId: 1
  });

  await test('check_stock', {
    warehouseId: 1,
    lowStockOnly: true
  });

  await test('get_warehouse_summary', {
    warehouseId: 1
  });

  await test('check_stock', {
    warehouseId: 2147483647
  }, true);

  await test('record_stock_movement', {
    warehouseId: 1,
    productId: 1,
    type: 'IN',
    quantity: 1,
    confirmed: false
  }, true);

  console.log('\nPASS: All advanced tests');

} finally {
  await client.close();
}
