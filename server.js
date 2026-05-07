const express = require('express');
const si = require('systeminformation');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fetchTDRates, getRates, loadCache } = require('./scrapers/td-rates');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const HP_INPUTS_PATH = path.join(DATA_DIR, 'home-purchase.json');

function readHomePurchaseData() {
  const raw = fs.readFileSync(HP_INPUTS_PATH, 'utf8');
  const data = JSON.parse(raw);
  if (data.scenarios && Array.isArray(data.scenarios)) return data;

  return {
    activeScenarioId: 'scenario-1',
    scenarios: [
      {
        id: 'scenario-1',
        name: 'Current Scenario',
        inputs: data,
      },
    ],
  };
}

app.use(express.json());

// Serve home-purchase page at /home-purchase (before static to avoid redirect)
app.get('/home-purchase', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/home-purchase/index.html'));
});

app.use(express.static(path.join(__dirname, 'public')));

// ── System stats ──────────────────────────────────────────────────────────────
app.get('/api/stats', async (req, res) => {
  try {
    const [load, mem, disks, osInfo] = await Promise.all([
      si.currentLoad(),
      si.mem(),
      si.fsSize(),
      si.osInfo(),
    ]);

    const rootDisk = disks.find(d => d.mount === '/') || disks[0];

    res.json({
      cpu: {
        load: Math.round(load.currentLoad),
        cores: os.cpus().length,
        model: os.cpus()[0]?.model || 'Unknown',
      },
      memory: {
        total: mem.total,
        used: mem.active,
        percent: Math.round((mem.active / mem.total) * 100),
      },
      disk: rootDisk ? {
        total: rootDisk.size,
        used: rootDisk.used,
        percent: Math.round(rootDisk.use),
      } : null,
      os: {
        hostname: osInfo.hostname,
        platform: osInfo.platform,
        distro: osInfo.distro,
        release: osInfo.release,
        arch: osInfo.arch,
      },
      uptime: os.uptime(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Projects ──────────────────────────────────────────────────────────────────
app.get('/api/projects', (req, res) => {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'projects.json'), 'utf8');
    res.json(JSON.parse(raw));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/project-status', async (req, res) => {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'projects.json'), 'utf8');
    const projects = JSON.parse(raw);

    const results = await Promise.all(
      projects.map(async (p) => {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 4000);
          const response = await fetch(p.url, {
            signal: controller.signal,
            method: 'HEAD',
          });
          clearTimeout(timeout);
          return { url: p.url, online: response.status < 500 };
        } catch {
          return { url: p.url, online: false };
        }
      })
    );

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Mortgage rates ────────────────────────────────────────────────────────────
app.get('/api/mortgage-rates', (req, res) => {
  res.json(getRates());
});

app.post('/api/mortgage-rates/refresh', async (req, res) => {
  const result = await fetchTDRates();
  res.json(result);
});

// ── Home purchase inputs ──────────────────────────────────────────────────────
app.get('/api/home-purchase/inputs', (req, res) => {
  try {
    res.json(readHomePurchaseData());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/home-purchase/inputs', (req, res) => {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(HP_INPUTS_PATH, JSON.stringify(req.body, null, 2));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Startup ───────────────────────────────────────────────────────────────────
loadCache();
fetchTDRates().catch(() => {});
// Refresh rates every 24 hours
setInterval(() => fetchTDRates().catch(() => {}), 24 * 60 * 60 * 1000);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Dashboard running at http://0.0.0.0:${PORT}`);
});
