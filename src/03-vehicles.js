/* ============ VEHICLES & TRAFFIC AI ============ */
var vehicles=[];
var PLAYER_POS=new THREE.Vector3(0,0,14);
var DIR_THETA=[0,Math.PI/2,Math.PI,-Math.PI/2];
var DIR_VEC=[{x:1,z:0},{x:0,z:1},{x:-1,z:0},{x:0,z:-1}];
var headMat=new THREE.MeshBasicMaterial({color:0xeaf3ff});
var tailMat=new THREE.MeshBasicMaterial({color:0xb01515});
var tailBrakeMat=new THREE.MeshBasicMaterial({color:0xff3030});
var headGlowMat=new THREE.MeshBasicMaterial({color:0xffdf9e,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
var LB_A=new THREE.MeshBasicMaterial({color:0x1e5eff});
var LB_B=new THREE.MeshBasicMaterial({color:0x0a1e4d});
var glassCarMat=new THREE.MeshPhongMaterial({color:0x3d5a70,shininess:120,specular:0x99aabb,emissive:0x0d1822,emissiveIntensity:0.35});
var tyreMat=pmat(0x1b1b1d);
[headMat,tailMat,tailBrakeMat,glassCarMat,LB_A,LB_B].forEach(function(m){SHARED_MATS.add(m);}); /* headGlowMat excluded: transparent ground glow keeps its own renderOrder */
var CAR_COLORS=[0xd8dade,0x2b2f36,0xf2f2f2,0x2456a6,0xb01525,0x3c4653,0x6b7280,0x1f4d3a,0x8c1d2f,0xd96c27,0x374151,0x7a8288];
var vehId=0;

function sideTexture(draw){
  return ctex(512,128,draw);
}
function policeSideTex(){return sideTexture(function(x,w,h){
  x.fillStyle='#f2f3f5';x.fillRect(0,0,w,h);
  for(var i=0;i<16;i++){x.fillStyle=i%2?'#1d3fae':'#f7d117';x.fillRect(i*32,44,32,40);}
  x.fillStyle='#1d3fae';x.font='900 44px Arial';x.textAlign='center';x.fillText('POLICE',w/2,38);
});}
function ambulanceSideTex(){return sideTexture(function(x,w,h){
  x.fillStyle='#f4f4f0';x.fillRect(0,0,w,h);
  for(var i=0;i<16;i++){x.fillStyle=i%2?'#1db954':'#2456d6';x.fillRect(i*32,52,32,36);}
  x.fillStyle='#c8102e';x.fillRect(30,14,14,34);x.fillRect(20,24,34,14);
  x.fillStyle='#177245';x.font='900 40px Arial';x.textAlign='center';x.fillText('AMBULANCE',w/2+20,40);
});}
function fireSideTex(){return sideTexture(function(x,w,h){
  x.fillStyle='#c8102e';x.fillRect(0,0,w,h);
  x.fillStyle='#e8e8e8';x.fillRect(0,58,w,10);
  x.fillStyle='#ffd75e';x.font='900 36px Arial';x.textAlign='center';x.fillText('FIRE & RESCUE',w/2,44);
});}
function garbageSideTex(){return sideTexture(function(x,w,h){
  x.fillStyle='#cfd8c8';x.fillRect(0,0,w,h);
  x.fillStyle='#2e5a34';x.font='900 34px Arial';x.textAlign='center';x.fillText('CITYPULSE COUNCIL',w/2,48);
  x.font='700 24px Arial';x.fillText('♻  keeping our streets clean',w/2,92);
});}
function vanSideTex(txt,bg,fg){return sideTexture(function(x,w,h){
  x.fillStyle=bg;x.fillRect(0,0,w,h);
  x.fillStyle=fg;x.font='900 46px Arial';x.textAlign='center';x.fillText(txt,w/2,h/2+16);
});}

function makeLightbar(parent,x,y,z,w){
  boxMesh(w,0.14,0.5,pmat(0x222428),x,y,z,parent);
  boxMesh(w*0.44,0.22,0.44,LB_A,x-w*0.26,y+0.16,z,parent);
  boxMesh(w*0.44,0.22,0.44,LB_B,x+w*0.26,y+0.16,z,parent);
}
function addWheels(v,L,W,scale,frontFrac){
  v.wheelMeshes=[];v.frontPivots=[];v.wheelR=0.34*scale;
  var fx=L*frontFrac,fz=L*0.32;
  [[fx,W/2-0.03,true],[fx,-(W/2-0.03),true],[-fz,W/2-0.03,false],[-fz,-(W/2-0.03),false]].forEach(function(p){
    var pivot=new THREE.Group();pivot.position.set(p[0],v.wheelR,p[1]);
    var wm=new THREE.Mesh(GEO.wheel,tyreMat);wm.scale.set(scale,scale,scale);
    pivot.add(wm);v.group.add(pivot);
    v.wheelMeshes.push(wm);
    if(p[2])v.frontPivots.push(pivot);
    var hub=new THREE.Mesh(GEO.cyl,pmat(0xe9edf1));hub.scale.set(0.54*scale,0.34*scale,0.54*scale);hub.rotation.x=Math.PI/2;pivot.add(hub);
  });
}
function addVehicleLights(v,L,W,y){
  v.tailLamps=v.tailLamps||[];
  [-1,1].forEach(function(s){
    boxMesh(0.1,0.2,0.42,headMat,L/2+0.04,y,W*0.31*s,v.group);
    v.tailLamps.push(boxMesh(0.1,0.18,0.4,tailMat,-L/2-0.04,y,W*0.31*s,v.group));
  });
  var plateF=planeMesh(0.62,0.17,new THREE.MeshBasicMaterial({color:0xf2f2ea}),L/2+0.07,y-0.28,0,v.group,0);
  plateF.rotation.y=Math.PI/2;
  var plateR=planeMesh(0.62,0.17,new THREE.MeshBasicMaterial({color:0xf7c948}),-L/2-0.07,y-0.28,0,v.group,0);
  plateR.rotation.y=-Math.PI/2;
  var glow=planeMesh(8,W*1.7,headGlowMat,L/2+4.4,0.07,0,v.group,-Math.PI/2);
  glow.renderOrder=5;
  glow.layers.set(1); /* headlight ground glow: main view only, like the beam */
  /* volumetric headlight beam: apex at the lamps, cone opening forward and down */
  var beam=new THREE.Mesh(BEAM_GEO,beamVolMat);
  var brs=Math.max(0.55,Math.min(1.15,W/1.8));
  beam.scale.set(brs,1,brs);
  beam.position.set(L/2+2.9,y-0.06,0);
  beam.rotation.z=Math.PI/2-0.08;
  beam.layers.set(1); /* beams excluded from reflection pass (saves a draw call per vehicle there) */
  v.group.add(beam);
}
function sideStripe(v,L,W,y,tex,hgt){
  [1,-1].forEach(function(s){
    var m=planeMesh(L*0.86,hgt||0.8,new THREE.MeshBasicMaterial({map:tex}),0,y,s*(W/2+0.03),v.group,0);
    if(s<0)m.rotation.y=Math.PI;
  });
}
function buildVehicleMesh(v){
  var g=new THREE.Group();v.group=g;
  var type=v.type,col=pmat(v.color);
  if(type==='bus'){
    var L=10.5,W=2.55;
    boxMesh(L,0.75,W,pmat(0x8f0d20),0,0.72,0,g);
    boxMesh(L,1.45,W,col,0,1.8,0,g);
    boxMesh(L,1.35,W,col,0,3.25,0,g);
    boxMesh(L*0.98,0.22,W*0.96,pmat(0xd8d8d8),0,4.02,0,g);
    boxMesh(L*0.97,0.4,W*1.01,pmat(0x22252a),0,0.62,0,g);
    boxMesh(L*0.94,0.18,W*1.01,pmat(0xf2b705),0,1.34,0,g);
    boxMesh(L*0.98,0.15,W*1.01,pmat(0xf2f2ea),0,2.62,0,g);
    [1,-1].forEach(function(s){
      planeMesh(L*0.9,0.78,glassCarMat,0,2.05,s*(W/2+0.02),g,0).rotation.y=s>0?0:Math.PI;
      planeMesh(L*0.9,0.78,glassCarMat,0,3.4,s*(W/2+0.02),g,0).rotation.y=s>0?0:Math.PI;
    });
    var dest=planeMesh(2.6,0.55,new THREE.MeshBasicMaterial({map:textTexture('TOWN CENTRE','#f5f2e8','#111111',512,96,58)}),L/2+0.03,3.45,0,g,0);
    dest.rotation.y=Math.PI/2;
    var shield=planeMesh(W*0.85,1.15,glassCarMat,L/2+0.03,2.4,0,g,0);shield.rotation.y=Math.PI/2;
    /* door on left (-Z) */
    planeMesh(1.25,2.7,glassCarMat,L*0.36,1.85,-(W/2+0.02),g,0).rotation.y=Math.PI;
    boxMesh(0.1,0.2,0.5,headMat,L/2+0.05,0.95,W*0.33,g);boxMesh(0.1,0.2,0.5,headMat,L/2+0.05,0.95,-W*0.33,g);
    addWheels(v,L,W,1.3,0.36);addVehicleLights(v,L,W,0.95);
    v.length=L;v.width=W;
  }else if(type==='van'||type==='ambulance'){
    var L=5.6,W=2.05;
    boxMesh(L*0.3,1.15,W,col,L*0.32,1.05,0,g);            /* cab */
    boxMesh(L*0.26,0.75,W*0.92,glassCarMat,L*0.34,1.75,0,g);
    boxMesh(L*0.68,2.15,W,type==='ambulance'?col:pmat(0xeef0ee),-L*0.14,1.55,0,g);
    boxMesh(0.18,0.42,W*0.96,pmat(0x22252a),L*0.47,0.52,0,g);
    boxMesh(0.09,0.14,W*0.3,headMat,L*0.475,0.95,W*0.32,g);boxMesh(0.09,0.14,W*0.3,headMat,L*0.475,0.95,-W*0.32,g);
    boxMesh(0.16,0.13,0.09,col,L*0.42,1.62,W/2+0.09,g);boxMesh(0.16,0.13,0.09,col,L*0.42,1.62,-(W/2+0.09),g);         /* cargo */
    boxMesh(L*0.68,0.24,W*0.98,pmat(0x33363a),-L*0.14,2.72,0,g);
    if(type==='ambulance'){sideStripe(v,L*0.66,W,1.55,ambulanceSideTex(),1.15);makeLightbar(g,L*0.3,2.5,0,1.15);}
    else sideStripe(v,L*0.66,W,1.6,vanSideTex(v.cargoTxt||'PARCEL POST','#f0ead8','#274690'),1.1);
    addWheels(v,L,W,1.05,0.34);addVehicleLights(v,L,W,0.95);
    v.length=L;v.width=W;
  }else if(type==='garbage'||type==='fire'||type==='lorry'){
    var L=8.6,W=2.5;
    boxMesh(2.1,1.9,W,col,L/2-1.05,1.5,0,g);                       /* cab */
    boxMesh(1.9,0.8,W*0.92,glassCarMat,L/2-1.0,2.2,0,g);
    boxMesh(0.16,0.4,W*0.7,pmat(0x22252a),L/2+0.03,0.95,0,g);
    boxMesh(0.18,0.3,W*0.97,pmat(0x22252a),L/2+0.02,0.42,0,g);
    boxMesh(0.18,0.15,0.1,col,L/2-0.5,2.1,W/2+0.08,g);boxMesh(0.18,0.15,0.1,col,L/2-0.5,2.1,-(W/2+0.08),g);
    var bodyCol=type==='garbage'?pmat(0xb9c4ae):type==='fire'?pmat(0xc8102e):col;
    boxMesh(L*0.68,2.5,W,bodyCol,-L*0.13,1.85,0,g);
    if(type==='garbage'){sideStripe(v,L*0.64,W,1.85,garbageSideTex(),1.2);boxMesh(0.5,1.6,W*0.9,pmat(0x3a3f3a),-L/2+0.2,1.3,0,g);}
    if(type==='fire'){
      sideStripe(v,L*0.64,W,1.5,fireSideTex(),1.0);
      boxMesh(L*0.6,0.28,1.5,pmat(0xc2c7cc),-L*0.12,3.35,0,g);      /* ladder */
      boxMesh(L*0.5,0.14,0.9,pmat(0x8f959c),-L*0.12,3.55,0,g);
      makeLightbar(g,L/2-1.1,2.85,0,1.5);
    }
    if(type==='lorry')sideStripe(v,L*0.64,W,1.85,vanSideTex(v.cargoTxt||'CITYPULSE GOODS','#f0ead8','#7a3b2e'),1.15);
    addWheels(v,L,W,1.25,0.33);addVehicleLights(v,L,W,1.05);
    v.length=L;v.width=W;
  }else{ /* car / taxi / police - modern hatch / sedan / SUV bodies, metallic paint */
    var L=v.type==='taxi'?4.7:4.35,W=1.85;
    if(!v.bodyStyle)v.bodyStyle=pickR(['hatch','sedan','sedan','suv','hatch']);
    var bStyle=v.bodyStyle,paint=paintMat(v.color),darkT=pmat(0x22252a);
    var bodyH=bStyle==='suv'?0.92:0.72;
    boxMesh(L,bodyH,W,paint,0,0.4+bodyH/2,0,g);
    boxMesh(L*0.96,0.22,W*0.93,paint,0,0.45+bodyH,0,g);
    boxMesh(L*0.92,0.3,W*0.9,darkT,0,0.36,0,g);
    var cabL=bStyle==='suv'?L*0.6:bStyle==='hatch'?L*0.56:L*0.5;
    var cabX=bStyle==='hatch'?-L*0.12:bStyle==='suv'?-L*0.07:-L*0.05;
    var cabTop=0.45+bodyH+(bStyle==='suv'?0.62:0.55);
    boxMesh(cabL,bStyle==='suv'?0.72:0.64,W*0.9,glassCarMat,cabX,cabTop,0,g);
    boxMesh(cabL*0.97,0.1,W*0.88,paint,cabX,cabTop+(bStyle==='suv'?0.38:0.34),0,g);
    if(bStyle==='suv')[-1,1].forEach(function(s){boxMesh(cabL*0.66,0.08,0.08,darkT,cabX,cabTop+0.46,s*(W*0.34),g);});
    boxMesh(0.13,0.28,W*0.6,darkT,L/2+0.03,0.66,0,g);
    boxMesh(0.09,0.11,W*0.3,headMat,L/2+0.05,0.88,W*0.3,g);
    boxMesh(0.09,0.11,W*0.3,headMat,L/2+0.05,0.88,-W*0.3,g);
    boxMesh(0.2,0.32,W*0.97,darkT,L/2+0.02,0.4,0,g);
    (v.tailLamps=v.tailLamps||[]).push(boxMesh(0.1,0.13,W*0.82,tailMat,-L/2-0.04,0.92,0,g));
    boxMesh(0.2,0.32,W*0.97,darkT,-L/2-0.02,0.4,0,g);
    boxMesh(0.16,0.13,0.09,paint,cabX+cabL/2-0.12,cabTop+0.05,W/2+0.07,g);
    boxMesh(0.16,0.13,0.09,paint,cabX+cabL/2-0.12,cabTop+0.05,-(W/2+0.07),g);
    [-1,1].forEach(function(s){boxMesh(L*0.86,0.09,0.05,darkT,0,0.6,s*(W/2+0.015),g);}); /* side rubbing strip */
    if(type==='police'){
      sideStripe(v,L*0.92,W,0.9,policeSideTex(),0.85);
      boxMesh(cabL*0.99,0.13,W*0.92,darkT,cabX,cabTop+(bStyle==='suv'?0.42:0.38),0,g); /* black roof */
      boxMesh(L*0.36,0.05,W*0.78,darkT,L*0.29,0.45+bodyH+0.14,0,g); /* black bonnet */
      makeLightbar(g,cabX,cabTop+0.55,0,1.35);
    }
    if(type==='taxi'){
      var sign=boxMesh(0.95,0.3,0.32,new THREE.MeshBasicMaterial({map:textTexture('TAXI','#f7c948','#111111',256,96,58)}),cabX,cabTop+0.6,0,g);
      boxMesh(0.98,0.11,0.35,pmat(0x141414),cabX,cabTop+0.52,0,g); /* checker band */
      boxMesh(L*0.9,0.14,W*0.28,paintMat(0xf7c948),0,0.45+bodyH,W/2+0.02,g);
      boxMesh(L*0.9,0.14,W*0.28,paintMat(0xf7c948),0,0.45+bodyH,-(W/2+0.02),g);
    }
    addWheels(v,L,W,bStyle==='suv'?1.14:1.0,0.34);addVehicleLights(v,L,W,0.88);
    v.length=L;v.width=W;
  }
  g.traverse(function(o){if(o.isMesh)o.castShadow=true;});
  scene.add(g);
  v._dynRecs=dynRegisterGroup(g); /* shared-material parts render via dynamic instancing */
}
var DEALER_CARS=[
  {id:'hatch',name:'Compact Hatch',price:0,color:0xa81224,maxSpeed:17,accel:5.2,desc:'Reliable daily driver'},
  {id:'gt',name:'City GT Coupe',price:350,color:0x1d4ed8,maxSpeed:23,accel:7.4,desc:'Sharp handling & fast launch'},
  {id:'saloon',name:'Executive Saloon',price:600,color:0x1f2937,maxSpeed:25,accel:7.8,desc:'Smooth high-speed cruiser'},
  {id:'apex',name:'Apex Supercar',price:1200,color:0xf59e0b,maxSpeed:30,accel:9.8,desc:'Fastest machine in CityPulse'}
];
function dealerCarById(id){
  for(var i=0;i<DEALER_CARS.length;i++)if(DEALER_CARS[i].id===id)return DEALER_CARS[i];
  return DEALER_CARS[0];
}
function createVehicle(o){
  var v={id:vehId++,type:o.type||'car',color:o.color!==undefined?o.color:pickR(CAR_COLORS),
    cargoTxt:o.cargoTxt,heading:o.heading||0,speed:0,mode:o.mode||'parked',
    group:null,wp:[],phase:'approach',holdTimer:0,blockedT:0,honkCd:0,
    maxSpeed:o.maxSpeed||rnd(10,13),dirIdx:1,axis:'V',roadIdx:2,intIdx:2,
    dest:{ix:2,iz:2},ignoreLights:!!o.ignoreLights,lightbarOn:false,
    finalPoint:null,onArrive:null,loopMode:false,routeLoop:null,routeIdx:0,
    stopCd:{},binCd:{},slowStop:null,dwellT:0,fuel:o.fuel!==undefined?o.fuel:1,damage:o.damage||0,
    hasAI:true,playerOwned:!!o.playerOwned,carId:o.carId||null,displayOnly:!!o.displayOnly,
    wheelMeshes:[],frontPivots:[],
    accel:o.accel||(o.type==='bus'||o.type==='lorry'||o.type==='garbage'||o.type==='fire'?3.2:5.2)};
  buildVehicleMesh(v);
  v.group.position.set(o.x||0,0,o.z||0);
  v.group.rotation.y=-v.heading;
  vehicles.push(v);
  return v;
}
function swapOwnedCar(carId,atDealer){
  var spec=dealerCarById(carId);
  var old=window.__playerCar;
  var sx=-14,sz=37.9,sh=0,wasDriving=false;
  if(atDealer){sx=0;sz=-38.5;sh=0;}
  else if(old){sx=old.group.position.x;sz=old.group.position.z;sh=old.heading;wasDriving=(P.state==='drive'&&P.vehicle===old);}
  if(old){
    if(old._dynRecs)old._dynRecs.forEach(dynUnregister);
    old.group.traverse(function(o){
      if(o.isMesh&&o.material&&o.material.map){o.material.map.dispose();o.material.dispose();}
    });
    scene.remove(old.group);
    var idx=vehicles.indexOf(old);
    if(idx>=0)vehicles.splice(idx,1);
  }
  var nv=createVehicle({type:'car',color:spec.color,mode:wasDriving?'player':'parked',playerOwned:true,carId:spec.id,maxSpeed:spec.maxSpeed,accel:spec.accel,fuel:1,damage:0});
  nv.group.position.set(sx,0,sz);nv.heading=sh;nv.group.rotation.y=-sh;
  nv.hasAI=false;
  window.__playerCar=nv;
  G.activeCarId=spec.id;
  if(wasDriving)P.vehicle=nv;
  return nv;
}
/* ---- road-route helpers ---- */
function laneCoord(axis,roadIdx,dirIdx){
  var c=ROADS[roadIdx];
  if(axis==='H')return c+(dirIdx===0?-LANE_OFF:LANE_OFF);
  return c+(dirIdx===1?LANE_OFF:-LANE_OFF);
}
function laneOffsetVec(dirIdx){
  if(dirIdx===0)return{x:0,z:-LANE_OFF};
  if(dirIdx===2)return{x:0,z:LANE_OFF};
  if(dirIdx===1)return{x:LANE_OFF,z:0};
  return{x:-LANE_OFF,z:0};
}
function setApproach(v){
  if(v.intIdx<0||v.intIdx>3){
    v.dirIdx=(v.dirIdx+2)%4;v.intIdx=clamp(v.intIdx,0,3);
  }
  var along=ROADS[v.intIdx],lane=laneCoord(v.axis,v.roadIdx,v.dirIdx);
  v.wp=[{x:v.axis==='H'?along:lane,z:v.axis==='H'?lane:along,type:'approach'}];
  v.phase='approach';
}
function randomDest(v){
  var ix,iz,tries=0;
  do{ix=ri(0,3);iz=ri(0,3);tries++;}
  while(tries<12&&((ix===v.roadIdx&&v.axis==='V')||(iz===v.roadIdx&&v.axis==='H'))&&Math.random()<0.7);
  return{ix:ix,iz:iz};
}
function chooseNextDir(v,ix,iz){
  if(v.finalPoint&&v.dest.ix===ix&&v.dest.iz===iz){
    var dx=v.finalPoint.x-ROADS[ix],dz=v.finalPoint.z-ROADS[iz];
    if(Math.abs(dx)>Math.abs(dz))return dx>0?0:2;
    return dz>0?1:3;
  }
  if(v.axis==='H'){
    if(ix<v.dest.ix)return 0;
    if(ix>v.dest.ix)return 2;
    if(iz<v.dest.iz)return 1;
    if(iz>v.dest.iz)return 3;
  }else{
    if(iz<v.dest.iz)return 1;
    if(iz>v.dest.iz)return 3;
    if(ix<v.dest.ix)return 0;
    if(ix>v.dest.ix)return 2;
  }
  return v.dirIdx; /* at destination: straight / new dest usually set before this */
}
function reachApproach(v){
  var ix=v.axis==='H'?v.intIdx:v.roadIdx;
  var iz=v.axis==='H'?v.roadIdx:v.intIdx;
  var atDest=(ix===v.dest.ix&&iz===v.dest.iz);
  if(atDest){
    if(v.loopMode&&v.routeLoop){
      v.routeIdx=(v.routeIdx+1)%v.routeLoop.length;
      v.dest={ix:v.routeLoop[v.routeIdx].ix,iz:v.routeLoop[v.routeIdx].iz};
    }else if(v.mode==='ai'&&!v.finalPoint){
      if(v.axis==='V'&&v.dirIdx===1&&iz===3&&(v.type==='car'||v.type==='taxi'||v.type==='van')&&Math.random()<0.5){
        /* bridge run: south over the river, U-turn at the terminus, back north */
        v.wp=[{x:laneCoord('V',v.roadIdx,1),z:138,type:'mid'},{x:ROADS[v.roadIdx],z:143.5,type:'mid'},{x:laneCoord('V',v.roadIdx,3),z:138,type:'mid'}];
        v.phase='approach';v.dirIdx=3;v.intIdx=3;v.southRun=true;
        return;
      }
      v.dest=randomDest(v);
    }else if(v.mode==='scripted'&&!v.finalPoint&&v.onArrive&&!v.arriveCalled){
      v.arriveCalled=true;
      var cb=v.onArrive;v.onArrive=null;v.mode='hold';v.holdTimer=9999;v.speed=0;
      v.wp=[{x:ROADS[ix],z:ROADS[iz],type:'mid'}];
      if(cb)cb(v);
      return;
    }
  }
  var nd=chooseNextDir(v,ix,iz);
  var C={x:ROADS[ix],z:ROADS[iz]};
  var lo=laneOffsetVec(v.dirIdx);
  var mid={x:C.x+lo.x,z:C.z+lo.z,type:'mid'};
  var nlo=laneOffsetVec(nd);
  var exitDist=(nd===0||nd===2)?roadHalf(ix):roadHalf(iz);
  var ex=C.x+DIR_VEC[nd].x*(exitDist+4.5)+nlo.x;
  var ez=C.z+DIR_VEC[nd].z*(exitDist+4.5)+nlo.z;
  v.pending={dirIdx:nd,ix:ix,iz:iz};
  v.wp=[mid,{x:ex,z:ez,type:'exit'}];
  v.phase='turn';
}
function reachExit(v){
  var p=v.pending;if(!p){setApproach(v);return;}
  v.dirIdx=p.dirIdx;
  if(p.dirIdx===0||p.dirIdx===2){
    v.axis='H';v.roadIdx=p.iz;v.intIdx=p.ix+(p.dirIdx===0?1:-1);
  }else{
    v.axis='V';v.roadIdx=p.ix;v.intIdx=p.iz+(p.dirIdx===1?1:-1);
  }
  if(v.finalPoint){
    var fp=v.finalPoint,onSeg=false;
    if(v.axis==='H'&&Math.abs(fp.z-laneCoord('H',v.roadIdx,v.dirIdx))<1.2){
      var x1=ROADS[p.ix],x2=ROADS[clamp(v.intIdx,0,3)];
      onSeg=(fp.x>=Math.min(x1,x2)-2&&fp.x<=Math.max(x1,x2)+2);
    }
    if(v.axis==='V'&&Math.abs(fp.x-laneCoord('V',v.roadIdx,v.dirIdx))<1.2){
      var z1=ROADS[p.iz],z2=ROADS[clamp(v.intIdx,0,3)];
      onSeg=(fp.z>=Math.min(z1,z2)-2&&fp.z<=Math.max(z1,z2)+2);
    }
    if(onSeg){
      v.wp=[{x:fp.x,z:fp.z,type:'final'}];v.phase='final';return;
    }
  }
  setApproach(v);
}
function initRoadState(v,axis,roadIdx,dirIdx,intBehind){
  v.axis=axis;v.roadIdx=roadIdx;v.dirIdx=dirIdx;
  v.intIdx=intBehind+(dirIdx===0||dirIdx===1?1:-1);
  v.heading=DIR_THETA[dirIdx];
  var hh=roadHalf(intBehind);
  var dirSgn=(DIR_VEC[dirIdx].x||DIR_VEC[dirIdx].z);
  var alongC=ROADS[intBehind]+dirSgn*(hh+rnd(7,22));
  var lane=laneCoord(axis,roadIdx,dirIdx);
  /* don't spawn on top of a vehicle already travelling this segment in this direction */
  for(var tr2=0;tr2<5;tr2++){
    var tx2=axis==='H'?alongC:lane, tz2=axis==='H'?lane:alongC;
    var clash2=false;
    for(var vi2=0;vi2<vehicles.length;vi2++){
      var ov=vehicles[vi2];
      if(Math.abs(wrapAngle(ov.heading-DIR_THETA[dirIdx]))<0.3&&dist2d(tx2,tz2,ov.group.position.x,ov.group.position.z)<8){clash2=true;break;}
    }
    if(!clash2)break;
    alongC+=dirSgn*rnd(9,16);
  }
  var px=axis==='H'?alongC:lane,pz=axis==='H'?lane:alongC;
  v.group.position.set(px,0,pz);
  v.group.rotation.y=-v.heading;
  v.dest=randomDest(v);
  setApproach(v);
}
function spawnAIVehicle(type,color,opts){
  opts=opts||{};
  var v=createVehicle({type:type,color:color,mode:opts.mode||'ai',maxSpeed:opts.maxSpeed,cargoTxt:opts.cargoTxt});
  var axis=Math.random()<0.55?'H':'V';
  var roadIdx=ri(0,3),dirIdx;
  if(axis==='H')dirIdx=Math.random()<0.5?0:2;else dirIdx=Math.random()<0.5?1:3;
  var intBehind=(dirIdx===0||dirIdx===1)?ri(0,2):ri(1,3);
  initRoadState(v,axis,roadIdx,dirIdx,intBehind);
  if(v.type==='bus'||v.type==='garbage'){
    var fwd=opts.loopFwd!==false;
    v.routeLoop=fwd?[{ix:0,iz:2},{ix:3,iz:2},{ix:3,iz:1},{ix:0,iz:1}]:[{ix:3,iz:2},{ix:0,iz:2},{ix:0,iz:1},{ix:3,iz:1}];
    v.loopMode=true;v.routeIdx=1;
    v.dest={ix:v.routeLoop[1].ix,iz:v.routeLoop[1].iz};
  }
  return v;
}
function commandGotoPoint(v,x,z,opts){
  opts=opts||{};
  v.mode='scripted';v.arriveCalled=false;v.finalPoint={x:x,z:z};
  v.onArrive=opts.onArrive||null;
  v.ignoreLights=opts.ignoreLights!==false;
  if(opts.speed)v.maxSpeed=opts.speed;
  if(opts.lightbar!==undefined)v.lightbarOn=opts.lightbar;
  /* nearest intersection */
  var ix=0,iz=0,bd=1e9;
  for(var i=0;i<4;i++){var d=Math.abs(ROADS[i]-x);if(d<bd){bd=d;ix=i;}}
  bd=1e9;
  for(var j=0;j<4;j++){var d2=Math.abs(ROADS[j]-z);if(d2<bd){bd=d2;iz=j;}}
  v.dest={ix:ix,iz:iz};
  /* if the final point lies on the segment we are already travelling, head straight there */
  try{
    var stepD=(v.dirIdx===0||v.dirIdx===1)?1:-1;
    var behindI=clamp(v.intIdx-stepD,0,3);
    var nextI=clamp(v.intIdx,0,3);
    var onSegNow=false;
    if(v.axis==='H'&&Math.abs(v.finalPoint.z-laneCoord('H',v.roadIdx,v.dirIdx))<1.2){
      var xa=ROADS[behindI],xb=ROADS[nextI];
      onSegNow=v.finalPoint.x>=Math.min(xa,xb)-1&&v.finalPoint.x<=Math.max(xa,xb)+1;
    }else if(v.axis==='V'&&Math.abs(v.finalPoint.x-laneCoord('V',v.roadIdx,v.dirIdx))<1.2){
      var za=ROADS[behindI],zb=ROADS[nextI];
      onSegNow=v.finalPoint.z>=Math.min(za,zb)-1&&v.finalPoint.z<=Math.max(za,zb)+1;
    }
    if(onSegNow){v.wp=[{x:v.finalPoint.x,z:v.finalPoint.z,type:'final'}];v.phase='final';}
  }catch(e){}
  /* if currently parked but has road state, just go; if waypoint queue targets an old approach far away keep it (still heads to a junction) */
  v.holdTimer=0;
}
function resumeAI(v){
  v.mode='ai';v.finalPoint=null;v.onArrive=null;v.ignoreLights=false;v.holdTimer=0;
  v.lightbarOn=false;v.slowStop=null;v.dest=randomDest(v);
  if(!v.wp||!v.wp.length)setApproach(v);
}
function vehicleAheadInfo(v,ignoreParked){
  var p=v.group.position,dir={x:Math.cos(v.heading),z:Math.sin(v.heading)};
  var best=null;
  for(var i=0;i<vehicles.length;i++){
    var o=vehicles[i];if(o===v)continue;
    if(o.mode==='parked'&&!o.playerOwned)continue; /* but the player's own parked car is a real obstacle */
    if(ignoreParked&&o.mode==='parked')continue; /* squeezing past a kerb-parked car we waited on */
    var op=o.group.position;
    var dx=op.x-p.x,dz=op.z-p.z;
    var fwd=dx*dir.x+dz*dir.z;
    if(fwd<-1||fwd>11+v.speed*0.6)continue;
    var lat=Math.abs(-dx*dir.z+dz*dir.x);
    if(lat>(o.mode==='parked'?1.55:2.1))continue; /* kerb-parked cars block a slimmer corridor */
    if(!best||fwd<best.fwd)best={fwd:fwd,other:o};
  }
  var pedBlock=false;
  if(window.PEDS){
    for(var j=0;j<PEDS.length;j++){
      var pd=PEDS[j];if(pd.state==='inside'||pd.state==='bus'||!pd.group.visible)continue;
      var pp=pd.group.position;
      var dx2=pp.x-p.x,dz2=pp.z-p.z;
      var fwd2=dx2*dir.x+dz2*dir.z;
      if(fwd2<0||fwd2>8)continue;
      var lat2=Math.abs(-dx2*dir.z+dz2*dir.x);
      if(lat2<1.7&&Math.abs(pp.y)<2){pedBlock={fwd:fwd2};break;}
    }
  }
  if(!pedBlock&&typeof PLAYER_GROUP!=='undefined'&&PLAYER_GROUP&&typeof P!=='undefined'&&P&&P.state==='walk'){
    var pp2=PLAYER_GROUP.position;
    var dx3=pp2.x-p.x,dz3=pp2.z-p.z;
    var fwd3=dx3*dir.x+dz3*dir.z;
    if(fwd3>=0&&fwd3<8){
      var lat3=Math.abs(-dx3*dir.z+dz3*dir.x);
      if(lat3<1.5)pedBlock={fwd:fwd3};
    }
  }
  return{ahead:best,pedBlock:pedBlock};
}
function updateVehicleAI(v,dt){
  if(!v.wp||!v.wp.length){
    v.southRun=false;
    if(v.phase==='turn')reachExit(v);else setApproach(v);
  }
  var p=v.group.position;
  var target=v.wp[0];
  var dx=target.x-p.x,dz=target.z-p.z;
  var distT=Math.sqrt(dx*dx+dz*dz);
  var desired=v.maxSpeed;
  if(v.southRun)desired=Math.min(desired,4.2);
  if(v.type==='bus')desired=Math.min(desired,10.5);
  /* steering */
  var desiredHeading=Math.atan2(dz,dx);
  var hDiff=wrapAngle(desiredHeading-v.heading);
  var turnRate=clamp(2.4-v.speed*0.075,0.65,2.4);
  v.heading=angleToward(v.heading,desiredHeading,turnRate*dt);
  if(Math.abs(hDiff)>0.7)desired=Math.min(desired,Math.max(2.2,v.maxSpeed*0.4));
  /* traffic light */
  if(v.phase==='approach'&&!v.ignoreLights&&!v.lightbarOn){
    var ix=v.axis==='H'?v.intIdx:v.roadIdx;
    var iz=v.axis==='H'?v.roadIdx:v.intIdx;
    if(isSignalized(ix,iz)){
      var st=lightForDir(v.dirIdx);
      var crossHalf=v.axis==='H'?roadHalf(ix):roadHalf(iz);
      var cCoord=v.axis==='H'?ROADS[ix]:ROADS[iz];
      var sign=(v.dirIdx===0||v.dirIdx===1)?1:-1;
      var stopCoord=cCoord-sign*(crossHalf+3.4+v.length*0.5); /* front bumper stops at the line, not the centre */
      var myCoord=v.axis==='H'?p.x:p.z;
      var dStop=(stopCoord-myCoord)*sign;
      if(dStop>-0.5&&dStop<24){
        if(st==='red')desired=Math.min(desired,clamp(dStop*0.6,0,v.maxSpeed));
        else if(st==='amber'&&dStop>Math.max(3.5,v.speed*0.9))desired=Math.min(desired,clamp(dStop*0.6,0,v.maxSpeed)); /* too close to stop safely: proceed */
      }
    }
  }
  /* unsignalised junction: give way to a vehicle already entering the junction box */
  var yielding=false;
  if(v.phase==='approach'&&!v.lightbarOn){
    var jx=v.axis==='H'?v.intIdx:v.roadIdx;
    var jz=v.axis==='H'?v.roadIdx:v.intIdx;
    { /* every junction: yield the box to crossing traffic already inside it (phase-change stragglers at lights, priority at give-ways) */
      var jcx=ROADS[jx],jcz=ROADS[jz];
      var distC=dist2d(p.x,p.z,jcx,jcz);
      var jHalf=Math.max(roadHalf(jx),roadHalf(jz));
      if(distC<jHalf+17&&distC>jHalf*0.35){
        for(var ji=0;ji<vehicles.length;ji++){
          var jo=vehicles[ji];
          if(jo===v||jo.mode==='parked')continue;
          if(jo.mode==='player'&&Math.abs(jo.speed)<0.5)continue;
          if(Math.abs(jo.speed)<0.3)continue;
          var od=dist2d(jo.group.position.x,jo.group.position.z,jcx,jcz);
          if(od<jHalf+3.5&&(od<distC-0.5||(jo.id<v.id&&od<=distC+1.5))){
            if((v.yieldT||0)>2.5&&v.id<jo.id)continue; /* mutual yield deadlock: lower id proceeds */
            var stopD=distC-(jHalf+3.4+v.length*0.5);
            desired=Math.min(desired,clamp(stopD*0.7,0,v.maxSpeed));
            yielding=true;
            break;
          }
        }
      }
    }
  }
  if(yielding)v.yieldT=(v.yieldT||0)+dt;else v.yieldT=0;
  /* vehicle ahead / peds */
  var info=vehicleAheadInfo(v);
  /* stuck behind a kerb-parked car (the player's own car is the usual one): after a few seconds, squeeze past */
  if(info.ahead&&info.ahead.other.mode==='parked'&&v.speed<0.4&&v.holdTimer<=0)v.parkWaitT=(v.parkWaitT||0)+dt;else v.parkWaitT=0;
  if(v.parkWaitT>4)info=vehicleAheadInfo(v,true);
  /* sustained mutual blockage (junction-box cycles): tracked for the creep-out below */
  if(info.ahead&&v.speed<0.3&&info.ahead.other.speed<0.3&&info.ahead.fwd<7&&v.holdTimer<=0&&v.phase!=='final')v.deadT=(v.deadT||0)+dt;else v.deadT=0;
  var blocked=false;
  if(info.ahead){
    var gap=info.ahead.fwd-(v.length/2+info.ahead.other.length/2);
    var lockedPair=(v.deadT||0)>3&&v.id<info.ahead.other.id;
    if(lockedPair){
      desired=Math.min(desired,clamp((gap-0.2)*1.4,0,2.0)); /* both stuck: lower id creeps out to break the deadlock */
    }else{
      if(gap<0.3)desired=0;
      else desired=Math.min(desired,Math.max(0,info.ahead.other.speed+(gap-0.8)*1.35));
      if(info.ahead.other.speed<0.4&&info.ahead.fwd<8)blocked=true;
    }
  }
  if(info.pedBlock&&v.speed>1){
    desired=Math.min(desired,clamp((info.pedBlock.fwd-1.5)*1.2,0,v.maxSpeed));
  }
  if(blocked){
    v.blockedT+=dt;
    if(v.blockedT>3&&Math.random()<dt*0.25){
      auHorn(dist2d(p.x,p.z,PLAYER_POS.x,PLAYER_POS.z));
      v.blockedT=1.5;
    }
  }else v.blockedT=Math.max(0,v.blockedT-dt*2);
  /* bus / garbage stops */
  if(v.type==='bus'){
    if(v.slowStop){
      var sp=v.slowStop,dd=dist2d(p.x,p.z,sp.point.x,sp.point.z);
      desired=Math.min(desired,clamp(dd*0.65,0,v.maxSpeed));
      if(dd<1.6&&v.speed<0.6){
        v.holdTimer=4.2;v.speed=0;
        if(!sp.done){sp.done=true;if(window.busPassengerExchange)busPassengerExchange(v,sp.stop);}
        v.stopCd[sp.stop.name]=(window.ELAPSED||0);
        v.slowStop=null;
      }
    }else{
      for(var si=0;si<busStops.length;si++){
        var stp=busStops[si];
        if(Math.abs(wrapAngle(stp.theta-DIR_THETA[v.dirIdx]))>0.1)continue;
        if((window.ELAPSED||0)-(v.stopCd[stp.name]||-999)<35)continue;
        var ddx=stp.laneX-p.x,ddz=stp.laneZ-p.z;
        var fwd=ddx*Math.cos(v.heading)+ddz*Math.sin(v.heading);
        var lat=Math.abs(-ddx*Math.sin(v.heading)+ddz*Math.cos(v.heading));
        if(fwd>0&&fwd<17&&lat<1.6){v.slowStop={point:{x:stp.laneX,z:stp.laneZ},stop:stp};break;}
      }
    }
  }
  if(v.type==='garbage'){
    if(v.slowStop){
      var sp2=v.slowStop,dd2=dist2d(p.x,p.z,sp2.point.x,sp2.point.z);
      desired=Math.min(desired,clamp(dd2*0.6,0,v.maxSpeed));
      if(dd2<2&&v.speed<0.6){
        v.holdTimer=3.2;v.speed=0;
        if(!sp2.done){sp2.done=true;if(window.garbageStopHook)garbageStopHook(v,sp2.bin);}
        v.binCd[sp2.bin.x+'_'+sp2.bin.z]=(window.ELAPSED||0);
        v.slowStop=null;
      }
    }else if(v.holdTimer<=0&&Math.random()<dt*2){
      for(var gi=0;gi<garbageBins.length;gi++){
        var bn=garbageBins[gi];
        if((window.ELAPSED||0)-(v.binCd[bn.x+'_'+bn.z]||-999)<40)continue; /* just emptied this bin: don't loop on it */
        var dxb=bn.x-p.x,dzb=bn.z-p.z;
        var fwdb=dxb*Math.cos(v.heading)+dzb*Math.sin(v.heading);
        var latb=Math.abs(-dxb*Math.sin(v.heading)+dzb*Math.cos(v.heading));
        if(fwdb>1&&fwdb<11&&latb>2.5&&latb<9.5){
          var snap=v.axis==='H'?{x:bn.x,z:p.z}:{x:p.x,z:bn.z};
          v.slowStop={point:snap,bin:bn,done:false};
          break;
        }
      }
    }
  }
  /* final approach */
  if(v.phase==='final'){
    desired=Math.min(desired,clamp(distT*0.75,0,v.maxSpeed));
    if(distT<1.8&&v.speed<0.7){
      if(v.onArrive&&!v.arriveCalled){
        v.arriveCalled=true;var cb=v.onArrive;v.onArrive=null;
        v.mode='hold';v.speed=0;cb(v);
      }else{v.mode='hold';v.speed=0;}
      return;
    }
  }
  if(v.holdTimer>0){v.holdTimer-=dt;desired=0;}
  /* brake lights glow while decelerating or holding */
  if(v.tailLamps){
    var bMat4=(desired<v.speed-0.4||v.holdTimer>0)?tailBrakeMat:tailMat;
    for(var ti4=0;ti4<v.tailLamps.length;ti4++)v.tailLamps[ti4].material=bMat4;
  }
  /* speed control */
  var accel=v.accel*(v.type==='bus'?0.8:1);
  if(desired>v.speed)v.speed=Math.min(desired,v.speed+accel*dt);
  else v.speed=Math.max(desired,v.speed-9*dt);
  if(desired===0&&v.speed<0.25)v.speed=0;
  /* move */
  p.x+=Math.cos(v.heading)*v.speed*dt;
  p.z+=Math.sin(v.heading)*v.speed*dt;
  v.group.rotation.y=-v.heading;
  /* wheels */
  var spin=v.speed*dt/Math.max(v.wheelR,0.1);
  for(var wi=0;wi<v.wheelMeshes.length;wi++)v.wheelMeshes[wi].rotation.z-=spin;
  var steerVis=clamp(-hDiff*0.9,-0.55,0.55);
  for(var fi=0;fi<v.frontPivots.length;fi++)v.frontPivots[fi].rotation.y=steerVis;
  /* waypoint arrival */
  var thresh=target.type==='exit'?3.4:(target.type==='final'?0.6:2.8);
  if(distT<thresh&&v.phase!=='final'){
    v.wp.shift();
    if(v.phase==='approach'&&target.type==='approach')reachApproach(v);
    else if(v.phase==='turn'&&target.type==='exit')reachExit(v);
  }
}
function updateVehicles(dt){
  for(var i=0;i<vehicles.length;i++){
    var v=vehicles[i];
    if(v.mode==='ai'||v.mode==='scripted')updateVehicleAI(v,dt);
    if(v.lightbarOn){
      sirenFor(v,v.type==='police'?'police':v.type==='fire'?'fire':'ambulance');
      sirenUpdate(v,camera.position,window.ELAPSED||0);
    }else if(v._siren)sirenKill(v);
  }
  /* physical separation: moving vehicles never interpenetrate (or pass through the player's car) */
  for(var si4=0;si4<vehicles.length;si4++){
    var va4=vehicles[si4];
    if(va4.mode==='parked'&&!va4.playerOwned)continue;
    for(var sj4=si4+1;sj4<vehicles.length;sj4++){
      var vb4=vehicles[sj4];
      if(vb4.mode==='parked'&&!vb4.playerOwned)continue;
      var pa4=va4.group.position,pb4=vb4.group.position;
      var dx4=pb4.x-pa4.x,dz4=pb4.z-pa4.z;
      var minD4=(va4.length+vb4.length)*0.4;
      var dd4=dx4*dx4+dz4*dz4;
      if(dd4>=minD4*minD4||dd4<1e-6)continue;
      var dist4=Math.sqrt(dd4),pen4=minD4-dist4;
      var ux4=dx4/dist4,uz4=dz4/dist4;
      var aFree=(va4.mode==='ai'||va4.mode==='scripted'),bFree=(vb4.mode==='ai'||vb4.mode==='scripted');
      var nFree=(aFree?1:0)+(bFree?1:0);
      if(!nFree)continue;
      var mv4=Math.min(pen4*0.55,0.24)/nFree;
      if(aFree){pa4.x-=ux4*mv4;pa4.z-=uz4*mv4;}
      if(bFree){pb4.x+=ux4*mv4;pb4.z+=uz4*mv4;}
    }
  }
  /* sweep out event vehicles that have finished their scripted exit */
  for(var di=vehicles.length-1;di>=0;di--){
    if((vehicles[di]._dispose||(vehicles[di]._disposeAt&&G.elapsed>vehicles[di]._disposeAt))&&vehicles[di]!==P.vehicle&&vehicles[di]!==P.bus){
      var dv=vehicles[di];
      sirenKill(dv);
      if(dv._dynRecs)dv._dynRecs.forEach(dynUnregister);
      /* free this vehicle's unique canvas textures (side liveries, roof signs) — shared GEO/materials stay */
      dv.group.traverse(function(o){
        if(o.isMesh&&o.material&&o.material.map){o.material.map.dispose();o.material.dispose();}
      });
      scene.remove(dv.group);
      vehicles.splice(di,1);
    }
  }
}
function spawnTrafficAndParked(){
  var dens=G.trafficDensity;
  var nCars=dens===1?14:(dens===3?33:23);
  var nVans=dens===1?2:(dens===3?6:4);
  var nTaxi=1+dens;
  var i;
  for(i=0;i<nCars;i++)spawnAIVehicle('car');
  for(i=0;i<nVans;i++)spawnAIVehicle('van',undefined,{cargoTxt:pickR(['PARCEL POST','CITYPULSE GOODS','FRESH FOOD','MARKET FRESH'])});
  for(i=0;i<nTaxi;i++){var tx=spawnAIVehicle('taxi',0x1c1c1e);tx.hasAI=true;}
  spawnAIVehicle('lorry',undefined,{cargoTxt:'CITYPULSE GOODS'});
  /* buses */
  var b1=spawnAIVehicle('bus',0xc8102e,{loopFwd:true});b1.maxSpeed=10;
  /* place bus 1 on High Street eastbound properly */
  initRoadState(b1,'H',2,0,0);b1.loopMode=true;b1.routeLoop=[{ix:0,iz:2},{ix:3,iz:2},{ix:3,iz:1},{ix:0,iz:1}];b1.routeIdx=0;b1.dest={ix:3,iz:2};
  var b2=spawnAIVehicle('bus',0xc8102e,{loopFwd:false});b2.maxSpeed=10;
  initRoadState(b2,'H',2,2,3);b2.loopMode=true;b2.routeLoop=[{ix:3,iz:2},{ix:0,iz:2},{ix:0,iz:1},{ix:3,iz:1}];b2.routeIdx=0;b2.dest={ix:0,iz:2};
  var b3=spawnAIVehicle('bus',0xc8102e,{loopFwd:true});b3.maxSpeed=10;
  initRoadState(b3,'V',1,3,3);b3.loopMode=true;b3.routeLoop=[{ix:1,iz:3},{ix:1,iz:0},{ix:2,iz:0},{ix:2,iz:3}];b3.routeIdx=0;b3.dest={ix:1,iz:0};
  /* garbage truck (loop) */
  var gt=spawnAIVehicle('garbage',0x9db08c,{loopFwd:true});gt.maxSpeed=8.5;
  initRoadState(gt,'H',2,0,1);gt.loopMode=true;gt.routeLoop=[{ix:0,iz:2},{ix:3,iz:2},{ix:3,iz:1},{ix:0,iz:1}];gt.routeIdx=0;gt.dest={ix:3,iz:2};
  /* patrol police (roaming, lights off) */
  var pol=createVehicle({type:'police',color:0xf2f3f5,mode:'ai',maxSpeed:14});
  initRoadState(pol,'H',2,0,0);
  window.__patrolPolice=pol;
  /* emergency vehicles parked on-road at their stations */
  var amb=createVehicle({type:'ambulance',color:0xf4f4f0,mode:'parked'});
  initRoadState(amb,'V',2,1,0);amb.mode='parked';amb.group.position.set(ROADS[2]+LANE_OFF+4.5,0,-60);amb.heading=Math.PI/2;amb.group.rotation.y=-amb.heading;amb.dirIdx=1;amb.axis='V';amb.roadIdx=2;amb.intIdx=1;setApproach(amb);amb.mode='parked';
  window.__ambulance=amb;
  var fire=createVehicle({type:'fire',color:0xc8102e,mode:'parked'});
  initRoadState(fire,'H',3,0,1);fire.mode='parked';fire.group.position.set(2,0,ROADS[3]-LANE_OFF-2.8);fire.heading=0;fire.group.rotation.y=0;fire.dirIdx=0;fire.axis='H';fire.roadIdx=3;fire.intIdx=2;setApproach(fire);fire.mode='parked';
  window.__fireTruck=fire;
  var pol2=createVehicle({type:'police',color:0xf2f3f5,mode:'parked'});
  initRoadState(pol2,'V',0,3,2);pol2.mode='parked';pol2.group.position.set(ROADS[0]-LANE_OFF-2.5,0,-14);pol2.heading=-Math.PI/2;pol2.group.rotation.y=-pol2.heading;pol2.dirIdx=3;pol2.axis='V';pol2.roadIdx=0;pol2.intIdx=1;setApproach(pol2);pol2.mode='parked';
  window.__policeCar=pol2;
  /* parked cars in car parks */
  var spots=parkedSpots.slice();
  shuffleArr(spots);
  var nPark=Math.min(28,spots.length);
  for(i=0;i<nPark;i++){
    var s=spots[i];
    var tp=Math.random()<0.14?'van':'car';
    var pv=createVehicle({type:tp,color:pickR(CAR_COLORS),mode:'parked'});
    pv.group.position.set(s.x,0,s.z);pv.heading=s.heading;pv.group.rotation.y=-s.heading;
    pv.hasAI=false;
  }
  /* player's own car: distinctive red hatch parked at the kerb on High Street, by the square */
  var own=createVehicle({type:'car',color:0xa81224,mode:'parked',playerOwned:true,carId:'hatch',maxSpeed:17,accel:5.2});
  own.group.position.set(-14,0,37.9);own.heading=0;own.group.rotation.y=0;
  own.hasAI=false;own.fuel=0.85;own.damage=0;
  window.__playerCar=own;
  /* CityPulse Motors showroom display cars (non-driveable; buy via Garage menu) */
  [['gt',-8],['saloon',0],['apex',8]].forEach(function(dc){
    var sp=dealerCarById(dc[0]);
    var dv=createVehicle({type:'car',color:sp.color,mode:'parked',carId:sp.id,displayOnly:true,maxSpeed:sp.maxSpeed,accel:sp.accel});
    dv.group.position.set(dc[1],0,-47.5);dv.heading=Math.PI/2;dv.group.rotation.y=-dv.heading;
    dv.hasAI=false;
  });
  /* a couple of hidden spare event cars (chase villain starts as normal traffic vehicle) */
}
function applyTrafficDensity(){
  var dens=G.trafficDensity||2;
  var targets={car:dens===1?14:(dens===3?33:23),van:dens===1?2:(dens===3?6:4),taxi:1+dens};
  var vanTxts=['PARCEL POST','CITYPULSE GOODS','FRESH FOOD','MARKET FRESH'];
  ['car','van','taxi'].forEach(function(tp){
    var list=vehicles.filter(function(x){
      return x.type===tp&&x.mode==='ai'&&!x.playerOwned&&!(EV.jam&&EV.jam.veh===x);
    });
    var target=targets[tp];
    if(list.length>target){
      list.slice(target).forEach(function(x){x._dispose=true;});
    }else{
      for(var i=list.length;i<target;i++){
        if(tp==='van')spawnAIVehicle('van',undefined,{cargoTxt:pickR(vanTxts)});
        else if(tp==='taxi')spawnAIVehicle('taxi',0x1c1c1e);
        else spawnAIVehicle('car');
      }
    }
  });
}
function shuffleArr(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function nearestVehicleTo(x,z,maxD,needMode){
  var best=null,bd=maxD||1e9;
  for(var i=0;i<vehicles.length;i++){
    var v=vehicles[i];
    if(needMode&&v.mode!==needMode)continue;
    var d=dist2d(x,z,v.group.position.x,v.group.position.z);
    if(d<bd){bd=d;best=v;}
  }
  return best;
}
