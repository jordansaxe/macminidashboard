const STATS_INTERVAL = 5000;
const STATUS_INTERVAL = 30000;

function formatBytes(bytes) {
  const gb = bytes / 1024 ** 3;
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(0)} MB`;
}

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function setBarLevel(barEl, valueEl, percent) {
  barEl.style.width = `${percent}%`;
  barEl.classList.remove('warn', 'danger');
  if (percent >= 85) {
    barEl.classList.add('danger');
    valueEl.style.color = 'var(--red)';
  } else if (percent >= 65) {
    barEl.classList.add('warn');
    valueEl.style.color = 'var(--yellow)';
  } else {
    valueEl.style.color = 'var(--text)';
  }
}

async function fetchStats() {
  try {
    const res = await fetch('/api/stats');
    const data = await res.json();

    document.getElementById('hostname').textContent = data.os.hostname;
    document.getElementById('os-badge').textContent =
      `${data.os.distro} ${data.os.release} · ${data.os.arch}`;

    const cpuVal = document.getElementById('cpu-value');
    const cpuBar = document.getElementById('cpu-bar');
    cpuVal.textContent = `${data.cpu.load}%`;
    document.getElementById('cpu-detail').textContent =
      `${data.cpu.cores} cores · ${data.cpu.model.split('@')[0].trim()}`;
    setBarLevel(cpuBar, cpuVal, data.cpu.load);

    const memVal = document.getElementById('mem-value');
    const memBar = document.getElementById('mem-bar');
    memVal.textContent = `${data.memory.percent}%`;
    document.getElementById('mem-detail').textContent =
      `${formatBytes(data.memory.used)} / ${formatBytes(data.memory.total)}`;
    setBarLevel(memBar, memVal, data.memory.percent);

    if (data.disk) {
      const diskVal = document.getElementById('disk-value');
      const diskBar = document.getElementById('disk-bar');
      diskVal.textContent = `${data.disk.percent}%`;
      document.getElementById('disk-detail').textContent =
        `${formatBytes(data.disk.used)} / ${formatBytes(data.disk.total)}`;
      setBarLevel(diskBar, diskVal, data.disk.percent);
    }

    document.getElementById('uptime-value').textContent = formatUptime(data.uptime);
    document.getElementById('uptime-detail').textContent =
      `${data.os.hostname} · macOS`;

    const now = new Date();
    document.getElementById('last-updated').textContent =
      `Updated ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
  } catch (err) {
    console.error('Failed to fetch stats:', err);
  }
}

let projectStatuses = {};

async function fetchProjectStatuses() {
  try {
    const res = await fetch('/api/project-status');
    const statuses = await res.json();
    projectStatuses = Object.fromEntries(statuses.map(s => [s.url, s.online]));
    updateStatusBadges();
  } catch (err) {
    console.error('Failed to fetch project statuses:', err);
  }
}

function updateStatusBadges() {
  document.querySelectorAll('[data-url]').forEach(badge => {
    const url = badge.dataset.url;
    if (url in projectStatuses) {
      const online = projectStatuses[url];
      badge.className = `status-badge ${online ? 'online' : 'offline'}`;
      badge.innerHTML = `<span class="status-dot"></span>${online ? 'Online' : 'Offline'}`;
    }
  });
}

async function fetchProjects() {
  const grid = document.getElementById('projects-grid');
  try {
    const res = await fetch('/api/projects');
    const projects = await res.json();

    document.getElementById('projects-count').textContent =
      `${projects.length} project${projects.length !== 1 ? 's' : ''}`;

    grid.innerHTML = projects.map(p => `
      <a class="project-card" href="${escHtml(p.url)}" target="_blank" rel="noopener">
        <div class="project-card-header">
          <span class="project-name">${escHtml(p.name)}</span>
          <span class="status-badge checking" data-url="${escHtml(p.url)}">
            <span class="status-dot"></span>Checking…
          </span>
        </div>
        ${p.description ? `<p class="project-desc">${escHtml(p.description)}</p>` : ''}
        <div class="project-footer">
          <span class="project-url">${escHtml(p.url)}</span>
          ${p.tags?.length ? `<div class="project-tags">${p.tags.map(t => `<span class="tag">${escHtml(t)}</span>`).join('')}</div>` : ''}
        </div>
      </a>
    `).join('');

    fetchProjectStatuses();
  } catch (err) {
    grid.innerHTML = `<div class="projects-loading" style="color:var(--red)">Failed to load projects</div>`;
  }
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

fetchStats();
fetchProjects();
setInterval(fetchStats, STATS_INTERVAL);
setInterval(fetchProjectStatuses, STATUS_INTERVAL);
