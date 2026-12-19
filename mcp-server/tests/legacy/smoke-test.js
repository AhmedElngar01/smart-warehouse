import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const token = process.env.MCP_TEST_TOKEN;

if (!token) {
  throw new Error('Test token required');
}

const client = new Client({
  name: 'stockly-test-client',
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

  console.log('PASS: MCP connection established');

  const { tools } = await client.listTools();

  console.log('Discovered tools:', tools.length);

  for (const tool of tools) {
    console.log('-', tool.name);
  }

  if (tools.length !== 5) {
    throw new Error('Expected five tools');
  }

  const result = await client.callTool({
    name: 'list_warehouses',
    arguments: {}
  });

  console.log('Warehouse result:');
  console.log(JSON.stringify(result, null, 2));

  if (result.isError) {
    throw new Error('Warehouse tool failed');
  }

  const products = await client.callTool({
    name: 'search_products',
    arguments: { query: '' }
  });

  console.log('Product result:');
  console.log(JSON.stringify(products, null, 2));

  if (products.isError) {
    throw new Error('Product tool failed');
  }

  console.log('PASS: Runtime discovery and read tools');

} finally {
  await client.close();
}
