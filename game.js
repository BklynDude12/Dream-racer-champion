const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  w: 0, h: 0, running: false, finished: false,
  z: 0, speed: 0, lateral: 0, steering: 0,
  lap: 1, lapLength: 7800, raceStart: 0,
  lastTime: 0, keys: {}, flash: 0,
  weatherPhase: 0
};

const colors = ['#ffcc18','#2aa3ff','#9a52ff','#27c7a1','#ff7043'];
const opponents = colors.map((color,i)=>({
  lane: [-.72,-.38,0,.38,.72][i], z: 900+i*1050,
  speed: 1.12+i*.018, targetLane: [-.72,-.38,0,.38,.72][i],
  color, phase:i*1.7
}));

function resize(){
  G.w=canvas.width=innerWidth*devicePixelRatio;
  G.h=canvas.height=innerHeight*devicePixelRatio;
  ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  G.w=innerWidth; G.h=innerHeight;
}
addEventListener('resize',resize); resize();
addEventListener('keydown',e=>{G.keys[e.key.toLowerCase()]=true;if(e.key.startsWith('Arrow'))e.preventDefault();});
addEventListener('keyup',e=>{G.keys[e.key.toLowerCase()]=false;});

function roadX(z){
  const s=z/1300;
  return Math.sin(s*.82)*520+Math.sin(s*1.73)*170+Math.sin(s*.31)*280;
}
function project(x,y,z){
  const horizon=G.h*.36;
  const dz=Math.max(1,z-G.z);
  const scale=540/dz;
  const center=G.w*.5-roadX(G.z)*scale;
  return {x:center+(x-roadX(z))*scale,y:horizon+y*scale,scale};
}
function poly(points,fill,stroke){
  ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
}

function drawSky(){
  const g=ctx.createLinearGradient(0,0,0,G.h*.68);
  g.addColorStop(0,'#07101f');g.addColorStop(.48,'#334f66');g.addColorStop(.72,'#b26d62');g.addColorStop(1,'#18212c');
  ctx.fillStyle=g;ctx.fillRect(0,0,G.w,G.h);

  // Moon
  const moonX=G.w*.78-roadX(G.z)*.01;
  ctx.beginPath();ctx.arc(moonX,G.h*.14,Math.min(G.w,G.h)*.035,0,Math.PI*2);ctx.fillStyle='rgba(255,243,205,.9)';ctx.fill();

  // Skyline and grandstands
  ctx.fillStyle='#111923';
  for(let i=0;i<30;i++){
    const x=(i*137-(G.z*.035)%137)-70;
    const height=18+(i*31%75);
    ctx.fillRect(x,G.h*.34-height,65,height);
  }
}

