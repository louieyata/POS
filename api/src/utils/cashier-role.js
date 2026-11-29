const BaseModel = require('../models/base.model');

async function isCashier(user) {
  const type = String(user?.usertype || user?.role || '')
    .trim()
    .toLowerCase();
  if (type === 'cashier' || (type === 'normal' && user.access?.dashboard?.read === false))
    return true;
  if (!user?.role_id || type === 'super_admin' || type === 'admin') return false;
  const db = await BaseModel.getDb();
  const role = await db
    .collection('roles')
    .findOne({ _id: user.role_id }, { projection: { key: 1 } });
  return role?.key === 'cashier';
}

module.exports = { isCashier };
