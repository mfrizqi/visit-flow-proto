import express from 'express';
import cors from 'cors';
import { createStore } from './store.js';

export function createApp(store = createStore()) {
  const app = express();

  app.use(cors({ origin: true }));
  app.use(express.json());

  app.use('/api', (req, res, next) => {
    if (
      Object.prototype.hasOwnProperty.call(req.query, 'overrideRole') ||
      Object.prototype.hasOwnProperty.call(req.query, 'bypassAuth')
    ) {
      return res.status(403).json({ message: 'Parameter manipulasi keamanan tidak diizinkan.' });
    }
    next();
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    const session = store.authenticate(email, password);
    if (!session) {
      return res.status(401).json({ message: 'Email atau password tidak valid.' });
    }
    return res.json({
      token: session.token,
      user: {
        id: session.userId,
        name: session.name,
        email: session.email,
        role: session.role
      }
    });
  });

  app.use('/api', (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = store.getSession(token);
    if (!session) {
      return res.status(401).json({ message: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' });
    }
    req.session = session;
    next();
  });

  app.get('/api/sales', (req, res) => {
    if (req.session.role !== 'supervisor') {
      return res.status(403).json({ message: 'Hanya supervisor yang dapat melihat daftar seluruh sales.' });
    }
    return res.json({ data: store.listSales() });
  });

  app.get('/api/entities', (req, res) => {
    const result = store.listEntities({
      segment: req.query.segment,
      search: req.query.search
    });
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }
    return res.json({ data: result.data, source: result.source });
  });

  app.get('/api/activities', (req, res) => {
    const result = store.listActivities(req.session, req.query);
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }
    return res.json({ data: result.data, summary: result.summary });
  });

  app.post('/api/activities', (req, res) => {
    const result = store.createActivity(req.session, req.body);
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }
    return res.status(201).json({ data: result.data });
  });

  app.patch('/api/activities/:id', (req, res) => {
    const result = store.updateActivityStatus(req.session, req.params.id, req.body);
    if (result.error) {
      return res.status(result.statusCode || 400).json({ message: result.error });
    }
    return res.json({ data: result.data });
  });

  return app;
}

const isMain = process.argv[1] && process.argv[1].endsWith('index.js');
if (isMain) {
  const port = Number(process.env.PORT || 4000);
  const app = createApp();
  app.listen(port, () => {
    console.log(`Visit Flow API listening on http://localhost:${port}`);
  });
}
