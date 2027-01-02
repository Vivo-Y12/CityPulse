/* ============ LIVE EVENTS ============ */
var EV={fire:null,accident:null,chase:null,jam:null};
var hazardMat=new THREE.MeshBasicMaterial({color:0xffa018});
var eventLight=new THREE.PointLight(0xff7722,0,26,1.8);scene.add(eventLight);
var smokePS=null,flamePS=null;
var conePool=[],debrisGroup=null,hoseMesh=null,eventPeds=null;
var marketCheckT=0,marketWasActive=false;

function roadLabelAt(x,z){
  if(Math.abs(x)<21&&Math.abs(z)<21)return 'Market Square';
  if(x>40&&x<90&&z>40&&z<90)return 'CityPulse Park';
  var bdX=1e9,bdZ=1e9,ix=0,iz=0;
  for(var i=0;i<4;i++){var dx=Math.abs(x-ROADS[i]);if(dx<bdX){bdX=dx;ix=i;}}
  for(var j=0;j<4;j++){var dz=Math.abs(z-ROADS[j]);if(dz<bdZ){bdZ=dz;iz=j;}}
  return bdX<bdZ?ROAD_NAMES_X[ix]:ROAD_NAMES_Z[iz];
}
function nearestIntersection(x,z){
  var ix=0,iz=0,bd=1e9,bd2=1e9;
  for(var i=0;i<4;i++){var d=Math.abs(ROADS[i]-x);if(d<bd){bd=d;ix=i;}}
  for(var j=0;j<4;j++){var d2=Math.abs(ROADS[j]-z);if(d2<bd2){bd2=d2;iz=j;}}
  return{ix:ix,iz:iz,x:ROADS[ix],z:ROADS[iz]};
}
function snapVehicleToRoad(v,headingHint){
  var p=v.group.position;
  var hd=v.heading;
  if(Math.abs(Math.cos(hd))>=Math.abs(Math.sin(hd))){
    var iz=nearestIntersection(p.x,p.z).iz;
    v.axis='H';v.roadIdx=iz;v.dirIdx=Math.cos(hd)>=0?0:2;
    p.z=laneCoord('H',iz,v.dirIdx);
    /* intIdx is the index of the next intersection ahead (see initRoadState) */
    if(v.dirIdx===0){ /* eastbound: first road centre east of the vehicle */
      var nxt=3;
      for(var i=0;i<4;i++)if(ROADS[i]>p.x){nxt=i;break;}
      v.intIdx=nxt;
    }else{ /* westbound: first road centre west of the vehicle */
      var prv=0;
      for(var i3=3;i3>=0;i3--)if(ROADS[i3]<p.x){prv=i3;break;}
      v.intIdx=prv;
    }
  }else{
    var ix=nearestIntersection(p.x,p.z).ix;
    v.axis='V';v.roadIdx=ix;v.dirIdx=Math.sin(hd)>=0?1:3;
    p.x=laneCoord('V',ix,v.dirIdx);
    if(v.dirIdx===1){ /* southbound: first road centre south of the vehicle */
      var nxt2=3;
      for(var j=0;j<4;j++)if(ROADS[j]>p.z){nxt2=j;break;}
      v.intIdx=nxt2;
    }else{ /* northbound: first road centre north of the vehicle */
      var prv2=0;
      for(var j3=3;j3>=0;j3--)if(ROADS[j3]<p.z){prv2=j3;break;}
      v.intIdx=prv2;
    }
  }
  v.heading=DIR_THETA[v.dirIdx];
  v.group.rotation.y=-v.heading;
  v.wp=[];setApproach(v);
}
function sendEmergencyHome(v,home,onDone){
  snapVehicleToRoad(v);
  v.lightbarOn=false;v.finalPoint=null;v.onArrive=null;
  commandGotoPoint(v,home.x,home.z,{speed:13,ignoreLights:false,lightbar:false,onArrive:function(vv){
    vv.mode='parked';vv.speed=0;vv.wp=[];vv.finalPoint=null;
    if(onDone)onDone();
  }});
}
function makePS(n,color,size,opacity,additive){
  var pos=new Float32Array(n*3),vel=new Float32Array(n*3),life=new Float32Array(n);
  for(var i=0;i<n;i++){pos[i*3+1]=-60;life[i]=0;}
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  var m=new THREE.PointsMaterial({color:color,size:size,map:SOFT_TEX,transparent:true,opacity:opacity,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending});
  var pts=new THREE.Points(g,m);pts.frustumCulled=false;scene.add(pts);
  return{points:pts,pos:pos,vel:vel,life:life,n:n,g:g,acc:0,cursor:0};
}
function ensureParticles(){
  if(smokePS)return;
  smokePS=makePS(150,0x5a5a5e,3.4,0.42,false);
  flamePS=makePS(110,0xff8c2e,1.15,0.9,true);
}
function updatePS(ps,dt,emitter,rate,spawnFn){
  ps.acc+=rate*dt;
  var toSpawn=Math.floor(ps.acc);ps.acc-=toSpawn;
  for(var s=0;s<toSpawn;s++){
    var idx=ps.cursor;ps.cursor=(ps.cursor+1)%ps.n;
    spawnFn(ps,idx,emitter);
  }
  for(var i=0;i<ps.n;i++){
    if(ps.life[i]<=0)continue;
    ps.life[i]-=dt;
    if(ps.life[i]<=0){ps.pos[i*3+1]=-60;continue;}
    ps.pos[i*3]+=ps.vel[i*3]*dt;
    ps.pos[i*3+1]+=ps.vel[i*3+1]*dt;
    ps.pos[i*3+2]+=ps.vel[i*3+2]*dt;
    ps.vel[i*3+1]*=0.995;
  }
  ps.g.attributes.position.needsUpdate=true;
}
function ensureEventPeds(){
  if(eventPeds)return eventPeds;
  function mk(coat){
    var p=createPed({age:'adult',coat:coat});
    p.isWorker=true;p.state='worker';p.group.visible=false;
    p.group.position.set(0,-10,0);p.speedBase=2.4;
    return p;
  }
  eventPeds={
    driverA:mk(0x2456a6),driverB:mk(0x6b7c3a),
    officer:mk(0x1d3fae),paramedic:mk(0x2e7d4f),
    fire1:mk(0xd94f30),fire2:mk(0xd94f30)
  };
  /* yellow helmets for firefighters: swap hair colour via extra cap sphere */
  [eventPeds.fire1,eventPeds.fire2].forEach(function(p){
    var cap=new THREE.Mesh(GEO.sph,pmat(0xf2b705));cap.scale.set(0.5,0.36,0.5);cap.position.y=1.82;p.group.add(cap);
  });
  var oCap=new THREE.Mesh(GEO.sph,pmat(0x14275e));oCap.scale.set(0.48,0.3,0.48);oCap.position.y=1.8;eventPeds.officer.group.add(oCap);
  return eventPeds;
}
function standEventPed(p,x,z,faceX,faceZ){
  p.group.visible=true;p.state='worker';p.wp=[];p.curSpeed=0;
  p.group.position.set(x,0,z);
  p.heading=Math.atan2((faceX!==undefined?faceX:x)-x,(faceZ!==undefined?faceZ:z)-z);
  p.group.rotation.y=p.heading;
}
function hideEventPed(p){p.group.visible=false;p.state='worker';p.wp=[];p.group.position.y=-10;}
function addHazards(v){
  if(v._hazards)return v._hazards;
  var arr=[];
  [[v.length/2+0.05,v.width*0.32],[v.length/2+0.05,-v.width*0.32],[-v.length/2-0.05,v.width*0.32],[-v.length/2-0.05,-v.width*0.32]].forEach(function(pp){
    var m=boxMesh(0.1,0.18,0.34,hazardMat,pp[0],0.95,pp[1],v.group);
    m.visible=false;arr.push(m);
  });
  v._hazards=arr;return arr;
}
function setHazards(v,on){addHazards(v).forEach(function(m){m.visible=on;});}
function ensureCones(){
  if(conePool.length)return;
  for(var i=0;i<8;i++){
    var g=new THREE.Group();
    var c=new THREE.Mesh(GEO.cone,pmat(0xe85d04));c.scale.set(0.85,1.05,0.85);c.position.y=0.52;g.add(c);
    var band=new THREE.Mesh(GEO.cyl,pmat(0xf2f2ea));band.scale.set(0.62,0.18,0.62);band.position.y=0.58;g.add(band);
    boxMesh(0.55,0.08,0.55,pmat(0xc24e02),0,0.04,0,g);
    g.visible=false;scene.add(g);conePool.push(g);
  }
}
function placeCones(points){
  ensureCones();
  conePool.forEach(function(g,i){
    if(i<points.length){g.visible=true;g.position.set(points[i].x,0,points[i].z);}
    else g.visible=false;
  });
}
function hideCones(){conePool.forEach(function(g){g.visible=false;});}
function clearActive(name){
  if(G.activeMajorEvent===name){G.activeMajorEvent=null;G.eventTimer=rnd(45,100);}
}
function triggerRandomEvent(){
  if(G.activeMajorEvent){showToast('🚨 Something’s already happening out there…');return false;}
  var roll=Math.random();
  var hour=minutesOfDay()/60;
  var fn=null;
  if(roll<0.24)fn=startAccident;
  else if(roll<0.44)fn=startFire;
  else if(roll<0.68&&hour>6&&hour<23)fn=startChase;
  else fn=startJam;
  if(!fn||!fn()){
    if(fn!==startJam)fn=startJam;
    else return false;
    return fn();
  }
  return true;
}
/* ---------- FIRE ---------- */
function startFire(){
  var cands=buildings.filter(function(b){
    if(b.type==='house')return Math.hypot(b.x,b.z)<118;
    if(b.type==='shop')return Math.hypot(b.x,b.z)<118&&b.kind!=='supermarket'&&b.kind!=='petrol';
    return false;
  });
  if(!cands.length)return false;
  var b=pickR(cands);
  var truck=window.__fireTruck;if(!truck)return false;
  ensureParticles();ensureEventPeds();
  var ni=nearestIntersection(b.access.x,b.access.z);
  var frontX=b.frontX,frontZ=b.frontZ;
  var scenePt;
  if(Math.abs(frontX)>0.5){
    scenePt={x:(ni.ix>=0?ROADS[ni.ix]:b.access.x)+Math.sign(frontX)*LANE_OFF,z:b.door.z};
    if(b.access.x<ROADS[ni.ix])scenePt.x=ROADS[ni.ix]-LANE_OFF;else scenePt.x=ROADS[ni.ix]+LANE_OFF;
  }else{
    scenePt={x:b.door.x,z:(b.access.z<ROADS[ni.iz]?ROADS[ni.iz]-LANE_OFF:ROADS[ni.iz]+LANE_OFF)};
  }
  var label=b.name?b.name.toLowerCase():'a house on '+roadLabelAt(b.x,b.z);
  showTicker('🔥 Fire at '+label+' — fire crews are on their way');
  var ev={building:b,point:scenePt,truck:truck,phase:'respond',t:0,intensity:1};
  EV.fire=ev;G.activeMajorEvent='fire';
  eventLight.position.set(b.door.x,3,b.door.z);
  /* evacuate occupants + gather onlookers */
  var safePt=null;
  var safeOffs=[-12,12,-6,6,0];
  for(var so=0;so<safeOffs.length&&!safePt;so++){
    var stx=b.access.x+safeOffs[so]*(Math.abs(frontZ)>0.5?1:0);
    var stz=b.access.z+safeOffs[so]*(Math.abs(frontX)>0.5?1:0);
    if(!pointInColliders(stx,stz,1.2))safePt={x:stx,z:stz};
  }
  if(!safePt)safePt={x:b.access.x,z:b.access.z};
  PEDS.forEach(function(p){
    if(p.insideBuilding===b&&!p.isWorker){
      exitBuilding(p);
      routeTo(p,{x:safePt.x,z:safePt.z},{action:{type:'crowd'},faceX:b.x,faceZ:b.z});
      p.crowdPt={x:b.x,z:b.z};
      p.state='walk';
    }
  });
  summonCrowd(b.door.x,b.door.z,7);
  snapVehicleToRoad(truck);
  truck.lightbarOn=true;
  commandGotoPoint(truck,scenePt.x,scenePt.z,{speed:16,ignoreLights:true,lightbar:true,onArrive:function(){
    ev.phase='suppress';ev.t=0;
    standEventPed(eventPeds.fire1,truck.group.position.x+2.2,truck.group.position.z+1,b.x,b.z);
    standEventPed(eventPeds.fire2,truck.group.position.x-2,truck.group.position.z-1.5,b.x,b.z);
    showTicker('🚒 Fire crews are tackling the blaze on '+roadLabelAt(b.x,b.z));
    showHose(truck,b);
  }});
  return true;
}
var _hoseA=new THREE.Vector3(),_hoseC=new THREE.Vector3(),_hoseDir=new THREE.Vector3(),_hoseUp=new THREE.Vector3(0,1,0);
function showHose(truck,b){
  if(!hoseMesh){
    hoseMesh=new THREE.Mesh(GEO.cyl,pmat(0xe8cf6a));hoseMesh.visible=false;scene.add(hoseMesh);
  }
  _hoseA.set(truck.group.position.x,1.1,truck.group.position.z);
  _hoseC.set(b.doorSX,2.2,b.doorSZ);
  _hoseDir.subVectors(_hoseC,_hoseA);
  var len=_hoseDir.length();
  hoseMesh.position.addVectors(_hoseA,_hoseC).multiplyScalar(0.5);
  hoseMesh.scale.set(0.16,len,0.16);
  hoseMesh.quaternion.setFromUnitVectors(_hoseUp,_hoseDir.normalize());
  hoseMesh.visible=true;
}
function updateFire(dt){
  var ev=EV.fire;if(!ev)return;
  ev.t+=dt;
  if(ev.phase==='suppress')ev.intensity=Math.max(0,1-ev.t/16);
  var b=ev.building;
  eventLight.intensity=(ev.phase==='respond'?0.7:1.8*ev.intensity)+Math.random()*0.5;
  eventLight.position.set(b.door.x+Math.sin(G.elapsed*13)*0.7,2.6+Math.random()*0.6,b.door.z);
  updatePS(smokePS,dt,{x:b.doorSX,z:b.doorSZ,y:3.2},ev.intensity*26,function(ps,idx,em){
    ps.pos[idx*3]=em.x+rnd(-1.4,1.4);ps.pos[idx*3+1]=em.y+rnd(0,1.4);ps.pos[idx*3+2]=em.z+rnd(-1.4,1.4);
    ps.vel[idx*3]=rnd(0.2,0.9);ps.vel[idx*3+1]=rnd(1.6,3.0);ps.vel[idx*3+2]=rnd(-0.3,0.3);
    ps.life[idx]=rnd(2.2,4.5);
  });
  if(ev.intensity>0.05){
    updatePS(flamePS,dt,{x:b.doorSX,z:b.doorSZ,y:1.4},ev.intensity*70,function(ps,idx,em){
      ps.pos[idx*3]=em.x+rnd(-1.1,1.1);ps.pos[idx*3+1]=em.y+rnd(0,1.6);ps.pos[idx*3+2]=em.z+rnd(-1.1,1.1);
      ps.vel[idx*3]=rnd(-0.4,0.4);ps.vel[idx*3+1]=rnd(2.2,4.2);ps.vel[idx*3+2]=rnd(-0.4,0.4);
      ps.life[idx]=rnd(0.35,0.8);
    });
  }
  if(ev.phase==='respond'&&ev.t<0.6&&Math.random()<dt*2){
    /* distant crackle handled by siren */
  }
  if(ev.phase==='suppress'&&ev.t>20){
    ev.phase='done';
    if(hoseMesh)hoseMesh.visible=false;
    hideEventPed(eventPeds.fire1);hideEventPed(eventPeds.fire2);
    addScorch(b);
    showTicker('✅ Fire out on '+roadLabelAt(b.x,b.z)+' — well done crews');
    auCash();
    sendEmergencyHome(ev.truck,{x:2,z:ROADS[3]-LANE_OFF-2.8},function(){clearActive('fire');EV.fire=null;});
    eventLight.intensity=0;
  }
  if(ev.t>160){forceEndFire();}
}
function addScorch(b){
  if(b.scorch)return;b.scorch=true;
  var m=new THREE.Mesh(GEO.plane,
    new THREE.MeshBasicMaterial({color:0x14100c,transparent:true,opacity:0.5,map:SOFT_TEX,depthWrite:false}));
  m.scale.set(b.w*0.55,b.h*0.5,1); /* shared unit plane (a fresh PlaneGeometry per fire leaked GPU geometries) */
  m.position.set(0,b.h*0.55,b.d/2+0.16);m.renderOrder=3; /* front face is local +z, scorch sits just off it */
  b.group.add(m);
}
function forceEndFire(){
  var ev=EV.fire;if(!ev)return;
  if(hoseMesh)hoseMesh.visible=false;
  hideEventPed(eventPeds.fire1);hideEventPed(eventPeds.fire2);
  ev.truck.mode='parked';ev.truck.lightbarOn=false;ev.truck.speed=0;
  ev.truck.group.position.set(2,0,ROADS[3]-LANE_OFF-2.8);ev.truck.heading=0;ev.truck.group.rotation.y=0;
  eventLight.intensity=0;EV.fire=null;clearActive('fire');
}
/* ---------- ACCIDENT ---------- */
function startAccident(){
  var centers=[[2,2],[1,2],[2,1],[1,1],[2,0],[0,2]];
  var pr=pickR(centers);
  var cx=ROADS[pr[0]],cz=ROADS[pr[1]];
  ensureEventPeds();
  var carA=createVehicle({type:'car',color:0x2456a6,mode:'scripted',maxSpeed:12});
  carA.group.position.set(cx-52,0,cz-LANE_OFF);carA.heading=0;carA.group.rotation.y=0;
  carA.axis='H';carA.roadIdx=pr[1];carA.dirIdx=0;carA.intIdx=pr[0];setApproach(carA);
  var carB=createVehicle({type:'car',color:0x8a9299,mode:'scripted',maxSpeed:12});
  carB.group.position.set(cx-LANE_OFF,0,cz+52);carB.heading=-Math.PI/2;carB.group.rotation.y=Math.PI/2;
  carB.axis='V';carB.roadIdx=pr[0];carB.dirIdx=3;carB.intIdx=pr[1];setApproach(carB);
  var ev={phase:'staging',t:0,carA:carA,carB:carB,cx:cx,cz:cz,ix:pr[0],iz:pr[1],
    finalA:{x:cx-0.8,z:cz-LANE_OFF},finalB:{x:cx-LANE_OFF,z:cz+0.8},crewArrived:0,crewTarget:0,leaving:0};
  EV.accident=ev;G.activeMajorEvent='accident';
  showTicker('💥 Crash reported at '+ROAD_NAMES_X[pr[0]]+' / '+ROAD_NAMES_Z[pr[1]]);
  commandGotoPoint(carA,ev.finalA.x,ev.finalA.z,{speed:12,ignoreLights:true});
  commandGotoPoint(carB,ev.finalB.x,ev.finalB.z,{speed:12,ignoreLights:true});
  return true;
}
function freezeAccident(ev){
  var A=ev.carA,B=ev.carB;
  A.mode='hold';B.mode='hold';A.speed=0;B.speed=0;A.holdTimer=9999;B.holdTimer=9999;
  A.group.position.set(ev.cx-1.1,0,ev.cz-LANE_OFF+0.4);A.heading=0.38;A.group.rotation.y=-0.38;
  B.group.position.set(ev.cx-LANE_OFF-0.3,0,ev.cz+1.1);B.heading=-Math.PI/2+0.34;B.group.rotation.y=-B.heading;
  setHazards(A,true);setHazards(B,true);
  auCrash(10);
  /* debris */
  if(!debrisGroup){
    debrisGroup=new THREE.Group();
    for(var i=0;i<12;i++){
      var d=boxMesh(rnd(0.25,0.9),0.12,rnd(0.2,0.6),pmat(pickR([0x2b2b2f,0x777777,0x2456a6])),0,0.08,0,debrisGroup);
      d.rotation.y=rnd(0,3);
    }
    debrisGroup.visible=false;scene.add(debrisGroup);
  }
  debrisGroup.children.forEach(function(d){d.position.set(ev.cx+rnd(-3.4,3.4),0.08,ev.cz+rnd(-3.4,3.4));});
  debrisGroup.visible=true;
  standEventPed(eventPeds.driverA,ev.cx-3.4,ev.cz-LANE_OFF-1.6,ev.cx,ev.cz);
  standEventPed(eventPeds.driverB,ev.cx-LANE_OFF-1.8,ev.cz+3.2,ev.cx,ev.cz);
  summonCrowd(ev.cx,ev.cz,8);
  showTicker('🚧 Road blocked at the crash — police & ambulance dispatched');
  ev.phase='crew';
  ev.t=0;
}
function sendCrewToAccident(ev){
  ensureEventPeds();
  ev.crewTarget=0;
  var pol=window.__policeCar,amb=window.__ambulance;
  if(pol&&(pol.mode==='parked'||pol.mode==='ai')){
    ev.crewTarget++;
    snapVehicleToRoad(pol);pol.lightbarOn=true;
    var pp={x:ev.cx-17,z:ev.cz-LANE_OFF};
    commandGotoPoint(pol,pp.x,pp.z,{speed:17,ignoreLights:true,lightbar:true,onArrive:function(){
      ev.crewArrived++;
      standEventPed(eventPeds.officer,ev.cx-6,ev.cz-LANE_OFF-1.8,ev.cx,ev.cz);
    }});
  }
  if(amb&&amb.mode==='parked'){
    ev.crewTarget++;
    snapVehicleToRoad(amb);amb.lightbarOn=true;
    var ap={x:ev.cx-LANE_OFF,z:ev.cz+18};
    commandGotoPoint(amb,ap.x,ap.z,{speed:17,ignoreLights:true,lightbar:true,onArrive:function(){
      ev.crewArrived++;
      standEventPed(eventPeds.paramedic,ev.cx-LANE_OFF-1.8,ev.cz+4,ev.cx,ev.cz);
    }});
  }
  if(ev.crewTarget===0){ev.phase='clearing';ev.t=0;}
}
function updateAccident(dt){
  var ev=EV.accident;if(!ev)return;
  ev.t+=dt;
  hazardMat.color.setHex(Math.floor(G.elapsed*2)%2?0xffa018:0x4a2c05);
  if(ev.phase==='staging'){
    var dA=dist2d(ev.carA.group.position.x,ev.carA.group.position.z,ev.finalA.x,ev.finalA.z);
    var dB=dist2d(ev.carB.group.position.x,ev.carB.group.position.z,ev.finalB.x,ev.finalB.z);
    if((dA<3.2&&dB<3.2)||ev.t>15)freezeAccident(ev);
  }else if(ev.phase==='crew'){
    if(ev.t>6){ev.phase='waiting';ev.t=0;sendCrewToAccident(ev);}
  }else if(ev.phase==='waiting'){
    if(ev.crewArrived>=ev.crewTarget&&ev.crewTarget>0){ev.phase='clearing';ev.t=0;
      showTicker('🚑 Crews at the scene — clearing the wreckage');}
    if(ev.t>55){ev.phase='clearing';ev.t=0;}
  }else if(ev.phase==='clearing'){
    if(ev.t>16){
      ev.phase='leaving';ev.t=0;ev.leaving=0;
      if(debrisGroup)debrisGroup.visible=false;
      hideEventPed(eventPeds.driverA);hideEventPed(eventPeds.driverB);
      hideEventPed(eventPeds.officer);hideEventPed(eventPeds.paramedic);
      setHazards(ev.carA,false);setHazards(ev.carB,false);
      var A=ev.carA,B=ev.carB;
      A.group.position.set(ev.cx-1.1,0,ev.cz-LANE_OFF+0.4);A.heading=0;A.group.rotation.y=0;
      A.axis='H';A.roadIdx=ev.iz;A.dirIdx=0;A.intIdx=ev.ix;A.wp=[];setApproach(A);
      B.group.position.set(ev.cx-LANE_OFF-0.3,0,ev.cz+1.1);B.heading=-Math.PI/2;B.group.rotation.y=Math.PI/2;
      B.axis='V';B.roadIdx=ev.ix;B.dirIdx=3;B.intIdx=ev.iz;B.wp=[];setApproach(B);
      A._disposeAt=G.elapsed+90;B._disposeAt=G.elapsed+90;
      commandGotoPoint(A,ev.cx+55,ev.cz-LANE_OFF,{speed:8,ignoreLights:true,onArrive:function(vv){ev.leaving++;vv._dispose=true;}});
      commandGotoPoint(B,ev.cx-LANE_OFF,ev.cz-55,{speed:8,ignoreLights:true,onArrive:function(sv){ev.leaving++;sv._dispose=true;}});
      showTicker('✅ Accident cleared — traffic flowing again');
    }
  }else if(ev.phase==='leaving'){
    if(ev.leaving>=2||ev.t>40){
      var pol=window.__policeCar,amb=window.__ambulance;
      /* crew may still be scripted en-route when the queue blocked them: send home either way or they strand in 'hold' at the scene */
      if(pol&&pol.mode!=='player'&&pol.mode!=='parked')sendEmergencyHome(pol,{x:ROADS[0]-LANE_OFF-2.5,z:-14});
      if(amb&&amb.mode!=='player'&&amb.mode!=='parked')sendEmergencyHome(amb,{x:ROADS[2]+LANE_OFF+4.5,z:-60});
      [ev.carA,ev.carB].forEach(function(c){c._dispose=true;});
      EV.accident=null;clearActive('accident');
    }
  }
  if(ev&&ev.t>170)forceEndAccident();
}
function forceEndAccident(){
  var ev=EV.accident;if(!ev)return;
  if(debrisGroup)debrisGroup.visible=false;
  [eventPeds.driverA,eventPeds.driverB,eventPeds.officer,eventPeds.paramedic].forEach(hideEventPed);
  [ev.carA,ev.carB].forEach(function(c){setHazards(c,false);c._dispose=true;});
  var pol=window.__policeCar,amb=window.__ambulance;
  if(pol){pol.mode='parked';pol.lightbarOn=false;pol.speed=0;pol.group.position.set(ROADS[0]-LANE_OFF-2.5,0,-14);pol.heading=-Math.PI/2;pol.group.rotation.y=-pol.heading;}
  if(amb){amb.mode='parked';amb.lightbarOn=false;amb.speed=0;amb.group.position.set(ROADS[2]+LANE_OFF+4.5,0,-60);amb.heading=Math.PI/2;amb.group.rotation.y=-amb.heading;}
  EV.accident=null;clearActive('accident');
}
/* ---------- POLICE CHASE ---------- */
function startChase(){
  ensureEventPeds();
  var suspect=null,bd=1e9;
  vehicles.forEach(function(v){
    if(v.mode!=='ai'||v.type!=='car')return;
    var d=dist2d(v.group.position.x,v.group.position.z,(window.PLAYER_POS?PLAYER_POS.x:0),(window.PLAYER_POS?PLAYER_POS.z:0));
    if(d<bd){bd=d;suspect=v;}
  });
  if(!suspect)return false;
  var pol=window.__patrolPolice;
  if(!pol||pol.mode==='player')pol=window.__policeCar;
  if(!pol||pol.mode==='player')return false;
  EV.chase={suspect:suspect,police:pol,t:0,dur:rnd(36,55),phase:'pursuit',turnT:0,nearToast:false,stopT:0};
  G.activeMajorEvent='chase';
  suspect.mode='scripted';suspect.ignoreLights=true;suspect.maxSpeed=20.5;suspect.finalPoint=null;suspect.onArrive=null;suspect.dest=randomDest(suspect);
  snapVehicleToRoad(pol);pol.mode='scripted';pol.maxSpeed=22.5;pol.ignoreLights=true;pol.lightbarOn=true;pol.finalPoint=null;pol.onArrive=null;
  setHazards(suspect,false);
  showTicker('🚓 Police chase! Suspect failing to stop on '+roadLabelAt(suspect.group.position.x,suspect.group.position.z));
  return true;
}
function updateChase(dt){
  var ev=EV.chase;if(!ev)return;
  var s=ev.suspect,pol=ev.police;
  if(!s||s.mode==='player'||s.mode==='parked'){endChaseCleanup(false);return;}
  ev.t+=dt;
  if(ev.phase==='pursuit'){
    ev.turnT-=dt;
    if(ev.turnT<=0){
      ev.turnT=2.6;
      s.dest=randomDest(s);
      var tix,tiz;
      if(s.phase==='turn'&&s.pending){tix=s.pending.ix;tiz=s.pending.iz;}
      else if(s.axis==='H'){tix=s.intIdx;tiz=s.roadIdx;}
      else{tix=s.roadIdx;tiz=s.intIdx;}
      pol.dest={ix:clamp(tix,0,3),iz:clamp(tiz,0,3)};
      s.maxSpeed=19.5+Math.sin(G.elapsed*0.7)*2;
      pol.maxSpeed=22.5;
      if(Math.random()<0.25)auHorn(dist2d(s.group.position.x,s.group.position.z,PLAYER_POS.x,PLAYER_POS.z));
    }
    var dp=dist2d(s.group.position.x,s.group.position.z,pol.group.position.x,pol.group.position.z);
    if(dp<9&&!ev.nearToast){ev.nearToast=true;showToast('🚓 The police are right behind the suspect!');}
    if(dp<26&&Math.random()<dt*0.4)showTicker('🚨 Chase ongoing on '+roadLabelAt(s.group.position.x,s.group.position.z)+' — keep clear');
    if(ev.t>ev.dur){
      ev.phase='stopping';ev.stopT=0;s.mode='hold'; /* manual steering from here — stop the AI drive */
      showTicker('🚓 Suspect pulling over on '+roadLabelAt(s.group.position.x,s.group.position.z));
    }
  }else if(ev.phase==='stopping'){
    ev.stopT+=dt;
    s.speed=Math.max(0,s.speed-7*dt);
    s.group.position.x+=Math.cos(s.heading)*s.speed*dt;
    s.group.position.z+=Math.sin(s.heading)*s.speed*dt;
    if(s.speed<0.3&&ev.stopT>0.5){
      ev.phase='detained';ev.t=0;
      s.mode='hold';
      var bx=s.group.position.x-Math.cos(s.heading)+Math.sin(s.heading)*1.8;
      var bz=s.group.position.z-Math.sin(s.heading)-Math.cos(s.heading)*1.8;
      standEventPed(eventPeds.officer,bx,bz,s.group.position.x,s.group.position.z);
    }
    if(ev.stopT>6){ev.phase='detained';ev.t=0;s.mode='hold';s.speed=0;}
  }else if(ev.phase==='detained'){
    /* officer walks to the window: nudge him closer */
    var op=eventPeds.officer.group.position;
    var tx=s.group.position.x+Math.sin(s.heading)*1.6-Math.cos(s.heading)*0.2;
    var tz=s.group.position.z+Math.cos(s.heading)*1.6-Math.sin(s.heading)*0.2;
    var dd=dist2d(op.x,op.z,s.group.position.x,s.group.position.z);
    if(dd>2.1){
      eventPeds.officer.heading=Math.atan2(tx-op.x,tz-op.z);
      op.x+=Math.sin(eventPeds.officer.heading)*1.5*dt;
      op.z+=Math.cos(eventPeds.officer.heading)*1.5*dt;
      eventPeds.officer.phase+=dt*4;
      eventPeds.officer.curSpeed=1.5;
    }else{eventPeds.officer.curSpeed=0;eventPeds.officer.heading=Math.atan2(s.group.position.x-op.x,s.group.position.z-op.z);}
    eventPeds.officer.group.rotation.y=eventPeds.officer.heading;
    if(ev.t>8){
      hideEventPed(eventPeds.officer);
      showTicker('✅ Suspect detained — caution issued, released with a warning');
      endChaseCleanup(true);
    }
  }
  if(ev&&ev.t>190)endChaseCleanup(true);
}
function endChaseCleanup(release){
  var ev=EV.chase;if(!ev)return;
  var s=ev.suspect,pol=ev.police;
  if(s){s.mode='ai';s.ignoreLights=false;s.maxSpeed=rnd(11,13.5);s.holdTimer=0;s.finalPoint=null;if(!s.wp||!s.wp.length)snapVehicleToRoad(s);}
  if(pol){pol.mode='ai';pol.ignoreLights=false;pol.lightbarOn=false;pol.finalPoint=null;pol.onArrive=null;pol.holdTimer=0;pol.maxSpeed=13;
    if(pol===window.__policeCar){pol.mode='parked';pol.speed=0;pol.group.position.set(ROADS[0]-LANE_OFF-2.5,0,-14);pol.heading=-Math.PI/2;pol.group.rotation.y=-pol.heading;pol.wp=[];}
    else if(!pol.wp||!pol.wp.length)snapVehicleToRoad(pol);}
  if(eventPeds)hideEventPed(eventPeds.officer);
  EV.chase=null;clearActive('chase');
}
/* ---------- TRAFFIC JAM / BREAKDOWN ---------- */
function startJam(){
  ensureEventPeds();
  var roadworks=Math.random()<0.45;
  var horizontal=Math.random()<0.65;
  var ix=1+Math.floor(Math.random()*2),iz=1+Math.floor(Math.random()*2);
  var veh=null,spawned=false,jamDur=rnd(30,42);
  if(roadworks){
    veh=createVehicle({type:'lorry',color:0xe8e8e8,mode:'hold',cargoTxt:'ROADWORKS'});
    spawned=true;
  }else{
    vehicles.forEach(function(v){
      if(veh)return;
      if(v.mode!=='ai'||(v.type!=='car'&&v.type!=='van'))return;
      var p=v.group.position;
      var onHigh=horizontal&&Math.abs(p.z-ROADS[2])<10;
      var onKing=!horizontal&&Math.abs(p.x-ROADS[2])<10;
      if(onHigh||onKing)veh=v;
    });
    if(!veh){veh=createVehicle({type:'lorry',color:0xe8e8e8,mode:'hold',cargoTxt:'ROADWORKS'});spawned=true;roadworks=true;}
  }
  var ppos;
  if(spawned){
    if(horizontal){
      var dirEast=Math.random()<0.5;
      var cx=dirEast?ROADS[1]+22:ROADS[2]-22;
      var cz=ROADS[2]+(dirEast?-LANE_OFF:LANE_OFF);
      veh.group.position.set(cx,0,cz);veh.heading=dirEast?0:Math.PI;veh.group.rotation.y=-veh.heading;
      veh.axis='H';veh.roadIdx=2;veh.dirIdx=dirEast?0:2;veh.intIdx=dirEast?2:1;setApproach(veh);
      ppos={x:cx,z:cz,dirx:dirEast?1:-1,dirz:0};
    }else{
      var dirS=Math.random()<0.5;
      var cz2=dirS?ROADS[1]+22:ROADS[2]-22;
      var cx2=ROADS[2]+(dirS?LANE_OFF:-LANE_OFF);
      veh.group.position.set(cx2,0,cz2);veh.heading=dirS?Math.PI/2:-Math.PI/2;veh.group.rotation.y=-veh.heading;
      veh.axis='V';veh.roadIdx=2;veh.dirIdx=dirS?1:3;veh.intIdx=dirS?2:1;setApproach(veh);
      ppos={x:cx2,z:cz2,dirx:0,dirz:dirS?1:-1};
    }
    veh.mode='hold';veh.speed=0;veh.holdTimer=9999;
  }else{
    ppos={x:veh.group.position.x,z:veh.group.position.z,dirx:Math.cos(veh.heading),dirz:Math.sin(veh.heading)};
    veh.holdTimer=jamDur;
  }
  setHazards(veh,true);
  /* cones tapering behind */
  var cones=[];
  for(var ci=0;ci<5;ci++){
    cones.push({x:ppos.x-ppos.dirx*(veh.length/2+1.5+ci*2.2)+(-ppos.dirz)*(ci*0.7),
      z:ppos.z-ppos.dirz*(veh.length/2+1.5+ci*2.2)+(ppos.dirx)*(ci*0.7)});
  }
  placeCones(cones);
  var ev={veh:veh,spawned:spawned,t:0,dur:spawned?34:jamDur,roadworks:roadworks,pos:ppos};
  EV.jam=ev;G.activeMajorEvent='jam';
  showTicker(roadworks?'🚧 Roadworks on '+roadLabelAt(ppos.x,ppos.z)+' — expect delays':'🚗 Broken-down vehicle on '+roadLabelAt(ppos.x,ppos.z)+' — traffic queuing');
  /* driver stands behind with the triangle (a cone) */
  if(eventPeds){
    var dp=eventPeds.driverA;
    standEventPed(dp,ppos.x-ppos.dirx*(veh.length/2+2.6),ppos.z-ppos.dirz*(veh.length/2+2.6),ppos.x,ppos.z);
  }
  return true;
}
function updateJam(dt){
  var ev=EV.jam;if(!ev)return;
  ev.t+=dt;
  hazardMat.color.setHex(Math.floor(G.elapsed*2)%2?0xffa018:0x4a2c05);
  if(ev.t>ev.dur){
    hideCones();
    setHazards(ev.veh,false);
    if(eventPeds)hideEventPed(eventPeds.driverA);
    showTicker('✅ Delays cleared on '+roadLabelAt(ev.pos.x,ev.pos.z));
    if(ev.spawned){
      var v=ev.veh;
      var ahead={x:ev.pos.x+ev.pos.dirx*62,z:ev.pos.z+ev.pos.dirz*62};
      var vref=v;
      v._disposeAt=G.elapsed+90;
      commandGotoPoint(v,ahead.x,ahead.z,{speed:8,ignoreLights:false,onArrive:function(vv){vv._dispose=true;}});
    }else{
      ev.veh.holdTimer=0;
    }
    EV.jam=null;clearActive('jam');
  }
}
/* ---------- MARKET / FAIR ---------- */
function marketScheduleNow(){
  var d=gameDate();
  var dow=d.getDay(),h=minutesOfDay()/60;
  var dayOk=(dow===2||dow===4||dow===6);
  return dayOk&&h>=9&&h<17.2;
}
function setMarket(on,quiet){
  marketActive=on;
  marketStalls.forEach(function(s){s.target=on?1:0.22;});
  buntingGroups.forEach(function(g){g.visible=on;});
  if(on&&!quiet){
    showTicker('🧺 Market day! Stalls, bunting and the big wheel in the park — the square is buzzing');
    var done=0;
    PEDS.forEach(function(p){
      if(p.isWorker||p.state==='inside'||p.state==='bus')return;
      if(Math.random()<0.3&&done<12){chooseMarketActivity(p);done++;}
    });
  }else if(!quiet){
    showTicker('🧺 Market packed away — see you next market day');
  }
}
function updateMarket(dt){
  marketCheckT-=dt;
  if(marketCheckT<=0){
    marketCheckT=2;
    var should=marketScheduleNow();
    if(should&&!marketWasActive){setMarket(true);marketWasActive=true;}
    else if(!should&&marketWasActive){setMarket(false);marketWasActive=false;}
  }
  marketStalls.forEach(function(s){
    s.open=lerp(s.open,s.target,Math.min(1,dt*0.7));
    s.awning.position.y=lerp(1.75,s.baseY,s.open);
    s.awning.rotation.x=lerp(-1.15,-0.18,s.open);
  });
  if(ferrisWheel)ferrisWheel.rotation.z+=dt*(marketActive?0.22:0.045);
  if(ferrisBulbs)ferrisBulbs.color.setHex(marketActive&&isNightNow()?0xffd75e:(marketActive?0xcc9a3a:0x776644));
}
function isNightNow(){
  var h=minutesOfDay()/60;
  return h<6||h>19.5;
}
/* fountain spray */
function updateFountain(){
  if(!fountain)return;
  var pos=fountain.pos,seeds=fountain.seeds;
  for(var i=0;i<seeds.length;i++){
    var sd=seeds[i];
    var t=(G.elapsed*0.55+sd.ph)%1;
    var r=sd.v*t*2.1;
    pos[i*3]=fountain.x+Math.cos(sd.a)*r;
    pos[i*3+1]=3.1+sd.v*1.7*t-4.4*t*t;
    pos[i*3+2]=fountain.z+Math.sin(sd.a)*r;
  }
  fountain.geo.attributes.position.needsUpdate=true;
}
/* ---------- police & wanted system ---------- */
var _wantedCop=null, _wantedRetargetT=0, _redLightCd=0, _speedWarnCd=0;
function pickWantedCop(){
  var busy=[EV.chase&&EV.chase.police,EV.accident&&EV.accident.police];
  var cands=[window.__patrolPolice,window.__policeCar];
  for(var i=0;i<cands.length;i++){
    var c=cands[i];
    if(c&&busy.indexOf(c)<0&&vehicles.indexOf(c)>=0)return c;
  }
  return null;
}
function addWanted(stars,reason){
  if(!G.started||G.paused||G.wantedGrace>0)return;
  var prev=G.wanted||0;
  G.wanted=clamp(prev+stars,1,3);
  G.wantedHeat=(G.wanted===1?14:(G.wanted===2?18:24));
  G.wantedGrace=3.2;
  G.policeBustT=0;
  var cop=pickWantedCop();
  if(cop){
    _wantedCop=cop;
    cop.lightbarOn=true;
    cop.ignoreLights=true;
    cop.maxSpeed=16+G.wanted*3;
    _wantedRetargetT=0;
  }
  if(G.wanted>prev){
    auDing();
    showToast('🚨 Wanted '+('★'.repeat(G.wanted))+' — '+reason);
    if(G.wanted>=2)showTicker('🚓 Police pursuit active! Evade the siren or stop to pay the fine.',7);
  }else if(reason){
    showToast('🚨 '+reason+' ('+'★'.repeat(G.wanted)+')');
  }
}
function clearWanted(busted){
  var fine=0;
  if(busted&&G.wanted>0){
    fine=Math.min(G.money,40*G.wanted);
    G.money=Math.max(0,G.money-fine);
    if(P.vehicle&&P.state==='drive')P.vehicle.speed=0;
    auCash();
    showToast(fine>0?('🚓 Busted! Paid '+fmtMoney(fine)+' fine'):'🚓 Stopped by police — let off with a warning');
  }else if(G.wanted>0){
    showToast('✅ Lost the police! Stay out of trouble.');
  }
  G.wanted=0;G.wantedHeat=0;G.policeBustT=0;G.wantedGrace=busted?5:2;
  if(_wantedCop){
    _wantedCop.lightbarOn=false;
    _wantedCop.ignoreLights=false;
    _wantedCop.maxSpeed=14;
    if(_wantedCop.mode!=='parked')resumeAI(_wantedCop);
    _wantedCop=null;
  }
}
function checkTrafficViolations(v,dt){
  if(!G.started||G.paused||!v)return;
  if(_redLightCd>0)_redLightCd-=dt;
  if(_speedWarnCd>0)_speedWarnCd-=dt;
  var spd=Math.abs(v.speed);
  var p=v.group.position;
  /* excessive speeding past a police car (> ~54 mph) */
  if(spd>24&&_speedWarnCd<=0){
    var cops=[window.__patrolPolice,window.__policeCar];
    for(var ci=0;ci<cops.length;ci++){
      var cp=cops[ci];
      if(cp&&dist2d(p.x,p.z,cp.group.position.x,cp.group.position.z)<55){
        _speedWarnCd=8;
        addWanted(1,'Speeding past police!');
        break;
      }
    }
  }
  /* running a red light at a signalized intersection */
  if(spd>5.5&&_redLightCd<=0&&typeof isSignalized==='function'&&typeof lightForDir==='function'){
    var ni=nearestIntersection(p.x,p.z);
    if(isSignalized(ni.ix,ni.iz)){
      var jx=ROADS[ni.ix],jz=ROADS[ni.iz];
      var jh=Math.max(roadHalf(ni.ix),roadHalf(ni.iz));
      if(Math.abs(p.x-jx)<jh*0.85&&Math.abs(p.z-jz)<jh*0.85){
        var ax=Math.abs(Math.cos(v.heading))>Math.abs(Math.sin(v.heading))?'H':'V';
        var dirIdx=ax==='H'?(Math.cos(v.heading)>=0?0:2):(Math.sin(v.heading)>=0?1:3);
        if(lightForDir(dirIdx)==='red'){
          _redLightCd=6.5;
          addWanted(1,'Red light violation!');
        }
      }
    }
  }
}
function updateWanted(dt){
  if(G.wantedGrace>0)G.wantedGrace-=dt;
  if(!G.wanted||G.wanted<=0)return;
  if(!_wantedCop||vehicles.indexOf(_wantedCop)<0){
    _wantedCop=pickWantedCop();
    if(_wantedCop){_wantedCop.lightbarOn=true;_wantedCop.ignoreLights=true;_wantedCop.maxSpeed=16+G.wanted*3;}
  }
  var pp=playerPos();
  var closest=9999;
  if(_wantedCop){
    closest=dist2d(_wantedCop.group.position.x,_wantedCop.group.position.z,pp.x,pp.z);
    _wantedRetargetT-=dt;
    if(_wantedRetargetT<=0){
      _wantedRetargetT=1.1;
      if(_wantedCop.mode==='parked')_wantedCop.mode='scripted';
      commandGotoPoint(_wantedCop,clamp(pp.x,-165,165),clamp(pp.z,-165,165),{ignoreLights:true,maxSpeed:16+G.wanted*3});
    }
  }
  var pSpd=P.state==='drive'&&P.vehicle?Math.abs(P.vehicle.speed):0;
  if(closest<10&&pSpd<3.2){
    G.policeBustT+=dt;
    if(G.policeBustT>=1.8){clearWanted(true);return;}
  }else{
    G.policeBustT=Math.max(0,G.policeBustT-dt*0.7);
  }
  if(closest>58){
    G.wantedHeat-=dt;
    if(G.wantedHeat<=0){
      if(G.wanted>1){
        G.wanted--;
        G.wantedHeat=G.wanted===1?14:18;
        if(_wantedCop)_wantedCop.maxSpeed=16+G.wanted*3;
        showToast('💨 Heat cooling down ('+'★'.repeat(G.wanted)+')');
      }else{
        clearWanted(false);
      }
    }
  }else{
    G.wantedHeat=Math.max(G.wantedHeat,8);
  }
}
/* ---------- scheduler ---------- */
function updateEvents(dt){
  updateMarket(dt);
  updateFountain();
  if(!EV.fire&&smokePS){/* particles idle */}
  if(EV.fire)updateFire(dt);
  if(EV.accident)updateAccident(dt);
  if(EV.chase)updateChase(dt);
  if(EV.jam)updateJam(dt);
  if(G.started)updateWanted(dt);
  if(!G.activeMajorEvent){
    G.eventTimer-=dt;
    if(G.eventTimer<=0)triggerRandomEvent();
  }
  /* swings in the park */
  if(window.swingsList)swingsList.forEach(function(s,i){s.rotation.x=Math.sin(G.elapsed*(1.1+i*0.13)+i)*0.38;});
}
