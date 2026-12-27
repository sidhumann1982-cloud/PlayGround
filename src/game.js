
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.045);if(mode==='race'&&!paused)updateRace(dt);updateCamera(dt);if(soundOn&&engineOsc){engineOsc.frequency.setTargetAtTime(42+speed*1.15,audioCtx.currentTime,.08);engineGain.gain.setTargetAtTime(.009+speed/17000,audioCtx.currentTime,.1)}renderer.render(scene,camera)}
function updateRace(dt){
  if(countdownTimer>0){countdownTimer-=dt;const n=Math.max(0,Math.ceil(countdownTimer));$('countdown').textContent=n?String(n):'GO!';$('countdown').classList.toggle('go',!n);if(countdownTimer<=0){started=true;setTimeout(()=>$('countdown').classList.add('hidden'),650);toast('RACE STARTED · GO GET THEM')}return}
  if(!started)return;raceTime+=dt;
  const throttle=keys.KeyW||keys.ArrowUp,brake=keys.KeyS||keys.ArrowDown,left=keys.KeyA||keys.ArrowLeft,right=keys.KeyD||keys.ArrowRight;
  const input=(right?1:0)-(left?1:0);steering=THREE.MathUtils.damp(steering,input||steerTouch,5,dt);
  const boosting=nitroHeld&&nitro>0&&throttle;
  const maxSpeed=(difficulty==='rookie'?185:difficulty==='pro'?222:205)*(cars[currentCar].speed/200);
  const accel=difficulty==='pro'?34:42;
  if(throttle)speed+=accel*dt*(boosting?1.7:1);else speed-=dt*(brake?72:(speed>110?15:8));
  if(brake&&speed<0)speed=0;if(!throttle&&!brake)speed=Math.max(0,speed);
  if(boosting){nitro=Math.max(0,nitro-25*dt);speed=Math.min(maxSpeed+35,speed+29*dt);}
  else nitro=Math.min(100,nitro+3.1*dt);
  speed=Math.min(speed,maxSpeed+35);const worldSpeed=speed*.29;
  lateral+=steering*dt*(2.1+worldSpeed*.045);lateral*=Math.max(.92,1-dt*.45);lateral=THREE.MathUtils.clamp(lateral,-8.2,8.2);
  const onRoad=Math.abs(lateral)<6.8;if(!onRoad){speed=Math.max(0,speed-22*dt);health=Math.max(0,health-1.1*dt)}
  const diffScale=difficulty==='rookie'?.78:difficulty==='pro'?1.12:1;
  progress+=(worldSpeed*dt/roadLength)*.22;if(progress>=1){progress-=1;lap++;if(lap>totalLaps){finishRace();return}}
  placeAt(player,progress,lateral);player.rotation.y=carYaw(progress)+steering*.055;
  player.userData.wheels.forEach((w,i)=>{w.rotation.x-=worldSpeed*dt/.39;w.rotation.y=(i===0||i===2)?steering*.12:0});
  bots.forEach((bot,i)=>{if(bot.finished)return;bot.p+=bot.speed*diffScale*dt/roadLength*.22;if(bot.p>=totalLaps){bot.finished=true;bot.p=totalLaps-.001}placeAt(bot.mesh,bot.p%1,bot.lane);bot.mesh.rotation.y=carYaw(bot.p%1);bot.mesh.userData.wheels.forEach(w=>w.rotation.x-=bot.speed*dt/.39);
    const gap=wrappedGap(progress,bot.p%1);if(Math.abs(gap)<.006&&Math.abs(lateral-bot.lane)<2.5&&damagePulse<=0){collision(bot.mesh,false)}});
  updateCops(dt,worldSpeed);
  damagePulse=Math.max(0,damagePulse-dt);const position=1+bots.filter(b=>wrappedGap(progress,b.p%1)<0&&Math.abs(wrappedGap(progress,b.p%1))<.5).length;$('position').innerHTML=`${position}<small>${position===1?'ST':position===2?'ND':position===3?'RD':'TH'}</small>`;
  $('lap').innerHTML=`${String(lap).padStart(2,'0')}<span> / ${String(totalLaps).padStart(2,'0')}</span>`;$('timer').textContent=formatTime(raceTime);
  const mph=Math.round(speed);$('speed-number').textContent=String(mph).padStart(3,'0');$('speed-arc').style.strokeDasharray=`${Math.min(mph/230,1)*367} 490`;
  $('health-value').textContent=`${Math.round(health)}%`;$('health-bar').style.width=`${health}%`;$('health-bar').style.background=health<35?'#ff4651':'var(--acid)';$('nitro-value').textContent=`${Math.round(nitro)}%`;$('nitro-bar').style.width=`${nitro}%`;
  $('heat-level').textContent=String(heat).padStart(2,'0');$('heat-stars').textContent='★'.repeat(Math.min(heat,5))+'☆'.repeat(5-Math.min(heat,5));
  if(raceTime>8&&Math.floor(raceTime/13)+1>heat){heat=Math.min(5,Math.floor(raceTime/13)+1);if(heat>=2&&cops.length<Math.min(3,heat-1))spawnCop()}
  $('cop-status').textContent=cops.length?'PURSUIT IN PROGRESS':'PATROLS NEARBY';$('cop-status').parentElement.classList.toggle('alert',cops.length>0);
  $('speed-warning').textContent=health<25?'ENGINE CRITICAL':Math.abs(lateral)>7?'OFF TRACK':'';
  if(progress>=1)finishRace();drawMinimap();
}
function carYaw(u){const t=roadCurve.getTangentAt(((u%1)+1)%1);return Math.atan2(t.x,t.z)}
function placeAt(obj,u,offset=0){const v=((u%1)+1)%1,p=roadCurve.getPointAt(v),t=roadCurve.getTangentAt(v),side=new THREE.Vector3(t.z,0,-t.x).normalize();obj.position.set(p.x+side.x*offset,.05,p.z+side.z*offset)}
function wrappedGap(a,b){let d=b-a;while(d>.5)d-=1;while(d<-.5)d+=1;return d}
function spawnCop(){const spec={color:0x1d3856,speed:188};const mesh=makeCar(spec,true,true);scene.add(mesh);const cop={mesh,p:(progress-.045+1)%1,lane:(Math.random()>.5?2.2:-2.2),speed:58+heat*3,hitCooldown:0};cops.push(cop);placeAt(mesh,cop.p,cop.lane);toast('POLICE UNIT JOINING THE PURSUIT')}
function updateCops(dt,worldSpeed){
  cops.forEach(c=>{c.hitCooldown=Math.max(0,c.hitCooldown-dt);let gap=wrappedGap(c.p,progress);const desired=gap>.012?worldSpeed+18:worldSpeed-9;c.speed=THREE.MathUtils.damp(c.speed,THREE.MathUtils.clamp(desired,35,92),.8,dt);c.p=(c.p+c.speed*dt/roadLength*.22)%1;
    const targetLane=Math.abs(lateral-c.lane)<2.8?Math.sign(c.lane||1)*4.3:lateral+Math.sign(c.lane||1)*1.7;c.lane=THREE.MathUtils.damp(c.lane,THREE.MathUtils.clamp(targetLane,-5.7,5.7),1.4,dt);placeAt(c.mesh,c.p,c.lane);c.mesh.rotation.y=carYaw(c.p);c.mesh.userData.wheels.forEach(w=>w.rotation.x-=c.speed*dt/.39);
    const dx=c.mesh.position.x-player.position.x,dz=c.mesh.position.z-player.position.z;if(Math.hypot(dx,dz)<3.3&&c.hitCooldown<=0){collision(c.mesh,true);c.hitCooldown=2.5;c.p=(progress-.03+1)%1;c.speed=36}
  });
}
function collision(other,isCop){damagePulse=.7;health=Math.max(0,health-(isCop?16:11));speed=Math.max(0,speed-(isCop?24:17));nitro=Math.max(0,nitro-8);lateral=THREE.MathUtils.clamp(lateral+(Math.random()-.5)*3,-7.5,7.5);toast(isCop?'POLICE IMPACT · VEHICLE DAMAGED':'TRAFFIC COLLISION · VEHICLE DAMAGED');if(health<=0){speed=0;setTimeout(()=>finishRace(),800)}}
function finishRace(){if(finishTriggered)return;finishTriggered=true;started=false;setTimeout(()=>endRace(true),650)}
function updateCamera(dt){
  if(!player)return;const p=player.position,t=roadCurve?.getTangentAt(((progress%1)+1)%1)||new THREE.Vector3(0,0,1);
  if(freeCam&&mode==='race'){const yaw=carYaw(progress)+camYaw+Math.PI;const dist=17;const desired=new THREE.Vector3(p.x+Math.sin(yaw)*dist, p.y+8+camPitch*12,p.z+Math.cos(yaw)*dist);camera.position.lerp(desired,1-Math.exp(-dt*3));camera.lookAt(p.x,p.y+1,p.z);return}
  const dist=mode==='race'?11:15,height=mode==='race'?4.5:7,look=mode==='race'?13:0;
  const desired=new THREE.Vector3(p.x-t.x*dist,p.y+height,p.z-t.z*dist);if(mode==='race')desired.add(new THREE.Vector3(t.z*steering*2,0,-t.x*steering*2));camera.position.lerp(desired,1-Math.exp(-dt*(mode==='race'?4.5:1.4)));const target=new THREE.Vector3(p.x+t.x*look,p.y+1.0,p.z+t.z*look);camera.lookAt(target);
  if(mode!=='race'&&player){player.rotation.y+=dt*.16}
}
function drawMinimap(){const canvas=$('minimap');if(!canvas)return;const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='rgba(4,10,14,.65)';ctx.fillRect(0,0,w,h);const pts=roadCurve?.getPoints(100);if(!pts)return;let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;pts.forEach(p=>{minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z)});const scale=Math.min((w-32)/(maxX-minX),(h-25)/(maxZ-minZ)),ox=(w-(maxX-minX)*scale)/2,oy=(h-(maxZ-minZ)*scale)/2;const trans=p=>[(p.x-minX)*scale+ox,(p.z-minZ)*scale+oy];ctx.beginPath();pts.forEach((p,i)=>{const [x,y]=trans(p);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});ctx.closePath();ctx.strokeStyle='#647076';ctx.lineWidth=9;ctx.stroke();ctx.strokeStyle='#d8ff3e';ctx.lineWidth=1.4;ctx.stroke();
  const dot=(u,color,r)=>{const p=roadCurve.getPointAt(((u%1)+1)%1),[x,y]=trans(p);ctx.beginPath();ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=7;ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0};if(mode==='race'){bots.forEach(b=>dot(b.p%1,'#e8e8e8',2.4));cops.forEach(c=>dot(c.p,'#ff3f53',3));dot(progress,'#d8ff3e',3.7)}else dot(.02,'#d8ff3e',3.7)}
function onResize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight)}
