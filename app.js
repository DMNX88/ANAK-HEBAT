(() => {
  'use strict';

  const STORAGE_KEY = 'anak-hebat-pwa:v1';
  const EXPORT_VERSION = 1;
  const DEFAULT_PIN = '1234';

  const $ = (selector, root = document) => root.querySelector(selector);
  const childView = $('#childView');
  const parentView = $('#parentView');
  const parentEntryBtn = $('#parentEntryBtn');
  const childModeBtn = $('#childModeBtn');
  const pinDialog = $('#pinDialog');
  const pinForm = $('#pinForm');
  const pinInput = $('#pinInput');
  const pinError = $('#pinError');
  const confirmDialog = $('#confirmDialog');
  const confirmForm = $('#confirmForm');
  const confirmTitle = $('#confirmTitle');
  const confirmMessage = $('#confirmMessage');
  const toast = $('#toast');

  let mode = 'child';
  let parentUnlocked = false;
  let confirmCallback = null;
  let toastTimer = null;
  let data = loadData();

  const dayFormatter = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });

  const shortDayFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'short' });

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function todayKey() {
    return dateKey(new Date());
  }

  function dateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDays(date, days) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function clampNumber(value, min, max, fallback) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  }

  function defaultData() {
    const now = new Date().toISOString();
    return {
      version: EXPORT_VERSION,
      settings: {
        childName: 'Kiko',
        avatar: '🦁',
        parentPin: DEFAULT_PIN,
        dailyTarget: 4
      },
      missions: [
        { id: uid('mission'), title: 'Sikat gigi pagi', emoji: '🪥', category: 'Self-care', points: 1, active: true, createdAt: now },
        { id: uid('mission'), title: 'Rapikan mainan', emoji: '🧸', category: 'Tanggung jawab', points: 1, active: true, createdAt: now },
        { id: uid('mission'), title: 'Baca buku 10 menit', emoji: '📚', category: 'Belajar', points: 1, active: true, createdAt: now },
        { id: uid('mission'), title: 'Minum air putih', emoji: '💧', category: 'Sehat', points: 1, active: true, createdAt: now },
        { id: uid('mission'), title: 'Bilang terima kasih', emoji: '🙏', category: 'Sosial', points: 1, active: true, createdAt: now },
        { id: uid('mission'), title: 'Lompat 20 kali', emoji: '🦘', category: 'Aktif', points: 1, active: true, createdAt: now }
      ],
      rewards: [
        { id: uid('reward'), title: 'Pilih cerita sebelum tidur', emoji: '🌙', cost: 5, createdAt: now },
        { id: uid('reward'), title: 'Main lego bersama', emoji: '🧱', cost: 15, createdAt: now },
        { id: uid('reward'), title: 'Hari petualang kecil', emoji: '🧭', cost: 30, createdAt: now }
      ],
      completions: {},
      notes: {}
    };
  }

  function normalizeData(raw) {
    const fallback = defaultData();
    const normalized = {
      ...fallback,
      ...raw,
      settings: { ...fallback.settings, ...(raw && raw.settings ? raw.settings : {}) },
      missions: Array.isArray(raw && raw.missions) ? raw.missions : fallback.missions,
      rewards: Array.isArray(raw && raw.rewards) ? raw.rewards : fallback.rewards,
      completions: raw && typeof raw.completions === 'object' && raw.completions ? raw.completions : {},
      notes: raw && typeof raw.notes === 'object' && raw.notes ? raw.notes : {}
    };

    normalized.settings.childName = normalized.settings.childName || fallback.settings.childName;
    normalized.settings.avatar = normalized.settings.avatar || fallback.settings.avatar;
    normalized.settings.parentPin = String(normalized.settings.parentPin || DEFAULT_PIN);
    normalized.settings.dailyTarget = clampNumber(normalized.settings.dailyTarget, 1, 20, 4);

    normalized.missions = normalized.missions.map((mission, index) => ({
      id: String(mission.id || uid('mission')),
      title: String(mission.title || `Misi ${index + 1}`),
      emoji: String(mission.emoji || '⭐').slice(0, 4),
      category: String(mission.category || 'Umum'),
      points: clampNumber(mission.points, 1, 5, 1),
      active: mission.active !== false,
      createdAt: mission.createdAt || new Date().toISOString()
    }));

    normalized.rewards = normalized.rewards.map((reward, index) => ({
      id: String(reward.id || uid('reward')),
      title: String(reward.title || `Reward ${index + 1}`),
      emoji: String(reward.emoji || '🎁').slice(0, 4),
      cost: clampNumber(reward.cost, 1, 999, 5),
      createdAt: reward.createdAt || new Date().toISOString()
    }));

    return normalized;
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultData();
      return normalizeData(JSON.parse(raw));
    } catch (error) {
      console.warn('Gagal membaca data lokal:', error);
      return defaultData();
    }
  }

  function saveData() {
    data.version = EXPORT_VERSION;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function getTodayMap() {
    const key = todayKey();
    if (!data.completions[key]) data.completions[key] = {};
    return data.completions[key];
  }

  function activeMissions() {
    return data.missions.filter((mission) => mission.active);
  }

  function getMission(id) {
    return data.missions.find((mission) => mission.id === id);
  }

  function getMissionPoints(id) {
    const mission = getMission(id);
    return mission ? mission.points : 1;
  }

  function completedMissionIdsForDate(key) {
    const map = data.completions[key] || {};
    return Object.keys(map).filter((id) => map[id]);
  }

  function pointsForDate(key) {
    return completedMissionIdsForDate(key).reduce((sum, id) => sum + getMissionPoints(id), 0);
  }

  function countForDate(key) {
    return completedMissionIdsForDate(key).length;
  }

  function totalStars() {
    return Object.keys(data.completions).reduce((sum, key) => sum + pointsForDate(key), 0);
  }

  function todayStars() {
    return pointsForDate(todayKey());
  }

  function todayCompletedCount() {
    return countForDate(todayKey());
  }

  function dailyTarget() {
    return Math.max(1, data.settings.dailyTarget || 4);
  }

  function calculateStreak() {
    let current = new Date();
    const target = dailyTarget();
    if (countForDate(todayKey()) < target) current = addDays(current, -1);

    let streak = 0;
    for (let i = 0; i < 365; i += 1) {
      const key = dateKey(addDays(current, -i));
      if (countForDate(key) >= target) streak += 1;
      else break;
    }
    return streak;
  }

  function weekStats() {
    const today = new Date();
    const target = dailyTarget();
    return Array.from({ length: 7 }).map((_, index) => {
      const date = addDays(today, index - 6);
      const key = dateKey(date);
      const count = countForDate(key);
      const percent = Math.min(100, Math.round((count / target) * 100));
      return {
        key,
        label: shortDayFormatter.format(date),
        count,
        target,
        percent
      };
    });
  }

  function completionRateLast7Days() {
    const stats = weekStats();
    const totalTarget = stats.reduce((sum, item) => sum + item.target, 0);
    const totalDone = stats.reduce((sum, item) => sum + Math.min(item.count, item.target), 0);
    if (totalTarget === 0) return 0;
    return Math.round((totalDone / totalTarget) * 100);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.remove('hidden');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 2200);
  }

  function burstConfetti() {
    const icons = ['⭐', '✨', '💜', '🎉', '🌟'];
    const count = 18;
    for (let i = 0; i < count; i += 1) {
      const piece = document.createElement('span');
      piece.className = 'confetti';
      piece.textContent = icons[i % icons.length];
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.fontSize = `${18 + Math.random() * 20}px`;
      piece.style.animationDelay = `${Math.random() * 160}ms`;
      document.body.appendChild(piece);
      window.setTimeout(() => piece.remove(), 1200);
    }
  }

  function playCheer() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.38);
      gain.connect(ctx.destination);

      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.connect(gain);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.16);
      });

      window.setTimeout(() => ctx.close(), 700);
    } catch (error) {
      console.warn('Audio tidak tersedia:', error);
    }
  }

  function render() {
    renderChild();
    if (parentUnlocked) renderParent();
  }

  function renderChild() {
    const missions = activeMissions();
    const todayMap = getTodayMap();
    const doneCount = todayCompletedCount();
    const target = dailyTarget();
    const progressPercent = Math.min(100, Math.round((doneCount / target) * 100));
    const rewards = [...data.rewards].sort((a, b) => a.cost - b.cost);
    const stars = totalStars();
    const nextReward = rewards.find((reward) => reward.cost > stars) || rewards[rewards.length - 1];

    childView.innerHTML = `
      <section class="hero">
        <div class="hero-card">
          <p class="kicker">${escapeHtml(dayFormatter.format(new Date()))}</p>
          <h1>Halo, ${escapeHtml(data.settings.childName)}!</h1>
          <p class="hero-subtitle">Pilih misi yang sudah selesai. Setiap misi memberi bintang untuk membuka reward keluarga.</p>
          <div class="progress-strip" aria-label="Progress misi hari ini">
            <span class="star-counter">⭐ ${todayStars()} hari ini</span>
            <div class="progress-track"><div class="progress-bar" style="width: ${progressPercent}%"></div></div>
            <span class="pill">${doneCount}/${target} misi</span>
          </div>
        </div>
        <div class="avatar-stage" aria-hidden="true">
          <div class="avatar-bubble">${escapeHtml(data.settings.avatar)}</div>
        </div>
      </section>

      <section>
        <div class="section-head">
          <div>
            <h2>Misi Hari Ini</h2>
            <p>Tekan kartu saat misi sudah selesai.</p>
          </div>
          <span class="pill">Total ⭐ ${stars}</span>
        </div>
        ${missions.length ? `
          <div class="mission-grid">
            ${missions.map((mission) => renderMissionCard(mission, Boolean(todayMap[mission.id]))).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <div>
              <h3>Belum ada misi aktif.</h3>
              <p>Buka dashboard orang tua untuk menambah atau mengaktifkan misi.</p>
            </div>
          </div>
        `}
      </section>

      <section>
        <div class="section-head">
          <div>
            <h2>Reward</h2>
            <p>Bintang dikumpulkan dari semua hari.</p>
          </div>
        </div>
        ${rewards.length ? `
          <div class="reward-row">
            ${rewards.map((reward) => renderRewardCard(reward, stars)).join('')}
          </div>
          ${nextReward ? `<p class="hero-subtitle" style="margin-top: 12px;">Reward berikutnya: <strong>${escapeHtml(nextReward.title)}</strong>.</p>` : ''}
        ` : `
          <div class="empty-state"><p>Belum ada reward. Tambahkan di dashboard orang tua.</p></div>
        `}
      </section>
    `;
  }

  function renderMissionCard(mission, completed) {
    return `
      <button class="mission-card ${completed ? 'completed' : ''}" data-action="toggle-mission" data-id="${escapeHtml(mission.id)}" aria-pressed="${completed}">
        <span class="mission-emoji">${escapeHtml(mission.emoji)}</span>
        <span>
          <span class="mission-title">${escapeHtml(mission.title)}</span>
          <span class="mission-meta">
            <span class="pill">${escapeHtml(mission.category)}</span>
            <span class="pill">+${mission.points} ⭐</span>
          </span>
        </span>
        <span class="checkmark">${completed ? '✓' : '+'}</span>
      </button>
    `;
  }

  function renderRewardCard(reward, stars) {
    const unlocked = stars >= reward.cost;
    const percent = Math.min(100, Math.round((stars / reward.cost) * 100));
    return `
      <article class="reward-card ${unlocked ? 'unlocked' : ''}">
        <div class="reward-emoji">${escapeHtml(reward.emoji)}</div>
        <h3>${escapeHtml(reward.title)}</h3>
        <p>${unlocked ? 'Sudah tercapai.' : `${Math.max(0, reward.cost - stars)} bintang lagi.`}</p>
        <div class="mini-progress" aria-label="Progress reward"><span style="width:${percent}%"></span></div>
        <p style="margin: 10px 0 0; color: var(--muted); font-weight: 800;">${stars}/${reward.cost} ⭐</p>
      </article>
    `;
  }

  function renderParent() {
    const missions = data.missions;
    const rewards = [...data.rewards].sort((a, b) => a.cost - b.cost);
    const currentNote = data.notes[todayKey()] || '';
    const stars = totalStars();

    parentView.innerHTML = `
      <section class="parent-heading">
        <div>
          <h1>Dashboard Orang Tua</h1>
          <p>Atur misi, target harian, reward, catatan, dan backup data. Data tersimpan lokal di perangkat ini.</p>
        </div>
        <div class="utility-row">
          <button class="secondary-btn" data-action="show-child">Halaman Anak</button>
          <button class="ghost-btn" data-action="lock-parent">Kunci</button>
        </div>
      </section>

      <section class="stat-grid" aria-label="Ringkasan progress">
        <article class="stat-card"><span class="stat-label">Misi hari ini</span><span class="stat-number">${todayCompletedCount()}/${dailyTarget()}</span></article>
        <article class="stat-card"><span class="stat-label">Bintang total</span><span class="stat-number">${stars}</span></article>
        <article class="stat-card"><span class="stat-label">Streak</span><span class="stat-number">${calculateStreak()}</span></article>
        <article class="stat-card"><span class="stat-label">7 hari</span><span class="stat-number">${completionRateLast7Days()}%</span></article>
      </section>

      <section class="dashboard-grid">
        <div>
          <article class="panel">
            <h2>Misi</h2>
            <form id="missionForm" class="form-grid">
              <div class="field">
                <label for="missionTitle">Nama misi</label>
                <input id="missionTitle" class="text-input" name="title" required placeholder="Contoh: Pakai baju sendiri" />
              </div>
              <div class="field">
                <label for="missionEmoji">Emoji</label>
                <input id="missionEmoji" class="text-input" name="emoji" maxlength="4" placeholder="👕" />
              </div>
              <div class="field">
                <label for="missionCategory">Kategori</label>
                <input id="missionCategory" class="text-input" name="category" placeholder="Mandiri" />
              </div>
              <div class="field">
                <label for="missionPoints">Bintang</label>
                <input id="missionPoints" class="text-input" name="points" type="number" min="1" max="5" value="1" />
              </div>
              <button class="primary-btn" type="submit">Tambah</button>
            </form>
            <div class="compact-list">
              ${missions.map(renderParentMissionItem).join('') || '<p class="hero-subtitle">Belum ada misi.</p>'}
            </div>
          </article>

          <article class="panel">
            <h2>Progress Mingguan</h2>
            <div class="week-bars">
              ${weekStats().map(renderWeekBar).join('')}
            </div>
          </article>

          <article class="panel">
            <h2>Catatan Hari Ini</h2>
            <textarea id="todayNote" placeholder="Contoh: Hari ini semangat membaca, tetapi masih perlu dibantu merapikan mainan.">${escapeHtml(currentNote)}</textarea>
            <div class="utility-row">
              <button class="primary-btn" data-action="save-note">Simpan Catatan</button>
              <button class="danger-btn" data-action="reset-today">Reset Hari Ini</button>
            </div>
          </article>
        </div>

        <aside>
          <article class="panel">
            <h2>Pengaturan</h2>
            <form id="settingsForm" class="settings-grid">
              <div class="field">
                <label for="childName">Nama anak</label>
                <input id="childName" class="text-input" name="childName" value="${escapeHtml(data.settings.childName)}" />
              </div>
              <div class="field">
                <label for="avatar">Avatar</label>
                <input id="avatar" class="text-input" name="avatar" maxlength="4" value="${escapeHtml(data.settings.avatar)}" />
              </div>
              <div class="field">
                <label for="dailyTarget">Target misi harian</label>
                <input id="dailyTarget" class="text-input" name="dailyTarget" type="number" min="1" max="20" value="${dailyTarget()}" />
              </div>
              <div class="field">
                <label for="parentPin">PIN orang tua</label>
                <input id="parentPin" class="text-input" name="parentPin" inputmode="numeric" value="${escapeHtml(data.settings.parentPin)}" />
              </div>
              <button class="primary-btn" type="submit">Simpan</button>
            </form>
          </article>

          <article class="panel">
            <h2>Reward</h2>
            <form id="rewardForm" class="settings-grid">
              <div class="field">
                <label for="rewardTitle">Nama reward</label>
                <input id="rewardTitle" class="text-input" name="title" placeholder="Contoh: Main di taman" required />
              </div>
              <div class="field">
                <label for="rewardEmoji">Emoji</label>
                <input id="rewardEmoji" class="text-input" name="emoji" maxlength="4" placeholder="🌳" />
              </div>
              <div class="field">
                <label for="rewardCost">Butuh bintang</label>
                <input id="rewardCost" class="text-input" name="cost" type="number" min="1" max="999" value="10" />
              </div>
              <button class="primary-btn" type="submit">Tambah</button>
            </form>
            <div class="compact-list">
              ${rewards.map((reward) => renderParentRewardItem(reward, stars)).join('') || '<p class="hero-subtitle">Belum ada reward.</p>'}
            </div>
          </article>

          <article class="panel">
            <h2>Backup Data</h2>
            <p class="hero-subtitle">Gunakan export/import karena data hanya tersimpan di browser perangkat ini.</p>
            <div class="utility-row">
              <button class="secondary-btn" data-action="export-json">Export JSON</button>
              <button class="secondary-btn" data-action="trigger-import">Import JSON</button>
              <button class="danger-btn" data-action="reset-all">Reset Semua</button>
            </div>
            <input id="importFile" class="file-input" type="file" accept="application/json,.json" />
          </article>
        </aside>
      </section>
    `;
  }

  function renderParentMissionItem(mission) {
    return `
      <div class="list-item">
        <span class="list-emoji">${escapeHtml(mission.emoji)}</span>
        <span>
          <span class="list-item-title">${escapeHtml(mission.title)}</span>
          <span class="list-item-sub">${escapeHtml(mission.category)} · ${mission.points} ⭐ · ${mission.active ? 'aktif' : 'nonaktif'}</span>
        </span>
        <span class="item-actions">
          <label class="switch" aria-label="Aktifkan misi ${escapeHtml(mission.title)}">
            <input type="checkbox" data-action="toggle-active" data-id="${escapeHtml(mission.id)}" ${mission.active ? 'checked' : ''} />
            <span class="slider"></span>
          </label>
          <button class="icon-btn" data-action="edit-mission" data-id="${escapeHtml(mission.id)}" title="Edit">✎</button>
          <button class="icon-btn danger" data-action="delete-mission" data-id="${escapeHtml(mission.id)}" title="Hapus">×</button>
        </span>
      </div>
    `;
  }

  function renderParentRewardItem(reward, stars) {
    const unlocked = stars >= reward.cost;
    return `
      <div class="list-item">
        <span class="list-emoji">${escapeHtml(reward.emoji)}</span>
        <span>
          <span class="list-item-title">${escapeHtml(reward.title)}</span>
          <span class="list-item-sub">${reward.cost} ⭐ · ${unlocked ? 'tercapai' : 'belum tercapai'}</span>
        </span>
        <span class="item-actions">
          <button class="icon-btn" data-action="edit-reward" data-id="${escapeHtml(reward.id)}" title="Edit">✎</button>
          <button class="icon-btn danger" data-action="delete-reward" data-id="${escapeHtml(reward.id)}" title="Hapus">×</button>
        </span>
      </div>
    `;
  }

  function renderWeekBar(item) {
    return `
      <div class="week-bar-row">
        <span>${escapeHtml(item.label)}</span>
        <span class="week-track"><span class="week-fill" style="width:${item.percent}%"></span></span>
        <span>${item.count}/${item.target}</span>
      </div>
    `;
  }

  function showChildMode() {
    mode = 'child';
    childView.classList.remove('hidden');
    parentView.classList.add('hidden');
    renderChild();
  }

  function showParentMode() {
    if (!parentUnlocked) {
      openPinDialog();
      return;
    }
    mode = 'parent';
    childView.classList.add('hidden');
    parentView.classList.remove('hidden');
    renderParent();
  }

  function openPinDialog() {
    pinInput.value = '';
    pinError.classList.add('hidden');
    pinDialog.showModal();
    window.setTimeout(() => pinInput.focus(), 60);
  }

  function confirmAction(title, message, callback) {
    confirmTitle.textContent = title;
    confirmMessage.textContent = message;
    confirmCallback = callback;
    confirmDialog.showModal();
  }

  function toggleMission(id) {
    const mission = getMission(id);
    if (!mission) return;
    const map = getTodayMap();
    const nextValue = !map[id];
    map[id] = nextValue;
    saveData();
    render();

    if (nextValue) {
      showToast(`Hebat! +${mission.points} bintang ⭐`);
      burstConfetti();
      playCheer();
    } else {
      showToast('Misi dibatalkan untuk hari ini.');
    }
  }

  function addMission(form) {
    const formData = new FormData(form);
    const title = String(formData.get('title') || '').trim();
    if (!title) return;
    data.missions.push({
      id: uid('mission'),
      title,
      emoji: String(formData.get('emoji') || '⭐').trim() || '⭐',
      category: String(formData.get('category') || 'Umum').trim() || 'Umum',
      points: clampNumber(formData.get('points'), 1, 5, 1),
      active: true,
      createdAt: new Date().toISOString()
    });
    saveData();
    form.reset();
    $('#missionPoints', form).value = 1;
    render();
    showToast('Misi ditambahkan.');
  }

  function addReward(form) {
    const formData = new FormData(form);
    const title = String(formData.get('title') || '').trim();
    if (!title) return;
    data.rewards.push({
      id: uid('reward'),
      title,
      emoji: String(formData.get('emoji') || '🎁').trim() || '🎁',
      cost: clampNumber(formData.get('cost'), 1, 999, 10),
      createdAt: new Date().toISOString()
    });
    saveData();
    form.reset();
    $('#rewardCost', form).value = 10;
    render();
    showToast('Reward ditambahkan.');
  }

  function saveSettings(form) {
    const formData = new FormData(form);
    data.settings.childName = String(formData.get('childName') || 'Kiko').trim() || 'Kiko';
    data.settings.avatar = String(formData.get('avatar') || '🦁').trim() || '🦁';
    data.settings.parentPin = String(formData.get('parentPin') || DEFAULT_PIN).trim() || DEFAULT_PIN;
    data.settings.dailyTarget = clampNumber(formData.get('dailyTarget'), 1, 20, 4);
    saveData();
    render();
    showToast('Pengaturan disimpan.');
  }

  function editMission(id) {
    const mission = getMission(id);
    if (!mission) return;
    const title = window.prompt('Nama misi:', mission.title);
    if (title === null) return;
    const emoji = window.prompt('Emoji:', mission.emoji);
    if (emoji === null) return;
    const category = window.prompt('Kategori:', mission.category);
    if (category === null) return;
    const points = window.prompt('Bintang 1-5:', String(mission.points));
    if (points === null) return;

    mission.title = title.trim() || mission.title;
    mission.emoji = emoji.trim() || mission.emoji;
    mission.category = category.trim() || mission.category;
    mission.points = clampNumber(points, 1, 5, mission.points);
    saveData();
    render();
    showToast('Misi diperbarui.');
  }

  function editReward(id) {
    const reward = data.rewards.find((item) => item.id === id);
    if (!reward) return;
    const title = window.prompt('Nama reward:', reward.title);
    if (title === null) return;
    const emoji = window.prompt('Emoji:', reward.emoji);
    if (emoji === null) return;
    const cost = window.prompt('Butuh berapa bintang:', String(reward.cost));
    if (cost === null) return;

    reward.title = title.trim() || reward.title;
    reward.emoji = emoji.trim() || reward.emoji;
    reward.cost = clampNumber(cost, 1, 999, reward.cost);
    saveData();
    render();
    showToast('Reward diperbarui.');
  }

  function deleteMission(id) {
    const mission = getMission(id);
    if (!mission) return;
    confirmAction('Hapus misi?', `Misi "${mission.title}" akan dihapus dari daftar. Riwayat checklist lama tetap berada di data lokal.`, () => {
      data.missions = data.missions.filter((item) => item.id !== id);
      saveData();
      render();
      showToast('Misi dihapus.');
    });
  }

  function deleteReward(id) {
    const reward = data.rewards.find((item) => item.id === id);
    if (!reward) return;
    confirmAction('Hapus reward?', `Reward "${reward.title}" akan dihapus.`, () => {
      data.rewards = data.rewards.filter((item) => item.id !== id);
      saveData();
      render();
      showToast('Reward dihapus.');
    });
  }

  function exportJson() {
    const payload = JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anak-hebat-backup-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('File backup dibuat.');
  }

  function importJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = normalizeData(JSON.parse(String(reader.result || '{}')));
        confirmAction('Import data?', 'Data saat ini akan diganti dengan isi file backup.', () => {
          data = imported;
          saveData();
          render();
          showToast('Data berhasil di-import.');
        });
      } catch (error) {
        console.error(error);
        showToast('File backup tidak valid.');
      }
    };
    reader.readAsText(file);
  }

  function handleParentAction(action, target) {
    const id = target.dataset.id;

    if (action === 'show-child') showChildMode();
    if (action === 'lock-parent') {
      parentUnlocked = false;
      showChildMode();
      showToast('Dashboard dikunci.');
    }
    if (action === 'toggle-active') {
      const mission = getMission(id);
      if (!mission) return;
      mission.active = target.checked;
      saveData();
      render();
    }
    if (action === 'edit-mission') editMission(id);
    if (action === 'delete-mission') deleteMission(id);
    if (action === 'edit-reward') editReward(id);
    if (action === 'delete-reward') deleteReward(id);
    if (action === 'save-note') {
      const noteInput = $('#todayNote');
      data.notes[todayKey()] = noteInput ? noteInput.value.trim() : '';
      saveData();
      showToast('Catatan disimpan.');
    }
    if (action === 'reset-today') {
      confirmAction('Reset hari ini?', 'Semua checklist hari ini akan dikosongkan.', () => {
        data.completions[todayKey()] = {};
        saveData();
        render();
        showToast('Checklist hari ini di-reset.');
      });
    }
    if (action === 'export-json') exportJson();
    if (action === 'trigger-import') {
      const importFile = $('#importFile');
      if (importFile) importFile.click();
    }
    if (action === 'reset-all') {
      confirmAction('Reset semua data?', 'Semua misi, reward, catatan, dan riwayat akan dikembalikan ke contoh awal.', () => {
        data = defaultData();
        saveData();
        render();
        showToast('Semua data di-reset.');
      });
    }
  }

  childView.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'toggle-mission') toggleMission(target.dataset.id);
  });

  parentView.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    if (target.dataset.action === 'toggle-active') return;
    event.preventDefault();
    handleParentAction(target.dataset.action, target);
  });

  parentView.addEventListener('change', (event) => {
    const target = event.target.closest('[data-action], #importFile');
    if (!target) return;
    if (target.id === 'importFile') {
      importJson(target.files && target.files[0]);
      target.value = '';
      return;
    }
    handleParentAction(target.dataset.action, target);
  });

  parentView.addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.target.id === 'missionForm') addMission(event.target);
    if (event.target.id === 'rewardForm') addReward(event.target);
    if (event.target.id === 'settingsForm') saveSettings(event.target);
  });

  parentEntryBtn.addEventListener('click', showParentMode);
  childModeBtn.addEventListener('click', showChildMode);

  pinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const submitter = event.submitter;
    if (submitter && submitter.value === 'cancel') {
      pinDialog.close();
      return;
    }

    if (pinInput.value === data.settings.parentPin) {
      parentUnlocked = true;
      pinDialog.close();
      showParentMode();
    } else {
      pinError.classList.remove('hidden');
      pinInput.select();
    }
  });

  confirmForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const submitter = event.submitter;
    const value = submitter ? submitter.value : 'cancel';
    const callback = confirmCallback;
    confirmCallback = null;
    confirmDialog.close();
    if (value === 'default' && typeof callback === 'function') {
      callback();
    }
  });

  confirmDialog.addEventListener('close', () => {
    confirmCallback = null;
  });

  window.addEventListener('storage', () => {
    data = loadData();
    render();
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch((error) => {
        console.warn('Service worker gagal didaftarkan:', error);
      });
    });
  }

  render();
})();
