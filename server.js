import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

const { MONGO_URI, JWT_SECRET, SONJOY_PASSWORD, ASHRAFUL_PASSWORD, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET || !SONJOY_PASSWORD || !ASHRAFUL_PASSWORD) throw new Error('Missing .env values');
const users = { Sonjoy: SONJOY_PASSWORD, Ashraful: ASHRAFUL_PASSWORD };
const num = { type: Number, default: 0, min: 0 };
const Entry = mongoose.model('Entry', new mongoose.Schema({
  type: { type: String, required: true, enum: ['stock','sale','pay','ads','other','courier','pbuy','dep','got','fund','back','send','open'] },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  amount: { ...num, required: true }, cost: num, pack: num, trans: num, ship: num,
  who: String, factory: String, cust: String, prod: String, note: String, addedBy: String
}, { timestamps: true }));

const app = express();
app.use(express.json());
const wrap = fn => (req, res) => fn(req, res).catch(e => res.status(400).json({ error: e.message }));
let fails = 0;
setInterval(() => (fails = 0), 15 * 60 * 1000);
app.post('/api/login', (req, res) => {
  const { name, password } = req.body;
  if (fails >= 10) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
  if (!Object.hasOwn(users, name) || users[name] !== password) { fails++; return res.status(401).json({ error: 'Wrong password' }); }
  res.json({ token: jwt.sign({ name }, JWT_SECRET, { expiresIn: '30d' }) });
});
app.use('/api', (req, res, next) => {
  try { req.user = jwt.verify((req.headers.authorization || '').slice(7), JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Please log in' }); }
});
app.get('/api/entries', wrap(async (req, res) => res.json(await Entry.find().sort({ date: -1, createdAt: -1 }))));
app.post('/api/entries', wrap(async (req, res) => res.json(await Entry.create({ ...req.body, addedBy: req.user.name }))));
app.delete('/api/entries/:id', wrap(async (req, res) => res.json(await Entry.findByIdAndDelete(req.params.id))));
app.delete('/api/entries', wrap(async (req, res) => res.json(await Entry.deleteMany({}))));
app.use(express.static('dist'));
await mongoose.connect(MONGO_URI);
app.listen(PORT, () => console.log('Running on ' + PORT));
