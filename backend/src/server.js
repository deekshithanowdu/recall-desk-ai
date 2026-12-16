import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import apiRoutes from './routes/api.routes.js';

const app = express();

app.use(
  cors({
    origin: [env.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({
    name: 'RecallDesk AI Backend',
    status: 'running',
    healthEndpoint: '/api/health',
  });
});

app.use('/api', apiRoutes);

app.listen(env.port, () => {
  console.log(`RecallDesk AI backend listening on http://localhost:${env.port}`);
});
