const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  width: 0, height: 0, running: false,
  playerZ: 0, speed: 0, steer: 0,
  lap: 1, lapLength: 7200,
  keys: {}, raceStart: 0
};

const camera = { x: 0 };
const lanes = [-0.62, -0.31, 0, 0.31, 0.62];
const aiCars = lanes.map((lane, i) => ({
  lane,
  z: 650 + i * 850,
  speed: 0.78 + i * 0.025,
  color: ['#ffcc00', '#29a5ff', '#ea5fff', '#20d6a7', '#ff7043'][i]
}));

function resize() {
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  state.width = innerWidth;
  state.height = innerHeight;
}
addEventListener('resize', resize);
resize();

addEventListener('keydown', e => {
  state.keys[e.key.toLowerCase()] = true;
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key)) e.preventDefault();
});
addEventListener('keyup', e => { state.keys[e.key.toLowerCase()] = false; });

function roadXAt(z) {
  const segment = z / 900;
  return Math.sin(segment * 0.55) * 520 + Math.sin(segment * 1.31) * 210;
}

function project(x, y, z) {
  const horizon = state.height * 0.38;
  const dz = z - state.playerZ;
  const scale = dz > 0 ? 500 / dz : 0;
  const roadCenter = state.width / 2 - roadXAt(state.playerZ) * scale;
  return { x: roadCenter + (x - roadXAt(z)) * scale, y: horizon + y * scale, scale };
}

function poly(points, color) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}

function drawRoad() {
  const sky = ctx.createLinearGradient(0, 0, 0, state.height);
  sky.addColorStop(0, '#091827'); sky.addColorStop(.55, '#506a7d'); sky.addColorStop(1, '#0e1821');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, state.width, state.height);

  ctx.fillStyle = '#101a22';
  for (let i = 0; i < 15; i++) {
    const z = state.playerZ + 500 + i * 650;
    const p = project(0, 0, z);
    if (p.scale > 0) ctx.fillRect(p.x - 850 * p.scale, p.y - 170 * p.scale, 1700 * p.scale, 175 * p.scale);
  }

  for (let i = 0; i < 70; i++) {
    const z1 = state.playerZ + i * 110;
    const z2 = z1 + 110;
    const p1 = project(0, 0, z1);
    const p2 = project(0, 0, z2);
    if (p2.scale <= 0) continue;

    const width1 = 250 * p1.scale;
    const width2 = 250 * p2.scale;
    const alt = Math.floor(z1 / 110) % 2;
    poly([
      {x:p1.x-width1,y:p1.y},{x:p1.x+width1,y:p1.y},
      {x:p2.x+width2,y:p2.y},{x:p2.x-width2,y:p2.y}
    ], alt ? '#2d3439' : '#343b40');

    poly([{x:p1.x-width1,y:p1.y},{x:p1.x-width1+28*p1.scale,y:p1.y},{x:p2.x-width2+28*p2.scale,y:p2.y},{x:p2.x-width2,y:p2.y}], alt ? '#df3030' : '#f4f4ec');
    poly([{x:p1.x+width1,y:p1.y},{x:p1.x+width1-28*p1.scale,y:p1.y},{x:p2.x+width2-28*p2.scale,y:p2.y},{x:p2.x+width2,y:p2.y}], alt ? '#df3030' : '#f4f4ec');

    [-.33, .33].forEach(lane => {
      const a = project(lane * 500, 0, z1);
      const b = project(lane * 500, 0, z2);
      ctx.strokeStyle = 'rgba(255,255,255,.48)';
      ctx.lineWidth = Math.max(1, 3 * p2.scale);
      ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
    });
  }
}

