jest.mock('../../../src/models/base.model', () => ({ getDb: jest.fn() }));

const BaseModel = require('../../../src/models/base.model');
const { requireUnitAccess } = require('../../../src/utils/unit-access');

const scope = { branchId: 'branch', licenseId: 'license' };

async function check(user, action, allowed, tenantContext = scope) {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  await requireUnitAccess(action)({ user, tenantContext }, res, next);
  if (allowed) expect(next).toHaveBeenCalledWith();
  else {
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  }
}

test('existing role-based cashiers can add units in their authorized branch', async () => {
  const findOne = jest.fn().mockResolvedValue({ key: 'cashier' });
  BaseModel.getDb.mockResolvedValue({ collection: () => ({ findOne }) });
  const cashier = { usertype: 'normal', role_id: 'cashier-role', access: { item: { read: true } } };
  await check(cashier, 'add', true);
  await check(cashier, 'write', false);
  await check(cashier, 'delete', false);
  await check(cashier, 'add', false, {});
});

test('unit editing and deletion use their existing branch permissions', async () => {
  const manager = { access: { branch: { write: true, delete: true } } };
  const restricted = { access: { item: { read: true } } };
  for (const action of ['add', 'write', 'delete']) {
    await check(manager, action, true);
    await check(restricted, action, false);
  }
});
