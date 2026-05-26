// ── Storage helpers 
  const USERS_KEY   = 'taskio_users';
  const SESSION_KEY = 'taskio_session';
  const TASKS_KEY   = 'taskio_tasks_';

  const getUsers   = () => JSON.parse(localStorage.getItem(USERS_KEY)  || '{}');
  const saveUsers  = u  => localStorage.setItem(USERS_KEY, JSON.stringify(u));
  const getSession = () => localStorage.getItem(SESSION_KEY);
  const saveSession= e  => localStorage.setItem(SESSION_KEY, e);
  const clearSess  = () => localStorage.removeItem(SESSION_KEY);
  const getTasks   = e  => JSON.parse(localStorage.getItem(TASKS_KEY + e) || '[]');
  const saveTasks  = (e, t) => localStorage.setItem(TASKS_KEY + e, JSON.stringify(t));
  const uid        = () => Math.random().toString(36).slice(2, 9);

  // ── App state
  let currentUser  = null;
  let tasks        = [];
  let currentFilter= 'all';
  let authTab      = 'login';
  let alarmState   = false;
  let emailState   = false;
  let editAlarmState = false;
  const alarmTimers = {};

  // ── Boot 
  (function boot() {
    const saved = getSession();
    if (saved) { currentUser = saved; enterApp(); }
    document.getElementById('auth-pass').addEventListener('keydown', e => { if (e.key === 'Enter') handleAuth(); });
    document.getElementById('task-input').addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
  })();

  // ── Auth 
  function switchTab(tab) {
  authTab = tab;
  const loginCard = document.getElementById('login-card');
  const registerCard = document.getElementById('register-card');

  if (tab === 'register') {
    loginCard.style.animation = 'slideOutLeft .1s ease forwards';
    setTimeout(() => {
      loginCard.style.display = 'none';
      registerCard.style.display = 'block';
      registerCard.style.animation = 'slideInRight .1s ease forwards';
    }, 180);
  } else {
    registerCard.style.animation = 'slideOutRight .1s ease forwards';
    setTimeout(() => {
      registerCard.style.display = 'none';
      loginCard.style.display = 'block';
      loginCard.style.animation = 'slideInLeft .1s ease forwards';
    }, 180);
  }
  showAuthError('');
}

  function showAuthError(msg) {
    const el = document.getElementById('auth-error');
    el.textContent = msg;
    el.classList.toggle('show', !!msg);
  }
  /*function handleAuth() {
    const email = document.getElementById('auth-email').value.trim();
    const pass  = document.getElementById('auth-pass').value;
    const name  = document.getElementById('reg-name').value.trim();
    const users = getUsers();

    if (!email || !pass) { showAuthError('Please fill in all fields.'); return; }

    if (authTab === 'login') {
      if (!users[email] || users[email].pass !== pass) { showAuthError('Invalid email or password.'); return; }
      currentUser = email;
      saveSession(email);
      enterApp();
    } else {
      if (!name) { showAuthError('Please enter your name.'); return; }
      if (users[email]) { showAuthError('An account with this email already exists.'); return; }
      users[email] = { pass, name };
      saveUsers(users);
      currentUser = email;
      saveSession(email);
      enterApp();
    }*/
   function handleAuth() {
  const users = getUsers();
  showAuthError('');

  if (authTab === 'login') {
    const email = document.getElementById('auth-email').value.trim();
    const pass  = document.getElementById('auth-pass').value;
    if (!email || !pass) { showAuthError('Please fill in all fields.'); return; }
    if (!users[email] || users[email].pass !== pass) { showAuthError('Invalid email or password.'); return; }
    currentUser = email; saveSession(email); enterApp();

  } else {
    const name  = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const pass  = document.getElementById('reg-pass').value;
    if (!name || !email || !pass) { showRegError('Please fill in all fields.'); return; }
    if (users[email]) { showRegError('An account with this email already exists.'); return; }
    users[email] = { pass, name };
    saveUsers(users);
    currentUser = email; saveSession(email); enterApp();
  }
}

function showAuthError(msg) {
  const el = document.getElementById('auth-error');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('show', !!msg);
}

