const { resolveAccess } = require('./access-resolver');
const { isCashier } = require('./cashier-role');

function unitAccess(user, cashier) {
  const branch = resolveAccess(user).branch;
  const manage = branch?.write === true;
  return { read: manage || cashier, write: manage || cashier };
}

function requireUnitAccess(action) {
  return async (req, res, next) => {
    try {
      const branch = resolveAccess(req.user).branch;
      const allowed =
        action === 'add'
          ? branch?.write === true || (await isCashier(req.user))
          : branch?.[action] === true;
      if (!allowed || !req.tenantContext?.branchId || !req.tenantContext?.licenseId) {
        return res.status(403).json({
          type: 'error',
          message: 'You do not have permission to perform this unit action.',
        });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = { unitAccess, requireUnitAccess };
