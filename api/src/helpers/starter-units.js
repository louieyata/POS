const { createHash } = require('node:crypto');
const { ObjectId } = require('mongodb');

const STARTER_UNITS = [
  ['qty', 'Quantity'],
  ['pcs', 'Pieces'],
  ['pair', 'Pair'],
  ['set', 'Set'],
  ['doz', 'Dozen'],
  ['box', 'Box'],
  ['pack', 'Pack'],
  ['ream', 'Ream'],
  ['btl', 'Bottle'],
  ['can', 'Can'],
  ['bag', 'Bag'],
  ['roll', 'Roll'],
  ['case', 'Case'],
  ['g', 'Gram'],
  ['kg', 'Kilogram'],
  ['ml', 'Milliliter'],
  ['l', 'Liter'],
  ['m', 'Meter'],
  ['cm', 'Centimeter'],
];

async function seedStarterUnits(collection, metadata) {
  const { branch_id, license } = metadata;
  const existing = await collection
    .find({ branch_id, license }, { projection: { value: 1, unit_value: 1 } })
    .toArray();
  const ids = new Map(
    existing.map((unit) => [
      String(unit.value ?? unit.unit_value ?? '')
        .trim()
        .toLowerCase(),
      unit._id,
    ])
  );

  for (const [value, name] of STARTER_UNITS) {
    if (ids.has(value)) continue;
    // Independent upgrades of the same branch produce the same IDs for sync.
    const hash = createHash('sha256').update(
      `posnic:starter-unit:${license}:${branch_id}:${value}`
    );
    const _id = new ObjectId(hash.digest('hex').slice(0, 24));
    await collection.updateOne(
      { _id },
      { $setOnInsert: { ...metadata, name, value } },
      { upsert: true }
    );
    ids.set(value, _id);
  }
  return ids.get('qty');
}

module.exports = { seedStarterUnits };
