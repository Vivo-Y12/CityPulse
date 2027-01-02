/* ============ CAMERA, ENVIRONMENT, HUD, LOOP ============ */
var camYaw=-0.65,camPitch=0.34,camDist=7.5;
var camTargetSmooth=new THREE.Vector3(11,1.5,2);
var rainObj=null,rainDrops=[],rainPosAttr=null;
var TIME_SPEEDS=[1.2,3,8]; /* default: full 24h day in 20 real minutes (10 day / 10 night) */
var KEY_PREV={};
var mapOpen=false,hudT=0,mapDrawT=0;
var hudCache={};

function createRain(){
  if(rainObj)return;
  var N=IS_MOBILE?420:800;
  var pos=new Float32Array(N*6);
  rainDrops=[];
  for(var i=0;i<N;i++)rainDrops.push({x:rnd(-46,46),y:rnd(0,42),z:rnd(-46,46),s:rnd(24,36)});
  var g=new THREE.BufferGeometry();
  rainPosAttr=new THREE.BufferAttribute(pos,3);
  g.setAttribute('position',rainPosAttr);
  var m=new THREE.LineBasicMaterial({color:0xa9c8e8,transparent:true,opacity:0});
  rainObj=new THREE.LineSegments(g,m);
  rainObj.frustumCulled=false;rainObj.visible=false;
  scene.add(rainObj);
}
function justPressed(code){
  if(keysJustDown[code]){keysJustDown[code]=false;return true;}
  return false;
}
function cycleCamera(){
  P.camPreset=(P.camPreset+1)%3;
  if(P.state==='drive'){
    camDist=[9.5,6.5,6.5][P.camPreset];
    showToast(['📷 Chase camera · far','📷 Chase camera · close','🚗 Driver’s view (left seat, naturally)'][P.camPreset]);
  }else{
    camDist=[7.5,4.5,12][P.camPreset];
    showToast(['📷 Third person','📷 Close third person','📷 Wide view'][P.camPreset]);
  }
  if(P.camPreset===2&&P.state!=='drive')camPitch=0.5;
}
var _camTarget=new THREE.Vector3(),_camOff=new THREE.Vector3(),_camDesired=new THREE.Vector3();
function updateCamera(dt){
  if(P.state==='drive'&&P.camPreset===2&&P.vehicle){
    /* driver's view */
    var v=P.vehicle,p=v.group.position;
    var dx=Math.cos(v.heading),dz=Math.sin(v.heading);
    var lx=-Math.sin(v.heading),lz=Math.cos(v.heading); /* local +Z (right side) */
    camera.position.set(p.x+dx*0.4-lx*0.38,1.52,p.z+dz*0.4-lz*0.38);
    camera.lookAt(p.x+dx*14-P.steer*2,1.15,p.z+dz*14+P.steer*2);
    camTargetSmooth.copy(p);
    return;
  }
  var target=_camTarget;
  var pp=playerPos();
  target.set(pp.x,pp.y+1.7,pp.z);
  if(P.state==='drive'&&P.vehicle){
    target.y+=0.3;
    if(G.elapsed-camDrag.movedAt>2.2&&Math.abs(P.vehicle.speed)>1){
      var desiredYaw=Math.atan2(-Math.cos(P.vehicle.heading),-Math.sin(P.vehicle.heading));
      camYaw=angleToward(camYaw,desiredYaw,dt*1.5);
    }
  }
  if(P.state==='bus'&&P.bus){
    target.y+=1.2;
    if(G.elapsed-camDrag.movedAt>2.2&&Math.abs(P.bus.speed)>1){
      var desiredYaw2=Math.atan2(-Math.cos(P.bus.heading),-Math.sin(P.bus.heading));
      camYaw=angleToward(camYaw,desiredYaw2,dt*1.5);
    }
  }
  if(camTargetSmooth.distanceTo(target)>60)camTargetSmooth.copy(target);
  else camTargetSmooth.lerp(target,Math.min(1,dt*11));
  var off=_camOff.set(
    Math.sin(camYaw)*Math.cos(camPitch),
    Math.sin(camPitch),
    Math.cos(camYaw)*Math.cos(camPitch)).multiplyScalar(camDist);
  var desired=_camDesired.copy(camTargetSmooth).add(off);
  /* camera collision: pull the boom in before it enters a building */
  var boomT=1;
  for(var bt3=0.25;bt3<=1.001;bt3+=0.25){
    var bx3=camTargetSmooth.x+off.x*bt3,bz3=camTargetSmooth.z+off.z*bt3,by3=camTargetSmooth.y+off.y*bt3;
    var hit3=false;
    for(var bi9=0;bi9<buildings.length;bi9++){
      var bb9=buildings[bi9];
      if(by3<bb9.h+0.4&&Math.abs(bx3-bb9.x)<bb9.w/2+0.4&&Math.abs(bz3-bb9.z)<bb9.d/2+0.4){hit3=true;break;}
    }
    if(hit3){boomT=Math.max(0.18,bt3-0.25);break;}
  }
  if(boomT<1)desired.copy(camTargetSmooth).addScaledVector(off,boomT);
  if(desired.y<0.7)desired.y=0.7;
  if(camera.position.distanceTo(desired)>34)camera.position.copy(desired);
  else camera.position.lerp(desired,1-Math.exp(-dt*9));
  if(P.shakeT>0){
    P.shakeT-=dt;
    var s=P.shakeT*0.35;
    camera.position.x+=rnd(-s,s);camera.position.y+=rnd(-s,s)*0.6;camera.position.z+=rnd(-s,s);
  }
  camera.lookAt(camTargetSmooth.x,camTargetSmooth.y,camTargetSmooth.z);
}
function attractCamera(){
  var a=G.elapsed*0.045;
  camera.position.set(Math.cos(a)*44,19+Math.sin(G.elapsed*0.11)*3.5,Math.sin(a)*44);
  camera.lookAt(0,3,0);
}
/* ---------- sky / weather ---------- */
var SKY_STOPS=[
  {h:0,sky:0x0a1424,fog:0x0d1626},{h:4.8,sky:0x0a1424,fog:0x0d1626},
  {h:6,sky:0x51607a,fog:0x6a6a72},{h:7.4,sky:0xd9a06b,fog:0xc9a183},
  {h:9,sky:0x74aee6,fog:0x9dbfdd},{h:16.5,sky:0x6ea8e4,fog:0x97bddd},
  {h:18.4,sky:0xe39a63,fog:0xd9a57e},{h:19.6,sky:0x33415c,fog:0x2c3850},
  {h:20.8,sky:0x0a1424,fog:0x0d1626},{h:24,sky:0x0a1424,fog:0x0d1626}
];
var _cA=new THREE.Color(),_cB=new THREE.Color(),_cF=new THREE.Color();
function skyAt(hour){
  var i=0;
  while(i<SKY_STOPS.length-2&&hour>SKY_STOPS[i+1].h)i++;
  var a=SKY_STOPS[i],b=SKY_STOPS[i+1];
  var t=clamp((hour-a.h)/Math.max(0.01,(b.h-a.h)),0,1);
  _cA.setHex(a.sky);_cB.setHex(b.sky);_cA.lerp(_cB,t);
  _cF.setHex(a.fog);_cB.setHex(b.fog);_cF.lerp(_cB,t);
  return{_cA,_cF};
}
var hemiNight=new THREE.Color(0x33456e),hemiDay=new THREE.Color(0xbfe3ff);
var _sunDir=new THREE.Vector3(), _moonDir=new THREE.Vector3(), _focus0=new THREE.Vector3(0,0,0);
function updateEnvironment(dt){
  var hour=minutesOfDay()/60;
  /* weather state machine runs in real seconds */
  if(G.wxIntensity===undefined)G.wxIntensity=0;
  G.nextWx-=dt;
  if(G.nextWx<=0){
    var r=Math.random();
    var nw=r<0.42?'clear':(r<0.67?'overcast':'rain');
    if(nw==='rain'&&G.weather!=='rain'&&G.started)showToast('🌧️ Rain rolling in — mind the puddles!');
    if(nw==='clear'&&G.weather==='rain'&&G.started)showToast('🌤️ The rain’s clearing up');
    G.weather=nw;G.nextWx=rnd(100,250);
  }
  var wxTarget=G.weather==='rain'?1:(G.weather==='overcast'?0.42:0);
  G.wxIntensity=lerp(G.wxIntensity,wxTarget,Math.min(1,dt*0.22));
  var wx=G.wxIntensity;
  /* sun path */
  var sunA=((hour-6)/12)*Math.PI;
  var elev=Math.sin(sunA);
  var sunDir=_sunDir.set(Math.cos(sunA)*0.85,elev,0.38+0.3*Math.sin(sunA)).normalize();
  var dayF=clamp(elev*1.9+0.12,0,1);
  var nf=clamp((-elev+0.07)*2.6,0,1);
  var focus=PLAYER_POS;
  if(!G.started)focus=_focus0;
  var cloudDim=1-wx*0.55;
  sun.intensity=clamp(elev,0,1)*1.3*cloudDim;
  sun.position.copy(focus).addScaledVector(sunDir,180);
  sun.target.position.copy(focus);
  var moonDir=_moonDir.set(-sunDir.x,clamp(-elev,0.18,1),-sunDir.z).normalize();
  moonLight.intensity=nf*0.28*(1-wx*0.7);
  moonLight.position.copy(focus).addScaledVector(moonDir,160);
  moonLight.target.position.copy(focus);
  hemi.intensity=lerp(0.24,0.8,dayF)*(1-wx*0.12);
  hemi.color.copy(hemiNight).lerp(hemiDay,dayF);
  amb.intensity=lerp(0.16,0.22,dayF);
  var sky=skyAt(hour);
  scene.background.copy(sky._cA); bloomBGInv(scene.background);
  scene.fog.color.copy(sky._cF);
  if(wx>0.03)scene.fog.color.lerp(_cB.setHex(0x7e8b99),wx*0.6);
  scene.fog.near=lerp(130,52,wx)*(1-nf*0.12);
  scene.fog.far=lerp(400,195,wx)*(1-nf*0.08);
  sunBall.position.copy(focus).addScaledVector(sunDir,440);
  sunBall.visible=elev>-0.07;
  sunBall.material.color.setHex(wx>0.5?0xe8d9b0:0xffdf8a).multiplyScalar(2.2); /* HDR sun disc so it blooms */
  moonBall.position.copy(focus).addScaledVector(moonDir,430);
  moonBall.visible=nf>0.3;
  stars.position.copy(focus);
  starMat.opacity=nf*0.9*(1-wx);
  if(wx>0.05)starMat.opacity*=Math.max(0,1-wx*1.4);
  /* clouds */
  cloudMat.color.setHex(0xffffff).lerp(_cB.setHex(0x79828e),wx*0.85);
  cloudMat.opacity=0.78+wx*0.2;
  for(var ci=0;ci<cloudGroups.length;ci++){
    var cg=cloudGroups[ci];
    cg.position.x+=dt*(1.1+wx*2.2);
    if(cg.position.x>300)cg.position.x=-300;
  }
  /* lights at night */
  lampHeadMat.emissiveIntensity=nf*1.9;
  /* volumetric drivers: night opens the volumes, rain densifies them */
  lampVolMat.uniforms.uIntensity.value=nf*(0.15+wx*0.30)*(Q_TIER?Q_TIER.vol:1);
  lampVolMat.uniforms.uTime.value=G.elapsed||0;
  beamVolMat.uniforms.uIntensity.value=clamp((nf-0.12)/0.45,0,1)*0.13*(1+wx*0.5)*(Q_TIER?Q_TIER.vol:1);
  beamVolMat.uniforms.uTime.value=G.elapsed||0;
  if(lampConeIM)lampConeIM.visible=nf>0.04&&(Q_TIER&&Q_TIER.vol>0);
  sunHalo.position.copy(sunBall.position); moonHalo.position.copy(moonBall.position);
  sunHaloMat.opacity=dayF*(0.34+wx*0.25);
  moonHaloMat.opacity=nf*0.32;
  /* color grading drivers: night cools/deepens the grade, weather desaturates it */
  bloomCompositeMat.uniforms.uGradeNight.value=nf;
  bloomCompositeMat.uniforms.uGradeSat.value=(1-wx*0.22)*(1-nf*0.06);
  bloomCompositeMat.uniforms.uVig.value=0.22+nf*0.12+wx*0.04;
  bloomCompositeMat.uniforms.uGrain.value=(0.012+nf*0.010+wx*0.006)*(Q_TIER?Q_TIER.grain:1);
  bloomCompositeMat.uniforms.uGradeTime.value=G.elapsed||0;
  if(window.__lampGlowMat)window.__lampGlowMat.opacity=nf*0.5;
  if(window.__squareLights){for(var sl=0;sl<window.__squareLights.length;sl++)window.__squareLights[sl].intensity=nf*1.15;}
  for(var bi=0;bi<buildingMats.length;bi++)buildingMats[bi].emissiveIntensity=nf*1.3; /* HDR windows so they bloom at night */
  for(var ni2=0;ni2<nightGlowMats.length;ni2++)nightGlowMats[ni2].emissiveIntensity=nf*1.5;
  headMat.color.setHex(nf>0.35?0xfff3bc:0xd6d6c6);
  tailMat.color.setHex(nf>0.35?0xff3b30:0x7d1616);
  headGlowMat.opacity=nf*0.15;
  var flashPhase=Math.floor(G.elapsed*2.4)%2;
  LB_A.color.setHex(flashPhase?0x2b6bff:0x0a1e4d).multiplyScalar(flashPhase?3.5:1.0); /* HDR lightbar flash blooms; dim side stays dark */
  LB_B.color.setHex(flashPhase?0x0a1e4d:0x2b6bff).multiplyScalar(flashPhase?1.0:3.5);
  /* wet roads */
  var dk=1-wx*0.3;
  roadMat.color.setRGB(dk,dk,dk+wx*0.04);
  var dk2=1-wx*0.16;
  paveMat.color.setRGB(dk2,dk2,dk2);
  roadMat.roughness=1-wx*0.45; /* wet PBR sheen: rain drops roughness so the sun glints */
  paveMat.roughness=1-wx*0.35;
  ringRoadMat.roughness=1-wx*0.45; discMat.roughness=1-wx*0.45;
  seaNorTex.offset.set(G.elapsed*0.008,G.elapsed*0.005); /* drifting water normals */
  riverNorTex.offset.set(G.elapsed*0.025,0);
  /* rain lines */
  if(rainObj){
    rainObj.visible=wx>0.04;
    if(rainObj.visible){
      rainObj.material.opacity=wx*0.5;
      rainObj.position.set(focus.x,0,focus.z);
      var rLim=Math.max(1,Math.floor(rainDrops.length*(Q_TIER?Q_TIER.rain:1)));
      rainObj.geometry.setDrawRange(0,rLim*2);
      var pos=rainPosAttr.array;
      for(var ri=0;ri<rLim;ri++){
        var d=rainDrops[ri];
        d.y-=d.s*dt;d.x+=3.2*dt;
        if(d.y<0||d.x>47){d.y=rnd(28,44);d.x=rnd(-46,30);d.z=rnd(-46,46);}
        pos[ri*6]=d.x;pos[ri*6+1]=d.y;pos[ri*6+2]=d.z;
        pos[ri*6+3]=d.x+0.22;pos[ri*6+4]=d.y-1.15;pos[ri*6+5]=d.z;
      }
      rainPosAttr.needsUpdate=true;
    }
  }
  if(AU.rainGain&&AU.ctx&&AU.ctx.state==='running')AU.rainGain.gain.setTargetAtTime(wx*0.15,AU.ctx.currentTime,0.2);
  /* birdsong by day */
  if(G.started&&nf<0.3&&wx<0.3&&AU.ctx&&AU.ctx.state==='running'){
    AU.birdT-=dt;
    if(AU.birdT<=0){auBird();AU.birdT=rnd(4,15);}
  }
  /* clock tower hands */
  if(clockHands){
    var mins=minutesOfDay();
    clockHands.hour.rotation.z=-((mins/60)%12)/12*Math.PI*2;
    clockHands.min.rotation.z=-(mins%60)/60*Math.PI*2;
  }
  G.tempC=Math.round(6+Math.max(0,Math.sin((hour-9)/24*Math.PI*2))*7-wx*3);
}
function processKeys(){
  var eJust=justPressed('KeyE');var enJust=justPressed('Enter');
  if(eJust||enJust){
    P.currentInteract=computeInteract();
    doInteract();
  }
  if(justPressed('Space')&&P.state==='walk')P.jumpQueued=true;
  if(justPressed('KeyC'))cycleCamera();
  if(justPressed('KeyL')&&P.vehicle&&P.state==='drive'){
    P.vehicle._lightsOn=!P.vehicle._lightsOn;
    showToast(P.vehicle._lightsOn?'💡 Lights on':'💡 Lights off (they’ll pop on at night)');
  }
  if(justPressed('KeyH')&&P.state==='drive')auHorn(0);
  if(justPressed('KeyM'))toggleMap();
  var pJust=justPressed('KeyP');var escJust=justPressed('Escape');
  if(pJust||escJust){
    if(mapOpen){toggleMap(false);return;}
    if(el('helpMenu').classList.contains('on')){el('helpMenu').classList.remove('on');return;}
    togglePause();
  }
}
/* ---------- HUD ---------- */
function setText(id,txt){
  if(hudCache[id]!==txt){hudCache[id]=txt;el(id).textContent=txt;}
}
function showTicker(txt,dur){
  var t=el('ticker');t.textContent=txt;t.classList.add('show');
  G.tickerUntil=G.elapsed+(dur||7.5);
}
function showToast(txt){
  var t=el('toast');t.textContent=txt;t.classList.add('show');
  G.toastUntil=G.elapsed+4;
}
function updateHUD(){
  setText('money',fmtMoney(G.money));
  var d=gameDate();
  var hh=String(d.getHours()).padStart(2,'0'),mm=String(d.getMinutes()).padStart(2,'0');
  setText('clock','🕘 '+hh+':'+mm);
  setText('dateLine',d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}));
  var hour=minutesOfDay()/60;
  var wxTxt;
  if(G.weather==='rain')wxTxt='🌧️ Rain · '+G.tempC+'°C';
  else if(G.weather==='overcast')wxTxt='☁️ Cloudy · '+G.tempC+'°C';
  else wxTxt=(hour>19||hour<6?'🌙 Clear night':'☀️ Clear')+' · '+G.tempC+'°C';
  setText('wxLine',wxTxt);
  var ep=Math.round(G.energy);
  setText('energyVal',ep+'%');
  var eb=el('energyBar');
  eb.style.width=ep+'%';
  eb.style.background=ep<25?'#e63946':'#ffb020';
  var driving=P.state==='drive';
  el('driveMeters').style.display=driving?'block':'none';
  el('speedo').style.display=driving?'flex':'none';
  el('jobBadge').style.display=JOB.active?'inline-block':'none';
  var wb=el('wantedBadge');
  if(wb){
    var wLvl=G.wanted||0;
    if(wLvl>0){wb.style.display='block';wb.textContent='★'.repeat(wLvl);}
    else wb.style.display='none';
  }
  if(driving&&P.vehicle){
    var v=P.vehicle;
    el('fuelBar').style.width=Math.round(v.fuel*100)+'%';
    el('fuelBar').style.background=v.fuel<0.15?'#e63946':'#4aa3ff';
    setText('fuelVal',Math.round(v.fuel*100)+'%');
    el('dmgBar').style.width=Math.round(v.damage)+'%';
    setText('dmgVal',Math.round(v.damage)+'%');
    setText('speedoNum',String(Math.round(Math.abs(v.speed*2.237))));
    setText('gearLbl',v.speed<-0.3?'REVERSE':(v.speed>0.3?'DRIVE':'PARK'));
  }
  var pp=playerPos();
  setText('locLabel','📍 '+roadLabelAt(pp.x,pp.z));
  /* interact prompt */
  var prompt=el('interactPrompt');
  if(P.state==='walk'||P.state==='drive'||P.state==='bus'){
    P.currentInteract=computeInteract();
    var c=P.currentInteract;
    if(c){
      prompt.style.display='block';
      var lbl=c.label;
      if(P.state==='drive'&&P.vehicle&&P.vehicle.fuel<=0.001&&Math.abs(P.vehicle.speed)<0.6)
        lbl='⛽ Roadside fuel (£30)';
      setText('interactText',lbl);
    }else prompt.style.display='none';
  }else prompt.style.display='none';
  /* job target arrow */
  var ta=el('targetArrow');
  var tp=jobTargetPoint();
  if(tp&&JOB.active){
    var dist=dist2d(pp.x,pp.z,tp.x,tp.z);
    if(dist>14){
      ta.style.display='flex';
      var phiT=Math.atan2(tp.x-pp.x,tp.z-pp.z);
      var F=cameraForwardGround();
      var phiC=Math.atan2(F.x,F.z);
      var rel=wrapAngle(phiT-phiC);
      var R=IS_TOUCH?86:120;
      ta.style.transform='translate('+(-Math.sin(rel)*R).toFixed(1)+'px,'+(-Math.cos(rel)*R).toFixed(1)+'px)';
      el('targetArrChar').style.transform='rotate('+(-rel*180/Math.PI).toFixed(1)+'deg)';
    }else ta.style.display='none';
  }else ta.style.display='none';
  updateJobCard(false);
}
function updateJobCard(force){
  var card=el('jobCard');
  if(!card)return;
  if(JOB.active){
    var a=JOB.active;
    card.style.display='block';
    var bname=function(b){return b.name||'a house';};
    if(a.type==='taxi'){
      setText('jobTitle','🚕 Taxi job');
      if(a.phase==='pickup')setText('jobText','Pick up your passenger at '+bname(a.pickupB)+' ('+roadLabelAt(a.pickupPt.x,a.pickupPt.z)+') and stop by the gold beacon.');
      else setText('jobText','Take your passenger to '+bname(a.destB)+' ('+roadLabelAt(a.destPt.x,a.destPt.z)+'). Mind the tip!');
    }else{
      setText('jobTitle','📦 Delivery job');
      if(a.phase==='pickup')setText('jobText','Collect the parcel from '+bname(a.pickupB)+' — stop in the gold beacon.');
      else setText('jobText','Deliver to '+bname(a.destB)+' ('+roadLabelAt(a.destPt.x,a.destPt.z)+'). On foot works too!');
    }
    var tp=jobTargetPoint();
    var pp=playerPos();
    setText('jobDist','📍 '+Math.round(dist2d(pp.x,pp.z,tp.x,tp.z))+' m away · est. '+fmtMoney(a.est));
    setText('jobAction','📍 Locate');
  }else if(JOB.offer){
    var o=JOB.offer;
    card.style.display='block';
    setText('jobTitle',o.type==='taxi'?'💼 Taxi job available':'💼 Delivery job available');
    if(o.type==='taxi')setText('jobText','Pick up at '+roadLabelAt(o.pickupPt.x,o.pickupPt.z)+' → drop off on '+roadLabelAt(o.destPt.x,o.destPt.z)+'. Est. '+fmtMoney(o.est));
    else setText('jobText','Parcel from '+roadLabelAt(o.pickupPt.x,o.pickupPt.z)+' → deliver to '+roadLabelAt(o.destPt.x,o.destPt.z)+'. Est. '+fmtMoney(o.est));
    setText('jobDist','⏳ Offer expires soon — tap Accept!');
    setText('jobAction','✓ Accept');
  }else{
    card.style.display='none';
  }
}
/* ---------- maps: pre-rendered island base + dynamic layer.
   Minimap: large, player-centred at street zoom, north-up, retina-crisp.
   Big map: drag to pan, wheel to zoom at the cursor, double-click/buttons recentre. ---------- */
