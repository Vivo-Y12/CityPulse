/* ============ PLAYER ============ */
var P={
  state:'walk', vehicle:null, bus:null, sitting:null, knockedT:0,
  heading:2.6, velY:0, grounded:true, phase:0, curSpeed:0,
  shakeT:0, steer:0, camPreset:0, sprintToggle:false,
  jumpQueued:false, interactDirty:true, currentInteract:null,
  stepSide:1, fuelWarnT:0, crashCd:0, talkCount:0, waitingStop:null
};
var playerSpot=null, playerSpotTarget=null;
var PLAYER_GROUP=null;
var JOB={active:null,offer:null,offerT:0,passenger:null,parcel:null,beacon:null,beaconRing:null};
var FOOD_INFO={
  cafe:[4.5,'coffee & cake ☕'],bakery:[3.5,'a warm pastry 🥐'],chippy:[6.5,'fish, chips & mushy peas 🍟'],
  restaurant:[9,'a proper meal 🍽️'],pub:[7,'pie, mash & a pint 🥧'],supermarket:[5,'a meal deal 🥪'],
  newsagent:[4,'a meal deal & crisps 🥪'],default:[4,'a snack 🍰']
};
var BROWSE_LINES={
  post:'📮 Parcel posted. First class, obviously.',
  pharmacy:'💊 Prescription picked up. Take care!',
  barber:'💈 Fresh trim — looking sharp!',
  bookshop:'📚 You buy a paperback for the train.',
  florist:'💐 A bunch of flowers for someone nice.',
  butcher:'🥩 Some lovely chops for Sunday.',
  greengrocer:'🍎 Crisp apples and new potatoes.',
  charity:'🛍️ A bargain find in the charity shop!',
  hardware:'🔨 Screws, glue and good intentions.',
  petshop:'🐾 A squeaky toy for the dog.',
  travel:'✈️ You eye up holidays you can’t afford yet.',
  estate:'🏠 “Open-plan, needs updating, great potential.”',
  toyshop:'🧸 Something for the little ones.'
};
function playerPos(){
  if(P.state==='drive'&&P.vehicle)return P.vehicle.group.position;
  if(P.state==='bus'&&P.bus)return P.bus.group.position;
  return PLAYER_GROUP?PLAYER_GROUP.position:new THREE.Vector3();
}
function vehicleDisplayName(v){
  if(v.type==='bus')return 'the bus';
  if(v.type==='taxi')return 'the taxi 🚕';
  if(v.type==='van')return 'the van';
  if(v.type==='lorry')return 'the lorry';
  if(v.playerOwned){
    var dc=typeof dealerCarById==='function'?dealerCarById(v.carId||G.activeCarId):null;
    return 'your '+(dc?dc.name:'car')+' 🚗';
  }
  return 'the car';
}
function vehicleDoorWorld(v,side,out){
  var alpha=-v.heading;
  var lx=v.length*0.22,lz=(side||-1)*(v.width/2+0.85);
  var cs=Math.cos(alpha),sn=Math.sin(alpha);
  return{x:v.group.position.x+lx*cs+lz*sn,z:v.group.position.z-lx*sn+lz*cs};
}
function createPlayer(){
  var parts=makePedMesh({coat:0x2456a6,trousers:0x2b3242,backpack:true,skin:0xe0ac69,hair:0x3a2a1c});
  PLAYER_GROUP=parts.group;
  var cap=new THREE.Mesh(GEO.sph,pmat(0xc8102e));cap.scale.set(0.47,0.3,0.47);cap.position.y=1.82;parts.group.add(cap);
  var peak=boxMesh(0.34,0.06,0.3,pmat(0xc8102e),0,1.76,0.3,parts.group);
  P.parts=parts;parts.group.position.set(-15.8,0,42.3);parts.group.rotation.y=P.heading;
  scene.add(parts.group);
  /* parcel prop for delivery job */
  var pg=new THREE.Group();
  boxMesh(0.58,0.48,0.58,pmat(0xa67c52),0,0,0,pg);
  boxMesh(0.62,0.1,0.16,pmat(0x7a5230),0,0.1,0,pg);
  boxMesh(0.16,0.1,0.62,pmat(0x7a5230),0,0.1,0,pg);
  pg.visible=false;scene.add(pg);JOB.parcel=pg;
  /* job beacon */
  var bg=new THREE.Group();
  var bc=new THREE.Mesh(new THREE.CylinderGeometry(1.3,1.3,34,12,1,true),
    new THREE.MeshBasicMaterial({color:0xffd75e,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
  bc.position.y=17;bg.add(bc);
  var ring=new THREE.Mesh(new THREE.TorusGeometry(2.4,0.14,8,28),new THREE.MeshBasicMaterial({color:0xffd75e}));
  ring.rotation.x=Math.PI/2;ring.position.y=0.25;bg.add(ring);
  bg.visible=false;scene.add(bg);
  JOB.beacon=bg;JOB.beaconRing=ring;
  /* headlights spotlight for the player's car */
  playerSpot=new THREE.SpotLight(0xffe6b0,0,52,0.46,0.55,1.1);
  playerSpotTarget=new THREE.Object3D();
  scene.add(playerSpot);scene.add(playerSpotTarget);playerSpot.target=playerSpotTarget;
  /* rain */
  createRain();
}
function collideCircleWorld(pos,radius){
  /* buildings (AABB) */
  for(var i=0;i<colliders.length;i++){
    var c=colliders[i];
    if(pos.x<c.x0-radius||pos.x>c.x1+radius||pos.z<c.z0-radius||pos.z>c.z1+radius)continue;
    var cx=clamp(pos.x,c.x0,c.x1),cz=clamp(pos.z,c.z0,c.z1);
    var dx=pos.x-cx,dz=pos.z-cz,d2=dx*dx+dz*dz;
    if(d2<radius*radius){
      if(d2>0.0001){
        var d=Math.sqrt(d2);
        pos.x=cx+dx/d*radius;pos.z=cz+dz/d*radius;
      }else{
        var pl=pos.x-c.x0,pr=c.x1-pos.x,pt=pos.z-c.z0,pb=c.z1-pos.z;
        var m=Math.min(pl,pr,pt,pb);
        if(m===pl)pos.x=c.x0-radius;else if(m===pr)pos.x=c.x1+radius;
        else if(m===pt)pos.z=c.z0-radius;else pos.z=c.z1+radius;
      }
    }
  }
  /* round props */
  for(var j=0;j<circleColliders.length;j++){
    var cc=circleColliders[j];
    var dx2=pos.x-cc.x,dz2=pos.z-cc.z,rr=radius+cc.r;
    var d22=dx2*dx2+dz2*dz2;
    if(d22<rr*rr&&d22>0.0001){
      var d3=Math.sqrt(d22);
      pos.x=cc.x+dx2/d3*rr;pos.z=cc.z+dz2/d3*rr;
    }
  }
}
function inputVector(){
  var x=0,y=0;
  if(keyDown('KeyA')||keyDown('ArrowLeft'))x-=1;
  if(keyDown('KeyD')||keyDown('ArrowRight'))x+=1;
  if(keyDown('KeyW')||keyDown('ArrowUp'))y-=1;
  if(keyDown('KeyS')||keyDown('ArrowDown'))y+=1;
  if(joy.active){x+=joy.x;y+=joy.y;}
  var len=Math.sqrt(x*x+y*y);
  if(len>1){x/=len;y/=len;}
  return{x:x,y:y,mag:Math.min(1,len)};
}
function cameraForwardGround(){
  return{x:-Math.sin(camYaw),z:-Math.cos(camYaw)};
}
function updatePlayerWalk(dt){
  var g=PLAYER_GROUP;
  var iv=inputVector();
  var sprint=(keyDown('ShiftLeft')||keyDown('ShiftRight')||P.sprintToggle)&&iv.mag>0.1;
  if(P.sitting){
    if(iv.mag>0.45||P.jumpQueued){
      P.sitting=null;g.position.y=0;g.rotation.x=0;
    }else{
      G.energy=Math.min(100,G.energy+dt*3); /* a breather on the bench actually restores you */
      g.position.set(P.sitting.x,-0.04,P.sitting.z);
      g.rotation.y=P.sitting.rotY;
      P.heading=P.sitting.rotY;
      animatePlayer(dt,0,false);
      P.jumpQueued=false;
      return;
    }
  }
  if(P.knockedT>0){animatePlayer(dt,0,false);return;}
  var F=cameraForwardGround();
  var R={x:Math.cos(camYaw),z:-Math.sin(camYaw)};
  var md={x:F.x*(-iv.y)+R.x*iv.x,z:F.z*(-iv.y)+R.z*iv.x};
  var mlen=Math.sqrt(md.x*md.x+md.z*md.z);
  var speed=0;
  if(mlen>0.08){
    md.x/=mlen;md.z/=mlen;
    var tired=G.energy<12?0.62:1;
    speed=(sprint?6.1:3.3)*iv.mag*tired;
    P.heading=angleToward(P.heading,Math.atan2(md.x,md.z),11*dt);
    g.position.x+=md.x*speed*dt;
    g.position.z+=md.z*speed*dt;
    if(sprint&&G.energy>0)G.energy=Math.max(0,G.energy-dt*1.5);
    else G.energy=Math.max(0,G.energy-dt*0.12);
  }else{
    G.energy=Math.min(100,G.energy+dt*0.5);
  }
  /* jump */
  if(P.jumpQueued&&P.grounded){
    P.velY=4.4;P.grounded=false;
  }
  P.jumpQueued=false;
  if(!P.grounded){
    P.velY-=12*dt;
    g.position.y+=P.velY*dt;
    if(g.position.y<=0){g.position.y=0;P.grounded=true;P.velY=0;}
  }
  collideCircleWorld(g.position,0.42);
  /* vehicles on foot */
  collidePlayerWithVehiclesOnFoot(dt);
  P.curSpeed=speed;
  P.phase+=speed*dt*2.1;
  animatePlayer(dt,speed,sprint);
  if(speed>0.5&&P.grounded){
    var sgn=Math.sign(Math.sin(P.phase));
    if(sgn!==P.stepSide){P.stepSide=sgn;if(Math.random()<0.85)auStep(sprint);}
  }
}
function animatePlayer(dt,speed,sprint){
  var parts=P.parts;if(!parts)return;
  var g=PLAYER_GROUP;
  if(P.knockedT>0)g.rotation.x=lerp(g.rotation.x,1.3,Math.min(1,dt*8));
  else if(!P.sitting)g.rotation.x=lerp(g.rotation.x,0,Math.min(1,dt*10));
  if(P.sitting){
    parts.legL.rotation.x=-1.25;parts.legR.rotation.x=-1.25;
    parts.armL.rotation.x=0.1;parts.armR.rotation.x=0.1;
    g.rotation.y=P.sitting.rotY;
    return;
  }
  if(P.knockedT>0)return;
  var moving=speed>0.2;
  var sw=moving?Math.sin(P.phase*3.4)*0.68:0;
  if(!P.grounded){sw=0;parts.legL.rotation.x=lerp(parts.legL.rotation.x,-0.55,dt*10);parts.legR.rotation.x=lerp(parts.legR.rotation.x,0.35,dt*10);}
  else{
    parts.legL.rotation.x=lerp(parts.legL.rotation.x,sw,Math.min(1,dt*16));
    parts.legR.rotation.x=lerp(parts.legR.rotation.x,-sw,Math.min(1,dt*16));
  }
  var asw=moving?Math.sin(P.phase*3.4)*(sprint?0.85:0.55):Math.sin((window.ELAPSED||0)*1.2)*0.05;
  parts.armL.rotation.x=lerp(parts.armL.rotation.x,-asw,Math.min(1,dt*14));
  parts.armR.rotation.x=lerp(parts.armR.rotation.x,asw,Math.min(1,dt*14));
  if(P.grounded)g.position.y=moving?Math.abs(Math.sin(P.phase*3.4))*0.055:0;
  g.rotation.y=P.heading;
}
function vehicleCircles(v){
  var p=v.group.position;
  var dx=Math.cos(v.heading),dz=Math.sin(v.heading);
  var r=Math.max(1.05,v.width*0.62);
  return[
    {x:p.x+dx*v.length*0.32,z:p.z+dz*v.length*0.32,r:r},
    {x:p.x,z:p.z,r:r},
    {x:p.x-dx*v.length*0.32,z:p.z-dz*v.length*0.32,r:r}
  ];
}
function collidePlayerWithVehiclesOnFoot(dt){
  var g=PLAYER_GROUP;
  for(var i=0;i<vehicles.length;i++){
    var v=vehicles[i];
    if(v===P.vehicle)continue;
    var circles=vehicleCircles(v);
    for(var ci2=0;ci2<circles.length;ci2++){
      var c=circles[ci2];
      var dx=g.position.x-c.x,dz=g.position.z-c.z,rr=c.r+0.42;
      var d2=dx*dx+dz*dz;
      if(d2<rr*rr&&d2>0.0001){
        var d=Math.sqrt(d2);
        g.position.x=c.x+dx/d*rr;g.position.z=c.z+dz/d*rr;
        if(Math.abs(v.speed)>3&&P.knockedT<=0&&v.mode!=='parked'){
          knockPlayer(v,dx/d,dz/d);
        }
      }
    }
  }
}
function knockPlayer(v,nx,nz){
  P.knockedT=2.6;
  G.energy=Math.max(5,G.energy-9);
  var g=PLAYER_GROUP;
  g.position.x+=nx*2.2;g.position.z+=nz*2.2;
  auCrash(Math.abs(v.speed));
  showToast('🚑 Ouch! You’ve been knocked over by '+vehicleDisplayName(v)+'…');
  showTicker('🚑 Someone’s been knocked down on '+roadLabelAt(g.position.x,g.position.z));
}
function handleKnocked(dt){
  /* fallen rotation is applied in animatePlayer; wake up after timer */
  if(P.knockedT>0){
    P.knockedT-=dt;
    if(P.knockedT<=0){
      PLAYER_GROUP.rotation.x=0;
      showToast('🧍 You dust yourself off. Mind the traffic!');
    }
  }
  /* peds knocked by the player's car */
  for(var i=0;i<PEDS.length;i++){
    var pd=PEDS[i];
    if(pd.state==='knocked'){
      pd.timer-=dt;
      pd.group.rotation.x=1.35;
      if(pd.timer<=0){
        pd.state='walk';pd.group.rotation.x=0;pd.group.position.y=0;pd.wp=[];
        chooseActivity(pd);
      }
    }
  }
}
function knockPed(pd,v){
  if(pd.state==='inside'||pd.state==='bus'||pd.isWorker)return;
  pd.state='knocked';pd.timer=2.8;pd.wp=[];pd.curSpeed=0;
  pd.benchRef=null;
  auCrash(Math.abs(P.vehicle?P.vehicle.speed:4));
  showToast('⚠️ You clipped someone! They’re sitting down — they’ll be fine.');
  if(JOB.active)JOB.active.crashes=(JOB.active.crashes||0)+1;
  if(P.state==='drive'&&typeof addWanted==='function'){
    addWanted(Math.abs(P.vehicle?P.vehicle.speed:0)>6?2:1,'Reckless driving!');
  }
  if(Math.random()<0.4)showTicker('⚠️ Pedestrian struck on '+roadLabelAt(pd.group.position.x,pd.group.position.z));
}
function enterVehicle(v){
  if(v.displayOnly){if(typeof openDealerMenu==='function')openDealerMenu();return;}
  if(v.type==='bus'){
    boardBus(v);return;
  }
  if(v.type==='fire'||v.type==='ambulance'||v.type==='garbage'){
    showToast('🚨 That’s an emergency vehicle — leave it to the crews!');
    auDing();return;
  }
  if(v.lightbarOn){
    showToast('🚨 That vehicle is responding to an emergency — leave it to the crews!');
    auDing();return;
  }
  if((EV.accident&&(EV.accident.carA===v||EV.accident.carB===v))||
     (EV.jam&&EV.jam.veh===v)||
     (EV.chase&&EV.chase.suspect===v)){
    showToast('🚨 That vehicle is involved in an incident — helpers only!');
    auDing();return;
  }
  if(v.mode==='ai'||v.mode==='scripted'){
    if(Math.abs(v.speed)>1.2){showToast('🚗 Too fast to hop in — wait for it to stop');return;}
    v._wasAI=true;
  }else v._wasAI=false;
  P.state='drive';P.vehicle=v;P.sitting=null;
  v.mode='player';v.speed=0;v.holdTimer=0;v.slowStop=null;
  if(v.lightbarOn){v.lightbarOn=false;}
  PLAYER_GROUP.visible=false;
  engineStart();
  auDoor();
  showToast('🚗 Driving '+vehicleDisplayName(v)+' — WASD / stick, Space handbrake, E to get out');
  updateTouchMode();
  P.interactDirty=true;
}
function exitVehicle(){
  var v=P.vehicle;if(!v)return;
  if(Math.abs(v.speed)>1){showToast('🛑 Stop the car first!');return;}
  var door=vehicleDoorWorld(v,-1);
  P.state='walk';P.vehicle=null;
  v.speed=0;
  PLAYER_GROUP.visible=true;
  PLAYER_GROUP.position.set(door.x,0,door.z);
  P.heading=Math.atan2(Math.cos(v.heading),Math.sin(v.heading));
  PLAYER_GROUP.rotation.y=P.heading;
  PLAYER_GROUP.rotation.x=0;
  engineUpdate(0,false);
  if(v._wasAI){
    snapVehicleToRoad(v);
    resumeAI(v);
    v._wasAI=false;
  }else{
    v.mode='parked';v.wp=[];
  }
  auDoor();
  updateTouchMode();
  P.interactDirty=true;
}
function boardBus(v){
  P.state='bus';P.bus=v;
  PLAYER_GROUP.visible=false;
  auDoor();
  showToast('🚌 Riding the bus — press E at a stop to get off');
  updateTouchMode();
}
function alightBus(){
  var v=P.bus;if(!v)return;
  if(Math.abs(v.speed)>0.6){showToast('🚌 Wait for the bus to stop…');return;}
  var best=null,bd=1e9;
  busStops.forEach(function(s){var d=dist2d(s.x,s.z,v.group.position.x,v.group.position.z);if(d<bd){bd=d;best=s;}});
  if(!best||bd>16){showToast('🚌 The bus isn’t at a stop yet — hang on…');return;}
  var target=best;
  PLAYER_GROUP.visible=true;
  PLAYER_GROUP.position.set(target.x,0,target.z);
  P.state='walk';P.bus=null;
  auDoor();
  updateTouchMode();
}
function updateDrive(dt){
  var v=P.vehicle;if(!v)return;
  var iv=inputVector();
  var throttle=0,steerIn=0,brake=false;
  if(keyDown('KeyW')||keyDown('ArrowUp'))throttle=1;
  if(keyDown('KeyS')||keyDown('ArrowDown'))brake=true;
  if(keyDown('KeyA')||keyDown('ArrowLeft'))steerIn=-1;
  if(keyDown('KeyD')||keyDown('ArrowRight'))steerIn=1;
  if(joy.active){
    if(joy.y<-0.25)throttle=Math.min(1,-joy.y*1.6);
    if(joy.y>0.25)brake=true;
    steerIn+=joy.x;
  }
  if(touchFlags.gas)throttle=1;
  if(touchFlags.brake)brake=true;
  steerIn=clamp(steerIn,-1,1);
  P.steer=lerp(P.steer,steerIn,Math.min(1,dt*9));
  var handbrake=keyDown('Space');
  var outFuel=v.fuel<=0.001;
  if(outFuel){
    throttle=0;
    if(Math.abs(v.speed)<0.2){
      P.fuelWarnT-=dt;
      if(P.fuelWarnT<=0){P.fuelWarnT=6;showToast('⛽ Out of fuel! Press E for roadside assistance (£30)');}
    }
  }
  var prevSpeed=v.speed;
  var maxF=v.maxSpeed*(1-v.damage/220)*(outFuel?0:1);
  maxF=Math.max(maxF,0.1);
  if(throttle>0){
    var accelRate=6.4*(1-clamp(v.speed/maxF,0,1)*0.75);
    v.speed=Math.min(maxF,v.speed+accelRate*throttle*dt);
  }else if(brake){
    if(v.speed>0.4)v.speed=Math.max(0,v.speed-13*dt);
    else v.speed=Math.max(-5,v.speed-5*dt);
  }else{
    var drag=1.6+Math.abs(v.speed)*0.22;
    if(v.speed>0)v.speed=Math.max(0,v.speed-drag*dt);
    else if(v.speed<0)v.speed=Math.min(0,v.speed+drag*dt);
  }
  if(handbrake){
    if(v.speed>0)v.speed=Math.max(0,v.speed-15*dt);
    else v.speed=Math.min(0,v.speed+15*dt);
  }
  var speedF=clamp(Math.abs(v.speed)/5.5,0,1);
  var turnRate=1.55*speedF*(handbrake?1.5:1);
  v.heading+=P.steer*turnRate*dt*(v.speed<0?-1:1);
  var p=v.group.position;
  p.x+=Math.cos(v.heading)*v.speed*dt;
  p.z+=Math.sin(v.heading)*v.speed*dt;
  v.group.rotation.y=-v.heading;
  /* wheels */
  var spin=v.speed*dt/Math.max(v.wheelR,0.1);
  v.wheelMeshes.forEach(function(wm){wm.rotation.z-=spin;});
  v.frontPivots.forEach(function(wp){wp.rotation.y=-P.steer*0.52;});
  /* fuel + engine */
  if(!outFuel)v.fuel=Math.max(0,v.fuel-dt*(0.0012+throttle*0.0022+Math.abs(v.speed)*0.00016));
  engineUpdate(clamp(Math.abs(v.speed)/Math.max(maxF,1)*0.7+throttle*0.35,0,1),true);
  /* collisions */
  driveCollisions(v,prevSpeed,dt);
  if(typeof checkTrafficViolations==='function')checkTrafficViolations(v,dt);
  /* headlights spot */
  var night=isNightNow();
  var lightsOn=v._lightsOn||night;
  if(playerSpot){
    playerSpot.intensity=lightsOn?2.4:0;
    var dx=Math.cos(v.heading),dz=Math.sin(v.heading);
    playerSpot.position.set(p.x+dx*2,1.2,p.z+dz*2);
    playerSpotTarget.position.set(p.x+dx*20,0.2,p.z+dz*20);
  }
  /* damage smoke */
  if(v.damage>68&&smokePS){
    var fx=p.x+Math.cos(v.heading)*v.length*0.42,fz=p.z+Math.sin(v.heading)*v.length*0.42;
    updatePS(smokePS,dt,{x:fx,z:fz,y:1.3},10,function(ps,idx,em){
      ps.pos[idx*3]=em.x+rnd(-0.3,0.3);ps.pos[idx*3+1]=em.y;ps.pos[idx*3+2]=em.z+rnd(-0.3,0.3);
      ps.vel[idx*3]=rnd(-0.3,0.3);ps.vel[idx*3+1]=rnd(1.2,2.2);ps.vel[idx*3+2]=rnd(-0.3,0.3);
      ps.life[idx]=rnd(1.2,2.4);
    });
  }
  /* parcel follows */
  if(JOB.parcel&&JOB.active&&JOB.active.phase==='dropoff'){
    JOB.parcel.visible=true;
    JOB.parcel.position.set(p.x+Math.cos(v.heading+Math.PI/2)*0.45,1.05,p.z+Math.sin(v.heading+Math.PI/2)*0.45);
    JOB.parcel.rotation.y=-v.heading;
  }
  G.energy=Math.max(0,G.energy-dt*(0.05+Math.abs(v.speed)*0.004));
  P.curSpeed=v.speed;
}
function driveCollisions(v,prevSpeed,dt){
  var p=v.group.position;
  var circles=vehicleCircles(v);
  function impact(speedBefore){
    var imp=Math.abs(speedBefore);
    if(imp>2.2){
      v.damage=clamp(v.damage+imp*0.9,0,100);
      P.shakeT=Math.min(0.5,imp*0.05);
      auCrash(imp);
      if(JOB.active&&JOB.active.phase==='dropoff')JOB.active.crashes=(JOB.active.crashes||0)+1;
      if(v.damage>65&&Math.random()<0.5)showToast('🔧 The car’s badly damaged — visit the petrol station for repairs (E)');
    }
  }
  /* buildings */
  var rr=1.3;
  for(var ci2=0;ci2<circles.length;ci2++){
    var c=circles[ci2];
    var ox=p.x,oz=p.z;
    var test={x:c.x,z:c.z};
    collideCircleWorld(test,rr);
    var pushedX=test.x-c.x,pushedZ=test.z-c.z;
    if(Math.abs(pushedX)>0.001||Math.abs(pushedZ)>0.001){
      p.x+=pushedX;p.z+=pushedZ;
      if(Math.abs(prevSpeed)>2.2){v.speed*=0.3;impact(prevSpeed);}
      circles=vehicleCircles(v);
    }
  }
  /* round props */
  /* (handled inside collideCircleWorld) */
  /* other vehicles */
  P.crashCd-=dt;
  for(var i=0;i<vehicles.length;i++){
    var o=vehicles[i];
    if(o===v)continue;
    var oc=vehicleCircles(o);
    var hit=false;
    for(var a=0;a<circles.length&&!hit;a++)for(var b2=0;b2<oc.length;b2++){
      var dx=circles[a].x-oc[b2].x,dz=circles[a].z-oc[b2].z,rad=circles[a].r+oc[b2].r;
      if(dx*dx+dz*dz<rad*rad){hit=true;break;}
    }
    if(hit){
      var odx=p.x-o.group.position.x,odz=p.z-o.group.position.z,od=Math.sqrt(odx*odx+odz*odz)||1;
      var overlap=2.4-od;
      if(overlap>0){
        p.x+=odx/od*overlap*0.6;p.z+=odz/od*overlap*0.6;
        if(o.mode!=='parked'){o.group.position.x-=odx/od*overlap*0.4;o.group.position.z-=odz/od*overlap*0.4;}
      }
      if(Math.abs(prevSpeed)>2.4&&P.crashCd<=0){
        P.crashCd=1.2;
        v.speed*=0.35;
        if(o.mode==='ai'||o.mode==='scripted')o.speed=Math.max(0,prevSpeed*0.4);
        impact(prevSpeed);
        if(Math.abs(prevSpeed)>6&&typeof addWanted==='function'){
          addWanted(1,o.type==='police'?'Hit a police car!':'Hit and run!');
        }
        showToast('💥 Bump! Mind how you drive — the garage bill won’t pay itself');
      }else if(Math.abs(prevSpeed)<=2.4){
        v.speed*=0.6;
      }
      circles=vehicleCircles(v);
    }
  }
  /* pedestrians */
  if(Math.abs(prevSpeed)>1.5){
    for(var j=0;j<PEDS.length;j++){
      var pd=PEDS[j];
      if(pd.state==='inside'||pd.state==='bus'||pd.state==='knocked')continue;
      var pp=pd.group.position;
      for(var k=0;k<circles.length;k++){
        if(dist2d(pp.x,pp.z,circles[k].x,circles[k].z)<circles[k].r+0.5){
          knockPed(pd,v);
          v.speed*=0.55;
          break;
        }
      }
    }
  }
  /* keep in the world */
  p.x=clamp(p.x,-165,165);p.z=clamp(p.z,-165,165);
}
function updatePlayer(dt){
  if(P.state==='drive')updateDrive(dt);
  else if(P.state==='bus'){
    PLAYER_GROUP.position.copy(P.bus.group.position);
    if(JOB.parcel&&JOB.active&&JOB.active.phase==='dropoff')JOB.parcel.visible=false;
  }else{
    updatePlayerWalk(dt);
    if(JOB.parcel&&JOB.active&&JOB.active.phase==='dropoff'){
      JOB.parcel.visible=true;
      JOB.parcel.position.set(PLAYER_GROUP.position.x+Math.sin(P.heading)*0.45,0.95,PLAYER_GROUP.position.z+Math.cos(P.heading)*0.45);
      JOB.parcel.rotation.y=P.heading;
    }
  }
  PLAYER_POS.copy(playerPos());
}
function computeInteract(){
  var pp=playerPos();
  if(P.state==='drive'){
    var v=P.vehicle;
    /* refuel / repair takes priority when stopped at the pumps */
    if(Math.abs(v.speed)<0.8){
      for(var i=0;i<interactables.length;i++){
        var it=interactables[i];
        if(it.kind==='fuel'&&dist2d(v.group.position.x,v.group.position.z,it.x,it.z)<5)
          return{label:'⛽ Refuel',kind:'fuel',data:it};
        if(it.kind==='repair'&&dist2d(v.group.position.x,v.group.position.z,it.x,it.z)<6&&v.damage>1)
          return{label:'🔧 Repair car',kind:'repair',data:it};
        if(it.kind==='dealer'&&dist2d(v.group.position.x,v.group.position.z,it.x,it.z)<it.r+4.5)
          return{label:'🏎️ Open Garage (Buy / Switch Car)',kind:'dealer',data:it};
      }
    }
    return{label:'🚪 Get out',kind:'exitcar'};
  }
  if(P.state==='bus'){
    return{label:'🚌 Get off at the next stop',kind:'alight'};
  }
  if(P.sitting)return{label:'Stand up',kind:'stand'};
  var cands=[];
  var gp=PLAYER_GROUP.position;
  /* vehicles */
  for(var vi=0;vi<vehicles.length;vi++){
    var veh=vehicles[vi];
    if(veh.displayOnly)continue;
    if(veh.type==='bus'){
      if(Math.abs(veh.speed)<0.8){
        var bd2=vehicleDoorWorld(veh,-1);
        var dd=dist2d(gp.x,gp.z,bd2.x,bd2.z);
        if(dd<4.5)cands.push({label:'🚌 Ride the bus',kind:'bus',data:veh,dist:dd});
      }
      continue;
    }
    var door=vehicleDoorWorld(veh,-1);
    var ddv=dist2d(gp.x,gp.z,door.x,door.z);
    if(ddv<3.8){
      var moving=(veh.mode==='ai'||veh.mode==='scripted')&&Math.abs(veh.speed)>1.2;
      cands.push({label:(moving?'🚗 Wait for it to stop…':'🚗 Get in '+vehicleDisplayName(veh)),kind:'vehicle',data:veh,dist:ddv});
    }
  }
  /* static interactables */
  for(var si=0;si<interactables.length;si++){
    var it2=interactables[si];
    var di=dist2d(gp.x,gp.z,it2.x,it2.z);
    if(di<it2.r)cands.push({label:it2.label,kind:it2.kind,data:it2,dist:di});
  }
  /* benches */
  for(var bi=0;bi<benches.length;bi++){
    var bn=benches[bi];
    var db=dist2d(gp.x,gp.z,bn.x,bn.z);
    if(db<1.9)cands.push({label:'Sit down a moment',kind:'bench',data:bn,dist:db});
  }
  /* people */
  for(var pi=0;pi<PEDS.length;pi++){
    var pd=PEDS[pi];
    if(pd.state==='inside'||pd.state==='bus'||pd.isWorker&&pd.state==='worker')continue;
    if(JOB.passenger&&pd===JOB.passenger&&JOB.active&&JOB.active.type==='taxi')continue;
    var dp=dist2d(gp.x,gp.z,pd.group.position.x,pd.group.position.z);
    if(dp<2.4)cands.push({label:'💬 Chat',kind:'ped',data:pd,dist:dp});
  }
  /* bus stops */
  for(var bs=0;bs<busStops.length;bs++){
    var st=busStops[bs];
    var ds=dist2d(gp.x,gp.z,st.x,st.z);
    if(ds<3)cands.push({label:'🚏 Wait for the bus ('+st.name+')',kind:'busstop',data:st,dist:ds});
  }
  if(!cands.length)return null;
  function candScore(c){
    var s=c.dist*((c.kind==='vehicle'||c.kind==='bus')?0.5:1);
    if(c.data&&c.kind==='vehicle'){
      if(c.data.playerOwned)s*=0.55;
      if(c.data.mode==='parked')s*=0.75;
    }
    return s;
  }
  cands.sort(function(a,b){return candScore(a)-candScore(b);});
  return cands[0];
}
function nearestDriveableVehicle(x,z,maxD){
  var best=null,bd=maxD;
  for(var i=0;i<vehicles.length;i++){
    var v=vehicles[i];
    if(v.displayOnly||v.type==='bus'||v.type==='fire'||v.type==='ambulance'||v.type==='garbage')continue;
    var d=dist2d(x,z,v.group.position.x,v.group.position.z);
    if(d<bd){bd=d;best=v;}
  }
  return best;
}
function buyFood(b){
  var info=FOOD_INFO[b.kind]||FOOD_INFO.default;
  var cost=info[0];
  if(G.money<cost){showToast('💷 Not enough money — earn some with the jobs (top-right) 🚕');auDing();return;}
  if(G.energy>96){showToast('😋 You’re full up already. Save your pounds!');return;}
  G.money-=cost;
  G.energy=Math.min(100,G.energy+48);
  auCash();
  showToast('😋 '+info[1]+' −'+fmtMoney(cost)+' · energy restored');
}
function doInteract(){
  if(!G.started||G.paused)return;
  var c=P.currentInteract||computeInteract();
  if(!c){P.interactDirty=true;return;}
  if(c.kind==='dealer'){if(typeof openDealerMenu==='function')openDealerMenu();return;}
  if(c.kind==='exitcar'){
    var vehX=P.vehicle;
    if(vehX&&vehX.fuel<=0.001&&Math.abs(vehX.speed)<0.6){
      if(G.money<30){showToast('💷 Roadside fuel is £30 — not enough. A taxi job will sort you out 🚕');return;}
      G.money-=30;vehX.fuel=0.35;
      auCash();
      showToast('⛽ Roadside assistance topped you up −£30. To the petrol station!');
      return;
    }
    exitVehicle();return;
  }
  if(c.kind==='alight'){alightBus();return;}
  if(c.kind==='stand'){P.sitting=null;PLAYER_GROUP.position.y=0;PLAYER_GROUP.rotation.x=0;return;}
  if(c.kind==='vehicle'){
    var v=c.data;
    if((v.mode==='ai'||v.mode==='scripted')&&Math.abs(v.speed)>1.2){showToast('🚗 Too fast to hop in — wait for it to stop');return;}
    enterVehicle(v);return;
  }
  if(c.kind==='bus'){boardBus(c.data);return;}
  if(c.kind==='busstop'){
    P.waitingStop=c.data;
    showToast('🚏 Waiting for the bus to '+c.data.name+'… stand by the road');
    return;
  }
  if(c.kind==='bench'){
    P.sitting=c.data;
    PLAYER_GROUP.position.set(c.data.x,0,c.data.z);
    P.heading=c.data.rotY;
    showToast('🪑 A breather. The city goes on without you… for a bit');
    return;
  }
  if(c.kind==='ped'){
    var pd=c.data;
    P.talkCount++;
    pd.heading=Math.atan2(PLAYER_GROUP.position.x-pd.group.position.x,PLAYER_GROUP.position.z-pd.group.position.z);
    if(pd.state==='walk'||pd.state==='idle'){
      pd.state='talk';pd.timer=Math.max(pd.timer||0,9);pd.talkPartner=null;pd.wp=[];pd.curSpeed=0;
    }else if(pd.state==='talk'){pd.timer=Math.max(pd.timer,9);}
    else{pd.timer=9;}
    showToast('💬 “'+pedTalkLine(pd)+'”');
    auDing();
    return;
  }
  if(c.kind==='fuel'){
    var veh2=P.state==='drive'?P.vehicle:nearestDriveableVehicle(PLAYER_GROUP.position.x,PLAYER_GROUP.position.z,10);
    if(!veh2){showToast('⛽ Drive your car to the pumps first');return;}
    if(veh2.fuel>0.98){showToast('⛽ Tank’s already full');return;}
    var cost=Math.ceil((1-veh2.fuel)*42);
    if(G.money<cost){showToast('💷 Not enough for '+fmtMoney(cost)+' of fuel — try a job 🚕');return;}
    G.money-=cost;veh2.fuel=1;
    auCash();noiseBurst(0.7,1200,0.08,'highpass');
    showToast('⛽ Fuelled up −'+fmtMoney(cost));
    return;
  }
  if(c.kind==='repair'){
    var veh3=P.state==='drive'?P.vehicle:nearestDriveableVehicle(PLAYER_GROUP.position.x,PLAYER_GROUP.position.z,11);
    if(!veh3){showToast('🔧 Bring a vehicle here for repairs');return;}
    if(veh3.damage<1){showToast('🔧 No damage — the car’s running sweetly');return;}
    var cost2=Math.max(15,Math.round(veh3.damage*0.9));
    if(G.money<cost2){showToast('💷 Repairs are '+fmtMoney(cost2)+' — earn a bit more first');return;}
    G.money-=cost2;veh3.damage=0;
    auCash();
    showToast('🔧 Repaired −'+fmtMoney(cost2)+' · good as new');
    return;
  }
  if(c.kind==='building'){
    var b=c.data.ref;
    if(!b){return;}
    if(b.kind==='petrol'){showToast('⛽ Use the pumps under the canopy to refuel');return;}
    if(b.kind==='pub'||b.kind==='cafe'||b.kind==='bakery'||b.kind==='chippy'||b.kind==='restaurant'||b.kind==='supermarket'||b.kind==='newsagent'){
      if(b.kind==='pub'&&!isOpen(b)){showToast('🍺 The Crown’s shut right now — last orders 11pm');return;}
      buyFood(b);return;
    }
    if(b.kind==='barber'){
      if(G.money>=12){G.money-=12;G.energy=Math.min(100,G.energy+8);auCash();showToast('💈 Fresh trim −£12. Looking sharp!');}
      else showToast('💈 A trim’s £12 — not enough in the till just yet');
      return;
    }
    var line=BROWSE_LINES[b.kind];
    if(line){showToast(line);auDing();}
    else{showToast('🏪 You pop into '+(b.name||'the shop')+'. Browsing…');}
    return;
  }
  P.interactDirty=true;
}
/* ============ JOBS ============ */
function roadPointNearBuilding(b){
  var ni=nearestIntersection(b.access.x,b.access.z);
  if(Math.abs(b.frontX)>0.5){
    var rx=ROADS[ni.ix];
    return{x:rx+Math.sign(b.frontX)*LANE_OFF,z:clamp(b.door.z,ROADS[ni.iz]-26,ROADS[ni.iz]+26)};
  }
  var rz=ROADS[ni.iz];
  return{x:clamp(b.door.x,ROADS[ni.ix]-26,ROADS[ni.ix]+26),z:rz+Math.sign(b.frontZ)*LANE_OFF};
}
function generateOffer(){
  var type=Math.random()<0.55?'taxi':'delivery';
  var pickupB=null,destB=null;
  var placeable=buildings.filter(function(b){return ((b.type==='house'&&Math.hypot(b.x,b.z)<118)||b.type==='shop')&&b.access;});
  if(type==='delivery'){
    placeable.forEach(function(b){if(b.name&&b.name.indexOf('POST')>=0)pickupB=b;});
    if(!pickupB)pickupB=pickR(placeable);
  }else{
    pickupB=pickR(placeable);
  }
  for(var t=0;t<30;t++){
    var cand=pickR(placeable);
    if(cand!==pickupB&&dist2d(cand.x,cand.z,pickupB.x,pickupB.z)>72){destB=cand;break;}
  }
  if(!destB){for(var t2=0;t2<12;t2++){var c2=pickR(placeable);if(c2!==pickupB){destB=c2;break;}}}
  if(!destB)destB=pickupB;
  var pp=roadPointNearBuilding(pickupB),dp=roadPointNearBuilding(destB);
  var distM=dist2d(pp.x,pp.z,dp.x,dp.z);
  var est=Math.round((type==='taxi'?6+distM*0.09:9+distM*0.06));
  JOB.offer={type:type,pickupB:pickupB,destB:destB,pickupPt:pp,destPt:dp,est:est,distM:distM,expires:G.elapsed+55};
  JOB.offerT=0;
}
function acceptJob(){
  var o=JOB.offer;if(!o)return;
  JOB.active={type:o.type,phase:'pickup',pickupB:o.pickupB,destB:o.destB,pickupPt:o.pickupPt,destPt:o.destPt,
    est:o.est,distM:o.distM,startT:G.elapsed,crashes:0,passengerRouted:false};
  JOB.offer=null;
  if(o.type==='taxi'){
    if(!JOB.passenger){
      JOB.passenger=createPed({age:'adult',coat:0x8c2f4f});
      JOB.passenger.isJobPassenger=true;
    }
    var ps=JOB.passenger;
    ps.group.visible=true;ps.state='idle';ps.timer=99999;ps.wp=[];ps.curSpeed=0;
    ps.group.position.set(o.pickupB.door.x,0,o.pickupB.door.z);
    ps.accessPoint=o.pickupB.access||null;
    ps.heading=Math.atan2(o.pickupB.frontX,o.pickupB.frontZ);
    ps.rainFlag=true; /* don’t let them scarper in the rain */
  }
  var lbl=o.type==='taxi'?'🚕 Taxi job':'📦 Delivery job';
  showTicker(lbl+' accepted — follow the gold beacon!');
  auDing();
  updateJobCard(true);
}
function cancelJob(silent){
  var a=JOB.active;
  if(a&&a.type==='taxi'&&JOB.passenger){
    var ps=JOB.passenger;
    if(ps.state==='bus'){
      ps.group.visible=true;ps.state='walk';ps.wp=[];
      var pp=playerPos();ps.group.position.set(pp.x+2,0,pp.z+2);
    }
    ps.timer=5;ps.state='walk';ps.wp=[];
    chooseActivity(ps);
  }
  if(JOB.parcel)JOB.parcel.visible=false;
  JOB.active=null;
  if(JOB.beacon)JOB.beacon.visible=false;
  JOB.offer=null;JOB.offerT=-8; /* fresh offer in ~8s */
  updateJobCard(true);
  if(!silent)showToast('💼 Job cancelled — no hard feelings');
}
function completeJob(){
  var a=JOB.active;if(!a)return;
  var elapsed=G.elapsed-a.startT;
  var timeBonus=Math.max(0,Math.round(14-elapsed*0.06));
  var crashCut=(a.crashes||0)*3;
  var pay=Math.max(5,Math.round(a.est+timeBonus-crashCut));
  G.money+=pay;
  auCash();
  if(a.type==='taxi'){
    showToast('🚕 Fare '+fmtMoney(pay)+(timeBonus>0?' (incl. '+fmtMoney(timeBonus)+' tip)':'')+' — lovely stuff! +'+fmtMoney(pay));
    showTicker('💷 Taxi fare earned: '+fmtMoney(pay));
    if(JOB.passenger){
      var ps=JOB.passenger;
      var door=vehicleDoorWorld(P.vehicle,-1);
      ps.group.visible=true;ps.state='walk';ps.wp=[];ps.timer=0;
      ps.group.position.set(door.x,0,door.z);
      ps.accessPoint=a.destB.access||null;
      ps.heading=Math.atan2(a.destB.frontX,a.destB.frontZ);
      chooseActivity(ps);
    }
  }else{
    showToast('📦 Delivered! '+fmtMoney(pay)+' earned'+(timeBonus>0?' (incl. '+fmtMoney(timeBonus)+' bonus)':''));
    showTicker('💷 Delivery earned: '+fmtMoney(pay));
    if(JOB.parcel)JOB.parcel.visible=false;
  }
  JOB.active=null;
  if(JOB.beacon)JOB.beacon.visible=false;
  JOB.offer=null;JOB.offerT=-5;
  updateJobCard(true);
}
function jobTargetPoint(){
  if(!JOB.active)return null;
  return JOB.active.phase==='pickup'?JOB.active.pickupPt:JOB.active.destPt;
}
function updateJobs(dt){
  if(!G.started)return;
  if(!JOB.active){
    JOB.offerT+=dt;
    if(!JOB.offer&&JOB.offerT>4)generateOffer();
    if(JOB.offer&&G.elapsed>JOB.offer.expires){JOB.offer=null;JOB.offerT=0;}
    if(JOB.beacon)JOB.beacon.visible=false;
    return;
  }
  var a=JOB.active;
  var target=jobTargetPoint();
  if(JOB.beacon&&target){
    JOB.beacon.visible=true;
    JOB.beacon.position.set(target.x,0,target.z);
    JOB.beaconRing.scale.setScalar(1+Math.sin(G.elapsed*4)*0.18);
  }
  var pp=playerPos();
  var distT=dist2d(pp.x,pp.z,target.x,target.z);
  /* roadside assistance when out of fuel */
  if(P.state==='drive'&&P.vehicle&&P.vehicle.fuel<=0.001&&Math.abs(P.vehicle.speed)<0.3){
    /* handled via E prompt label override in updateHUD */
  }
  if(a.type==='taxi'){
    if(a.phase==='pickup'){
      var ps=JOB.passenger;
      if(ps&&P.state==='drive'&&P.vehicle){
        var v=P.vehicle;
        var dv=dist2d(v.group.position.x,v.group.position.z,a.pickupPt.x,a.pickupPt.z);
        if(!a.passengerRouted&&dv<11&&Math.abs(v.speed)<3){
          a.passengerRouted=true;
          var door=vehicleDoorWorld(v,-1);
          routeTo(ps,{x:door.x,z:door.z},{action:{type:'gotoPoint'}});
          showToast('🧍 Your passenger’s coming to the car…');
        }
        if(a.passengerRouted&&ps.state!=='bus'){
          var door2=vehicleDoorWorld(v,-1);
          if(dist2d(ps.group.position.x,ps.group.position.z,door2.x,door2.z)<2.6&&Math.abs(v.speed)<1){
            ps.state='bus';ps.group.visible=false;ps.wp=[];ps.benchRef=null;
            a.phase='dropoff';a.passengerRouted=false;
            showTicker('🚕 Passenger aboard — take them to '+(a.destB.name||'their destination')+' on '+roadLabelAt(a.destPt.x,a.destPt.z));
            auDoor();
          }
        }
        if(dv>46&&a.passengerRouted&&ps.state!=='bus'){
          /* passenger lost track of us — reset them to the pickup point */
          a.passengerRouted=false;
          ps.wp=[];ps.state='idle';ps.timer=99999;ps.curSpeed=0;
          ps.group.position.set(a.pickupB.door.x,0,a.pickupB.door.z);
        }
      }
    }else if(a.phase==='dropoff'){
      if(P.state==='drive'&&P.vehicle&&Math.abs(P.vehicle.speed)<0.8){
        if(dist2d(P.vehicle.group.position.x,P.vehicle.group.position.z,a.destPt.x,a.destPt.z)<7)completeJob();
      }
    }
  }else{ /* delivery */
    var onFoot=P.state==='walk';
    var stopped=!onFoot&&P.state==='drive'&&Math.abs(P.vehicle.speed)<0.8;
    var nearB=a.phase==='pickup'?a.pickupB:a.destB;
    var near=(distT<5.5||(nearB&&dist2d(pp.x,pp.z,nearB.door.x,nearB.door.z)<4.5))&&(onFoot||stopped);
    if(a.phase==='pickup'&&near){
      var post=Ald_name(a.pickupB);
      a.phase='dropoff';
      showTicker('📦 Parcel collected from '+post+' — deliver to '+(a.destB.name||'the address')+' on '+roadLabelAt(a.destPt.x,a.destPt.z));
      auDing();
      if(JOB.parcel)JOB.parcel.visible=true;
    }else if(a.phase==='dropoff'&&near){
      completeJob();
    }
  }
}
function Ald_name(b){return b.name||'the depot';}
