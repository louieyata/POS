'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { MongoClient } = require('mongodb');
const { reportSaleMissingCost } = require('../src/helpers/reportable-sales');

test('sales summary reconciles returns and distinguishes missing costs from losses', async (t) => {
  const systemBinary = process.env.MONGOMS_SYSTEM_BINARY;
  const mongo = await MongoMemoryServer.create({ binary: { systemBinary } });
  const client = new MongoClient(mongo.getUri('profit'));
  t.after(async () => {
    await client.close();
    await mongo.stop();
  });
  await client.connect();
  const BaseModel = require('../src/models/base.model');
  BaseModel.mongoClient = client;
  const { getSalesSummaryReportsData } = require('../src/services/sale.service');
  const sales = client.db('profit').collection('sales');
  const SaleModel = { aggregate: (pipeline) => sales.aggregate(pipeline).toArray() };
  const summary = (match) => getSalesSummaryReportsData({ match }, { SaleModel });

  await sales.insertMany([
    {
      _id: 'loss',
      sale_process: 'PartialReturn',
      dine_type: 'Takeaway',
      sales_total: 1000,
      items_total: 700,
      items_return_total: 300,
      total_companyprice: 800,
      items: [{ item_quantity: 1, company_price_total: 800 }],
    },
    {
      _id: 'mixed',
      dine_type: 'Dine In',
      sales_total: 500,
      total_companyprice: 200,
      items: [{ quantity: 1, company_price_total: 200 }, { item_quantity: 1 }],
    },
    {
      _id: 'returned',
      sale_process: 'FullReturn',
      dine_type: 'Takeaway',
      sales_total: 200,
      items_total: 0,
      total_companyprice: 0,
      items: [],
    },
    {
      _id: 'legacy',
      dine_type: 'Takeaway',
      total: 100,
      sales_total_company_price: [40],
    },
  ]);

  const loss = await summary({ _id: 'loss' });
  assert.equal(loss.gross_profit, -100);
  assert.equal(loss.cost_reliable, true);
  assert.equal(loss.refunds, 300);

  const all = await summary({});
  assert.equal(all.sales_include_tax, 1300);
  assert.deepEqual(all.order_type_summary, [
    { dine_type: 'Takeaway', total_sales: 800, sale_count: 3 },
    { dine_type: 'Dine In', total_sales: 500, sale_count: 1 },
  ]);
  assert.equal(all.gross_profit, null);
  assert.equal(all.cost_missing_sales, 1);
  const issues = await sales.find({ $expr: reportSaleMissingCost() }).toArray();
  assert.deepEqual(issues.map((sale) => sale._id), ['mixed']);
});