var MAP_WORLD_R=215, MAP_BASE=IS_MOBILE?2048:3072, mapBase=null;
var mapView={cx:0,cz:0,r:118};
var MAP_VIEW_MAX=198; /* square beach edge: at max zoom-out the square city fills the frame edge-to-edge */
var gpsPin=null,lastPinT=0; /* custom GPS pin dropped by clicking the big map {x,z} */
function gpsSnap(x,z){
  var best=null,bd=1e18;
  for(var i=0;i<4;i++){
    var dv=Math.abs(x-ROADS[i]);
    if(dv<bd){bd=dv;best={x:ROADS[i],z:clamp(z,-AVENUE_EDGE,AVENUE_EDGE),axis:'V'};}
    var dh=Math.abs(z-ROADS[i]);
    if(dh<bd){bd=dh;best={x:clamp(x,-AVENUE_EDGE,AVENUE_EDGE),z:ROADS[i],axis:'H'};}
  }
  return best;
}
function gpsRoutePoints(x1,z1,x2,z2){
  if(dist2d(x1,z1,x2,z2)<25)return [{x:x1,z:z1},{x:x2,z:z2}]; /* pin is right here: no road detour needed */
  /* road-following route: out to the nearest avenue, along the grid, in to the pin.
     Vertical legs run on avenue centre-lines, so the river is crossed on bridges. */
  var a=gpsSnap(x1,z1),b=gpsSnap(x2,z2),pts=[{x:x1,z:z1}];
  function pushPt(px,pz){var l=pts[pts.length-1];if(dist2d(l.x,l.z,px,pz)>0.5)pts.push({x:px,z:pz});}
  pushPt(a.x,a.z);
  if(a.axis==='V'&&b.axis==='H'){pushPt(a.x,b.z);}
  else if(a.axis==='H'&&b.axis==='V'){pushPt(b.x,a.z);}
  else if(a.axis==='V'){
    var midZ=ROADS[0],bd2=1e18;
    for(var i2=0;i2<4;i2++){var dd2=Math.abs(ROADS[i2]-(a.z+b.z)/2);if(dd2<bd2){bd2=dd2;midZ=ROADS[i2];}}
    pushPt(a.x,midZ);pushPt(b.x,midZ);
  }else{
    var midX=ROADS[0],bd3=1e18;
    for(var i3=0;i3<4;i3++){var dd3=Math.abs(ROADS[i3]-(a.x+b.x)/2);if(dd3<bd3){bd3=dd3;midX=ROADS[i3];}}
    pushPt(midX,a.z);pushPt(midX,b.z);
  }
  pushPt(b.x,b.z);pushPt(x2,z2);
  return pts;
}
function renderMapBase(sq,size){
  var cv=document.createElement('canvas'); cv.width=size; cv.height=size;
  var ctx=cv.getContext('2d'), sc=size/(MAP_WORLD_R*2);
  function X(x){return (x+MAP_WORLD_R)*sc;}
  function Z(z){return (z+MAP_WORLD_R)*sc;}
  var seaG=ctx.createRadialGradient(size/2,size/2,size*0.16,size/2,size/2,size*0.52);
  seaG.addColorStop(0,'#8ab6d9'); seaG.addColorStop(1,'#5d90c2');
  ctx.fillStyle=seaG; ctx.fillRect(0,0,size,size);
  /* square land on BOTH bases: the minimap frame stays circular, but the city
     inside it is the rebuilt square city (square beach + square land) */
  ctx.fillStyle='#ead9ac'; ctx.fillRect(X(-198),Z(-198),396*sc,396*sc);
  ctx.fillStyle='#e4ecd9'; ctx.fillRect(X(-190),Z(-190),380*sc,380*sc);
  ctx.fillStyle='rgba(150,170,200,0.20)'; ctx.fillRect(X(104),Z(-190),86*sc,86*sc); /* Eastbrook business tint */
  ctx.fillStyle='rgba(190,170,130,0.22)'; ctx.fillRect(X(104),Z(104),86*sc,86*sc); /* South Dock industrial tint */
  ctx.fillStyle='rgba(210,180,140,0.16)'; ctx.fillRect(X(-190),Z(-190),86*sc,86*sc); /* Northgate residential tint */
  ctx.fillStyle='rgba(140,190,140,0.20)'; ctx.fillRect(X(-190),Z(104),86*sc,86*sc); /* Riverside tint */
  ctx.fillStyle='#8fc3e8'; ctx.fillRect(X(-190),Z(122),380*sc,14*sc); /* river across the full square width; roads paint bridges over it */
  ctx.fillStyle='#aed8a2'; ctx.fillRect(X(42),Z(42),48*sc,48*sc); /* park */
  ctx.fillStyle='#8fc3e8'; ctx.beginPath(); ctx.ellipse(X(74),Z(76),8*sc,6*sc,0,0,7); ctx.fill();
  ctx.fillStyle='#e7e0cb'; ctx.fillRect(X(-20),Z(-20),40*sc,40*sc); /* square */
  for(var bi=0;bi<buildings.length;bi++){ var b=buildings[bi]; /* two-tone blocks */
    ctx.fillStyle=(bi%3===0)?'#b3bec8':'#c7cfd7';
    ctx.fillRect(X(b.x-b.w/2),Z(b.z-b.d/2),Math.max(2,b.w*sc),Math.max(2,b.d*sc)); }
  /* no circular ring road on the map either: the square avenues below are the whole network */
  for(var rp2=0;rp2<2;rp2++){
    for(var r=0;r<4;r++){
      ctx.strokeStyle=rp2===0?'#9fa9b2':'#f8fafb';
      ctx.lineWidth=roadHalf(r)*2*sc+(rp2===0?3:0);
      ctx.beginPath(); ctx.moveTo(X(-AVENUE_EDGE),Z(ROADS[r])); ctx.lineTo(X(AVENUE_EDGE),Z(ROADS[r])); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(ROADS[r]),Z(-AVENUE_EDGE)); ctx.lineTo(X(ROADS[r]),Z(AVENUE_EDGE)); ctx.stroke();
    } }
  ctx.strokeStyle='rgba(120,130,140,0.55)'; ctx.lineWidth=Math.max(1,sc*0.6); ctx.setLineDash([5*sc,6*sc]);
  for(var r2=0;r2<4;r2++){
    ctx.beginPath(); ctx.moveTo(X(-AVENUE_EDGE),Z(ROADS[r2])); ctx.lineTo(X(AVENUE_EDGE),Z(ROADS[r2])); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(ROADS[r2]),Z(-AVENUE_EDGE)); ctx.lineTo(X(ROADS[r2]),Z(AVENUE_EDGE)); ctx.stroke();
  }
  ctx.setLineDash([]);
  return cv;
}
function getMapBase(sq){ /* one shared base for both frames (sq kept for call-site compatibility) */ if(!mapBase)mapBase=renderMapBase(true,MAP_BASE); return mapBase; }
function clampMapView(){
  var lim=Math.max(0,MAP_VIEW_MAX-mapView.r);
  mapView.cx=clamp(mapView.cx,-lim,lim); mapView.cz=clamp(mapView.cz,-lim,lim);
}
function drawMapDynamic(ctx,size,cx,cz,viewR,labels,round){
  var sc=size/(viewR*2);
  function X(x){return (x-cx+viewR)*sc;}
  function Z(z){return (z-cz+viewR)*sc;}
  /* label collision avoidance (big-map text): every placed text rect is registered
     and later labels pick the first candidate spot that is free and inside the canvas */
  var placedRects=[];
  function makeTextRect(tx,ty,tw,fs,align){
    var rx1,rx2;
    if(align==='left'){rx1=tx;rx2=tx+tw;}
    else if(align==='right'){rx1=tx-tw;rx2=tx;}
    else{rx1=tx-tw/2;rx2=tx+tw/2;}
    return {x1:rx1-2,y1:ty-fs*0.85-2,x2:rx2+2,y2:ty+fs*0.3+2};
  }
  function rectFree(r,pad){
    pad=pad||2;
    if(r.x1<2||r.y1<2||r.x2>size-2||r.y2>size-2)return false;
    for(var i=0;i<placedRects.length;i++){
      var o=placedRects[i];
      if(r.x1-pad<o.x2&&r.x2+pad>o.x1&&r.y1-pad<o.y2&&r.y2+pad>o.y1)return false;
    }
    return true;
  }
  /* POIs */
  var majors={'🏥':1,'🚓':1,'🚒':1,'⛽':1,'🛒':1,'🎒':1,'🏛️':1,'⛪':1,'🌳':1};
  var majorPois=[];
  pois.forEach(function(p){
    if(labels){
      ctx.font=clamp(9*sc,12,44)+'px serif'; ctx.textAlign='left';
      ctx.fillText(p.icon||'',X(p.x)-6*sc*0.3,Z(p.z)+4*sc*0.3);
      if(majors[p.icon])majorPois.push(p);
    }else{
      ctx.fillStyle='#3d4f61';
      ctx.beginPath(); ctx.arc(X(p.x),Z(p.z),Math.max(1.5,clamp(1.1*sc,1.5,4)),0,7); ctx.fill();
    }
  });
  /* major labels drawn after ALL icons so no icon can paint over a name */
  majorPois.forEach(function(p){
    var pfs=clamp(5.6*sc,10,30);
    ctx.font='600 '+pfs+'px Arial';
    var ptw=ctx.measureText(p.name).width;
    var px0=X(p.x), pz0=Z(p.z);
    var pcands=[['left',9,4],['left',9,-pfs-2],['right',-9,4],['right',-9,-pfs-2],['center',0,-9],['center',0,pfs+11],['left',9,pfs+11],['right',-9,pfs+11]];
    var pplace=null;
    for(var pc=0;pc<pcands.length;pc++){
      var pa=pcands[pc][0], pdx=pcands[pc][1], pdy=pcands[pc][2];
      var pr=makeTextRect(px0+pdx,pz0+pdy,ptw,pfs,pa);
      if(rectFree(pr,2)){pplace={align:pa,x:px0+pdx,y:pz0+pdy,r:pr};break;}
    }
    if(!pplace){ /* last resort: default spot clamped inside the canvas */
      var lx2=clamp(px0+9,4,size-4-ptw), ly2=clamp(pz0+4,pfs+3,size-3);
      pplace={align:'left',x:lx2,y:ly2,r:makeTextRect(lx2,ly2,ptw,pfs,'left')};
    }
    placedRects.push(pplace.r);
    ctx.textAlign=pplace.align; ctx.fillStyle='#22303d';
    ctx.strokeStyle='rgba(255,255,255,0.85)'; ctx.lineWidth=3;
    ctx.strokeText(p.name,pplace.x,pplace.y);
    ctx.fillText(p.name,pplace.x,pplace.y);
    ctx.fillStyle='#fff';
  });
    for(var bs=0;bs<busStops.length;bs++){
    ctx.fillStyle='#3b82f6';
    var bsz=clamp(0.9*sc,2,6);
    ctx.fillRect(X(busStops[bs].x)-bsz,Z(busStops[bs].z)-bsz,bsz*2,bsz*2);
  }
  /* vehicles */
  for(var vi=0;vi<vehicles.length;vi++){
    var v=vehicles[vi], vp=v.group.position;
    if(v.lightbarOn){
      ctx.fillStyle=Math.floor(G.elapsed*2.4)%2?'#3b82f6':'#ef4444';
      ctx.beginPath(); ctx.arc(X(vp.x),Z(vp.z),clamp(1.15*sc,2.4,7),0,7); ctx.fill();
    }else if(v.type==='bus'){
      ctx.fillStyle='#e63946';
      var bw=clamp(2*sc,3,9), bh=clamp(1.4*sc,2.4,6.5);
      ctx.fillRect(X(vp.x)-bw/2,Z(vp.z)-bh/2,bw,bh);
    }else if(v.mode!=='parked'){
      ctx.fillStyle='#3a4652';
      ctx.beginPath(); ctx.arc(X(vp.x),Z(vp.z),clamp(0.75*sc,1.6,5),0,7); ctx.fill();
    }
  }
  /* job target: pulsing ring on screen, gold rim arrow when off-screen */
  var tp=jobTargetPoint();
  if(tp){
    if(Math.abs(tp.x-cx)<=viewR&&Math.abs(tp.z-cz)<=viewR){
      ctx.strokeStyle='#ffd75e'; ctx.lineWidth=clamp(0.9*sc,2,5);
      ctx.beginPath(); ctx.arc(X(tp.x),Z(tp.z),clamp(3*sc,7,20)*(1+0.18*Math.sin(G.elapsed*5)),0,7); ctx.stroke();
    }else{
      var angT=Math.atan2(tp.z-cz,tp.x-cx), inset=clamp(4*sc,10,24);
      var adx=Math.cos(angT), ady=Math.sin(angT), tt;
      if(round){ tt=size/2-inset; }
      else{ var halfIn=size/2-inset; tt=Math.min(halfIn/Math.max(0.001,Math.abs(adx)),halfIn/Math.max(0.001,Math.abs(ady))); }
      ctx.save();
      ctx.translate(size/2+adx*tt,size/2+ady*tt); ctx.rotate(angT);
      var al=clamp(3.2*sc,9,18);
      ctx.fillStyle='#ffd75e'; ctx.strokeStyle='#7a5b00'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.moveTo(al,0); ctx.lineTo(-al*0.6,-al*0.55); ctx.lineTo(-al*0.6,al*0.55); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
/* road labels: slide along the road until clear of POI/other road labels */
  if(labels){
    var roadFs=clamp(7*sc,11,32);
    ctx.font='700 '+roadFs+'px Arial'; ctx.textAlign='center';
    ctx.strokeStyle='rgba(255,255,255,0.8)'; ctx.lineWidth=3;
    for(var lr=0;lr<4;lr++){
      ctx.fillStyle='#2c3a47';
      var t1=ROAD_NAMES_Z[lr], tw1=ctx.measureText(t1).width;
      var hCands=[0,-58,58,-84,84,-112,112];
      var hy=Z(ROADS[lr])-3, hDone=null;
      for(var hc=0;hc<hCands.length;hc++){
        var hr=makeTextRect(X(hCands[hc]),hy,tw1,roadFs,'center');
        if(rectFree(hr,2)){hDone={x:X(hCands[hc]),r:hr};break;}
      }
      if(!hDone)hDone={x:X(0),r:makeTextRect(X(0),hy,tw1,roadFs,'center')};
      placedRects.push(hDone.r);
      ctx.strokeText(t1,hDone.x,hy); ctx.fillText(t1,hDone.x,hy);
      var t2=ROAD_NAMES_X[lr], tw2=ctx.measureText(t2).width;
      var vCands=[0,58,-58,84,-84,108,-108,40,-40];
      var vx=X(ROADS[lr])+4, vDone=null;
      for(var vc=0;vc<vCands.length;vc++){
        var vr={x1:vx-roadFs/2-2,y1:Z(vCands[vc])-tw2/2-2,x2:vx+roadFs/2+2,y2:Z(vCands[vc])+tw2/2+2};
        if(rectFree(vr,2)){vDone={z:vCands[vc],r:vr};break;}
      }
      if(!vDone)vDone={z:0,r:{x1:vx-roadFs/2-2,y1:Z(0)-tw2/2-2,x2:vx+roadFs/2+2,y2:Z(0)+tw2/2+2}};
      placedRects.push(vDone.r);
      ctx.save();
      ctx.translate(vx,Z(vDone.z)); ctx.rotate(-Math.PI/2);
      ctx.strokeText(t2,0,0); ctx.fillText(t2,0,0);
      ctx.restore();
    }
    /* district labels on the zoomed-out big map: centre clamped so the full
       name stays inside the canvas (east districts used to clip at the border) */
    if(viewR>85&&typeof DISTRICTS!=='undefined'){
      var dFs=clamp(6.2*sc,11,32);
      ctx.font='800 '+dFs+'px Arial'; ctx.textAlign='center';
      ctx.strokeStyle='rgba(255,255,255,0.85)'; ctx.lineWidth=3.5;
      DISTRICTS.forEach(function(d){
        if(Math.abs(d.x-cx)<=viewR&&Math.abs(d.z-cz)<=viewR){
          var dtw=ctx.measureText(d.name).width;
          var dOffs=[[0,0],[0,-dFs-8],[0,dFs+8],[-16,0],[16,0],[0,-2*dFs-12],[0,2*dFs+12]];
          var dCh=null;
          for(var dc=0;dc<dOffs.length;dc++){
            var dlx=clamp(X(d.x)+dOffs[dc][0],dtw/2+8,size-dtw/2-8);
            var dly=clamp(Z(d.z)+dOffs[dc][1],dFs+5,size-5);
            var dr=makeTextRect(dlx,dly,dtw,dFs,'center');
            if(rectFree(dr,2)){dCh={x:dlx,y:dly,r:dr};break;}
          }
          if(!dCh){
            var dlx2=clamp(X(d.x),dtw/2+8,size-dtw/2-8), dly2=clamp(Z(d.z),dFs+5,size-5);
            dCh={x:dlx2,y:dly2,r:makeTextRect(dlx2,dly2,dtw,dFs,'center')};
          }
          placedRects.push(dCh.r);
          ctx.fillStyle='rgba(44,58,71,0.82)';
          ctx.strokeText(d.name,dCh.x,dCh.y); ctx.fillText(d.name,dCh.x,dCh.y);
        }
      });
    }
        /* scale bar (50 m) */
    var sbw=50*sc, sbx=size*0.045, sby=size*0.955;
    ctx.strokeStyle='rgba(34,48,61,0.9)'; ctx.lineWidth=clamp(0.7*sc,1.5,4);
    ctx.beginPath(); ctx.moveTo(sbx,sby); ctx.lineTo(sbx+sbw,sby);
    ctx.moveTo(sbx,sby-4); ctx.lineTo(sbx,sby+4); ctx.moveTo(sbx+sbw,sby-4); ctx.lineTo(sbx+sbw,sby+4); ctx.stroke();
    ctx.font='700 '+clamp(4.6*sc,10,24)+'px Arial'; ctx.fillStyle='#22303d'; ctx.textAlign='left';
    ctx.fillText('50 m',sbx,sby-clamp(2*sc,5,12));
  }
  /* live event icons (fire / accident / roadworks / chase / market day) */
  var evIcon=function(ex,ez,icon){
    if(Math.abs(ex-cx)>viewR||Math.abs(ez-cz)>viewR)return;
    ctx.font=clamp(6*sc,13,34)+'px serif'; ctx.textAlign='center';
    ctx.fillText(icon,X(ex),Z(ez)+clamp(2*sc,4,10));
  };
  if(typeof EV!=='undefined'){
    if(EV.fire&&EV.fire.building)evIcon(EV.fire.building.door.x,EV.fire.building.door.z,'\u{1F525}');
    if(EV.accident)evIcon(EV.accident.cx,EV.accident.cz,'\u{1F4A5}');
    if(EV.jam&&EV.jam.pos)evIcon(EV.jam.pos.x,EV.jam.pos.z,'\u{1F6A7}');
    if(EV.chase&&EV.chase.suspect)evIcon(EV.chase.suspect.group.position.x,EV.chase.suspect.group.position.z,'\u{1F693}');
  }
  if(typeof marketActive!=='undefined'&&marketActive)evIcon(0,0,'\u{1F9FA}');
  /* GPS pin + road route on both maps */
  if(gpsPin){
    var gp0=playerPos(),route=gpsRoutePoints(gp0.x,gp0.z,gpsPin.x,gpsPin.z);
    ctx.strokeStyle='#f59e0b'; ctx.lineWidth=clamp(0.9*sc,2,5); ctx.setLineDash([clamp(2.4*sc,5,12),clamp(1.8*sc,4,9)]);
    ctx.beginPath();
    route.forEach(function(pt,i){if(i===0)ctx.moveTo(X(pt.x),Z(pt.z));else ctx.lineTo(X(pt.x),Z(pt.z));});
    ctx.stroke(); ctx.setLineDash([]);
    if(Math.abs(gpsPin.x-cx)<=viewR&&Math.abs(gpsPin.z-cz)<=viewR){
      ctx.font=clamp(7*sc,14,36)+'px serif'; ctx.textAlign='center';
      ctx.fillText('\u{1F4CD}',X(gpsPin.x),Z(gpsPin.z));
      if(labels){
        ctx.font='700 '+clamp(5*sc,11,24)+'px Arial'; ctx.fillStyle='#7a4a00';
        ctx.strokeStyle='rgba(255,255,255,0.85)'; ctx.lineWidth=3;
        var gdTxt=Math.round(dist2d(gp0.x,gp0.z,gpsPin.x,gpsPin.z))+' m';
        ctx.strokeText(gdTxt,X(gpsPin.x),Z(gpsPin.z)-clamp(4*sc,10,20));
        ctx.fillText(gdTxt,X(gpsPin.x),Z(gpsPin.z)-clamp(4*sc,10,20));
        ctx.fillStyle='#fff';
      }
    }
  }
  /* player arrow */
  var pp=playerPos(), dirx, dirz;
  if(P.state==='drive'&&P.vehicle){dirx=Math.cos(P.vehicle.heading);dirz=Math.sin(P.vehicle.heading);}
  else if(P.state==='bus'&&P.bus){dirx=Math.cos(P.bus.heading);dirz=Math.sin(P.bus.heading);}
  else{dirx=Math.sin(P.heading);dirz=Math.cos(P.heading);}
  var ang=Math.atan2(dirz,dirx), alen=clamp(3.2*sc,8,16);
  ctx.save();
  ctx.translate(X(pp.x),Z(pp.z)); ctx.rotate(ang);
  ctx.shadowColor='rgba(0,0,0,0.45)'; ctx.shadowBlur=4;
  ctx.fillStyle='#2f7df6'; ctx.strokeStyle='#fff'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(alen,0); ctx.lineTo(-alen*0.62,-alen*0.55); ctx.lineTo(-alen*0.62,alen*0.55); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  /* north marker */
  ctx.fillStyle='#22303d'; ctx.font='800 '+clamp(4.4*sc,11,26)+'px Arial'; ctx.textAlign='center';
  ctx.fillText('N',size/2,size*0.05);
}
function roundedRectPath(ctx,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.lineTo(x+w-r,y); ctx.arcTo(x+w,y,x+w,y+r,r);
  ctx.lineTo(x+w,y+h-r); ctx.arcTo(x+w,y+h,x+w-r,y+h,r);
  ctx.lineTo(x+r,y+h); ctx.arcTo(x,y+h,x,y+h-r,r);
  ctx.lineTo(x,y+r); ctx.arcTo(x,y,x+r,y,r);
  ctx.closePath();
}
function drawMapTo(ctx,size,cx,cz,viewR,labels,round){
  ctx.save();
  if(round){ ctx.beginPath(); ctx.arc(size/2,size/2,size/2,0,7); ctx.clip(); }else{ roundedRectPath(ctx,0,0,size,size,Math.min(22,size*0.02)); ctx.clip(); }
  var baseCv=getMapBase(!round), bs=baseCv.width/(MAP_WORLD_R*2), sw=viewR*2*bs;
  var sx=clamp((cx+MAP_WORLD_R-viewR)*bs,0,baseCv.width-sw);
  var sy=clamp((cz+MAP_WORLD_R-viewR)*bs,0,baseCv.height-sw);
  ctx.drawImage(baseCv,sx,sy,sw,sw,0,0,size,size);
  /* when the crop clamped at the world edge (minimap in a far corner), shift the
     dynamic centre to what is actually drawn so arrows/labels stay on the roads */
  cx=(sx/bs)-MAP_WORLD_R+viewR;cz=(sy/bs)-MAP_WORLD_R+viewR;
  drawMapDynamic(ctx,size,cx,cz,viewR,labels,round);
  var rg=ctx.createRadialGradient(size/2,size/2,size*0.34,size/2,size/2,size*0.5);
  rg.addColorStop(0,'rgba(20,30,45,0)'); rg.addColorStop(1,'rgba(20,30,45,0.16)');
  ctx.fillStyle=rg; ctx.fillRect(0,0,size,size);
  ctx.restore();
}
function drawMinimap(){
  var cv=el('mapCanvas'); if(!cv)return;
  var css=cv.clientWidth||214, pr=Math.min(window.devicePixelRatio||1,2);
  var px=Math.round(css*pr);
  if(cv.width!==px){cv.width=px; cv.height=px;}
  var pp=playerPos();
  drawMapTo(cv.getContext('2d'),px,pp.x,pp.z,58,false,true);
}
function drawBigMap(){
  var cv=el('bigMapCanvas'); if(!cv)return;
  var cssPx=cv.clientWidth||1400,pr=Math.min(window.devicePixelRatio||1,2);
  var px=Math.round(cssPx*pr);
  if(cv.width!==px){cv.width=px;cv.height=px;}
  drawMapTo(cv.getContext('2d'),px,mapView.cx,mapView.cz,mapView.r,true,false);
}
function toggleMap(force){
  mapOpen=force!==undefined?force:!mapOpen;
  var w=el('bigMapWrap');
  w.style.display=mapOpen?'flex':'none';
  if(mapOpen){ var pp=playerPos(); mapView.cx=pp.x; mapView.cz=pp.z; mapView.r=118; clampMapView(); drawBigMap(); }
}
function updateTouchMode(){
  var drive=P.state==='drive';
  var walk=P.state==='walk';
  el('walkBtns').style.display=walk?'flex':'none';
  el('driveBtns').style.display=drive?'flex':'none';
  el('tInteract').textContent=(drive||P.state==='bus')?'EXIT':'E';
}
/* ---------- UI binding ---------- */
function bindHold(id,down,up){
  var b=el(id);if(!b)return;
  var activePid=null;
  b.addEventListener('pointerdown',function(e){
    e.preventDefault();
    activePid=e.pointerId;
    try{b.setPointerCapture(e.pointerId);}catch(err){}
    b.classList.add('held');
    if(down)down();
  });
  function end(e){
    if(activePid!==null&&e&&e.pointerId!==undefined&&e.pointerId!==activePid)return;
    activePid=null;
    b.classList.remove('held');
    if(up)up();
  }
  b.addEventListener('pointerup',end);
  b.addEventListener('pointercancel',end);
  b.addEventListener('lostpointercapture',end);
  b.addEventListener('contextmenu',function(e){e.preventDefault();});
}
function renderDealerMenu(){
  var list=el('dealerList'),bal=el('dealerMoney');
  if(!list||typeof DEALER_CARS==='undefined')return;
  if(bal)bal.textContent=fmtMoney(G.money);
  list.innerHTML='';
  var owned=G.ownedCars||['hatch'];
  DEALER_CARS.forEach(function(car){
    var isOwned=owned.indexOf(car.id)>=0;
    var isActive=(G.activeCarId||'hatch')===car.id;
    var hex='#'+car.color.toString(16).padStart(6,'0');
    var row=document.createElement('div');
    row.className='dealerRow'+(isActive?' active':'');
    var meta=document.createElement('div');meta.className='dealerMeta';
    var sw=document.createElement('span');sw.className='dealerSwatch';sw.style.background=hex;
    var info=document.createElement('div');info.className='dealerInfo';
    var nm=document.createElement('b');nm.textContent=car.name;
    var sm=document.createElement('small');
    sm.textContent='Top '+Math.round(car.maxSpeed*2.237)+' mph · Accel '+car.accel.toFixed(1)+' · '+car.desc;
    info.appendChild(nm);info.appendChild(sm);
    meta.appendChild(sw);meta.appendChild(info);
    var btn=document.createElement('button');
    if(isActive){
      btn.className='dealerBtn active';btn.textContent='Active';btn.disabled=true;
    }else if(isOwned){
      btn.className='dealerBtn drive';btn.textContent='Drive';
    }else{
      btn.className='dealerBtn';btn.textContent='Buy '+fmtMoney(car.price);
      if(G.money<car.price)btn.disabled=true;
    }
    btn.addEventListener('click',function(){buyOrSelectDealerCar(car.id);});
    row.appendChild(meta);row.appendChild(btn);
    list.appendChild(row);
  });
}
function buyOrSelectDealerCar(carId){
  if(typeof dealerCarById!=='function'||typeof swapOwnedCar!=='function')return;
  var car=dealerCarById(carId);
  if(!Array.isArray(G.ownedCars))G.ownedCars=['hatch'];
  if(G.ownedCars.indexOf(car.id)<0){
    if(G.money<car.price){showToast('💷 Need '+fmtMoney(car.price)+' for '+car.name);return;}
    G.money-=car.price;
    G.ownedCars.push(car.id);
    auCash();
    showToast('🎉 Purchased '+car.name+' −'+fmtMoney(car.price));
  }else{
    auDing();
    showToast('🚗 Switched to '+car.name+' (parked outside)');
  }
  swapOwnedCar(car.id,true);
  saveProgress();
  updateHUD();
  renderDealerMenu();
}
function openDealerMenu(){
  if(!G.started)return;
  clearStuckInput();
  renderDealerMenu();
  el('dealerMenu').classList.add('on');
}
function closeDealerMenu(){
  el('dealerMenu').classList.remove('on');
}
function setSound(on){
  G.soundOn=on;
  if(AU.master)AU.master.gain.value=on?(G.volume!==undefined?G.volume:0.55):0;
  el('btnSound').textContent=on?'🔊':'🔇';
  el('btnSound2').textContent=on?'🔊 Sound: On':'🔇 Sound: Off';
}
function togglePause(force){
  if(!G.started)return;
  G.paused=force!==undefined?force:!G.paused;
  el('pauseMenu').classList.toggle('on',G.paused);
  G._forceRender=true;
  if(G.paused){closeDealerMenu();engineUpdate(0,false);saveProgress();}
}
function startGame(){
  if(G.started)return;
  keysJustDown={}; /* drop any pre-game key taps so they don't fire on the first frame */
  G.quality=el('selQuality').value;
  G.trafficDensity=parseInt(el('rngTraffic').value,10)||2;
  G.timeScale=parseFloat(el('selTime').value)||1;
  applyTrafficDensity();
  applyQuality(detectQuality());
  audioInit();
  audioResume();
  G.started=true;
  G._forceRender=true;
  el('menuScreen').style.display='none';
  el('hud').classList.add('on');
  camYaw=-0.65;camPitch=0.34;camDist=7.5;
  camTargetSmooth.copy(playerPos());
  generateOffer();
  showTicker('👋 Welcome to CityPulse Game! Stroll with WASD, hop in a car with E, earn £ with the job card.',9);
  updateTouchMode();
  P.interactDirty=true;
}
function bindUI(){
  /* keep buttons from retaining focus: a later Enter/Space press must not re-trigger them */
  document.addEventListener('click',function(e){
    var bt=e.target&&e.target.closest?e.target.closest('button'):null;
    if(bt)bt.blur();
  });
  el('btnPlay').addEventListener('click',startGame);
  el('btnHelp').addEventListener('click',function(){
    var hb=el('helpBox');
    hb.style.display=hb.style.display==='block'?'none':'block';
  });
  el('btnSound2').addEventListener('click',function(){
    audioInit();
    setSound(!G.soundOn);
    audioResume();
  });
  el('btnSound').addEventListener('click',function(){
    audioInit();setSound(!G.soundOn);
    audioResume();
  });
  el('btnPause').addEventListener('click',function(){togglePause();});
  el('rngVolume').addEventListener('input',function(e){
    G.volume=clamp(parseInt(e.target.value,10)||0,0,100)/100;
    if(AU.master&&G.soundOn)AU.master.gain.value=G.volume;
  });
  window.addEventListener('beforeunload',function(){if(G.started)saveProgress();});
  el('btnResume').addEventListener('click',function(){togglePause(false);});
  el('btnHelp2').addEventListener('click',function(){el('helpMenu').classList.add('on');});
  el('btnCloseHelp').addEventListener('click',function(){el('helpMenu').classList.remove('on');});
  el('btnCloseDealer').addEventListener('click',closeDealerMenu);
  el('dealerMenu').addEventListener('click',function(e){if(e.target===el('dealerMenu'))closeDealerMenu();});
  el('btnExportSave').addEventListener('click',exportSave);
  el('btnImportSave').addEventListener('click',function(){el('saveFileInput').value='';el('saveFileInput').click();});
  el('saveFileInput').addEventListener('change',function(e){
    var f=e.target.files&&e.target.files[0];
    if(f)importSaveFile(f);
  });
  el('btnRestart').addEventListener('click',function(){try{localStorage.removeItem(SAVE_KEY);}catch(e){} location.reload();});
  el('btnQuit').addEventListener('click',function(){
    closeDealerMenu();
    togglePause(false);
    G.started=false;
    G._forceRender=true;
    el('hud').classList.remove('on');
    el('menuScreen').style.display='flex';
    engineUpdate(0,false);
  });
  el('btnMap').addEventListener('click',function(){toggleMap();});
  el('btnCloseMap').addEventListener('click',function(){toggleMap(false);});
  /* big-map controls: drag pans (grab-the-world), wheel zooms at the cursor, double-click recentres */
  var bmc=el('bigMapCanvas'), mapDrag=null;
  bmc.addEventListener('pointerdown',function(e){ mapDrag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t0:performance.now()}; try{bmc.setPointerCapture(e.pointerId);}catch(err){} });
  bmc.addEventListener('pointermove',function(e){ if(!mapDrag)return;
    var rect=bmc.getBoundingClientRect(), dpx=mapView.r*2/(rect.width||1);
    mapView.cx-=(e.clientX-mapDrag.x)*dpx; mapView.cz-=(e.clientY-mapDrag.y)*dpx;
    mapDrag={x:e.clientX,y:e.clientY}; clampMapView(); drawBigMap(); });
  bmc.addEventListener('pointerup',function(e){
    var wasClick=mapDrag&&dist2d(e.clientX,e.clientY,mapDrag.sx,mapDrag.sy)<6&&(performance.now()-mapDrag.t0)<600;
    mapDrag=null;
    if(wasClick){
      var rect=bmc.getBoundingClientRect();
      var wx=clamp(mapView.cx+((e.clientX-rect.left)/rect.width-0.5)*2*mapView.r,-AVENUE_EDGE,AVENUE_EDGE);
      var wz=clamp(mapView.cz+((e.clientY-rect.top)/rect.height-0.5)*2*mapView.r,-AVENUE_EDGE,AVENUE_EDGE);
      if(wz>120&&wz<138)wz=(wz<129?-118:142); /* pin lands on a river bank; the route crosses on a bridge */
      if(gpsPin&&dist2d(wx,wz,gpsPin.x,gpsPin.z)<Math.max(4,mapView.r*0.05)&&(performance.now()-lastPinT)>650){gpsPin=null;showToast('\u{1F4CD} GPS pin cleared');}
      else{gpsPin={x:wx,z:wz};lastPinT=performance.now();showToast('\u{1F4CD} GPS pin set \u2014 '+Math.round(dist2d(playerPos().x,playerPos().z,wx,wz))+'m away, follow the orange route');}
      drawBigMap();
    }
  });
  bmc.addEventListener('pointercancel',function(){mapDrag=null;});
  bmc.addEventListener('wheel',function(e){ e.preventDefault();
    var rect=bmc.getBoundingClientRect();
    var fx=(e.clientX-rect.left)/rect.width-0.5, fz=(e.clientY-rect.top)/rect.height-0.5;
    var wx=mapView.cx+fx*2*mapView.r, wz=mapView.cz+fz*2*mapView.r;
    mapView.r=clamp(mapView.r*(e.deltaY>0?1.18:0.85),45,MAP_VIEW_MAX);
    mapView.cx=wx-fx*2*mapView.r; mapView.cz=wz-fz*2*mapView.r;
    clampMapView(); drawBigMap(); },{passive:false});
  bmc.addEventListener('dblclick',function(){ var pp=playerPos(); mapView.cx=pp.x; mapView.cz=pp.z; mapView.r=118; clampMapView(); drawBigMap(); });
  el('btnMapIn').addEventListener('click',function(){ mapView.r=clamp(mapView.r*0.78,45,MAP_VIEW_MAX); clampMapView(); drawBigMap(); });
  el('btnMapOut').addEventListener('click',function(){ mapView.r=clamp(mapView.r*1.28,45,MAP_VIEW_MAX); clampMapView(); drawBigMap(); });
  el('btnMapHome').addEventListener('click',function(){ var pp=playerPos(); mapView.cx=pp.x; mapView.cz=pp.z; mapView.r=118; clampMapView(); drawBigMap(); });
  el('btnMapPin').addEventListener('click',function(){ gpsPin=null; drawBigMap(); showToast('\u{1F4CD} GPS pin cleared'); });
  el('btnCam').addEventListener('click',function(){cycleCamera();});
  el('btnTime').addEventListener('click',function(){
    G.timeBtnIdx=(G.timeBtnIdx+1)%TIME_SPEEDS.length;
    G.timeScale=TIME_SPEEDS[G.timeBtnIdx];
    el('selTime').value=String(G.timeScale);
    showToast('⏩ Time ×'+G.timeScale+(G.timeScale===1.2?' (20-min day: 10m day / 10m night)':''));
  });
  el('btnEvent').addEventListener('click',function(){
    if(G.activeMajorEvent)showToast('🚨 Something’s already unfolding — watch closely!');
    else if(triggerRandomEvent())showToast('🚨 Ahead on the wire…');
  });
  el('jobAction').addEventListener('click',function(){
    if(JOB.active){
      var tp=jobTargetPoint();
      if(tp)showToast('📍 '+Math.round(dist2d(playerPos().x,playerPos().z,tp.x,tp.z))+'m — follow the gold arrow & beacon');
    }else if(JOB.offer)acceptJob();
  });
  el('jobCancel').addEventListener('click',function(){
    if(JOB.active)cancelJob(false);
    else{JOB.offer=null;JOB.offerT=0;updateJobCard(true);}
  });
  el('selQuality').addEventListener('change',function(e){
    G.quality=e.target.value;
    applyQuality(detectQuality());
  });
  el('selTime').addEventListener('change',function(e){
    G.timeScale=parseFloat(e.target.value)||1;
    var idx=TIME_SPEEDS.indexOf(G.timeScale);
    if(idx>=0)G.timeBtnIdx=idx;
  });
  /* touch buttons */
  bindHold('tInteract',function(){
    audioResume();
    P.currentInteract=computeInteract();
    doInteract();
  });
  bindHold('tJump',function(){P.jumpQueued=true;});
  el('tRun').addEventListener('click',function(){
    P.sprintToggle=!P.sprintToggle;
    el('tRun').classList.toggle('held',P.sprintToggle);
  });
  el('tCam').addEventListener('click',function(){cycleCamera();});
  bindHold('tHorn',function(){
    if(P.state==='drive')auHorn(0);
    else showToast('📣 The horn’s in the car — get driving!');
  });
  bindHold('tGas',function(){touchFlags.gas=true;},function(){touchFlags.gas=false;});
  bindHold('tBrake',function(){touchFlags.brake=true;},function(){touchFlags.brake=false;});
  /* camera drag + pinch */
  var canvas=renderer.domElement;
  var pointers=new Map(),lastPinch=0;
  canvas.addEventListener('pointerdown',function(e){
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){
      var pts=Array.from(pointers.values());
      lastPinch=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    }
  });
  canvas.addEventListener('pointermove',function(e){
    if(!pointers.has(e.pointerId))return;
    var prev=pointers.get(e.pointerId);
    var dx=e.clientX-prev.x,dy=e.clientY-prev.y;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1&&G.started){
      camYaw-=dx*0.0052;
      camPitch=clamp(camPitch+dy*0.004,-0.03,1.25);
      camDrag.movedAt=G.elapsed;
    }else if(pointers.size===2){
      var pts=Array.from(pointers.values());
      var d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      if(lastPinch>0)camDist=clamp(camDist-(d-lastPinch)*0.03,3,17);
      lastPinch=d;
      camDrag.movedAt=G.elapsed;
    }
  });
  function endPointer(e){
    pointers.delete(e.pointerId);
    if(pointers.size<2)lastPinch=0;
  }
  canvas.addEventListener('pointerup',endPointer);
  canvas.addEventListener('pointercancel',endPointer);
  canvas.addEventListener('wheel',function(e){
    e.preventDefault();
    camDist=clamp(camDist+e.deltaY*0.01,3,17);
  },{passive:false});
  canvas.addEventListener('contextmenu',function(e){e.preventDefault();});
  /* virtual joystick (deadzone + smooth curve + pointer-capture safety) */
  var joyBase=el('joyBase'),joyKnob=el('joyKnob');
  var joyId=null;
  function joyMove(e){
    var r=joyBase.getBoundingClientRect();
    var cx=r.left+r.width/2,cy=r.top+r.height/2;
    var dx=e.clientX-cx,dy=e.clientY-cy;
    var max=Math.max(36,r.width*0.36);
    var len=Math.hypot(dx,dy);
    if(len>max){dx=dx/len*max;dy=dy/len*max;len=max;}
    var nx=dx/max,ny=dy/max,mag=len/max,dead=0.10;
    if(mag<dead){joy.x=0;joy.y=0;}
    else{
      var scaled=(mag-dead)/(1-dead);
      var curved=scaled*scaled*0.45+scaled*0.55;
      joy.x=(nx/mag)*curved;
      joy.y=(ny/mag)*curved;
    }
    joyKnob.style.transform='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px)';
  }
  joyBase.addEventListener('pointerdown',function(e){
    e.preventDefault();joyId=e.pointerId;
    try{joyBase.setPointerCapture(e.pointerId);}catch(err){}
    joyBase.classList.add('active');
    joy.active=true;joyMove(e);
  });
  joyBase.addEventListener('pointermove',function(e){
    if(e.pointerId===joyId&&joy.active)joyMove(e);
  });
  function joyEnd(e){
    if(e&&e.pointerId!==undefined&&e.pointerId!==joyId)return;
    joyId=null;joy.active=false;joy.x=0;joy.y=0;
    joyBase.classList.remove('active');
    joyKnob.style.transform='translate(0px,0px)';
  }
  joyBase.addEventListener('pointerup',joyEnd);
  joyBase.addEventListener('pointercancel',joyEnd);
  joyBase.addEventListener('lostpointercapture',joyEnd);
  joyBase.addEventListener('contextmenu',function(e){e.preventDefault();});
}
/* ---------- main loop ---------- */
var lastNow=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  var dt=Math.min((now-lastNow)/1000,0.05);
  lastNow=now;
  if(dt>0){
    processKeys();
    if(!G.paused){
      G.elapsed=(G.elapsed||0)+dt;
      window.ELAPSED=G.elapsed;
      G.clockMin+=dt*G.timeScale; /* dt is in seconds, clockMin in minutes: ×1 = one game-minute per real second */
      /* adaptive quality */
      G.fpsAvg=lerp(G.fpsAvg||16,dt*1000,0.05);
      if(G.started&&G.quality==='auto'&&!G._autoLow){
        if(G.fpsAvg>36){G.lowQTimer+=dt;if(G.lowQTimer>4){G.lowQTimer=0;
          var lad=['low','medium','high','veryhigh','ultra','extreme'], li=lad.indexOf(G.qualityLevel);
          if(li>0){ applyQuality(lad[li-1]); if(li-1===0)G._autoLow=true; else G._autoDropped=true; showToast('📉 Graphics auto-adjusted for smoothness'); }
          else G._autoLow=true; }}
        else G.lowQTimer=0;
      }
      if(G.started)updatePlayer(dt);
      handleKnocked(dt);
      updateVehicles(dt);
      updatePeds(dt);
      updateEvents(dt);
      updateTrafficLights();
      updateEnvironment(dt);
      if(G.started){
        updateJobs(dt);
        updateCamera(dt);
      }else{
        attractCamera();
        PLAYER_POS.copy(playerPos());
      }
      /* ticker / toast expiry */
      if(G.tickerUntil&&G.elapsed>G.tickerUntil)el('ticker').classList.remove('show');
      if(G.toastUntil&&G.elapsed>G.toastUntil)el('toast').classList.remove('show');
      hudT-=dt;
      if(G.started&&hudT<=0){
        hudT=0.13;
        updateHUD();
        drawMinimap();
      }
      if(mapOpen){
        mapDrawT-=dt;
        if(mapDrawT<=0){mapDrawT=0.6;drawBigMap();}
      }
      if(G.started){saveTimer-=dt;if(saveTimer<=0){saveTimer=5;saveProgress();}}
    }
  }
  if(!G._ctxLost&&(!G.paused||G._forceRender)){
    G._forceRender=false;
    syncDynamicInstances();
    renderFrame(); /* reflections -> HDR scene -> bloom composite (direct render at low quality) */
  }
}
/* ---------- persistent progress (localStorage + JSON export/import) ---------- */
var SAVE_KEY='citypulse-save-v1',SAVE_VERSION=1,saveTimer=5,_lastSaveSig='';
function serializeSave(){
  var pp=playerPos();
  return {
    version:SAVE_VERSION,savedAt:new Date().toISOString(),
    money:G.money,energy:G.energy,clockMin:G.clockMin,quality:G.quality,soundOn:G.soundOn,
    volume:G.volume!==undefined?G.volume:0.55,timeScale:G.timeScale,trafficDensity:G.trafficDensity,
    ownedCars:Array.isArray(G.ownedCars)?G.ownedCars.slice():['hatch'],
    activeCarId:G.activeCarId||'hatch',
    x:pp.x,z:pp.z,heading:P.heading,
    gps:gpsPin?{x:gpsPin.x,z:gpsPin.z}:null
  };
}
function saveProgress(){
  if(!G.started&&!PLAYER_GROUP)return;
  try{
    var data=serializeSave();
    var sig=JSON.stringify([data.money,Math.round(data.energy),Math.round(data.clockMin),data.quality,data.soundOn,data.volume,data.timeScale,data.trafficDensity,data.ownedCars,data.activeCarId,Math.round(data.x*10),Math.round(data.z*10),Math.round(data.heading*100),data.gps]);
    if(sig===_lastSaveSig)return;
    localStorage.setItem(SAVE_KEY,JSON.stringify(data));
    _lastSaveSig=sig;
  }catch(e){}
}
function applySaveData(d){
  if(!d||typeof d!=='object')return false;
  if(d.version!==undefined&&(!Number.isInteger(d.version)||d.version<1||d.version>SAVE_VERSION))return false;
  if(isFinite(d.money))G.money=Math.max(0,Math.round(Number(d.money)));
  if(isFinite(d.energy))G.energy=clamp(d.energy,0,100);
  if(isFinite(d.clockMin)&&d.clockMin>=0)G.clockMin=Number(d.clockMin)%525600; /* stays inside a valid calendar year */
  if(d.quality&&['low','medium','high','veryhigh','ultra','extreme','auto'].indexOf(d.quality)>=0){
    G.quality=d.quality;
    var sq=el('selQuality');if(sq)sq.value=d.quality;
  }
  if(typeof d.soundOn==='boolean')G.soundOn=d.soundOn;
  if(isFinite(d.volume)){G.volume=clamp(d.volume,0,1);var rv=el('rngVolume');if(rv)rv.value=Math.round(G.volume*100);}
  if(isFinite(d.timeScale)&&(d.timeScale===1.2||d.timeScale===3||d.timeScale===8)){G.timeScale=d.timeScale;var st=el('selTime');if(st)st.value=String(d.timeScale);}
  if(isFinite(d.trafficDensity)&&d.trafficDensity>=1&&d.trafficDensity<=3){G.trafficDensity=Math.round(d.trafficDensity);var rt=el('rngTraffic');if(rt)rt.value=String(d.trafficDensity);}
  if(Array.isArray(d.ownedCars)&&typeof DEALER_CARS!=='undefined'){
    var validIds=DEALER_CARS.map(function(c){return c.id;});
    var cleaned=['hatch'];
    for(var oi=0;oi<d.ownedCars.length;oi++){
      var cid=d.ownedCars[oi];
      if(typeof cid==='string'&&validIds.indexOf(cid)>=0&&cleaned.indexOf(cid)<0)cleaned.push(cid);
    }
    G.ownedCars=cleaned;
  }
  if(typeof d.activeCarId==='string'&&Array.isArray(G.ownedCars)&&G.ownedCars.indexOf(d.activeCarId)>=0){
    G.activeCarId=d.activeCarId;
    if(typeof swapOwnedCar==='function'&&window.__playerCar&&window.__playerCar.carId!==G.activeCarId){
      swapOwnedCar(G.activeCarId,false);
    }
  }
  if(d.gps===null)gpsPin=null;
  else if(d.gps&&isFinite(d.gps.x)&&isFinite(d.gps.z))gpsPin={x:clamp(d.gps.x,-AVENUE_EDGE,AVENUE_EDGE),z:clamp(d.gps.z,-AVENUE_EDGE,AVENUE_EDGE)};
  if(PLAYER_GROUP&&isFinite(d.x)&&isFinite(d.z)){
    var lx=clamp(d.x,-180,180),lz=clamp(d.z,-180,180),onBridge=false;
    if(lz>120&&lz<138){for(var bi7=0;bi7<4;bi7++)if(Math.abs(lx-ROADS[bi7])<roadHalf(bi7)+1)onBridge=true;}
    if(!pointInColliders(lx,lz,0.6)&&((lz<=120||lz>=138)||onBridge)){
      PLAYER_GROUP.position.set(lx,0,lz);
      if(isFinite(d.heading)){P.heading=d.heading;PLAYER_GROUP.rotation.y=d.heading;}
    }
  }
  return true;
}
function loadProgress(){
  var d=null;
  try{d=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');}catch(e){}
  return applySaveData(d);
}
function exportSave(){
  try{
    var blob=new Blob([JSON.stringify(serializeSave(),null,2)],{type:'application/json'});
    var url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='citypulse-save.json';
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    setTimeout(function(){URL.revokeObjectURL(url);},1000);
    showToast('💾 Save exported');
  }catch(e){showToast('⚠️ Could not export save');}
}
function importSaveFile(file){
  if(file.size>1024*1024){showToast('⚠️ Save file too large');return;}
  var reader=new FileReader();
  reader.onload=function(){
    var d=null;
    try{d=JSON.parse(String(reader.result||''));}catch(e){}
    if(!applySaveData(d)){showToast('⚠️ Invalid save file');return;}
    applyQuality(detectQuality());
    setSound(G.soundOn);
    applyTrafficDensity();
    _lastSaveSig='';
    saveProgress();
    updateHUD();drawMinimap();
    G._forceRender=true;
    showToast('✅ Save imported');
  };
  reader.onerror=function(){showToast('⚠️ Could not read save file');};
  reader.readAsText(file);
}
function initGame(){
  G.elapsed=0;window.ELAPSED=0;G._forceRender=true;
  G.wxIntensity=0;G.nextWx=rnd(60,130);G.weather='clear';
  G.eventTimer=65;G.fpsAvg=16;G._autoDropped=false;G._autoLow=false;G.lowQTimer=0;
  buildGround();
  buildTrafficLights();
  buildBlocks();
  buildSpecials();
  buildLampsAndTrees();
  flushInstanced(); /* static instanced batches -> InstancedMeshes (after all city builders) */
  getMapBase(); /* pre-render shared map base at load, not on a HUD tick */
  buildPedGraph();
  spawnTrafficAndParked();
  spawnPeds();
  createPlayer();
  if(loadProgress())el('btnPlay').textContent='\u25B6 Continue CityPulse Game';
  applyQuality(detectQuality()); /* single boot pass after meshes and saved tier exist */
  PLAYER_POS.copy(playerPos());
  camTargetSmooth.copy(playerPos());
  bindUI();
  onResize();
  el('loading').style.display='none';
  requestAnimationFrame(loop);
}
initGame();