function showRegError(msg) {
  const el = document.getElementById('auth-error-reg');
  el.textContent = msg;
  el.classList.toggle('show', !!msg);
}

  function enterApp() {
    const users = getUsers();
    const name  = users[currentUser]?.name || currentUser;
    document.getElementById('user-name-display').textContent = name;
    document.getElementById('user-avatar').textContent = currentUser[0].toUpperCase();
    tasks = getTasks(currentUser);
    showScreen('main');
    renderTasks();
    scheduleAllAlarms();
  }

  function handleLogout() {
    clearSess();
    currentUser = null;
    tasks = [];
    Object.values(alarmTimers).forEach(clearTimeout);
    showScreen('auth');
    // reset auth form
    document.getElementById('auth-email').value = '';
    document.getElementById('auth-pass').value  = '';
    document.getElementById('reg-name').value   = '';
    showAuthError('');
    switchTab('login');
  }

  function showScreen(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-' + name).classList.add('active');
  }

  // ── Task chips 
  function toggleChip(type) {
    if (type === 'alarm') {
      alarmState = !alarmState;
      const chip = document.getElementById('chip-alarm');
      chip.classList.toggle('on-alarm', alarmState);
    } else {
      emailState = !emailState;
      const chip = document.getElementById('chip-email');
      chip.classList.toggle('on-email', emailState);
      document.getElementById('email-notify-field').classList.toggle('show', emailState);
    }
  }

  function toggleEditAlarm() {
    editAlarmState = !editAlarmState;
    const chip = document.getElementById('edit-chip-alarm');
    chip.classList.toggle('on-alarm', editAlarmState);
  }

  // ── Add task 
  function addTask() {
    const name = document.getElementById('task-input').value.trim();
    if (!name) { showToast('Please enter a task name', 't-error', '⚠'); return; }

    const time      = document.getElementById('task-time').value;
    const priority  = document.getElementById('task-priority').value;
    const emailVal  = emailState ? (document.getElementById('task-email').value.trim() || currentUser) : '';

    const task = { id: uid(), name, time, priority, alarm: alarmState, emailNotif: emailVal, done: false, createdAt: new Date().toISOString() };
    tasks.unshift(task);
    saveTasks(currentUser, tasks);

    // reset inputs
    document.getElementById('task-input').value   = '';
    document.getElementById('task-time').value    = '';
    document.getElementById('task-email').value   = '';
    alarmState = false; emailState = false;
    document.getElementById('chip-alarm').classList.remove('on-alarm');
    document.getElementById('chip-email').classList.remove('on-email');
    document.getElementById('email-notify-field').classList.remove('show');

    renderTasks();
    showToast('Task added!', 't-success', '✅');
    if (task.emailNotif) setTimeout(() => showToast('Email notification queued to ' + task.emailNotif, 't-email', '📧'), 600);
    if (task.alarm && task.time) {
      scheduleAlarm(task);
      const mins = Math.round((new Date(task.time) - Date.now()) / 60000);
      if (mins > 0) setTimeout(() => showToast('Alarm set for ' + mins + ' min from now', 't-alarm', '🔔'), 900);
    }
  }

  // ── Render 
  function setFilter(f, btn) {
    currentFilter = f;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderTasks();
  }

  function renderTasks() {
    const list = document.getElementById('task-list');
    updateStats();

    const visible = tasks.filter(t => {
      if (currentFilter === 'active') return !t.done;
      if (currentFilter === 'done')   return t.done;
      return true;
    });

    if (visible.length === 0) {
      list.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><div class="empty-text">${currentFilter === 'done' ? 'Nothing completed yet.' : 'No tasks here — add one above!'}</div></div>`;
      return;
    }

    list.innerHTML = visible.map(t => buildTaskHTML(t)).join('');
  }

  function buildTaskHTML(t) {
    const pClass = { high: 'pill-high', med: 'pill-med', low: 'pill-low' }[t.priority] || 'pill-med';
    const pLabel = { high: '🔴 High',   med: '🟡 Medium', low: '🟢 Low'  }[t.priority] || '🟡 Medium';
    const timeStr = t.time ? `<span class="meta-pill pill-time">🕐 ${fmtTime(t.time)}</span>` : '';
    const alarmStr  = t.alarm     ? `<span class="meta-pill pill-alarm">🔔 Alarm</span>` : '';
    const emailStr  = t.emailNotif? `<span class="meta-pill pill-email">📧 ${escHtml(t.emailNotif)}</span>` : '';
    const checkMark = t.done ? '✓' : '';

    return `<div class="task-card${t.done ? ' done' : ''}" id="card-${t.id}">
        <div class="check-btn${t.done ? ' checked' : ''}" onclick="toggleDone('${t.id}')">${checkMark}</div>
        <div class="task-body">
          <div class="task-name">${escHtml(t.name)}</div>
          <div class="task-meta">
            <span class="meta-pill ${pClass}">${pLabel}</span>
            ${timeStr}${alarmStr}${emailStr}
          </div>
        </div>
        <div class="task-actions">
          <div class="icon-btn" title="Edit" onclick="openEditModal('${t.id}')">✏️</div>
          <div class="icon-btn" title="Delete" onclick="deleteTask('${t.id}')">🗑️</div>
        </div>
      </div>`;
  }

  function updateStats() {
    const done   = tasks.filter(t => t.done).length;
    const active = tasks.length - done;
    document.getElementById('stat-total').textContent  = tasks.length;
    document.getElementById('stat-active').textContent = active;
    document.getElementById('stat-done').textContent   = done;
  }

  // ── Task actions 
  function toggleDone(id) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    t.done = !t.done;
    saveTasks(currentUser, tasks);
    renderTasks();
  }

  function deleteTask(id) {
    tasks = tasks.filter(x => x.id !== id);
    saveTasks(currentUser, tasks);
    const card = document.getElementById('card-' + id);
    if (card) { card.style.opacity = '0'; card.style.transform = 'translateY(-8px)'; card.style.transition = 'all .2s'; setTimeout(() => renderTasks(), 200); }
    else renderTasks();
    showToast('Task deleted', 't-error', '🗑️');
  }

  // ── Edit modal 
  function openEditModal(id) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    document.getElementById('edit-id').value       = t.id;
    document.getElementById('edit-name').value     = t.name;
    document.getElementById('edit-time').value     = t.time || '';
    document.getElementById('edit-priority').value = t.priority || 'med';
    document.getElementById('edit-email').value    = t.emailNotif || '';
    editAlarmState = !!t.alarm;
    document.getElementById('edit-chip-alarm').classList.toggle('on-alarm', editAlarmState);
    document.getElementById('edit-modal').classList.add('open');
  }

  function closeEditModal() { document.getElementById('edit-modal').classList.remove('open'); }

  function saveEdit() {
    const id = document.getElementById('edit-id').value;
    const t  = tasks.find(x => x.id === id);
    if (!t) return;
    t.name      = document.getElementById('edit-name').value.trim() || t.name;
    t.time      = document.getElementById('edit-time').value;
    t.priority  = document.getElementById('edit-priority').value;
    t.emailNotif= document.getElementById('edit-email').value.trim();
    t.alarm     = editAlarmState;
    saveTasks(currentUser, tasks);
    closeEditModal();
    renderTasks();
    showToast('Task updated', 't-success', '✏️');
    if (t.alarm && t.time) scheduleAlarm(t);
  }

  // ── Alarm system
  function scheduleAlarm(task) {
    if (alarmTimers[task.id]) clearTimeout(alarmTimers[task.id]);
    const delta = new Date(task.time).getTime() - Date.now();
    if (delta > 0 && delta < 48 * 60 * 60 * 1000) {
      alarmTimers[task.id] = setTimeout(() => ringAlarm(task), delta);
    }
  }

  function scheduleAllAlarms() {
    tasks.forEach(t => { if (t.alarm && t.time && !t.done) scheduleAlarm(t); });
  }

 function ringAlarm(task) {
    document.getElementById('alarm-task-name').textContent = 'Reminder for: ' + task.name;
    document.getElementById('alarm-modal').classList.add('open');
    // Try native notification
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('⏰ task.io Reminder', { body: task.name });
    }
  // Generate beep sound
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = 'sine';
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.5, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 5);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 5);

  document.getElementById('alarm-task-name').textContent = 'Reminder for: ' + task.name;
  document.getElementById('alarm-modal').classList.add('open');
}

  function dismissAlarm() { document.getElementById('alarm-modal').classList.remove('open'); }

  // Request notification permission on first interaction
  document.addEventListener('click', function reqNotif() {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    document.removeEventListener('click', reqNotif);
  }, { once: true });

  // ── Toast ─────────────────────────────────────────────────────────────────────
  function showToast(msg, type, icon) {
    const wrap = document.getElementById('toast-wrap');
    const el   = document.createElement('div');
    el.className = 'toast ' + type;
    el.innerHTML = `<span>${icon}</span> ${escHtml(msg)}`;
    el.innerHTML = `<span>${icon}</span> ${escHtml(msg)}`;
    setTimeout(() => {
      el.style.animation = 'toastOut .3s ease forwards';
      setTimeout(() => el.remove(), 300);
    }, 3200);
  }

  // ── Helpers 
  function fmtTime(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function escHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
