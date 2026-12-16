const { seedStarterUnits } = require('../../helpers/starter-units');

module.exports = async function backfillStarterUnits(db) {
  const branches = db
    .collection('branches')
    .find(
      { license: { $exists: true, $nin: [null, ''] } },
      { projection: { license: 1, branch_name: 1 } }
    );
  const units = db.collection('unit');
  const now = new Date();
  for await (const branch of branches) {
    await seedStarterUnits(units, {
      branch_id: branch._id,
      branch_name: branch.branch_name || '',
      license: branch.license,
      created_date: now,
      updated_date: now,
      created_by: 'system',
      updated_by: 'system',
    });
  }
};