function drawRoad(){
  drawSky();

  for(let i=68;i>=0;i--){
    const z1=G.z+i*92;
    const z2=z1+92;
    const p1=project(0,0,z1),p2=project(0,0,z2);
    if(p2.scale<=0)continue;
    const w1=285*p1.scale,w2=285*p2.scale;
    const band=Math.floor((z1/92)%2);

    poly([{x:p1.x-w1,y:p1.y},{x:p1.x+w1,y:p1.y},{x:p2.x+w2,y:p2.y},{x:p2.x-w2,y:p2.y}],band?'#252c34':'#2c343b');

    // Red-white curbs
    poly([{x:p1.x-w1,y:p1.y},{x:p1.x-w1+33*p1.scale,y:p1.y},{x:p2.x-w2+33*p2.scale,y:p2.y},{x:p2.x-w2,y:p2.y}],band?'#d93535':'#ebeae2');
    poly([{x:p1.x+w1,y:p1.y},{x:p1.x+w1-33*p1.scale,y:p1.y},{x:p2.x+w2-33*p2.scale,y:p2.y},{x:p2.x+w2,y:p2.y}],band?'#d93535':'#ebeae2');

    // Lane dashes
    [-.5,0,.5].forEach(lane=>{
      if(band===0){
        const a=project(lane*540,0,z1),b=project(lane*540,0,z2);
        ctx.strokeStyle='rgba(240,245,250,.62)';ctx.lineWidth=Math.max(1,3*p2.scale);
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
      }
    });

    // Floodlights
    if(i%7===0){
      const left=project(-780,0,z1),right=project(780,0,z1);
      ctx.strokeStyle='#c8d7df';ctx.lineWidth=Math.max(1,3*p1.scale);
      ctx.beginPath();ctx.moveTo(left.x,left.y);ctx.lineTo(left.x,left.y-130*p1.scale);ctx.stroke();
      ctx.beginPath();ctx.moveTo(right.x,right.y);ctx.lineTo(right.x,right.y-130*p1.scale);ctx.stroke();
      ctx.fillStyle='rgba(230,244,255,.9)';
      ctx.fillRect(left.x-8*p1.scale,left.y-135*p1.scale,16*p1.scale,7*p1.scale);
      ctx.fillRect(right.x-8*p1.scale,right.y-135*p1.scale,16*p1.scale,7*p1.scale);
    }
  }

  // Finish line close to the player
  const start=G.z%G.lapLength;
  if(start<250){
    const p=project(0,0,G.z+500);
    if(p.scale>0){const pw=290*p.scale;for(let c=0;c<10;c++)ctx.fillStyle=c%2?'#f2f2ed':'#101215',ctx.fillRect(p.x-pw+c*pw*.2,p.y, pw*.2,40*p.scale);}
  }
}

function drawCar(x,z,color,isPlayer=false){
  const p=project(x,0,z);if(p.scale<=0)return;
  const w=155*p.scale,h=88*p.scale;if(w<2)return;
  ctx.save();ctx.translate(p.x,p.y);

  // Shadow
  ctx.fillStyle='rgba(0,0,0,.38)';ctx.beginPath();ctx.ellipse(0,-h*.05,w*.58,h*.12,0,0,Math.PI*2);ctx.fill();

  // Wheels
  ctx.fillStyle='#08090b';ctx.fillRect(-w*.59,-h*.18,w*.21,h*.5);ctx.fillRect(w*.38,-h*.18,w*.21,h*.5);

  // Main body
  const body=ctx.createLinearGradient(0,-h,0,0);body.addColorStop(0,color);body.addColorStop(.65,color);body.addColorStop(1,'#11151b');
  ctx.fillStyle=body;ctx.beginPath();ctx.moveTo(-w*.48,0);ctx.lineTo(-w*.39,-h*.57);ctx.lineTo(-w*.18,-h*.92);ctx.lineTo(w*.18,-h*.92);ctx.lineTo(w*.39,-h*.57);ctx.lineTo(w*.48,0);ctx.closePath();ctx.fill();

  // Cockpit and halo
  ctx.fillStyle='#111827';ctx.beginPath();ctx.moveTo(-w*.19,-h*.75);ctx.lineTo(w*.19,-h*.75);ctx.lineTo(w*.27,-h*.43);ctx.lineTo(-w*.27,-h*.43);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#d9dde2';ctx.lineWidth=Math.max(1,2*p.scale);ctx.beginPath();ctx.arc(0,-h*.58,w*.26,Math.PI*1.05,Math.PI*1.95);ctx.stroke();

  // Front and rear details
  ctx.fillStyle='#050607';ctx.fillRect(-w*.44,-h*.03,w*.88,h*.11);
  ctx.fillStyle='#f1efda';ctx.fillRect(-w*.31,-h*.09,w*.62,h*.035);
  if(isPlayer){ctx.fillStyle='rgba(255,255,255,.15)';ctx.fillRect(-w*.48,-h*.91,w*.96,h*.04);}
  ctx.restore();
}

