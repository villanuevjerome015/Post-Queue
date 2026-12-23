import { handle } from '../lib/app.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const r = await handle({ method: req.method, action: req.query.action, headers: req.headers, body: req.body });
    if (r.cookie) res.setHeader('Set-Cookie', r.cookie);
    res.status(r.status).json(r.json);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error. Try again.' });
  }
}
