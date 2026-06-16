import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { authRequired } from './auth.js';
import authRoutes from './routes/auth.js';
import addressRoutes from './routes/addresses.js';
import tripRoutes from './routes/trips.js';
import reportRoutes from './routes/reports.js';
import profileRoutes from './routes/profile.js';
import expenseRoutes from './routes/expenses.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.use('/api/auth', authRoutes);
app.use('/api/addresses', authRequired, addressRoutes);
app.use('/api/trips', authRequired, tripRoutes);
app.use('/api/reports', authRequired, reportRoutes);
app.use('/api/profile', authRequired, profileRoutes);
app.use('/api/expenses', authRequired, expenseRoutes);

// Middleware d'erreur : renvoie un 500 JSON propre (utilisé par les routes async).
app.use((err, _req, res, _next) => {
  console.error(err);
  if (res.headersSent) return;
  res.status(500).json({ error: err.message || 'Erreur interne du serveur' });
});

// Dernier filet : on logue mais on ne laisse JAMAIS le process mourir sur une
// erreur isolée (sinon « socket hang up » côté client).
process.on('unhandledRejection', (e) => console.error('Rejet non géré :', e));
process.on('uncaughtException', (e) => console.error('Exception non gérée :', e));

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`API km-editor démarrée sur http://localhost:${port}`));