function update(dt){
  if(!G.running)return;
  const accelerate=G.keys.w||G.keys.arrowup;
  const brake=G.keys.s||G.keys.arrowdown;
  const left=G.keys.a||G.keys.arrowleft;
  const right=G.keys.d||G.keys.arrowright;

  if(accelerate)G.speed+=118*dt;else G.speed-=24*dt;
  if(brake)G.speed-=165*dt;
  G.speed=Math.max(0,Math.min(330,G.speed));

  const desired=(right?1:0)-(left?1:0);
  G.steering+=(desired-G.steering)*Math.min(1,7*dt);
  G.lateral+=G.steering*(95+G.speed*.38)*dt;
  G.lateral=Math.max(-610,Math.min(610,G.lateral));

  G.z+=G.speed*dt*3.25;
  G.weatherPhase+=dt;

  if(G.z>=G.lapLength*G.lap){
    if(G.lap>=3)finishRace();else G.lap++;
  }

  opponents.forEach((car,i)=>{
    const rubberBand=G.speed<190?1.08:.98;
    car.z+=G.speed*dt*3.25*car.speed*rubberBand;
    if(Math.random()<.004*dt*60){car.targetLane=(-.72+Math.random()*1.44);}
    car.lane+=(car.targetLane-car.lane)*dt*.42;
    if(car.z<G.z-150)car.z=G.z+1700+i*410;
    if(car.z>G.z+7600)car.z=G.z-500-i*150;

    // Collision slowdown
    const dz=Math.abs(car.z-(G.z+250));
    const dx=Math.abs((car.lane*760+roadX(car.z))-G.lateral);
    if(dz<130&&dx<210&&G.speed>35){G.speed*=.985;G.flash=.12;}
  });
}

function laneX(lane,z){return lane*760+roadX(z);}
function positionNow(){let ahead=1;opponents.forEach(c=>{if(c.z>G.z)ahead++;});return Math.min(6,ahead);}

function render(){
  drawRoad();
  const visible=opponents.map(c=>({...c,x:laneX(c.lane,c.z)})).filter(c=>c.z>G.z).sort((a,b)=>b.z-a.z);
  visible.forEach(c=>drawCar(c.x,c.z,c.color));
  drawCar(G.lateral,G.z+250,'#ed3029',true);

  document.getElementById('speed').textContent=Math.round(G.speed);
  document.getElementById('lap').textContent=Math.min(G.lap,3);
  document.getElementById('position').textContent=positionNow();

  if(G.flash>0){G.flash-=1/60;ctx.fillStyle=`rgba(255,60,45,${G.flash*.8})`;ctx.fillRect(0,0,G.w,G.h);}
}

function frame(time){
  const dt=Math.min(.033,(time-G.lastTime)/1000||1/60);G.lastTime=time;
  update(dt);render();requestAnimationFrame(frame);
}

async function startRace(){
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('finishScreen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  G.running=false;G.finished=false;G.z=0;G.speed=0;G.lateral=0;G.steering=0;G.lap=1;
  opponents.forEach((c,i)=>{c.z=900+i*1050;c.lane=(-.72+i*.36);c.targetLane=c.lane;});
  const cd=document.getElementById('countdown');cd.classList.remove('hidden');
  for(let n=3;n>0;n--){cd.textContent=n;await new Promise(r=>setTimeout(r,650));}
  cd.textContent='GO';await new Promise(r=>setTimeout(r,550));cd.classList.add('hidden');
  G.running=true;G.raceStart=performance.now();
}

function finishRace(){
  if(G.finished)return;G.finished=true;G.running=false;
  const elapsed=(performance.now()-G.raceStart)/1000;
  const place=positionNow();
  document.getElementById('finishTitle').textContent=place===1?'VICTORY':'FINISHED';
  document.getElementById('finishStats').textContent=`P${place} · 3 laps · ${Math.floor(elapsed/60)}:${(elapsed%60).toFixed(2).padStart(5,'0')}`;
  document.getElementById('finishScreen').classList.remove('hidden');
}

document.getElementById('startButton').addEventListener('click',startRace);
document.getElementById('restartButton').addEventListener('click',startRace);
requestAnimationFrame(frame);
