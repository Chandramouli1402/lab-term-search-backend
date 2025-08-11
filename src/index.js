// backend/src/index.js
require('dotenv').config();
const FRONTEND_URL = process.env.FRONTEND_URL || '*';
app.use(cors({ origin: FRONTEND_URL }));
const express = require('express');
const fs = require('fs');
const path = require('path');
const Fuse = require('fuse.js');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');

const app = express();
app.use(helmet()); // security headers
app.use(cors({ origin: "http://localhost:5173" }));

app.use(express.json());

const PORT = process.env.PORT || 4000;
const DATA_FILE = path.join(__dirname, '..', 'data', 'loinc.json');

// Load dataset
let items = [];
try {
  items = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  console.log('✅ Loaded', items.length, 'records');
} catch (err) {
  console.error('❌ Failed to load data file:', err);
  process.exit(1);
}

// Fuse.js configuration
const fuseOptions = {
  keys: [
    { name: 'component', weight: 0.5 },
    { name: 'related_names', weight: 0.3 },
    { name: 'shortname', weight: 0.1 },
    { name: 'long_common_name', weight: 0.1 }
  ],
  includeScore: true,
  includeMatches: true,
  threshold: 0.45, // lower = stricter matches
  ignoreLocation: true
};

const fuse = new Fuse(items, fuseOptions);

// Rate limiter
const limiter = rateLimit({
  windowMs: 30 * 1000, // 30 seconds
  max: 30
});
app.use(limiter);

// Optional API key check
const API_KEY = process.env.API_KEY || '';
function requireApiKey(req, res, next) {
  if (!API_KEY) return next(); // skip if no key set
  const key = req.header('x-api-key') || req.query.api_key;
  if (key && key === API_KEY) return next();
  return res.status(401).json({ error: 'Unauthorized - invalid API key' });
}

// Search endpoint
app.get('/search', requireApiKey, (req, res) => {
  const rawQuery = (req.query.query || '').trim();
  const limit = Math.min(parseInt(req.query.limit || '10', 10), 50);
  if (!rawQuery) return res.json({ query: rawQuery, results: [] });

  const fuseResults = fuse.search(rawQuery, { limit });

  const results = fuseResults.map(r => {
    const item = r.item;
    const fuseScore = (typeof r.score === 'number') ? r.score : 1;
    const confidence = Math.max(0, 1 - fuseScore); // invert score
    return {
      loinc: item.loinc_num,
      component: item.component,
      long_common_name: item.long_common_name,
      related_names: item.related_names,
      example_units: item.example_units,
      score: Number(confidence.toFixed(3)),
      matched_keys: r.matches ? [...new Set(r.matches.map(m => m.key))] : []
    };
  });

  res.json({ query: rawQuery, results });
});

// Health check route
app.get('/', (req, res) => {
  res.send('✅ Lab Term Search API running — use /search?query=...');
});

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
