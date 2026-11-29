const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');
const { protect } = require('../middleware/auth');
const { isCashier } = require('../utils/cashier-role');
const { AppError } = require('../utils/appError');
const {
  validateDashboardFilter,
  handleValidationErrors,
} = require('../middleware/dashboard.validation');

const bindController = (handler) => handler.bind(dashboardController);

router.use(protect);
router.use(async (req, _res, next) => {
  try {
    if (await isCashier(req.user)) {
      return next(new AppError('Dashboard access is required', 403));
    }
    return next();
  } catch (error) {
    return next(error);
  }
});

router.get('/welcome', bindController(dashboardController.getDashboardCurrentWish));
router.get('/getDashboardCurrentWish', bindController(dashboardController.getDashboardCurrentWish));
router.get(
  '/getDashboardPaymentModeData',
  validateDashboardFilter,
  handleValidationErrors,
  bindController(dashboardController.getDashboardPaymentModeData)
);
router.get(
  '/getPendingActivities',
  validateDashboardFilter,
  handleValidationErrors,
  bindController(dashboardController.getPendingActivities)
);
router.get(
  '/getDashboardTopPerformers',
  validateDashboardFilter,
  handleValidationErrors,
  bindController(dashboardController.getDashboardTopPerformers)
);
router.get(
  '/getDashboardBestSellingProducts',
  validateDashboardFilter,
  handleValidationErrors,
  bindController(dashboardController.getDashboardBestSellingProducts)
);
router.get(
  '/getDashboardTotalAmounts',
  validateDashboardFilter,
  handleValidationErrors,
  bindController(dashboardController.getDashboardTotalAmounts)
);
router.get(
  '/getDashboardSalesPurchase',
  validateDashboardFilter,
  handleValidationErrors,
  bindController(dashboardController.getDashboardSalesPurchase)
);
router.get(
  '/getDashboardExpiredProducts',
  validateDashboardFilter,
  handleValidationErrors,
  bindController(dashboardController.getDashboardExpiredProducts)
);
router.get(
  '/getProfitSummary',
  validateDashboardFilter,
  handleValidationErrors,
  bindController(dashboardController.getProfitSummary)
);
router.get(
  '/getOverview',
  validateDashboardFilter,
  handleValidationErrors,
  bindController(dashboardController.getOverview)
);

// Debug endpoint for session filter testing
router.get('/debug-session-filter', bindController(dashboardController.debugSessionFilter));

// Setup checklist: what a new shop has not done yet, from live state.
router.get('/setupChecklist', bindController(dashboardController.getSetupChecklist));

module.exports = router;
