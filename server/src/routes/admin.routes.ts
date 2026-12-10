import { Router } from 'express';
import { authenticate, requireRole } from '../middlewares/auth';
import { dashboard, dashboardQuery } from '../services/dashboard.service';

export const adminRoutes = Router();
adminRoutes.use(authenticate, requireRole('ADMIN'));
adminRoutes.get('/dashboard', async (req, res) => {
  res.json({ data: await dashboard(dashboardQuery.parse(req.query)) });
});
