// Gắn route /m/:slug và API quản trị. Không đụng các route cửa hàng đang có.
import QRCode from 'qrcode';
import { persistEdits } from './durable.js';
import { errorPage } from './pages.js';
import { renderShareCard } from './landing-share.js';
import {
  createLanding,
  ensureFlagships,
  landingAdminView,
  landingLink,
  landingShareModel,
  publishLanding,
  readBundle,
  removeLanding,
  renderLanding,
  rewriteLanding,
  saveFlagships,
  setCopyVoice,
  setLandingEnabled,
  setShareMode,
  updateLanding,
  clearVoice,
  saveFills,
  saveVoice,
  voiceEditor,
} from './landing.js';

export function mountLanding(app, { html, isAdmin, requireAdmin, wrap }) {
  app.get('/m/:slug/share.jpg', wrap(async (req, res) => {
    const model = landingShareModel(req.params.slug, { owner: isAdmin(req) });
    if (!model) {
      res.status(404).end();
      return;
    }
    const jpeg = await renderShareCard(model);
    if (!jpeg) {
      res.status(404).end();
      return;
    }
    res.set('Cache-Control', 'public, max-age=86400');
    res.type('image/jpeg').send(jpeg);
  }));

  app.get('/m/:slug', (req, res) => {
    const owner = isAdmin(req);
    const preview = owner && String(req.query.xem || '') === 'v2';
    const rendered = renderLanding(req.params.slug, { owner, preview });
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

  app.post('/api/admin/landings/voice', requireAdmin, wrap((req, res) => {
    setCopyVoice(String(req.body?.voice || ''));
    res.json(landingAdminView());
  }));

  app.post('/api/admin/landings/share-mode', requireAdmin, wrap((req, res) => {
    setShareMode(String(req.body?.mode || ''));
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

  app.get('/api/admin/landings/:id/voice', requireAdmin, wrap((req, res) => {
    res.json(voiceEditor(req.params.id));
  }));

  app.post('/api/admin/landings/:id/fills', requireAdmin, wrap((req, res) => {
    res.json(saveFills(req.params.id, req.body || {}));
  }));

  app.post('/api/admin/landings/:id/voice', requireAdmin, wrap((req, res) => {
    res.json({ saved: saveVoice(req.params.id, req.body || {}) });
  }));

  app.delete('/api/admin/landings/:id/voice', requireAdmin, wrap((req, res) => {
    res.json(clearVoice(req.params.id));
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

  app.get('/api/admin/landings/:id/qr.png', requireAdmin, wrap(async (req, res) => {
    const page = readBundle().pages.find((item) => item.id === req.params.id && item.status === 'published');
    if (!page) {
      res.status(404).end();
      return;
    }
    const png = await QRCode.toBuffer(landingLink(page, 'qr'), { width: 480, margin: 1, errorCorrectionLevel: 'M' });
    res.set('Cache-Control', 'private, max-age=300');
    res.type('image/png').send(png);
  }));

  app.delete('/api/admin/landings/:id', requireAdmin, wrap(async (req, res) => {
    const removed = removeLanding(req.params.id);
    res.json({ ...removed, ...(await persistEdits()) });
  }));
}
