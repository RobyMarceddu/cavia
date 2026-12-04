(function () {
  'use strict';

  const TICK_MS = 250;

  const el = {
    sessionTimer: document.getElementById('session-timer'),
    sessionStart: document.getElementById('session-start'),
    sessionEnd: document.getElementById('session-end'),
    addSeries: document.getElementById('add-series'),
    emptyMsg: document.getElementById('empty-msg'),
    seriesList: document.getElementById('series-list'),
    results: document.getElementById('results'),
    resSession: document.getElementById('res-session'),
    resSeriesList: document.getElementById('res-series-list'),
    resSeriesTotal: document.getElementById('res-series-total'),
    reset: document.getElementById('reset'),
  };

  let seriesCounter = 0;
  let tickId = null;
  let state = newState();

  function newState() {
    // startedAt / endedAt: timestamp (ms). series: [{ name, total, runningSince, el, ... }]
    return { startedAt: null, endedAt: null, series: [] };
  }

  const now = () => Date.now();

  function formatTime(ms, withHours) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return withHours
      ? `${pad(h)}:${pad(m)}:${pad(s)}`
      : `${pad(Math.floor(total / 60))}:${pad(s)}`;
  }

  // Tempo accumulato della serie (solo le parti in cui era attiva, senza pause)
  function seriesElapsed(s, at = now()) {
    return s.total + (s.runningSince !== null ? at - s.runningSince : 0);
  }

  function sessionElapsed(at = now()) {
    if (state.startedAt === null) return 0;
    return (state.endedAt ?? at) - state.startedAt;
  }

  function activeSeries() {
    return state.series.find((s) => s.runningSince !== null) || null;
  }

  function pauseSeries(s, at = now()) {
    if (s.runningSince === null) return;
    s.total += at - s.runningSince;
    s.runningSince = null;
  }

  function startTicker() {
    if (tickId === null) tickId = setInterval(render, TICK_MS);
  }

  function stopTicker() {
    clearInterval(tickId);
    tickId = null;
  }

  function startSession() {
    state.startedAt = now();
    state.endedAt = null;
    startTicker();
    render();
  }

  function endSession() {
    const at = now();
    const active = activeSeries();
    if (active) pauseSeries(active, at); // ferma la serie attiva insieme alla sessione
    state.endedAt = at;
    stopTicker();
    showResults();
    render();
  }

  // Avvia la serie; se un'altra è in corso la mette in pausa (una serie alla volta)
  // Stop mette in pausa la serie corrente
  function toggleSeries(s) {
    const at = now();
    if (s.runningSince !== null) {
      pauseSeries(s, at);
    } else {
      const other = activeSeries();
      if (other) pauseSeries(other, at);
      s.runningSince = at;
    }
    render();
  }

  function removeSeries(s) {
    if (s.total > 0 && !confirm('Rimuovere la serie? Il tempo registrato andrà perso.')) return;
    pauseSeries(s);
    state.series = state.series.filter((x) => x !== s);
    s.el.remove();
    render();
  }

  function createButton(label, className, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  function addSeries() {
    seriesCounter += 1;

    const li = document.createElement('li');
    li.className = 'series';

    const info = document.createElement('div');
    info.className = 'series-info';

    const name = document.createElement('span');
    name.className = 'series-name';
    name.textContent = `Serie ${seriesCounter}`;

    const time = document.createElement('span');
    time.className = 'series-time';
    time.textContent = '00:00';

    info.append(name, time);

    const actions = document.createElement('div');
    actions.className = 'series-actions';

    const s = {
      name: name.textContent,
      total: 0,
      runningSince: null,
      el: li,
      timeEl: time,
      toggleEl: null,
      removeEl: null,
    };

    s.toggleEl = createButton('Avvia', 'btn btn-start btn-small', () => toggleSeries(s));
    s.removeEl = createButton('Rimuovi', 'btn btn-ghost btn-small', () => removeSeries(s));

    actions.append(s.toggleEl, s.removeEl);
    li.append(info, actions);

    state.series.push(s);
    el.seriesList.appendChild(li);
    render();
  }

  function showResults() {
    el.resSession.textContent = formatTime(sessionElapsed(), true);

    el.resSeriesList.textContent = '';
    let seriesTotal = 0;

    if (state.series.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'Nessuna serie registrata';
      el.resSeriesList.appendChild(li);
    }

    for (const s of state.series) {
      seriesTotal += s.total;
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = s.name;
      const value = document.createElement('strong');
      value.textContent = formatTime(s.total, false);
      li.append(label, value);
      el.resSeriesList.appendChild(li);
    }

    el.resSeriesTotal.textContent = formatTime(seriesTotal, true);
    el.results.hidden = false;
  }

  function resetApp() {
    stopTicker();
    state = newState();
    seriesCounter = 0;
    el.seriesList.textContent = '';
    el.results.hidden = true;
    render();
  }

  // Aggiorna la UI a partire dallo stato
  function render() {
    const at = now();
    const started = state.startedAt !== null;
    const running = started && state.endedAt === null;

    el.sessionTimer.textContent = formatTime(sessionElapsed(at), true);
    el.sessionStart.disabled = started;
    el.sessionEnd.disabled = !running;
    el.addSeries.disabled = !running;
    el.emptyMsg.hidden = state.series.length > 0;

    for (const s of state.series) {
      const isActive = s.runningSince !== null;
      s.el.classList.toggle('active', isActive);
      s.timeEl.textContent = formatTime(seriesElapsed(s, at), false);
      s.toggleEl.textContent = isActive ? 'Stop' : 'Avvia';
      s.toggleEl.className = isActive
        ? 'btn btn-stop btn-small'
        : 'btn btn-start btn-small';
      s.toggleEl.disabled = !running;
      s.removeEl.disabled = !running;
    }
  }

  el.sessionStart.addEventListener('click', startSession);
  el.sessionEnd.addEventListener('click', endSession);
  el.addSeries.addEventListener('click', addSeries);
  el.reset.addEventListener('click', resetApp);

  render();
})();
