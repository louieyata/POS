'use strict';

jest.mock('../../../src/controllers/dashboard.controller', () => ({
  getDashboardCurrentWish: jest.fn(),
  getSetupChecklist: jest.fn(),
  getDashboardPaymentModeData: jest.fn(),
  getPendingActivities: jest.fn(),
  getDashboardTopPerformers: jest.fn(),
  getDashboardBestSellingProducts: jest.fn(),
  getDashboardTotalAmounts: jest.fn(),
  getDashboardSalesPurchase: jest.fn(),
  getProfitSummary: jest.fn(),
  getOverview: jest.fn(),
  getDashboardExpiredProducts: jest.fn(),
  debugSessionFilter: jest.fn(),
}));

jest.mock('../../../src/middleware/auth', () => ({ protect: jest.fn((req, res, next) => next()) }));
jest.mock('../../../src/models/base.model', () => ({ getDb: jest.fn() }));
jest.mock('../../../src/middleware/dashboard.validation', () => ({
  validateDashboardFilter: [],
  handleValidationErrors: jest.fn((req, res, next) => next()),
}));

const router = require('../../../src/routes/dashboard.routes');
const BaseModel = require('../../../src/models/base.model');

describe('dashboard.routes', () => {
  test.each([
    [{ usertype: 'cashier', access: { dashboard: { read: true } } }, null, 403],
    [
      { usertype: 'normal', role_id: 'role', access: { dashboard: { read: true } } },
      { key: 'cashier' },
      403,
    ],
    [{ usertype: 'normal', access: { dashboard: { read: false } } }, null, 403],
    [{ usertype: 'manager', access: { dashboard: { read: true } } }, null, undefined],
  ])('checks dashboard access for %j', async (user, role, status) => {
    const findOne = jest.fn().mockResolvedValue(role);
    BaseModel.getDb.mockResolvedValue({ collection: () => ({ findOne }) });
    const next = jest.fn();
    await router.stack[1].handle({ user }, {}, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]?.statusCode).toBe(status);
    if (user.role_id)
      expect(findOne).toHaveBeenCalledWith({ _id: user.role_id }, { projection: { key: 1 } });
  });

  test('exposes dashboard endpoints', () => {
    const paths = router.stack
      .filter((layer) => layer.route)
      .map((layer) => `${Object.keys(layer.route.methods)[0]} ${layer.route.path}`);
    expect(paths).toEqual(
      expect.arrayContaining([
        'get /welcome',
        'get /getDashboardCurrentWish',
        'get /getDashboardPaymentModeData',
        'get /getPendingActivities',
        'get /debug-session-filter',
      ])
    );
  });
});
