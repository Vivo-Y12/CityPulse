/* ============ PEDESTRIANS ============ */
var PEDS=[];
var NODES=[], NODE_ADJ=[];
var pedLegGeo=new THREE.BoxGeometry(0.17,0.62,0.2);pedLegGeo.translate(0,-0.31,0);
var pedArmGeo=new THREE.BoxGeometry(0.13,0.6,0.15);pedArmGeo.translate(0,-0.27,0);
var pedUmbrellaGeo=new THREE.ConeGeometry(0.95,0.38,10);
var SKIN_TONES=[0xf1c27d,0xe0ac69,0x8d5524,0xffdbac,0x6b4423,0xc98d5e];
var HAIR_COLS=[0x2b2118,0x6b4a2b,0xb58a5a,0xd9d9d9,0x777777,0x171717,0x9a3b26];
var COAT_COLS=[0x2b2f36,0x3a4152,0x8c939e,0xe8e8e8,0x2456a6,0xc8102e,0x2e7d4f,0xf2b705,0xd96c27,0x6b4a8c,0x7a5c3e,0x3aa6b9,0x111111,0x5b6b7a];
var TROUSER_COLS=[0x2b3242,0x3a3f45,0x5a4a3a,0x1e2a3a,0x4a4a52,0x2e4a6b,0x22252a];
var pedId=0;
var marketActive=false;