function drawCar(x, z, color, isPlayer = false) {
  const p = project(x, 0, z);
  if (p.scale <= 0) return;
  const w = 150 * p.scale;
  const h = 82 * p.scale;
  if (w < 1) return;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = '#090a0b';
  ctx.fillRect(-w*.58, -h*.12, w*.18, h*.55);
  ctx.fillRect(w*.40, -h*.12, w*.18, h*.55);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-w*.48,0); ctx.lineTo(-w*.38,-h*.55); ctx.lineTo(-w*.17,-h*.88);
  ctx.lineTo(w*.17,-h*.88); ctx.lineTo(w*.38,-h*.55); ctx.lineTo(w*.48,0); ctx.closePath(); ctx.fill();

  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.moveTo(-w*.18,-h*.74); ctx.lineTo(w*.18,-h*.74); ctx.lineTo(w*.25,-h*.43); ctx.lineTo(-w*.25,-h*.43); ctx.fill();

  ctx.fillStyle = '#070707';
  ctx.fillRect(-w*.53,-h*.03,w*.15,h*.12);
  ctx.fillRect(w*.38,-h*.03,w*.15,h*.12);
  ctx.restore();
}

function update(dt) {
  if (!state.running) return;
  const accelerate = state.keys.w || state.keys.arrowup;
  const brake = state.keys.s || state.keys.arrowdown;
  const left = state.keys.a || state.keys.arrowleft;
  const right = state.keys.d || state.keys.arrowright;

  if (accelerate) state.speed += 95 * dt;
  else state.speed -= 28 * dt;
  if (brake) state.speed -= 150 * dt;
  state.speed = Math.max(0, Math.min(310, state.speed));

  const steerTarget = (right ? 1 : 0) - (left ? 1 : 0);
  state.steer += (steerTarget - state.steer) * 8 * dt;
  camera.x += state.steer * (95 + state.speed) * dt;
  camera.x = Math.max(-520, Math.min(520, camera.x));

  state.playerZ += state.speed * dt * 3.2;
  if (state.playerZ > state.lapLength * state.lap) {
    if (state.lap === 3) finishRace();
    else state.lap++;
  }

  aiCars.forEach((car, i) => {
    car.z += state.speed * dt * 3.2 * car.speed;
    if (car.z < state.playerZ - 120) car.z = state.playerZ + 1800 + i * 350;
    if (car.z > state.playerZ + 7800) car.z = state.playerZ - 900;
    car.lane += Math.sin(performance.now() * .0007 + i) * dt * .025;
    car.lane = Math.max(-.72, Math.min(.72, car.lane));
  });
}

function laneToX(lane) { return lane * 760 + roadXAt(state.playerZ + 250); }

function render() {
  drawRoad();
  const cars = aiCars.map(car => ({ z: car.z, x: laneToX(car.lane), color: car.color }))
    .filter(car => car.z > state.playerZ)
    .sort((a,b) => b.z - a.z);
  cars.forEach(car => drawCar(car.x, car.z, car.color));
  drawCar(camera.x, state.playerZ + 250, '#e22d24', true);

  document.getElementById('speed').textContent = Math.round(state.speed);
  document.getElementById('lap').textContent = Math.min(state.lap, 3);
}

function loop() {
  update(1/60);
  render();
  requestAnimationFrame(loop);
}

async function startRace() {
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('finishScreen').classList.add('hidden');
  state.running = false;
  state.playerZ = 0; state.speed = 0; state.lap = 1;
  camera.x = 0;

  const cd = document.getElementById('countdown');
  cd.classList.remove('hidden');
  for (let n = 3; n >= 1; n--) {
    cd.textContent = n;
    await new Promise(r => setTimeout(r, 650));
  }
  cd.textContent = 'GO!';
  await new Promise(r => setTimeout(r, 500));
  cd.classList.add('hidden');
  state.running = true;
  state.raceStart = performance.now();
}

function finishRace() {
  state.running = false;
  const elapsed = (performance.now() - state.raceStart) / 1000;
  const mins = Math.floor(elapsed / 60);
  const secs = (elapsed % 60).toFixed(2).padStart(5, '0');
  document.getElementById('finishTitle').textContent = 'VICTORY';
  document.getElementById('finishStats').textContent = `3 laps — ${mins}:${secs}`;
  document.getElementById('finishScreen').classList.remove('hidden');
}

document.getElementById('startButton').addEventListener('click', startRace);
document.getElementById('restartButton').addEventListener('click', startRace);
loop();
