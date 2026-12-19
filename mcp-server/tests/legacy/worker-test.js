import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const token = process.env.MCP_TEST_TOKEN;
if (!token) throw new Error('Missing token');

const client = new Client({
  name: 'stockly-worker-test',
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

try {
  await client.connect(transport);

  const result = await client.callTool({
    name: 'list_warehouses',
    arguments: {}
  });

  if (result.isError) throw new Error('Warehouse list failed');

  const warehouses = JSON.parse(result.content[0].text);

  console.log('Accessible warehouses:', warehouses);

  if (warehouses.length !== 1 || Number(warehouses[0].id) !== 3) {
    throw new Error('Warehouse isolation failed');
  }

  console.log('PASS: Worker warehouse isolation');

  for (const warehouseId of [1, 2]) {
    const denied = await client.callTool({
      name: 'check_stock',
      arguments: { warehouseId }
    });

    if (!denied.isError ||
        !denied.content[0].text.includes('Warehouse access denied')) {
      throw new Error('Expected warehouse access denial');
    }

    console.log('PASS: Access denied to warehouse', warehouseId);
  }

  console.log('PASS: Worker authorization tests');

} finally {
  await client.close();
}