function buildPedGraph(){
  NODES=[];NODE_ADJ=[];
  var cornerDefs=[{sx:1,sz:-1},{sx:-1,sz:-1},{sx:-1,sz:1},{sx:1,sz:1}];
  for(var ix=0;ix<4;ix++)for(var iz=0;iz<4;iz++){
    for(var c=0;c<4;c++){
      var d=cornerDefs[c];
      NODES.push({x:ROADS[ix]+d.sx*(roadHalf(ix)+1.7),z:ROADS[iz]+d.sz*(roadHalf(iz)+1.7),ix:ix,iz:iz,corner:c});
      NODE_ADJ.push([]);
    }
  }
  function nid(ix,iz,c){return (ix*4+iz)*4+c;}
  function link(a,b){NODE_ADJ[a].push(b);NODE_ADJ[b].push(a);}
  for(var a=0;a<4;a++)for(var b=0;b<4;b++){
    var base=nid(a,b,0);
    link(base+0,base+1);link(base+1,base+2);link(base+2,base+3);link(base+3,base+0);
    if(a<3){
      link(nid(a,b,0),nid(a+1,b,1));   /* north sidewalk east */
      link(nid(a,b,3),nid(a+1,b,2));   /* south sidewalk east */
    }
    if(b<3){
      link(nid(a,b,1),nid(a,b+1,2));   /* west sidewalk south */
      link(nid(a,b,0),nid(a,b+1,3));   /* east sidewalk south */
    }
  }
  /* extension sidewalk crossings where the avenues leave the inner grid
     (north cuts, south-bank cuts beyond the river, east/west cuts), linked along
     each avenue so outer-district doors route on pavements, not across blocks */
  function extCrossing(cx,cz,xo,zo){
    var ids=[];
    for(var c9=0;c9<4;c9++){
      var d9=cornerDefs[c9];
      NODES.push({x:cx+d9.sx*xo,z:cz+d9.sz*zo,ix:-1,iz:-1,corner:c9});
      NODE_ADJ.push([]);
      ids.push(NODES.length-1);
    }
    link(ids[0],ids[1]);link(ids[1],ids[2]);link(ids[2],ids[3]);link(ids[3],ids[0]);
    return ids;
  }
  var extCutsV=[-160,-128,146,160],extCutsH=[-160,-128,128,160];
  for(var ex9=0;ex9<4;ex9++){
    var vents=[];
    for(var ez9=0;ez9<4;ez9++)vents.push({coord:ROADS[ez9],ids:[nid(ex9,ez9,0),nid(ex9,ez9,1),nid(ex9,ez9,2),nid(ex9,ez9,3)]});
    extCutsV.forEach(function(cut){vents.push({coord:cut,ids:extCrossing(ROADS[ex9],cut,roadHalf(ex9)+1.7,ROAD_HALF+1.7)});});
    vents.sort(function(a,b){return a.coord-b.coord;});
    for(var vv9=0;vv9<vents.length-1;vv9++){
      link(vents[vv9].ids[0],vents[vv9+1].ids[3]); /* east pavement, south */
      link(vents[vv9].ids[1],vents[vv9+1].ids[2]); /* west pavement, south */
    }
    var hents=[];
    for(var eh9=0;eh9<4;eh9++)hents.push({coord:ROADS[eh9],ids:[nid(eh9,ex9,0),nid(eh9,ex9,1),nid(eh9,ex9,2),nid(eh9,ex9,3)]});
    extCutsH.forEach(function(cut){hents.push({coord:cut,ids:extCrossing(cut,ROADS[ex9],ROAD_HALF+1.7,roadHalf(ex9)+1.7)});});
    hents.sort(function(a,b){return a.coord-b.coord;});
    for(var hh9=0;hh9<hents.length-1;hh9++){
      link(hents[hh9].ids[0],hents[hh9+1].ids[1]); /* north pavement, east */
      link(hents[hh9].ids[3],hents[hh9+1].ids[2]); /* south pavement, east */
    }
  }
  /* building access points: projection of door onto the pavement centreline */
  buildings.forEach(function(bd){
    var frontX=bd.frontX,frontZ=bd.frontZ;
    /* fallback: just outside the front door (always reachable without crossing the building) */
    var ax=bd.door.x+frontX*0.8, az=bd.door.z+frontZ*0.8;
    function segFree(x1,z1,x2,z2){
      var len=dist2d(x1,z1,x2,z2), steps=Math.max(1,Math.ceil(len/0.6));
      for(var s2=0;s2<=steps;s2++){
        var t=s2/steps;
        if(pointInColliders(x1+(x2-x1)*t,z1+(z2-z1)*t,0.25))return false;
      }
      for(var c2=0;c2<circleColliders.length;c2++){
        var cc=circleColliders[c2], vx=x2-x1, vz=z2-z1, L2=vx*vx+vz*vz||1e-6;
        var tt=clamp(((cc.x-x1)*vx+(cc.z-z1)*vz)/L2,0,1);
        if(dist2d(cc.x,cc.z,x1+vx*tt,z1+vz*tt)<cc.r+0.35)return false;
      }
      return true;
    }
    if(Math.abs(frontX)>0.5){
      /* pavement on the building side of the road it fronts */
      var road=null,ridx=-1,i;
      if(frontX>0){for(i=0;i<4;i++)if(ROADS[i]>bd.door.x&&(road===null||ROADS[i]<road)){road=ROADS[i];ridx=i;}}
      else{for(i=0;i<4;i++)if(ROADS[i]<bd.door.x&&(road===null||ROADS[i]>road)){road=ROADS[i];ridx=i;}}
      if(road!==null){
        var cx2=road-Math.sign(frontX)*(roadHalf(ridx)+1.7);
        if(segFree(bd.door.x,bd.door.z,cx2,bd.door.z))ax=cx2;
      }
    }else{
      var road2=null,ridx2=-1,j;
      if(frontZ>0){for(j=0;j<4;j++)if(ROADS[j]>bd.door.z&&(road2===null||ROADS[j]<road2)){road2=ROADS[j];ridx2=j;}}
      else{for(j=0;j<4;j++)if(ROADS[j]<bd.door.z&&(road2===null||ROADS[j]>road2)){road2=ROADS[j];ridx2=j;}}
      if(road2!==null){
        var cz2=road2-Math.sign(frontZ)*(roadHalf(ridx2)+1.7);
        if(segFree(bd.door.x,bd.door.z,bd.door.x,cz2))az=cz2;
      }
    }
    bd.access={x:ax,z:az};
    if(pointInColliders(ax,az,0.35)){
      /* projected/fallback point fell inside a neighbouring row: settle on the nearest free spot by the door */
      var bestA=null,bestD=1e9;
      for(var dx9=-7;dx9<=7;dx9++)for(var dz9=-7;dz9<=7;dz9++){
        var cx9=clamp(bd.door.x+dx9,-182,182),cz9=clamp(bd.door.z+dz9,-182,182);
        if(pointInColliders(cx9,cz9,0.35))continue;
        var dd9=dx9*dx9+dz9*dz9;
        if(dd9<bestD){bestD=dd9;bestA={x:cx9,z:cz9};}
      }
      if(bestA)bd.access=bestA;
    }
  });
}
function nearestNode(x,z){
  var best=0,bd=1e18;
  for(var i=0;i<NODES.length;i++){
    var dx=NODES[i].x-x,dz=NODES[i].z-z,d=dx*dx+dz*dz;
    if(d<bd){bd=d;best=i;}
  }
  return best;
}
function findNodePath(a,b){
  if(a===b)return[];
  var prev=new Array(NODES.length).fill(-1);
  var q=[a];prev[a]=a;
  while(q.length){
    var cur=q.shift();
    if(cur===b)break;
    for(var i=0;i<NODE_ADJ[cur].length;i++){
      var nb=NODE_ADJ[cur][i];
      if(prev[nb]===-1){prev[nb]=cur;q.push(nb);}
    }
  }
  if(prev[b]===-1)return[];
  var path=[],c=b;
  while(c!==a){path.unshift(c);c=prev[c];}
  return path;
}
function makePedMesh(opts){
  opts=opts||{};
  var g=new THREE.Group();
  var coat=pmat(opts.coat||pickR(COAT_COLS));
  var trousers=pmat(opts.trousers||pickR(TROUSER_COLS));
  var skin=pmat(opts.skin||pickR(SKIN_TONES));
  var hair=pmat(opts.hair||pickR(HAIR_COLS));
  var legL=new THREE.Mesh(pedLegGeo,trousers);legL.position.set(-0.12,0.64,0);g.add(legL);
  var legR=new THREE.Mesh(pedLegGeo,trousers);legR.position.set(0.12,0.64,0);g.add(legR);
  var torso=new THREE.Mesh(GEO.cyl,coat);torso.scale.set(0.54,0.8,0.42);torso.position.y=1.02;g.add(torso);
  var shoulders=new THREE.Mesh(GEO.sph,coat);shoulders.scale.set(0.62,0.4,0.44);shoulders.position.y=1.36;g.add(shoulders);
  var armL=new THREE.Mesh(pedArmGeo,coat);armL.position.set(-0.34,1.34,0);g.add(armL);
  var armR=new THREE.Mesh(pedArmGeo,coat);armR.position.set(0.34,1.34,0);g.add(armR);
  var head=new THREE.Mesh(GEO.sph,skin);head.scale.set(0.42,0.46,0.42);head.position.y=1.66;g.add(head);
  var hairM=new THREE.Mesh(GEO.sph,hair);hairM.scale.set(0.45,0.34,0.45);hairM.position.set(0,1.8,-0.03);g.add(hairM);
  if(opts.cap||Math.random()<0.3){
    var capM=new THREE.Mesh(GEO.sph,pmat(opts.capColor||pickR([0xc8102e,0x2456a6,0x2b2b2f,0xf2b705,0xe8e8e8])));
    capM.scale.set(0.47,0.26,0.47);capM.position.set(0,1.82,0);g.add(capM);
    boxMesh(0.34,0.05,0.28,pmat(0x222222),0,1.76,0.28,g);
  }
  if(Math.random()<0.35){
    var phone=boxMesh(0.1,0.17,0.035,pmat(0x14171c),0,-0.62,0.12,armR);
    phone.rotation.x=0.4;
  }
  if(opts.backpack){
    boxMesh(0.42,0.55,0.22,pmat(pickR([0xc8102e,0x2456a6,0x2e7d4f,0xf2b705])),0,1.1,-0.3,g);
  }
  /* umbrella (hidden until it rains) */
  var umb=new THREE.Group();
  var upole=new THREE.Mesh(GEO.cyl,pmat(0x333333));upole.scale.set(0.05,1.25,0.05);upole.position.y=0.4;umb.add(upole);
  var canopy=new THREE.Mesh(pedUmbrellaGeo,pmat(pickR([0xc8102e,0x2456a6,0x2b2b2f,0x2e7d4f,0xf2b705])));
  canopy.position.y=1.05;umb.add(canopy);
  umb.position.set(0.38,1.05,0.08);umb.visible=false;g.add(umb);
  g.traverse(function(o){if(o.isMesh)o.castShadow=true;});
  dynRegisterGroup(g); /* shared parts render via dynamic instancing */
  return{group:g,legL:legL,legR:legR,armL:armL,armR:armR,head:head,umbrella:umb};
}
function createPed(opts){
  opts=opts||{};
  var age=opts.age||'adult';
  var scale=age==='child'?rnd(0.62,0.72):age==='elderly'?rnd(0.92,0.98):rnd(0.96,1.06);
  /* occupation: most adults have a real job, a workplace and work clothes */
  var jobTitle='resident',jobPlace=null,jobCoat=opts.coat,jobCap=false,jobCapCol=null;
  function buildingNamed(n){for(var bn7=0;bn7<buildings.length;bn7++)if(buildings[bn7].name&&buildings[bn7].name.indexOf(n)>=0)return buildings[bn7];return null;}
  if(opts.worker){jobTitle='sanitation worker';}
  else if(age==='child'){jobTitle='school pupil';jobPlace=buildingNamed('SCHOOL');}
  else{
    var jr7=Math.random();
    if(jr7<0.13){jobTitle='office worker';}
    else if(jr7<0.22){jobTitle='teacher';jobPlace=buildingNamed('SCHOOL');jobCoat=0x5b4a8c;}
    else if(jr7<0.30){jobTitle='doctor';jobPlace=buildingNamed('HOSPITAL');jobCoat=0xf0f0ea;}
    else if(jr7<0.40){jobTitle='shop assistant';jobPlace=buildingNamed('MARKETMART');}
    else if(jr7<0.46){jobTitle='police officer';jobPlace=buildingNamed('POLICE');jobCoat=0x1d2f4e;jobCap=true;jobCapCol=0x1d2f4e;}
    else if(jr7<0.52){jobTitle='firefighter';jobPlace=buildingNamed('FIRE');jobCoat=0x8c1d18;}
    else if(jr7<0.60){jobTitle='chef';jobCoat=0xf2f2f2;var chf7=buildings.filter(function(b){return b.kind==='cafe'||b.kind==='restaurant';});jobPlace=chf7.length?pickR(chf7):null;}
    else if(jr7<0.68){jobTitle='builder';jobCoat=0xff6a00;}
    else if(jr7<0.84){jobTitle='student';jobPlace=buildingNamed('LIBRARY');}
  }
  var parts=makePedMesh({coat:jobCoat,cap:jobCap,capColor:jobCapCol,backpack:age==='child'||Math.random()<0.18});
  parts.group.scale.set(scale,scale,scale);
  scene.add(parts.group);
  var houses=buildings.filter(function(b){return b.type==='house'&&Math.hypot(b.x,b.z)<118;});
  var shops=buildings.filter(function(b){return b.type==='shop'||b.type==='pub';});
  var p={
    id:pedId++,group:parts.group,legL:parts.legL,legR:parts.legR,armL:parts.armL,armR:parts.armR,
    head:parts.head,umbrella:parts.umbrella,age:age,scaleF:scale,
    speedBase:age==='child'?rnd(1.9,2.5):age==='elderly'?rnd(0.85,1.15):rnd(1.35,2.05),
    state:'walk',wp:[],segStart:null,timer:0,phase:rnd(0,6),curSpeed:0,heading:rnd(0,6.28),
    home:opts.home||pickR(houses),job:jobTitle,jobPlace:jobPlace,work:jobPlace||(Math.random()<0.6?pickR(shops.filter(function(b){return Math.hypot(b.x,b.z)<118;}).concat(buildings.filter(function(b){return b.type==='civic'&&Math.hypot(b.x,b.z)<118;}))):null),
    insideBuilding:null,benchRef:null,busStop:null,busRef:null,accessPoint:null,accessFresh:false,
    hasUmbrella:Math.random()<0.38,rainT:rnd(0,7),rainFlag:false,isWorker:!!opts.worker,isGarbageWorker:!!opts.worker,
    talkPartner:null,crowdPt:null,sleeping:false,custom:opts.custom||null
  };
  PEDS.push(p);
  return p;
}
function isOpen(b,nowMin){
  if(!b)return false;
  var h=(nowMin!==undefined?nowMin:minutesOfDay())/60;
  if(b.type==='house')return true;
  if(b.kind==='pub')return h>=11&&h<23;
  if(b.kind==='cafe'||b.kind==='bakery')return h>=7&&h<21.5;
  if(b.kind==='restaurant'||b.kind==='chippy')return h>=11&&h<22;
  if(b.kind==='supermarket')return h>=7&&h<22;
  if(b.kind==='petrol')return h>=6&&h<23;
  if(b.name&&b.name.indexOf('SCHOOL')>=0)return h>=8&&h<16.5;
  if(b.name&&b.name.indexOf('LIBRARY')>=0)return h>=9&&h<20;
  if(b.name&&b.name.indexOf('HOSPITAL')>=0)return true;
  if(b.name&&(b.name.indexOf('POLICE')>=0||b.name.indexOf('FIRE')>=0))return true;
  return h>=8.5&&h<18.5;
}
function routeTo(ped,dest,opts){
  opts=opts||{};
  var pts=[];
  var cur={x:ped.group.position.x,z:ped.group.position.z};
  if(ped.accessPoint&&ped.accessFresh&&dist2d(cur.x,cur.z,ped.accessPoint.x,ped.accessPoint.z)>0.6){
    pts.push({x:ped.accessPoint.x,z:ped.accessPoint.z});
    cur={x:ped.accessPoint.x,z:ped.accessPoint.z};
  }
  var inPark=(dest.x>40&&dest.x<90&&dest.z>40&&dest.z<90);
  var destAnchor=opts.accessPoint||dest;
  var sn=nearestNode(cur.x,cur.z),dn=nearestNode(inPark?64:destAnchor.x,inPark?64:destAnchor.z);
  var path=findNodePath(sn,dn);
  path.forEach(function(ni){
    var nd=NODES[ni];
    pts.push({x:nd.x,z:nd.z,node:ni});
  });
  if(inPark)pts.push({x:64,z:64}); /* arrive at the park centre via the pavement graph, then head to the destination */
  if(opts.accessPoint&&dist2d(pts.length?pts[pts.length-1].x:cur.x,pts.length?pts[pts.length-1].z:cur.z,opts.accessPoint.x,opts.accessPoint.z)>0.4){
    pts.push({x:opts.accessPoint.x,z:opts.accessPoint.z});
  }
  var last={x:dest.x,z:dest.z,action:opts.action||null,building:opts.building||null,bench:opts.bench||null,stop:opts.stop||null,stall:opts.stall||null,partner:opts.partner||null,faceX:opts.faceX,faceZ:opts.faceZ};
  if(!pts.length||dist2d(pts[pts.length-1].x,pts[pts.length-1].z,dest.x,dest.z)>0.25)pts.push(last);
  else pts[pts.length-1]=last;
  /* chain segment starts */
  var prevx=ped.group.position.x,prevz=ped.group.position.z;
  pts.forEach(function(pt){pt.sx=prevx;pt.sz=prevz;prevx=pt.x;prevz=pt.z;});
  ped.wp=pts;ped.state='walk';ped.benchRef=null;ped.talkPartner=null;ped.accessFresh=false;
}
function directRoute(ped,x,z,action){
  ped.wp=[{x:x,z:z,action:action,sx:ped.group.position.x,sz:ped.group.position.z}];
  ped.state='walk';
}
function enterBuilding(ped,b,dur,sleeping){
  ped.state='inside';ped.insideBuilding=b;ped.sleeping=!!sleeping;
  ped.timer=dur||rnd(18,50);
  ped.accessPoint=b.access||null;
  ped.group.visible=false;ped.curSpeed=0;
  ped.umbrella.visible=false;
}
function exitBuilding(ped){
  var b=ped.insideBuilding;
  ped.insideBuilding=null;ped.sleeping=false;
  ped.group.visible=true;
  if(b){ped.group.position.set(b.door.x,0,b.door.z);ped.accessPoint=b.access||null;ped.accessFresh=true;
    ped.heading=Math.atan2(b.frontX,b.frontZ);}
  ped.group.position.y=0;
  ped.state='walk';ped.wp=[];
  chooseActivity(ped);
}
function randomOpenBuilding(kinds){
  var cands=buildings.filter(function(b){
    if(Math.hypot(b.x,b.z)>=118)return false; /* outer-district shops are for the player; ped routines stay on the connected pavement graph */
    if(!(b.type==='shop'||b.type==='pub'||b.type==='civic'))return false;
    if(kinds&&kinds.indexOf(b.kind)<0&&!(kinds.indexOf(b.type)>=0))return false;
    return isOpen(b);
  });
  return cands.length?pickR(cands):null;
}
function chooseBench(ped){
  for(var t=0;t<8;t++){
    var bn=pickR(benches);
    var busy=false;
    for(var i=0;i<PEDS.length;i++)if(PEDS[i].benchRef===bn)busy=true;
    if(!busy)return bn;
  }
  return pickR(benches);
}
function doEnter(ped,b,dur,sleeping){
  if(!b){chooseBenchActivity(ped);return;}
  routeTo(ped,{x:b.door.x,z:b.door.z},{accessPoint:b.access,building:b,action:{type:'enter',dur:dur,sleeping:sleeping}});
}
function chooseBenchActivity(ped){
  var bn=chooseBench(ped);
  routeTo(ped,{x:bn.x,z:bn.z},{bench:bn,action:{type:'bench',bench:bn}});
}
function chooseActivity(ped){
  if(ped.isWorker||ped.state==='bus'||ped.state==='inside')return;
  ped.group.position.y=0;
  var h=minutesOfDay()/60;
  var r=Math.random();
  var home=ped.home;
  function goHome(dur,sleep){doEnter(ped,home,dur||rnd(16,40),sleep);}
  if(h<5.5||h>=22.5){
    if(ped.jobPlace&&(ped.job==='police officer'||ped.job==='firefighter'||ped.job==='doctor')&&r<0.5){doEnter(ped,ped.work,rnd(40,80));return;} /* night shift */
    if(r<0.75){goHome(rnd(25,55),true);return;}
    var pub=randomOpenBuilding(['pub']);
    if(pub){doEnter(ped,pub,rnd(20,45));return;}
    goHome(rnd(20,40),true);return;
  }
  if(ped.age==='child'){
    if(h<9&&r<0.6){var sc=buildings.filter(function(b){return b.name&&b.name.indexOf('SCHOOL')>=0;})[0];if(sc){doEnter(ped,sc,rnd(25,60));return;}}
    if(h>=15&&h<18&&r<0.4){chooseBenchActivity(ped);return;}
    if(r<0.5){goHome(rnd(14,32));return;}
    chooseBenchActivity(ped);return;
  }
  if(h<9.5){
    if(r<(ped.jobPlace?0.62:0.42)&&ped.work){doEnter(ped,ped.work,rnd(30,70));return;}
    if(r<0.62){var cf=randomOpenBuilding(['cafe','bakery']);if(cf){doEnter(ped,cf,rnd(14,30));return;}}
    if(r<0.85){goHome(rnd(12,28));return;}
    chooseBenchActivity(ped);return;
  }
  if(h>=17&&h<22.5){
    if(r<0.3){var ev=randomOpenBuilding(['pub','restaurant','chippy']);if(ev){doEnter(ped,ev,rnd(20,45));return;}}
    if(r<0.5){goHome(rnd(18,40),h>=21);return;}
    if(r<0.68){chooseBenchActivity(ped);return;}
    if(r<0.8){chooseBusActivity(ped);return;}
    if(r<0.9&&tryTalk(ped))return;
    goHome(rnd(14,30));return;
  }
  /* daytime */
  if(ped.job==='police officer'&&r<0.35){ /* foot patrol between beats */
    var pix7=Math.floor(Math.random()*4),piz7=Math.floor(Math.random()*4);
    routeTo(ped,{x:ROADS[pix7]+(Math.random()<0.5?-1:1)*(roadHalf(pix7)+1.7),z:ROADS[piz7]+(Math.random()<0.5?-1:1)*(roadHalf(piz7)+1.7)},{action:{type:'gotoPoint'}});
    return;
  }
  if(ped.jobPlace&&r<0.5){doEnter(ped,ped.work,rnd(35,70));return;} /* off to their job */
  if(marketActive&&r<0.22){chooseMarketActivity(ped);return;}
  if(r<0.24){var sh=randomOpenBuilding(['shop','newsagent','pharmacy','post','supermarket','bookshop','florist','butcher','greengrocer','cafe','bakery','chippy','restaurant','barber','petshop','charity','hardware','travel','estate','toyshop']);if(sh){doEnter(ped,sh,rnd(14,38));return;}}
  if(r<0.34&&ped.work&&Math.random()<0.5){doEnter(ped,ped.work,rnd(25,55));return;}
  if(r<0.5){chooseBenchActivity(ped);return;}
  if(r<0.62){chooseBusActivity(ped);return;}
  if(r<0.72&&tryTalk(ped))return;
  if(r<0.86){goHome(rnd(14,34));return;}
  chooseBenchActivity(ped);
}
function chooseBusActivity(ped){
  var sorted=busStops.slice().sort(function(a,b){
    return dist2d(a.x,a.z,ped.group.position.x,ped.group.position.z)-dist2d(b.x,b.z,ped.group.position.x,ped.group.position.z);
  });
  var st=sorted[Math.floor(Math.random()*Math.min(3,sorted.length))];
  routeTo(ped,{x:st.x,z:st.z},{stop:st,action:{type:'bus',stop:st}});
}
function chooseMarketActivity(ped){
  if(!marketStalls.length){chooseBenchActivity(ped);return;}
  var st=pickR(marketStalls);
  var gp=st.group.position,ry=st.group.rotation.y;
  var fx=gp.x+Math.sin(ry)*2.6,fz=gp.z+Math.cos(ry)*2.6;
  routeTo(ped,{x:fx,z:fz},{stall:st,action:{type:'market',stall:st},faceX:gp.x,faceZ:gp.z});
}
function tryTalk(ped){
  var best=null,bd=30;
  PEDS.forEach(function(o){
    if(o===ped||o.isWorker)return;
    if(['inside','bus','talk','sit','crowd','worker'].indexOf(o.state)>=0)return;
    var d=dist2d(ped.group.position.x,ped.group.position.z,o.group.position.x,o.group.position.z);
    if(d<bd){bd=d;best=o;}
  });
  if(!best)return false;
  var px=ped.group.position.x+rnd(-1.4,1.4),pz=ped.group.position.z+rnd(-1.4,1.4);
  ped.state='talkWait';ped.timer=16;ped.talkPartner=best;ped.curSpeed=0;
  routeTo(best,{x:px,z:pz},{partner:ped,action:{type:'talkWith',partner:ped}});
  return true;
}
function arriveAction(ped,pt){
  var a=pt.action;
  ped.accessFresh=false;
  ped.curSpeed=0;
  if(!a){ped.state='idle';ped.timer=4;return;}
  if(a.type==='enter'){
    enterBuilding(ped,pt.building,a.dur,a.sleeping);
  }else if(a.type==='bench'){
    ped.state='sit';ped.timer=rnd(14,38);ped.benchRef=a.bench;
    ped.group.position.set(a.bench.x,-0.04,a.bench.z);
    ped.heading=a.bench.rotY;
    ped.group.rotation.y=a.bench.rotY;
  }else if(a.type==='bus'){
    ped.state='waitBus';ped.timer=42;ped.busStop=a.stop;
    ped.heading=Math.atan2((a.stop.laneX-a.stop.x),(a.stop.laneZ-a.stop.z));
  }else if(a.type==='market'){
    ped.state='market';ped.timer=rnd(9,24);
    if(a.stall){var gp=a.stall.group.position;ped.heading=Math.atan2(gp.x-ped.group.position.x,gp.z-ped.group.position.z);}
  }else if(a.type==='crowd'){
    ped.state='crowd';ped.timer=rnd(16,38);
    if(ped.crowdPt)ped.heading=Math.atan2(ped.crowdPt.x-ped.group.position.x,ped.crowdPt.z-ped.group.position.z);
  }else if(a.type==='shelter'){
    ped.state='shelter';ped.timer=6;
    if(pt.building)ped.heading=Math.atan2(pt.building.x-ped.group.position.x,pt.building.z-ped.group.position.z);
  }else if(a.type==='talkWith'){
    var partner=pt.partner;
    ped.state='talk';ped.talkPartner=partner;
    ped.timer=rnd(12,26);
    if(partner){partner.state='talk';partner.talkPartner=ped;partner.timer=ped.timer+0.1;}
  }else if(a.type==='garbageBin'){
    ped.state='garbagePause';ped.timer=1.6;
  }else if(a.type==='garbageBack'){
    ped.state='worker';ped.timer=0;
    ped.group.visible=false;
  }else if(a.type==='gotoPoint'){
    ped.state='idle';ped.timer=rnd(4,12);
    if(pt.faceX!==undefined)ped.heading=Math.atan2(pt.faceX-ped.group.position.x,pt.faceZ-ped.group.position.z);
  }else{
    ped.state='idle';ped.timer=5;
  }
}
function crossingInfo(sx,sz,tx,tz){
  var dx=tx-sx,dz=tz-sz;
  for(var i=0;i<4;i++){
    var rx=ROADS[i];
    if((sx<rx&&tx>rx)||(sx>rx&&tx<rx)){
      var t=(rx-sx)/dx,cz2=sz+dz*t;
      for(var j=0;j<4;j++)if(Math.abs(cz2-ROADS[j])<roadHalf(j)+3.2)return{crossX:rx,crossZ:cz2,ix:i,iz:j,dir:'EW'};
    }
    var rz=ROADS[i];
    if((sz<rz&&tz>rz)||(sz>rz&&tz<rz)){
      var t2=(rz-sz)/dz,cx2=sx+dx*t2;
      for(var j2=0;j2<4;j2++)if(Math.abs(cx2-ROADS[j2])<roadHalf(j2)+3.2)return{crossX:cx2,crossZ:rz,ix:j2,iz:i,dir:'NS'};
    }
  }
  return null;
}
function pedCrossingDanger(ped,ci){
  var pos=ped.group.position;
  /* at the curb? */
  if(Math.abs(pos.x-ci.crossX)>roadHalf(ci.ix)+2.9&&ci.dir==='EW')return false;
  if(Math.abs(pos.z-ci.crossZ)>roadHalf(ci.iz)+2.9&&ci.dir==='NS')return false;
  if(isSignalized(ci.ix,ci.iz)){
    var axis=ci.dir==='EW'?'EW':'NS';
    var st=phaseAt(G.elapsed||0)[axis.toLowerCase()];
    if(st!=='green')return true;
  }
  for(var i=0;i<vehicles.length;i++){
    var v=vehicles[i];
    if(v.mode==='parked')continue;
    if(v.speed<1.2)continue;
    var vp=v.group.position;
    /* vehicle approaching the crossing point along its road */
    if(ci.dir==='EW'){
      if(Math.abs(vp.x-ci.crossX)<roadHalf(ci.ix)+2&&Math.abs(vp.z-ci.crossZ)<15){
        var dTo=Math.abs(ci.crossZ-vp.z);
        if(dTo<13)return true;
      }
    }else{
      if(Math.abs(vp.z-ci.crossZ)<roadHalf(ci.iz)+2&&Math.abs(vp.x-ci.crossX)<15){
        if(Math.abs(ci.crossX-vp.x)<13)return true;
      }
    }
    if(dist2d(vp.x,vp.z,ci.crossX,ci.crossZ)<7)return true;
  }
  return false;
}
function segBuildingHit(x1,z1,x2,z2,pad){
  for(var i=0;i<buildings.length;i++){
    var b=buildings[i];
    var minx=b.x-b.w/2-pad,maxx=b.x+b.w/2+pad,minz=b.z-b.d/2-pad,maxz=b.z+b.d/2+pad;
    var dx=x2-x1,dz=z2-z1,t0=0,t1=1;
    if(Math.abs(dx)<1e-9){if(x1<minx||x1>maxx)continue;}
    else{var ta=(minx-x1)/dx,tb=(maxx-x1)/dx;if(ta>tb){var tt=ta;ta=tb;tb=tt;}t0=Math.max(t0,ta);t1=Math.min(t1,tb);if(t0>t1)continue;}
    if(Math.abs(dz)<1e-9){if(z1<minz||z1>maxz)continue;}
    else{var ta2=(minz-z1)/dz,tb2=(maxz-z1)/dz;if(ta2>tb2){var tt2=ta2;ta2=tb2;tb2=tt2;}t0=Math.max(t0,ta2);t1=Math.min(t1,tb2);if(t0>t1)continue;}
    return b;
  }
  return null;
}
function movePedAlong(ped,dt){
  if(!ped.wp.length)return false;
  var pt=ped.wp[0];
  var p=ped.group.position;
  if(pt.det){
    var dk3=pt.x.toFixed(1)+','+pt.z.toFixed(1);
    if(ped._detK!==dk3){ped._detK=dk3;ped._detT=0;}
    ped._detT+=dt;
    if(ped._detT>4){
      ped._banX=pt.x;ped._banZ=pt.z;ped._banU=G.elapsed+25;
      ped.wp.shift();ped._detT=0;ped._detK=null;
      return true; /* corner unreachable from here: try another way round (idle handling covers an emptied list) */
    }
  }
  var sx=pt.sx!==undefined?pt.sx:p.x,sz=pt.sz!==undefined?pt.sz:p.z;
  var ci=crossingInfo(sx,sz,pt.x,pt.z);
  if(ci&&Math.abs(wrapAngle(ped.heading-Math.atan2(pt.x-sx,pt.z-sz)))<1.2){
    var atCurb=dist2d(p.x,p.z,sx,sz)<1.1;
    if(atCurb&&pedCrossingDanger(ped,ci)){
      ped.curSpeed=0;
      ped.heading=Math.atan2(pt.x-p.x,pt.z-p.z);
      return true; /* waiting at curb */
    }
  }
  var dx=pt.x-p.x,dz=pt.z-p.z;
  var dist=Math.sqrt(dx*dx+dz*dz);
  if(dist<0.45||(pt.det&&dist<1.05)){
    ped.wp.shift();
    if(!ped.wp.length){arriveAction(ped,pt);return false;}
    return true;
  }
  /* straight line to the next waypoint would cut through a building: hop to its nearest clear expanded corner first (re-checked at every segment) */
  if(!pt.det){
    var hitB=segBuildingHit(p.x,p.z,pt.x,pt.z,0.45);
    if(hitB){
      var hw3=hitB.w/2+0.55,hd3=hitB.d/2+0.55;
      var corn3=[[hitB.x-hw3,hitB.z-hd3],[hitB.x+hw3,hitB.z-hd3],[hitB.x-hw3,hitB.z+hd3],[hitB.x+hw3,hitB.z+hd3]];
      var bc3=null,bd3=1e12;
      for(var ci3=0;ci3<4;ci3++){
        if(pointInColliders(corn3[ci3][0],corn3[ci3][1],0.45))continue;
        var inCirc3=false;
        for(var cc3=0;cc3<circleColliders.length;cc3++){
          var circ3=circleColliders[cc3];
          var cdx43=corn3[ci3][0]-circ3.x,cdz43=corn3[ci3][1]-circ3.z;
          var cr3=circ3.r+0.45;
          if(cdx43*cdx43+cdz43*cdz43<cr3*cr3){inCirc3=true;break;}
        }
        if(inCirc3)continue;
        if(ped._banU&&G.elapsed<ped._banU){
          var bdx3=corn3[ci3][0]-ped._banX,bdz3=corn3[ci3][1]-ped._banZ;
          if(bdx3*bdx3+bdz3*bdz3<2.56)continue;
        }
        var cdx3=corn3[ci3][0]-p.x,cdz3=corn3[ci3][1]-p.z;
        var cd23=cdx3*cdx3+cdz3*cdz3;
        if(cd23<bd3){bd3=cd23;bc3=corn3[ci3];}
      }
      if(bc3&&bd3>0.36){ped.wp.unshift({x:bc3[0],z:bc3[1],det:true});return true;}
    }
  }
  var targetHeading=Math.atan2(dx,dz);
  ped.heading=angleToward(ped.heading,targetHeading,7*dt);
  var sp=ped.speedBase;
  if(G.weather==='rain'&&!ped.hasUmbrella)sp*=1.55;
  if(ped.isWorker)sp=Math.max(sp,2.6);
  ped.curSpeed=lerp(ped.curSpeed,sp,Math.min(1,dt*7));
  p.x+=Math.sin(ped.heading)*ped.curSpeed*dt;
  p.z+=Math.cos(ped.heading)*ped.curSpeed*dt;
  /* buildings are solid for pedestrians too: slide around footprints rather than through them */
  for(var bi3=0;bi3<buildings.length;bi3++){
    var bb3=buildings[bi3];
    var dx3=p.x-bb3.x, dz3=p.z-bb3.z;
    var px3=bb3.w/2+0.3-Math.abs(dx3), pz3=bb3.d/2+0.3-Math.abs(dz3);
    if(px3>0&&pz3>0){
      if(px3<pz3)p.x=bb3.x+(dx3>=0?1:-1)*(bb3.w/2+0.3);
      else p.z=bb3.z+(dz3>=0?1:-1)*(bb3.d/2+0.3);
    }
  }
  ped.phase+=ped.curSpeed*dt*3.6/Math.max(ped.scaleF,0.5);
  return true;
}
function updatePed(ped,dt){
  var st=ped.state;
  if(st==='inside'){
    ped.timer-=dt;
    var h=minutesOfDay()/60;
    if(ped.sleeping&&h>=7&&ped.timer>6)ped.timer=6;
    if(ped.timer<=0)exitBuilding(ped);
    return;
  }
  if(st==='bus'||(ped.isWorker&&st==='worker'&&!ped.group.visible)){
    return;
  }
  /* keep the garbage truck waiting while a worker is out with the bins */
  if(ped.isWorker&&ped.custom&&ped.custom.truck&&ped.wp.length)
    ped.custom.truck.holdTimer=Math.max(ped.custom.truck.holdTimer,2.5);
  if(st==='walk'){
    if(!ped.wp.length){ped.state='idle';ped.timer=3;}
    else{
      movePedAlong(ped,dt);
      /* corner-trap failsafe: commanded to walk but barely moving for seconds -> re-route via nearest pavement node */
      var pp3=ped.group.position;
      if(ped._fx===undefined){ped._fx=pp3.x;ped._fz=pp3.z;ped._ft=0;}
      ped._ft+=dt;
      if(ped._ft>3.5){
        var fm3=ped._fx-pp3.x,fm4=ped._fz-pp3.z;
        var moved3=Math.sqrt(fm3*fm3+fm4*fm4);
        ped._fx=pp3.x;ped._fz=pp3.z;ped._ft=0;
        if(moved3<0.6&&ped.wp.length&&ped.curSpeed>0.4){
          if(ped.wp[0].det){ped._banX=ped.wp[0].x;ped._banZ=ped.wp[0].z;ped._banU=G.elapsed+25;}
          ped._fr=(ped._fr||0)+1;
          if(ped._fr>=2){
            /* wedged twice in a row: abandon this waypoint outright instead of looping on it */
            ped._fr=0;
            ped.wp.shift();
            while(ped.wp.length&&ped.wp[0].det)ped.wp.shift();
          }else{
            while(ped.wp.length&&ped.wp[0].det)ped.wp.shift();
            if(ped.wp.length){
              var nn3=nearestNode(pp3.x,pp3.z);
              var nd3=NODES[nn3];
              ped.wp.unshift({x:nd3.x,z:nd3.z,node:nn3});
            }
          }
        }else if(moved3>=2)ped._fr=0;
      }
    }
  }else if(st==='sit'||st==='talk'||st==='talkWait'||st==='crowd'||st==='market'||st==='shelter'||st==='waitBus'||st==='idle'||st==='garbagePause'){
    ped.curSpeed=0;
    ped.timer-=dt;
    if(st==='shelter'){
      if(G.weather!=='rain'){chooseActivity(ped);}
      else if(ped.timer<=0)ped.timer=4;
    }else if(st==='waitBus'){
      if(ped.timer<=0){ped.state='walk';ped.busStop=null;chooseActivity(ped);}
    }else if(st==='talk'||st==='talkWait'){
      if(ped.talkPartner){
        var tp=ped.talkPartner.group.position;
        ped.heading=angleToward(ped.heading,Math.atan2(tp.x-ped.group.position.x,tp.z-ped.group.position.z),4*dt);
      }
      if(ped.timer<=0){
        var partner=ped.talkPartner;
        ped.talkPartner=null;ped.state='walk';
        if(partner&&partner.talkPartner===ped){partner.talkPartner=null;}
        chooseActivity(ped);
      }
    }else if(st==='garbagePause'){
      if(ped.custom&&ped.custom.truck)ped.custom.truck.holdTimer=Math.max(ped.custom.truck.holdTimer,2.5);
      if(ped.timer<=0){
        var tk=ped.custom&&ped.custom.truck;
        if(tk){
          var rp=tk.group.position;
          var back={x:rp.x-Math.cos(tk.heading)*(tk.length/2+1.2),z:rp.z-Math.sin(tk.heading)*(tk.length/2+1.2)};
          directRoute(ped,back.x,back.z,{type:'garbageBack'});
        }else{ped.state='worker';ped.group.visible=false;}
      }
    }else if(ped.timer<=0){
      if(st==='sit'){ped.benchRef=null;ped.group.position.y=0;}
      ped.state='walk';
      chooseActivity(ped);
    }
  }else if(st==='worker'){
    if(ped.wp.length)movePedAlong(ped,dt);
  }
  /* limp animation */
  var ph=ped.phase;
  var moving=ped.curSpeed>0.15&&st==='walk';
  if(ped.state==='sit'){
    ped.legL.rotation.x=-1.25;ped.legR.rotation.x=-1.25;
    ped.armL.rotation.x=Math.sin(perfNow()*0.7+ped.id)*0.06;
    ped.armR.rotation.x=Math.cos(perfNow()*0.6+ped.id)*0.06;
    ped.group.position.y=-0.04+Math.sin(perfNow()*1.4+ped.id)*0.008;
  }else{
    var sw=moving?Math.sin(ph)*0.62:0;
    ped.legL.rotation.x=lerp(ped.legL.rotation.x,sw,Math.min(1,dt*14));
    ped.legR.rotation.x=lerp(ped.legR.rotation.x,-sw,Math.min(1,dt*14));
    var asw=moving?Math.sin(ph)*0.5:Math.sin(perfNow()*0.9+ped.id)*0.05;
    ped.armL.rotation.x=lerp(ped.armL.rotation.x,-asw,Math.min(1,dt*12));
    var gesture=(st==='talk'&&(Math.sin(perfNow()*2.2+ped.id*2)>0.3))?-0.85:asw;
    ped.armR.rotation.x=lerp(ped.armR.rotation.x,gesture,Math.min(1,dt*10));
    ped.group.position.y=moving?Math.abs(Math.sin(ph))*0.05:0;
  }
  ped.group.rotation.y=ped.heading;
  /* umbrella */
  var raining=G.weather==='rain';
  ped.umbrella.visible=raining&&ped.hasUmbrella;
  if(ped.isWorker)ped.umbrella.visible=false;
  /* rain behaviour: run for cover */
  if(raining&&!ped.hasUmbrella&&!ped.isWorker&&st==='walk'&&!ped.rainFlag){
    ped.rainT-=dt;
    if(ped.rainT<=0){
      ped.rainFlag=true;
      var best=null,bd=1e9;
      buildings.forEach(function(b){
        if(b.type==='house')return;
        if(!isOpen(b))return;
        var d=dist2d(b.door.x,b.door.z,ped.group.position.x,ped.group.position.z);
        if(d<bd){bd=d;best=b;}
      });
      if(best&&bd<70){
        routeTo(ped,{x:best.door.x,z:best.door.z},{accessPoint:best.access,building:best,action:{type:'shelter'}});
      }
    }
  }
  if(!raining){ped.rainFlag=false;if(ped.rainT<0)ped.rainT=rnd(0,7);}
}
function perfNow(){return (window.ELAPSED||0);}
function updatePeds(dt){
  for(var i=0;i<PEDS.length;i++)updatePed(PEDS[i],dt);
}
function summonCrowd(x,z,maxCount){
  var crowd=PEDS.filter(function(p){
    if(p.isWorker||p.state==='inside'||p.state==='bus')return false;
    return dist2d(p.group.position.x,p.group.position.z,x,z)<46;
  });
  crowd.sort(function(a,b){
    return dist2d(a.group.position.x,a.group.position.z,x,z)-dist2d(b.group.position.x,b.group.position.z,x,z);
  });
  var n=Math.min(maxCount||7,crowd.length);
  for(var i=0;i<n;i++){
    var ped=crowd[i];
    var ang=(i/n)*Math.PI*2+rnd(-0.3,0.3),rad=rnd(5.5,9);
    var tx=x+Math.cos(ang)*rad,tz=z+Math.sin(ang)*rad;
    ped.crowdPt={x:x,z:z};
    if(ped.state==='sit'){ped.benchRef=null;ped.group.position.y=0;}
    routeTo(ped,{x:tx,z:tz},{action:{type:'crowd'},faceX:x,faceZ:z});
  }
  return n;
}
function pedTalkLine(ped){
  var lines=[
    'Lovely day for it. Shame about the rain later.',
    'I’m just popping to the shops, then the park.',
    'The double-decker’s always late on a Tuesday.',
    'Did you hear about the market in the square?',
    'Mind the zebras — drivers around here are awake, mostly.',
    'I work at the hospital. Long shifts, but it’s worth it.',
    'Fancy a cuppa at the Corner Café? My treat.',
    'The church bells at noon — best sound in CityPulse.',
    'United away Saturday. Train from Station Road, 9:40.',
    'That new chippy on High Street is the real deal.',
    'Cycling to school’s quicker than the bus, honestly.',
    'I’ve lived on Mill Lane forty years. Wouldn’t move.'
  ];
  var jobLines={
    'police officer':'On patrol — you wouldn’t believe the parking on High Street.',
    'firefighter':'We drill at the station every Thursday. Loud, but fun.',
    'doctor':'Just off a shift at the hospital. Feet are killing me.',
    'teacher':'Marking books tonight — the joys of St Mary’s School.',
    'chef':'Café smells follow you home after a shift.',
    'builder':'Hard hat’s off now. Kettle’s on at home.',
    'shop assistant':'I work at MarketMart — shelves, tills, the lot.',
    'office worker':'Back-to-back meetings all morning. Need that park bench.',
    'student':'Essay crisis at the library. Send help (and coffee).'
  };
  if(ped.job&&jobLines[ped.job]&&Math.random()<0.55)return jobLines[ped.job];
  return lines[ped.id%lines.length];
}
function busPassengerExchange(bus,stop){
  auDoor();
  var riders=PEDS.filter(function(p){return p.state==='bus'&&p.busRef===bus;});
  var alighted=0;
  for(var i=0;i<riders.length&&alighted<3;i++){
    if(Math.random()<0.45){
      var p=riders[i];
      p.state='walk';p.group.visible=true;p.busRef=null;
      p.group.position.set(stop.x+rnd(-1,1),0,stop.z+rnd(-0.5,0.5));
      p.accessPoint={x:stop.x,z:stop.z};p.accessFresh=false;
      p.heading=stop.theta+Math.PI/2;
      alighted++;
      setTimeout(function(pp){if(pp&&pp.state==='walk'&&!pp.wp.length)chooseActivity(pp);},50,p); /* pp arrives via the timeout arg (was always undefined) */
    }
  }
  var boarded=0;
  var curRiders=PEDS.filter(function(p){return p.state==='bus'&&p.busRef===bus;}).length;
  for(var j=0;j<PEDS.length&&boarded<4;j++){
    var w=PEDS[j];
    if(w.state==='waitBus'&&w.busStop===stop&&curRiders+boarded<12){
      w.state='bus';w.busRef=bus;w.group.visible=false;w.busStop=null;w.wp=[];
      boarded++;
    }
  }
}
function garbageStopHook(truck,bin){
  var workers=PEDS.filter(function(p){return p.isGarbageWorker&&p.state==='worker'&&!p.group.visible;}); /* event crew peds share the worker state but must never be borrowed */
  if(!workers.length)return;
  truck.holdTimer=Math.max(truck.holdTimer,6.5);
  workers.slice(0,2).forEach(function(wk,idx){
    var rearX=truck.group.position.x-Math.cos(truck.heading)*(truck.length/2+0.8);
    var rearZ=truck.group.position.z-Math.sin(truck.heading)*(truck.length/2+0.8);
    wk.group.position.set(rearX+(idx?1.2:-1.2)*Math.cos(truck.heading+Math.PI/2)*0,0,rearZ);
    wk.group.position.x=rearX-Math.sin(truck.heading)*(idx?1.4:-1.4);
    wk.group.position.z=rearZ+Math.cos(truck.heading)*(idx?1.4:-1.4);
    wk.group.visible=true;wk.state='walk';
    wk.heading=truck.heading;
    var bx=bin.x+rnd(-0.4,0.4),bz=bin.z+rnd(-0.4,0.4);
    directRoute(wk,bx,bz,{type:'garbageBin'});
    wk.custom={truck:truck};
  });
  noiseBurst(0.4,500,0.08);
}
function spawnPeds(){
  var count=IS_MOBILE?46:58;
  var houses=buildings.filter(function(b){return b.type==='house'&&Math.hypot(b.x,b.z)<118;});
  var allAccess=buildings.filter(function(b){return b.access&&Math.hypot(b.x,b.z)<118;}); /* spawn on the connected inner pavement graph, not in outer district rows */
  for(var i=0;i<count;i++){
    var age='adult';
    var roll=Math.random();
    if(i%9===0)age='child';else if(i%8===0)age='elderly';
    var home=pickR(houses);
    var ped=createPed({age:age,home:home});
    var startMode=Math.random();
    if(startMode<0.4){
      ped.group.position.set(home.door.x,0,home.door.z);
      ped.accessPoint=home.access;ped.accessFresh=true;
      ped.heading=Math.atan2(home.frontX,home.frontZ);
    }else if(startMode<0.75){
      var b=pickR(allAccess);
      ped.group.position.set(b.access.x,0,b.access.z);
      ped.accessPoint={x:b.access.x,z:b.access.z};
    }else if(startMode<0.88){
      var sx2=0,sz2=2;
      for(var tr3=0;tr3<12;tr3++){
        var ang=rnd(0,6.28),rad=rnd(5,13);
        sx2=Math.cos(ang)*rad;sz2=2+Math.sin(ang)*rad;
        if(!pointInColliders(sx2,sz2,0.8)&&dist2d(sx2,sz2,0,2)>4.8)break;
      }
      ped.group.position.set(sx2,0,sz2);
      ped.accessPoint={x:sx2,z:sz2};
    }else{
      var bn=pickR(benches);
      ped.group.position.set(bn.x,0,bn.z);
      ped.accessPoint={x:bn.x,z:bn.z};
    }
    ped.heading=rnd(0,6.28);
    ped.group.rotation.y=ped.heading;
    chooseActivity(ped);
  }
  /* garbage workers (hi-vis) */
  for(var w=0;w<2;w++){
    var wk=createPed({age:'adult',coat:0xff6a00,trousers:0x2b2b2f,worker:true});
    wk.group.visible=false;wk.state='worker';wk.speedBase=2.7;
    wk.group.position.set(0,-10,0);
  }
}
