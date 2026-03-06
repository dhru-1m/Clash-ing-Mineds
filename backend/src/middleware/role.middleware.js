/**
 * Role-based authorization middleware.
 * Usage: requireRole('owner', 'manager') — allows only those roles through.
 * Must be used AFTER the authenticate middleware so req.user is populated.
 */
export const requireRole = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({ error: 'Access denied — insufficient permissions' });
    }
    next();
};
