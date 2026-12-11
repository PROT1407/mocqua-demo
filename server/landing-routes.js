// Gắn route /m/:slug và API quản trị. Không đụng các route cửa hàng đang có.
import { persistEdits } from './durable.js';
import { errorPage } from './pages.js';
import {
  createLanding,
  ensureFlagships,
  landingAdminView,
  publishLanding,
  removeLanding,
  renderLanding,
  rewriteLanding,
  saveFlagships,
  setLandingEnabled,
  updateLanding,
} from './landing.js';

export function mountLanding(app, { html, isAdmin, requireAdmin, wrap }) {
  app.get('/m/:slug', (req, res) => {
    const rendered = renderLanding(req.params.slug, { owner: isAdmin(req) });
    if (!rendered) {
      html(res, 404, errorPage('Không thấy trang này.'));
      return;
    }
    html(res, 200, rendered.html);
  });

  app.get('/api/admin/landings', requireAdmin, (_req, res) => {
    ensureFlagships();
    res.json(landingAdminView());
  });

  app.post('/api/admin/landings/enabled', requireAdmin, wrap((req, res) => {
    ensureFlagships();
    setLandingEnabled(req.body?.enabled === true);
    res.json(landingAdminView());
  }));

  app.post('/api/admin/landings/flagships', requireAdmin, wrap((req, res) => {
    ensureFlagships();
    saveFlagships(req.body?.flagships);
    res.json(landingAdminView());
  }));

  app.post('/api/admin/landings', requireAdmin, wrap(async (req, res) => {
    ensureFlagships();
    const created = await createLanding({
      productId: req.body?.productId,
      sku: req.body?.sku,
      tone: req.body?.tone,
    });
    res.status(201).json(created);
  }));

  app.post('/api/admin/landings/:id', requireAdmin, wrap((req, res) => {
    res.json({ page: updateLanding(req.params.id, req.body || {}) });
  }));

  app.post('/api/admin/landings/:id/copy', requireAdmin, wrap(async (req, res) => {
    res.json(await rewriteLanding(req.params.id));
  }));

  app.post('/api/admin/landings/:id/publish', requireAdmin, wrap((req, res) => {
    res.json({ page: publishLanding(req.params.id, req.body?.published !== false) });
  }));

  app.delete('/api/admin/landings/:id', requireAdmin, wrap(async (req, res) => {
    const removed = removeLanding(req.params.id);
    res.json({ ...removed, ...(await persistEdits()) });
  }));
}
