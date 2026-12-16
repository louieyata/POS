const { ObjectId } = require('mongodb');
const { seedStarterUnits } = require('../../../src/helpers/starter-units');
const backfill = require('../../../src/db/migrations/starter-units');

function database(branches, rows = []) {
  const units = {
    find: ({ branch_id, license }) => ({
      toArray: async () =>
        rows.filter((row) => branch_id.equals(row.branch_id) && license.equals(row.license)),
    }),
    updateOne: jest.fn(async ({ _id }, { $setOnInsert }, { upsert }) => {
      if (upsert && !rows.some((row) => _id.equals(row._id))) rows.push({ _id, ...$setOnInsert });
    }),
  };
  return {
    db: { collection: (name) => (name === 'branches' ? { find: () => branches } : units) },
    rows,
    units,
  };
}

test('backfill preserves custom rows and existing references, and can run twice', async () => {
  const license = new ObjectId();
  const main = { _id: new ObjectId(), license, branch_name: 'Main' };
  const outlet = { _id: new ObjectId(), license, branch_name: 'Outlet' };
  const custom = { _id: new ObjectId(), branch_id: main._id, license, name: 'Kilo', value: 'KG' };
  const qty = {
    _id: new ObjectId(),
    branch_id: main._id,
    license,
    name: 'Count',
    unit_value: 'qty',
  };
  const { db, rows, units } = database([main, outlet], [custom, qty]);

  await backfill(db);
  await backfill(db);

  expect(rows).toHaveLength(38);
  expect(units.updateOne).toHaveBeenCalledTimes(36);
  expect(rows[0]).toBe(custom);
  expect(rows[1]).toBe(qty);
  expect(await seedStarterUnits(units, { branch_id: main._id, license })).toEqual(qty._id);
  expect(rows.find((row) => outlet._id.equals(row.branch_id) && row.value === 'kg')).toMatchObject({
    license,
    name: 'Kilogram',
    updated_date: expect.any(Date),
  });
});

test('separate databases seed matching sync identifiers, even on concurrent retries', async () => {
  const branch = { _id: new ObjectId(), license: new ObjectId(), branch_name: 'Main' };
  const cloud = database([branch]);
  const till = database([branch]);
  await Promise.all([backfill(cloud.db), backfill(till.db), backfill(till.db)]);
  expect(till.rows.map((row) => row._id)).toEqual(cloud.rows.map((row) => row._id));
  expect(till.rows).toHaveLength(19);
});
