/* =========================================================================
   POTWORY ATAKUJĄ!  —  arena shooter (HTML5 Canvas)
   Sterowanie dotykowe (dual-stick) + klawiatura/mysz na komputerze.
   ========================================================================= */
(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  // ----- wymiary / DPR -----
  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  // ----- narzędzia -----
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
  const TAU = Math.PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;

  // =========================================================================
  //  BOHATEROWIE
  // =========================================================================
  const HEROES = [
    {
      id: "zwiad", name: "Zwiad", color: "#4ee1a0", accent: "#0c3b2a",
      speed: 250, fireRate: 0.16, bulletSpeed: 620, damage: 1, maxHealth: 5, bulletColor: "#7dffc8",
      desc: "Szybki<br><b>Lekki</b>",
    },
    {
      id: "pancerz", name: "Pancerz", color: "#6ea8ff", accent: "#102a55",
      speed: 185, fireRate: 0.22, bulletSpeed: 540, damage: 1.6, maxHealth: 9, bulletColor: "#a7c8ff",
      desc: "Wytrzymały<br><b>Mocny</b>",
    },
    {
      id: "iskra", name: "Iskra", color: "#ffd24a", accent: "#5a3d00",
      speed: 215, fireRate: 0.10, bulletSpeed: 700, damage: 0.8, maxHealth: 6, bulletColor: "#ffe89a",
      desc: "Seria<br><b>Szybkostrzelny</b>",
    },
  ];

  // rysowanie bohatera (kreskówkowy ludzik z bronią)
  function drawHero(g, hero, x, y, size, angle, t) {
    g.save();
    g.translate(x, y);
    const bob = Math.sin(t * 8) * size * 0.04;

    // cień
    g.save();
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(0, size * 1.3, size * 0.7, 0, TAU);
    g.fillStyle = "rgba(0,0,0,0.28)";
    g.fill();
    g.restore();

    g.translate(0, bob);

    // broń (obraca się w stronę celu)
    g.save();
    g.rotate(angle);
    g.fillStyle = "#2a3142";
    roundRect(g, size * 0.3, -size * 0.16, size * 1.05, size * 0.32, size * 0.1);
    g.fill();
    g.fillStyle = hero.bulletColor;
    g.beginPath();
    g.arc(size * 1.3, 0, size * 0.12, 0, TAU);
    g.fill();
    g.restore();

    // ciało
    const grd = g.createLinearGradient(0, -size, 0, size);
    grd.addColorStop(0, lighten(hero.color, 0.25));
    grd.addColorStop(1, hero.color);
    g.fillStyle = grd;
    roundRect(g, -size * 0.62, -size * 0.2, size * 1.24, size * 1.25, size * 0.4);
    g.fill();

    // głowa
    g.fillStyle = lighten(hero.color, 0.35);
    g.beginPath();
    g.arc(0, -size * 0.55, size * 0.52, 0, TAU);
    g.fill();

    // hełm / daszek
    g.fillStyle = hero.accent;
    g.beginPath();
    g.arc(0, -size * 0.6, size * 0.54, Math.PI * 1.05, TAU * 0.98, false);
    g.fill();

    // wizjer
    g.fillStyle = "#0b0f1a";
    roundRect(g, -size * 0.34, -size * 0.66, size * 0.68, size * 0.26, size * 0.1);
    g.fill();
    g.fillStyle = hero.bulletColor;
    g.globalAlpha = 0.85;
    roundRect(g, -size * 0.28, -size * 0.6, size * 0.2, size * 0.13, size * 0.05);
    g.fill();
    g.globalAlpha = 1;

    g.restore();
  }

  // =========================================================================
  //  POTWORY (kreskówkowe stwory)
  // =========================================================================
  const MONSTERS = {
    blob: {
      name: "Glutek", health: 2, speed: 70, radius: 22, score: 10, damage: 1, color: "#a06bff",
    },
    runner: {
      name: "Sprinter", health: 1, speed: 135, radius: 16, score: 15, damage: 1, color: "#ff8a3d",
    },
    tank: {
      name: "Grubas", health: 6, speed: 45, radius: 34, score: 30, damage: 2, color: "#ff5470",
    },
    spiker: {
      name: "Kolczak", health: 3, speed: 90, radius: 24, score: 22, damage: 1, color: "#39d6c8",
    },
    boss: {
      name: "WIELKI POTWÓR", health: 60, speed: 38, radius: 60, score: 300, damage: 3, color: "#c0304f",
    },
  };

  function drawMonster(g, m, t) {
    const def = MONSTERS[m.type];
    const r = m.radius;
    const wob = Math.sin(t * 6 + m.seed) * r * 0.08;
    g.save();
    g.translate(m.x, m.y);

    // cień
    g.save();
    g.scale(1, 0.45);
    g.beginPath();
    g.arc(0, r * 1.6, r * 0.85, 0, TAU);
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.fill();
    g.restore();

    const flash = m.hitFlash > 0;
    const base = flash ? "#ffffff" : def.color;

    if (m.type === "spiker") {
      // kolce
      g.fillStyle = flash ? "#fff" : darken(def.color, 0.2);
      const spikes = 9;
      g.beginPath();
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * TAU + t * 0.8;
        const a2 = ((i + 0.5) / spikes) * TAU + t * 0.8;
        g.lineTo(Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45);
        g.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
      }
      g.closePath();
      g.fill();
    }

    // ciało
    const grd = g.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.2, 0, 0, r * 1.2);
    grd.addColorStop(0, flash ? "#fff" : lighten(def.color, 0.3));
    grd.addColorStop(1, base);
    g.fillStyle = grd;
    g.beginPath();
    if (m.type === "blob" || m.type === "boss") {
      // kropelkowaty, falujący kształt
      const n = 12;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const rr = r * (1 + Math.sin(a * 3 + t * 4 + m.seed) * 0.06) + wob;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.closePath();
    } else {
      g.arc(0, wob, r, 0, TAU);
    }
    g.fill();

    // brzuszek
    g.globalAlpha = 0.18;
    g.fillStyle = "#fff";
    g.beginPath();
    g.ellipse(0, r * 0.35 + wob, r * 0.55, r * 0.4, 0, 0, TAU);
    g.fill();
    g.globalAlpha = 1;

    // oczy (skierowane na gracza)
    const ang = Math.atan2(player.y - m.y, player.x - m.x);
    const ex = Math.cos(ang), ey = Math.sin(ang);
    const eyeR = r * (m.type === "boss" ? 0.26 : 0.3);
    const eyeSep = r * 0.34;
    const eyeY = -r * 0.15 + wob;
    for (const s of [-1, 1]) {
      const cx = s * eyeSep, cy = eyeY;
      g.fillStyle = "#fff";
      g.beginPath(); g.arc(cx, cy, eyeR, 0, TAU); g.fill();
      g.fillStyle = "#16121f";
      g.beginPath(); g.arc(cx + ex * eyeR * 0.4, cy + ey * eyeR * 0.4, eyeR * 0.5, 0, TAU); g.fill();
    }

    // brwi/usta = wredna mina
    g.strokeStyle = flash ? "#fff" : darken(def.color, 0.35);
    g.lineWidth = Math.max(2, r * 0.1);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-eyeSep - eyeR * 0.6, eyeY - eyeR * 0.9);
    g.lineTo(-eyeSep + eyeR * 0.5, eyeY - eyeR * 0.4);
    g.moveTo(eyeSep + eyeR * 0.6, eyeY - eyeR * 0.9);
    g.lineTo(eyeSep - eyeR * 0.5, eyeY - eyeR * 0.4);
    g.stroke();
    g.beginPath();
    g.arc(0, r * 0.45 + wob, r * 0.3, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();

    // pasek życia (dla mocniejszych)
    if (def.health > 2 && m.health < def.health) {
      const bw = r * 1.8, bh = Math.max(4, r * 0.12);
      g.fillStyle = "rgba(0,0,0,0.45)";
      roundRect(g, -bw / 2, -r - bh * 2.2, bw, bh, bh / 2); g.fill();
      g.fillStyle = "#4ee1a0";
      roundRect(g, -bw / 2, -r - bh * 2.2, bw * (m.health / def.health), bh, bh / 2); g.fill();
    }

    g.restore();
  }

  // =========================================================================
  //  POMOCNICZE RYSOWANIE
  // =========================================================================
  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function hexToRgb(h) {
    h = h.replace("#", "");
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function lighten(hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    return `rgb(${clamp(r + 255 * amt, 0, 255) | 0},${clamp(g + 255 * amt, 0, 255) | 0},${clamp(b + 255 * amt, 0, 255) | 0})`;
  }
  function darken(hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    return `rgb(${(r * (1 - amt)) | 0},${(g * (1 - amt)) | 0},${(b * (1 - amt)) | 0})`;
  }

  // =========================================================================
  //  STAN GRY
  // =========================================================================
  let state = "title"; // title | select | how | playing | paused | over
  let selectedHero = HEROES[0];

  const player = {
    x: 0, y: 0, vx: 0, vy: 0, angle: 0,
    health: 5, maxHealth: 5, hurtCooldown: 0, fireCooldown: 0,
  };

  let bullets = [];
  let enemies = [];
  let particles = [];
  let pickups = [];
  let stars = [];

  let score = 0, kills = 0, wave = 0;
  let spawnQueue = 0, spawnTimer = 0, waveActive = false, waveBreak = 0;
  let shake = 0, time = 0;
  let best = +(localStorage.getItem("potwory_best") || 0);

  // ----- gwiazdy tła -----
  function buildStars() {
    stars = [];
    const n = 70;
    for (let i = 0; i < n; i++) {
      stars.push({ x: Math.random(), y: Math.random(), r: rand(0.5, 2.2), a: rand(0.2, 0.8), tw: rand(0.5, 2) });
    }
  }
  buildStars();

  // =========================================================================
  //  WEJŚCIE — joysticki dotykowe
  // =========================================================================
  const move = { active: false, id: null, dx: 0, dy: 0 };
  const aim = { active: false, id: null, dx: 0, dy: 0, mag: 0 };

  function setupStick(el, knob, stickObj, isAim) {
    const radius = 50;
    function center() { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    function onStart(e) {
      const tp = e.changedTouches ? e.changedTouches[0] : e;
      stickObj.active = true; stickObj.id = tp.identifier ?? "mouse";
      update(tp);
    }
    function update(tp) {
      const c = center();
      let dx = tp.clientX - c.x, dy = tp.clientY - c.y;
      const mag = Math.hypot(dx, dy);
      const m = Math.min(mag, radius);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * m, ky = Math.sin(ang) * m;
      knob.style.transform = `translate(${kx}px, ${ky}px)`;
      stickObj.dx = mag > 6 ? Math.cos(ang) : 0;
      stickObj.dy = mag > 6 ? Math.sin(ang) : 0;
      stickObj.mag = clamp(mag / radius, 0, 1);
    }
    function onMove(e) {
      if (!stickObj.active) return;
      const list = e.changedTouches || [e];
      for (const tp of list) {
        if ((tp.identifier ?? "mouse") === stickObj.id) { update(tp); e.preventDefault(); }
      }
    }
    function onEnd(e) {
      const list = e.changedTouches || [e];
      for (const tp of list) {
        if ((tp.identifier ?? "mouse") === stickObj.id) {
          stickObj.active = false; stickObj.id = null;
          stickObj.dx = stickObj.dy = 0; stickObj.mag = 0;
          knob.style.transform = "translate(0,0)";
        }
      }
    }
    el.addEventListener("touchstart", onStart, { passive: false });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    // mysz (debug na desktopie)
    el.addEventListener("mousedown", onStart);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onEnd);
  }
  setupStick(document.getElementById("stick-move"), document.getElementById("knob-move"), move, false);
  setupStick(document.getElementById("stick-aim"), document.getElementById("knob-aim"), aim, true);

  // ----- klawiatura + mysz (desktop) -----
  const keys = {};
  let mouseX = 0, mouseY = 0, mouseDown = false;
  window.addEventListener("keydown", (e) => { keys[e.key.toLowerCase()] = true; if (e.key === "Escape" && state === "playing") togglePause(); });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener("mousemove", (e) => { mouseX = e.clientX; mouseY = e.clientY; });
  canvas.addEventListener("mousedown", () => { mouseDown = true; });
  window.addEventListener("mouseup", () => { mouseDown = false; });

  const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

  // =========================================================================
  //  PRZEPŁYW EKRANÓW
  // =========================================================================
  const screens = {
    title: document.getElementById("screen-title"),
    select: document.getElementById("screen-select"),
    how: document.getElementById("screen-how"),
    pause: document.getElementById("screen-pause"),
    over: document.getElementById("screen-over"),
  };
  const hud = document.getElementById("hud");
  const touchControls = document.getElementById("touch-controls");

  function showScreen(name) {
    Object.values(screens).forEach((s) => s.classList.remove("active"));
    if (screens[name]) screens[name].classList.add("active");
  }
  function setHud(on) {
    hud.classList.toggle("hidden", !on);
    touchControls.classList.toggle("hidden", !on);
    if (!isTouch) touchControls.classList.add("desktop-hide");
  }

  function gotoTitle() { state = "title"; showScreen("title"); setHud(false); }
  function gotoSelect() { state = "select"; showScreen("select"); setHud(false); }
  function gotoHow() { state = "how"; showScreen("how"); setHud(false); }

  // przyciski
  document.getElementById("btn-start").onclick = gotoSelect;
  document.getElementById("btn-how").onclick = gotoHow;
  document.getElementById("btn-back-title").onclick = gotoTitle;
  document.getElementById("btn-back-title2").onclick = gotoTitle;
  document.getElementById("btn-play").onclick = startGame;
  document.getElementById("btn-pause").onclick = togglePause;
  document.getElementById("btn-resume").onclick = togglePause;
  document.getElementById("btn-quit").onclick = () => { showScreen("title"); state = "title"; setHud(false); };
  document.getElementById("btn-again").onclick = startGame;
  document.getElementById("btn-over-title").onclick = gotoTitle;

  // ----- karty bohaterów -----
  function buildHeroCards() {
    const list = document.getElementById("hero-list");
    list.innerHTML = "";
    HEROES.forEach((hero) => {
      const card = document.createElement("div");
      card.className = "hero-card" + (hero === selectedHero ? " selected" : "");
      const c = document.createElement("canvas");
      c.width = 128; c.height = 128;
      const cg = c.getContext("2d");
      cg.translate(64, 74);
      drawHero(cg, hero, 0, 0, 34, -0.4, 0);
      card.appendChild(c);
      const name = document.createElement("div");
      name.className = "hero-name"; name.textContent = hero.name;
      const stats = document.createElement("div");
      stats.className = "hero-stats"; stats.innerHTML = hero.desc;
      card.appendChild(name); card.appendChild(stats);
      card.onclick = () => {
        selectedHero = hero;
        document.querySelectorAll(".hero-card").forEach((el) => el.classList.remove("selected"));
        card.classList.add("selected");
      };
      list.appendChild(card);
    });
  }
  buildHeroCards();
  showScreen("title");

  // =========================================================================
  //  START / RESET
  // =========================================================================
  function startGame() {
    bullets = []; enemies = []; particles = []; pickups = [];
    score = 0; kills = 0; wave = 0;
    player.x = W / 2; player.y = H / 2; player.vx = player.vy = 0;
    player.maxHealth = selectedHero.maxHealth;
    player.health = selectedHero.maxHealth;
    player.fireCooldown = 0; player.hurtCooldown = 0; player.angle = 0;
    shake = 0; waveActive = false; waveBreak = 1.0; spawnQueue = 0;
    state = "playing";
    showScreen(null);
    setHud(true);
    updateHud();
    nextWave();
  }

  function togglePause() {
    if (state === "playing") { state = "paused"; showScreen("pause"); }
    else if (state === "paused") { state = "playing"; showScreen(null); }
  }

  function gameOver() {
    state = "over";
    if (score > best) { best = score; localStorage.setItem("potwory_best", best); }
    document.getElementById("over-score").textContent = score;
    document.getElementById("over-wave").textContent = wave;
    document.getElementById("over-kills").textContent = kills;
    document.getElementById("over-best").textContent = best;
    showScreen("over");
    setHud(false);
  }

  // =========================================================================
  //  FALE
  // =========================================================================
  function nextWave() {
    wave++;
    waveActive = true;
    spawnQueue = 4 + wave * 2;
    spawnTimer = 0;
    updateHud();
    floatText(`FALA ${wave}`, W / 2, H / 2 - 40, "#6ea8ff", 1.6, 34);
  }

  function spawnEnemy() {
    // wybór typu zależny od fali
    let type = "blob";
    const roll = Math.random();
    if (wave >= 3 && roll < 0.22) type = "runner";
    else if (wave >= 4 && roll < 0.38) type = "spiker";
    else if (wave >= 5 && roll < 0.5) type = "tank";
    else if (roll < 0.55) type = "runner";

    // boss co 5 fal
    if (wave % 5 === 0 && spawnQueue === 1 && !enemies.some((e) => e.type === "boss")) {
      type = "boss";
    }

    const def = MONSTERS[type];
    // pojawia się poza ekranem
    const side = randInt(0, 3);
    let x, y, margin = 70;
    if (side === 0) { x = rand(0, W); y = -margin; }
    else if (side === 1) { x = W + margin; y = rand(0, H); }
    else if (side === 2) { x = rand(0, W); y = H + margin; }
    else { x = -margin; y = rand(0, H); }

    const hpScale = 1 + (wave - 1) * 0.12;
    enemies.push({
      type, x, y,
      radius: def.radius,
      health: Math.ceil(def.health * (type === "boss" ? 1 : hpScale)),
      speed: def.speed * rand(0.85, 1.1),
      seed: rand(0, 10),
      hitFlash: 0,
      wobblePhase: rand(0, TAU),
    });
  }

  // =========================================================================
  //  STRZELANIE
  // =========================================================================
  function shoot() {
    const h = selectedHero;
    const a = player.angle;
    const spread = h.id === "iskra" ? rand(-0.08, 0.08) : rand(-0.03, 0.03);
    const muzzle = 26;
    bullets.push({
      x: player.x + Math.cos(a) * muzzle,
      y: player.y + Math.sin(a) * muzzle,
      vx: Math.cos(a + spread) * h.bulletSpeed,
      vy: Math.sin(a + spread) * h.bulletSpeed,
      r: 5, damage: h.damage, color: h.bulletColor, life: 1.1,
    });
    // odrzut + błysk
    shake = Math.min(shake + 1.5, 8);
    for (let i = 0; i < 3; i++) {
      particles.push({
        x: player.x + Math.cos(a) * muzzle, y: player.y + Math.sin(a) * muzzle,
        vx: Math.cos(a + rand(-0.5, 0.5)) * rand(40, 120),
        vy: Math.sin(a + rand(-0.5, 0.5)) * rand(40, 120),
        r: rand(1.5, 3), life: 0.2, maxLife: 0.2, color: h.bulletColor,
      });
    }
  }

  // =========================================================================
  //  EFEKTY
  // =========================================================================
  let floats = [];
  function floatText(text, x, y, color, life, size) {
    floats.push({ text, x, y, color, life, maxLife: life, size: size || 18 });
  }
  function burst(x, y, color, n, power) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(40, power);
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        r: rand(2, 5), life: rand(0.3, 0.6), maxLife: 0.6, color,
      });
    }
  }

  // =========================================================================
  //  AKTUALIZACJA
  // =========================================================================
  function update(dt) {
    time += dt;

    // --- ruch gracza ---
    let mx = 0, my = 0;
    if (move.active) { mx = move.dx; my = move.dy; }
    if (keys["w"] || keys["arrowup"]) my -= 1;
    if (keys["s"] || keys["arrowdown"]) my += 1;
    if (keys["a"] || keys["arrowleft"]) mx -= 1;
    if (keys["d"] || keys["arrowright"]) mx += 1;
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }
    const sp = selectedHero.speed;
    player.vx = lerp(player.vx, mx * sp, 0.25);
    player.vy = lerp(player.vy, my * sp, 0.25);
    player.x = clamp(player.x + player.vx * dt, 24, W - 24);
    player.y = clamp(player.y + player.vy * dt, 24, H - 24);

    // --- celowanie + strzelanie ---
    let shooting = false;
    if (aim.active && (Math.abs(aim.dx) > 0 || Math.abs(aim.dy) > 0)) {
      player.angle = Math.atan2(aim.dy, aim.dx);
      shooting = true;
    } else if (!isTouch) {
      player.angle = Math.atan2(mouseY - player.y, mouseX - player.x);
      shooting = mouseDown || keys[" "];
    } else if (ml > 0.1) {
      // brak celowania na dotyku -> patrz w stronę ruchu (bez strzału)
      player.angle = Math.atan2(my, mx);
    }

    player.fireCooldown -= dt;
    if (shooting && player.fireCooldown <= 0) {
      shoot();
      player.fireCooldown = selectedHero.fireRate;
    }

    // --- pociski ---
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
        bullets.splice(i, 1);
      }
    }

    // --- spawn ---
    if (waveActive && spawnQueue > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        spawnQueue--;
        spawnTimer = rand(0.4, 0.95);
      }
    }
    if (waveActive && spawnQueue === 0 && enemies.length === 0) {
      waveActive = false; waveBreak = 2.2;
      score += 25; floatText("+25 BONUS FALI", W / 2, H / 2, "#ffd24a", 1.4, 24);
    }
    if (!waveActive) {
      waveBreak -= dt;
      if (waveBreak <= 0) nextWave();
    }

    // --- przeciwnicy ---
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const def = MONSTERS[e.type];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      const a = Math.atan2(player.y - e.y, player.x - e.x);
      // lekkie falowanie toru
      const drift = Math.sin(time * 2 + e.seed) * 0.3;
      e.x += Math.cos(a + drift) * e.speed * dt;
      e.y += Math.sin(a + drift) * e.speed * dt;

      // rozpychanie się
      for (let j = i - 1; j >= 0; j--) {
        const o = enemies[j];
        const dx = e.x - o.x, dy = e.y - o.y;
        const d = Math.hypot(dx, dy), min = e.radius + o.radius;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d, ny = dy / d;
          e.x += nx * push; e.y += ny * push;
          o.x -= nx * push; o.y -= ny * push;
        }
      }

      // kolizja z pociskami
      for (let k = bullets.length - 1; k >= 0; k--) {
        const b = bullets[k];
        if (dist2(b.x, b.y, e.x, e.y) < (e.radius + b.r) ** 2) {
          e.health -= b.damage;
          e.hitFlash = 0.08;
          burst(b.x, b.y, def.color, 5, 180);
          bullets.splice(k, 1);
          if (e.health <= 0) {
            killEnemy(e, i);
            break;
          }
        }
      }

      // kolizja z graczem
      if (enemies[i] === e && dist2(e.x, e.y, player.x, player.y) < (e.radius + 18) ** 2) {
        if (player.hurtCooldown <= 0) {
          player.health -= def.damage;
          player.hurtCooldown = 1.0;
          shake = 12;
          burst(player.x, player.y, "#ff5470", 14, 240);
          floatText(`-${def.damage}`, player.x, player.y - 30, "#ff5470", 0.8, 22);
          updateHud();
          if (player.health <= 0) { player.health = 0; updateHud(); return gameOver(); }
        }
      }
    }

    if (player.hurtCooldown > 0) player.hurtCooldown -= dt;

    // --- pickupy ---
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.t += dt;
      // przyciąganie
      const d = Math.hypot(player.x - p.x, player.y - p.y);
      if (d < 120) { p.x += (player.x - p.x) * dt * 4; p.y += (player.y - p.y) * dt * 4; }
      if (d < 26) {
        if (p.type === "heart" && player.health < player.maxHealth) {
          player.health = Math.min(player.maxHealth, player.health + 1);
          floatText("+❤", player.x, player.y - 30, "#4ee1a0", 0.9, 22);
          updateHud();
        } else if (p.type === "star") {
          score += 20; floatText("+20", player.x, player.y - 30, "#ffd24a", 0.8, 20);
          updateHud();
        }
        pickups.splice(i, 1);
        continue;
      }
      if (p.t > 12) pickups.splice(i, 1);
    }

    // --- cząsteczki ---
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.92; p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // --- floaty ---
    for (let i = floats.length - 1; i >= 0; i--) {
      floats[i].y -= dt * 30; floats[i].life -= dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }

    if (shake > 0) shake = Math.max(0, shake - dt * 28);
  }

  function killEnemy(e, i) {
    const def = MONSTERS[e.type];
    score += def.score; kills++;
    burst(e.x, e.y, def.color, e.type === "boss" ? 40 : 16, e.type === "boss" ? 360 : 260);
    floatText(`+${def.score}`, e.x, e.y - e.radius, "#ffd24a", 0.9, e.type === "boss" ? 28 : 18);
    if (e.type === "boss") { shake = 20; floatText("POTWÓR POKONANY!", W / 2, H / 2, "#4ee1a0", 1.8, 30); }
    // szansa na dropa
    const r = Math.random();
    if (r < 0.12 || (e.type === "tank" && r < 0.4)) {
      pickups.push({ x: e.x, y: e.y, t: 0, type: "heart" });
    } else if (r < 0.22) {
      pickups.push({ x: e.x, y: e.y, t: 0, type: "star" });
    }
    enemies.splice(i, 1);
    updateHud();
  }

  function updateHud() {
    document.getElementById("score-val").textContent = score;
    document.getElementById("wave-val").textContent = wave;
    document.getElementById("health-fill").style.width = clamp((player.health / player.maxHealth) * 100, 0, 100) + "%";
  }

  // =========================================================================
  //  RENDER
  // =========================================================================
  function draw() {
    ctx.clearRect(0, 0, W, H);

    // tło
    const bg = ctx.createRadialGradient(W / 2, H * 0.3, 50, W / 2, H * 0.5, Math.max(W, H));
    bg.addColorStop(0, "#182040");
    bg.addColorStop(1, "#0b0f1a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // gwiazdy
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(time * s.tw + s.x * 30);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = "#cfe0ff";
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // siatka areny
    ctx.strokeStyle = "rgba(110,168,255,0.06)";
    ctx.lineWidth = 1;
    const gs = 64;
    ctx.beginPath();
    for (let x = 0; x <= W; x += gs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y <= H; y += gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // shake
    ctx.save();
    if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));

    // pickupy
    for (const p of pickups) {
      const pulse = 1 + Math.sin(p.t * 6) * 0.12;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(pulse, pulse);
      ctx.shadowBlur = 16;
      if (p.type === "heart") {
        ctx.shadowColor = "#4ee1a0";
        drawHeart(ctx, 0, 0, 12, "#4ee1a0");
      } else {
        ctx.shadowColor = "#ffd24a";
        drawStar(ctx, 0, 0, 5, 12, 6, "#ffd24a");
      }
      ctx.restore();
    }
    ctx.shadowBlur = 0;

    // cząsteczki (pod jednostkami)
    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life / (p.maxLife || 0.6), 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // przeciwnicy
    enemies.sort((a, b) => a.y - b.y);
    for (const e of enemies) drawMonster(ctx, e, time);

    // gracz (miganie przy obrażeniach)
    if (!(player.hurtCooldown > 0 && Math.floor(time * 12) % 2 === 0)) {
      drawHero(ctx, selectedHero, player.x, player.y, 18, player.angle, time);
    }

    // pociski (świecące)
    for (const b of bullets) {
      ctx.save();
      ctx.shadowBlur = 12; ctx.shadowColor = b.color;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(b.x - b.vx * 0.012, b.y - b.vy * 0.012, b.r * 1.4, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // floaty
    for (const f of floats) {
      ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.fillStyle = f.color;
      ctx.font = `900 ${f.size}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center";
      ctx.shadowBlur = 8; ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.fillText(f.text, f.x, f.y);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";

    ctx.restore();

    // winieta
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  function drawHeart(g, x, y, s, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x, y + s * 0.3);
    g.bezierCurveTo(x, y - s * 0.5, x - s, y - s * 0.5, x - s, y + s * 0.1);
    g.bezierCurveTo(x - s, y + s * 0.6, x, y + s * 0.9, x, y + s * 1.1);
    g.bezierCurveTo(x, y + s * 0.9, x + s, y + s * 0.6, x + s, y + s * 0.1);
    g.bezierCurveTo(x + s, y - s * 0.5, x, y - s * 0.5, x, y + s * 0.3);
    g.fill();
  }
  function drawStar(g, cx, cy, spikes, outer, inner, color) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / (spikes * 2)) * TAU - Math.PI / 2;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
  }

  // =========================================================================
  //  PĘTLA GŁÓWNA
  // =========================================================================
  let last = performance.now();
  function loop(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05; // ogranicz duże skoki

    if (state === "playing") update(dt);
    else time += dt; // żeby tło żyło w menu

    // menu w tle: lekka animacja
    if (state === "playing" || state === "paused" || state === "over") {
      draw();
    } else {
      drawMenuBackground();
    }

    requestAnimationFrame(loop);
  }

  function drawMenuBackground() {
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createRadialGradient(W / 2, H * 0.25, 40, W / 2, H * 0.5, Math.max(W, H));
    bg.addColorStop(0, "#1a2348");
    bg.addColorStop(1, "#0b0f1a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(time * s.tw + s.x * 30);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = "#cfe0ff";
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // dryfujące potwory dekoracyjne
    const demo = ["blob", "runner", "spiker", "tank"];
    for (let i = 0; i < 4; i++) {
      const t = time * 0.2 + i * 1.7;
      const m = {
        type: demo[i],
        x: W * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t + i))),
        y: H * (0.2 + 0.6 * (0.5 + 0.5 * Math.cos(t * 0.8 + i))),
        radius: MONSTERS[demo[i]].radius * 0.8,
        seed: i, hitFlash: 0, health: 99,
      };
      ctx.globalAlpha = 0.5;
      drawMonster(ctx, m, time);
      ctx.globalAlpha = 1;
    }
  }

  requestAnimationFrame(loop);
})();
