/* ============ SPECIAL PLACES & PROPS ============ */
var nightGlowMats=[]; // extra mats lit at night (stained glass etc)
function tiledPlane(w,d,tex,rx,rz,mat,y){
  var useMat=mat;
  if(!useMat){
    if(tex===paveTex){ /* plaza/promenade: full concrete PBR set at this plane's repeat */
      useMat=new THREE.MeshStandardMaterial({map:phPBR('concrete','diff',rx,rz),normalMap:phPBR('concrete','nor',rx,rz),roughnessMap:phPBR('concrete','rough',rx,rz),color:0xffffff,roughness:1,metalness:0});
      makeReflMaterial(useMat,0.6,0.02,0.05); /* same wet-mirror behaviour as paveMat */
    }else{
      var t=tex.clone();t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,rz);
      useMat=new THREE.MeshLambertMaterial({map:t});
    }
  }
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),useMat);
  m.rotation.x=-Math.PI/2;m.receiveShadow=true;if(y!==undefined)m.position.y=y;return m;
}
function addPOI(x,z,name,icon){pois.push({x:x,z:z,name:name,icon:icon||''});}
function makeCarPark(cx,cz,w,d,vertical,fillPct){
  var g=new THREE.Mesh(new THREE.PlaneGeometry(w,d),pmat(0x4b4e50));
  g.rotation.x=-Math.PI/2;g.position.set(cx,0.028,cz);g.receiveShadow=true;scene.add(g);
  var lineMat=pmat(0xe8e8e0);
  function spot(x,z,theta,alongX){
    if(SR()<(fillPct||0.55))parkedSpots.push({x:x,z:z,heading:theta});
  }
  if(!vertical){
    [-1,1].forEach(function(side){
      var rz=cz+side*(d/2-3.1),theta=side<0?-Math.PI/2:Math.PI/2;
      for(var x=cx-w/2+3;x<cx+w/2-2;x+=3.3){
        instLocal(GEO.box,lineMat,null,x,0.045,rz,0,0,0,0.12,0.03,5,false,true);
        spot(x+1.6,rz,theta,true);
      }
    });
  }else{
    [-1,1].forEach(function(side){
      var rx=cx+side*(w/2-3.1),theta=side<0?Math.PI:0;
      for(var z=cz-d/2+3;z<cz+d/2-2;z+=3.3){
        instLocal(GEO.box,lineMat,null,rx,0.045,z,0,0,0,5,0.03,0.12,false,true);
        spot(rx,z+1.6,theta,false);
      }
    });
  }
  return g;
}
function makeBench(x,z,rotY){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY;scene.add(g);
  var wood=pmat(0x7a5230),iron=pmat(0x2c2f33);
  var bB=baseMatrix(x,z,rotY);
  instLocal(GEO.box,wood,bB,0,0.55,0,0,0,0,2.1,0.1,0.55,true,false);
  instLocal(GEO.box,wood,bB,0,0.98,-0.3,-0.18,0,0,2.1,0.5,0.09,true,false);
  instLocal(GEO.box,iron,bB,-0.9,0.27,0,0,0,0,0.12,0.55,0.5,true,false);
  instLocal(GEO.box,iron,bB,0.9,0.27,0,0,0,0,0.12,0.55,0.5,true,false);
  instLocal(GEO.box,iron,bB,-0.9,0.75,-0.28,0,0,0,0.12,0.7,0.1,true,false);
  instLocal(GEO.box,iron,bB,0.9,0.75,-0.28,0,0,0,0.12,0.7,0.1,true,false);
  benches.push({x:x,z:z,rotY:rotY});
  circleColliders.push({x:x,z:z,r:0.7});
  return g;
}
function makeBin(x,z){
  instLocal(GEO.cyl,pmat(0x2e4a34),null,x,0.63,z,0,0,0,1.05,1.25,1.05,false,false);
  instLocal(GEO.cyl,pmat(0x22281f),null,x,1.32,z,0,0,0,1.15,0.14,1.15,false,false);
  garbageBins.push({x:x,z:z});
}
function makeStreetSign(x,z,rotY,text){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY;
  instLocal(GEO.cyl,TL_POLE_MAT,baseMatrix(x,z,rotY),0,1.45,0,0,0,0,0.14,2.9,0.14,false,false);
  var mat=new THREE.MeshBasicMaterial({map:signTexture(text,'#f5f2e8','#17202c'),side:THREE.DoubleSide});
  var p=planeMesh(3.0,0.62,mat,0,2.55,0,g,0);
  scene.add(g);
}
function makeHighwaySign(x,z,rotY){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY;
  instLocal(GEO.cyl,TL_POLE_MAT,baseMatrix(x,z,rotY),0,1.8,0,0,0,0,0.16,3.6,0.16,false,false);
  var mat=new THREE.MeshBasicMaterial({map:textTexture('CITY CENTRE','#0b4fa0','#ffffff',512,160,64,'all districts · square ring'),side:THREE.DoubleSide});
  planeMesh(4.2,1.3,mat,0,3.2,0,g,0);
  scene.add(g);
}
function makeWelcomeSign(x,z,rotY){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY;
  instLocal(GEO.box,pmat(0x3c4148),baseMatrix(x,z,rotY),-2.6,1.7,0,0,0,0,0.22,3.4,0.22,false,false);
  instLocal(GEO.box,pmat(0x3c4148),baseMatrix(x,z,rotY),2.6,1.7,0,0,0,0,0.22,3.4,0.22,false,false);
  var mat=new THREE.MeshBasicMaterial({map:textTexture('CITYPULSE','#f6f3ea','#8c1d18',512,150,58,'pop. 18,400'),side:THREE.DoubleSide});
  planeMesh(6.4,1.9,mat,0,2.6,0,g,0);
  scene.add(g);
}
function makeBunting(x1,z1,x2,z2,y){
  var g=new THREE.Group();g.visible=false;
  var pts=[];var cols=[0xe63946,0xffb020,0x2a9d8f,0x4361ee,0xf15bb5,0xffffff];
  for(var i=0;i<=20;i++){
    var t=i/20,sag=Math.sin(t*Math.PI)*-1.3;
    pts.push(new THREE.Vector3(lerp(x1,x2,t),y+sag,lerp(z1,z2,t)));
  }
  var line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x222222}));
  g.add(line);
  for(var f=0;f<9;f++){
    var t2=(f+0.5)/9,sag2=Math.sin(t2*Math.PI)*-1.3;
    var flag=planeMesh(0.5,0.65,new THREE.MeshBasicMaterial({color:cols[f%cols.length],side:THREE.DoubleSide}),
      lerp(x1,x2,t2),y+sag2-0.35,lerp(z1,z2,t2),g,0);
    flag.rotation.y=Math.atan2(x2-x1,z2-z1)+Math.PI/2;
  }
  scene.add(g);buntingGroups.push(g);return g;
}
function makeMarketStall(x,z,rotY,awnColor,goodsColor){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY;
  var stB=baseMatrix(x,z,rotY);
  instLocal(GEO.box,pmat(0x8a6a48),stB,0,0.5,0,0,0,0,3.4,1.0,1.5,true,false);
  instLocal(GEO.box,pmat(0xd8cfc0),stB,0,1.05,0,0,0,0,3.6,0.12,1.7,false,false);
  [[-1.6,-0.7],[1.6,-0.7],[-1.6,0.7],[1.6,0.7]].forEach(function(p){
    instLocal(GEO.cyl,pmat(0x5a4632),stB,p[0],1.3,p[1],0,0,0,0.12,2.6,0.12,false,false);
  });
  var awn=boxMesh(3.9,0.08,2.2,pmat(awnColor),0,2.62,0,g);
  awn.rotation.x=-0.18;awn.castShadow=true;
  /* goods: crates & colourful produce piles */
  for(var i=0;i<4;i++){
    instLocal(GEO.box,pmat(0xa67c52),stB,-1.3+i*0.85,1.28,(i%2?0.35:-0.35),0,0,0,0.7,0.35,0.6,false,false);
    for(var j=0;j<3;j++){
      var gx2=-1.3+i*0.85+rnd(-0.2,0.2),gz2=(i%2?0.35:-0.35)+rnd(-0.15,0.15);
      instLocal(GEO.sph,pmat(goodsColor),stB,gx2,1.52,gz2,0,0,0,0.3,0.26,0.3,false,false);
    }
  }
  scene.add(g);
  marketStalls.push({group:g,awning:awn,open:0.25,target:0.25,baseY:2.62});
  circleColliders.push({x:x,z:z,r:1.9});
  return g;
}
function buildSpecials(){
  /* ---- MARKET SQUARE ---- */
  var plaza=tiledPlane(39,39,paveTex,18,18,null,0.032);plaza.position.set(0,0.032,0);scene.add(plaza);
  /* stone planters with shrubs at the square corners */
  [[-14.5,-14.5],[14.5,-14.5],[-14.5,14.5],[14.5,14.5]].forEach(function(pp2){
    instLocal(GEO.box,pmat(0x9aa0a4),null,pp2[0],0.28,pp2[1],0,0,0,3.4,0.55,1.1,true,false);
    for(var sh2=0;sh2<3;sh2++){
      instLocal(GEO.canopy,pmat(0x4d7240),null,pp2[0]-1.1+sh2*1.1,0.78,pp2[1],0,0,0,0.75,0.55,0.75,true,false);
    }
    circleColliders.push({x:pp2[0],z:pp2[1],r:1.5});
  });
  var th=makeBuilding({x:0,z:-13.5,w:24,d:9,h:10.5,type:'civic',name:'TOWN HALL',signBg:'#5c5340',signY:8.2,rotY:0,facadeIdx:7,roof:'flat'});
  /* clock tower added to town hall group */
  (function(){
    var g=th.group;
    boxMesh(5.6,19,5.6,facadeMats[7],0,9.5,-1,g).castShadow=true;
    var sp=new THREE.Mesh(roofPyramidGeo,pmat(0x3f4a4a));sp.scale.set(5,4.2,5);sp.position.set(0,21,-1);sp.rotation.y=Math.PI/4;g.add(sp);
    var faceTex=ctex(256,256,function(x){
      x.fillStyle='#f6efdd';x.beginPath();x.arc(128,128,120,0,7);x.fill();
      x.strokeStyle='#2b2b2b';x.lineWidth=9;x.stroke();
      x.fillStyle='#2b2b2b';
      for(var i=0;i<12;i++){var a=i/12*Math.PI*2;x.fillRect(124+Math.sin(a)*100,124-Math.cos(a)*100,8,20);}
    });
    var face=planeMesh(3.6,3.6,new THREE.MeshBasicMaterial({map:faceTex,transparent:true}),0,16.2,1.95,g,0);
    function hand(len,wid){
      var hg=new THREE.Group();hg.position.set(0,16.2,2.02);
      var hm=boxMesh(wid,len,0.05,pmat(0x1c1c1c),0,len/2-0.15,0,hg);
      g.add(hg);return hg;
    }
    clockHands={hour:hand(1.15,0.3),min:hand(1.7,0.2)};
    for(var ci=-1;ci<=1;ci+=2){
      var col=new THREE.Mesh(GEO.cyl,pmat(0xe8e0cc));col.scale.set(0.7,7,0.7);col.position.set(ci*9,3.5,4.9);g.add(col);
    }
    boxMesh(11,0.5,3,pmat(0xb9ac92),0,0.25,6,g);
    /* modern glass entrance canopy */
    boxMesh(9,0.18,2.8,new THREE.MeshPhongMaterial({color:0x2c3947,shininess:80,specular:0x778899}),0,3.5,5.9,g);
    boxMesh(0.14,3.5,0.14,pmat(0x39424c),-4.2,1.75,6.9,g);
    boxMesh(0.14,3.5,0.14,pmat(0x39424c),4.2,1.75,6.9,g);
  })();
  addPOI(0,-6,'Town Hall','🏛️');
  var church=makeBuilding({x:16,z:-3,w:17,d:8,h:9.5,type:'civic',name:'ST ALDHELM’S CHURCH',signBg:'#4a4438',rotY:-Math.PI/2,facadeIdx:7,roof:'pitch',roofMat:pmat(0x5c6666)});
  (function(){
    var g=church.group;
    boxMesh(4.2,16,4.2,facadeMats[7],-6.5,8,-0.5,g).castShadow=true;
    var sp=new THREE.Mesh(new THREE.ConeGeometry(0.72,1,4),pmat(0x37424a));
    sp.scale.set(5.4,7,5.4);sp.position.set(-6.5,19.5,-0.5);sp.rotation.y=Math.PI/4;g.add(sp);
    boxMesh(0.16,1.7,0.16,pmat(0xd4af37),-6.5,24,-0.5,g);
    boxMesh(1.1,0.16,0.16,pmat(0xd4af37),-6.5,24.2,-0.5,g);
    var stainTex=ctex(128,256,function(x){
      var cols=['#7a2e35','#2e4a6b','#8a6d1f','#2e5a44','#4a3060','#6e4520','#37456b','#5f7040'];
      for(var r=0;r<10;r++)for(var c=0;c<4;c++){x.fillStyle=cols[(r*4+c*2)%cols.length];x.fillRect(c*32,r*26,32,26);}
      x.strokeStyle='#151312';x.lineWidth=3;
      for(var r2=0;r2<=10;r2++){x.beginPath();x.moveTo(0,r2*26);x.lineTo(128,r2*26);x.stroke();}
      for(var c2=0;c2<=4;c2++){x.beginPath();x.moveTo(c2*32,0);x.lineTo(c2*32,256);x.stroke();}
      x.fillStyle='#2e4a6b';x.beginPath();x.arc(64,52,20,0,7);x.fill();
      x.strokeStyle='#151312';x.lineWidth=3;x.stroke();
    });
    var stainMat=new THREE.MeshLambertMaterial({map:stainTex,emissive:0xffffff,emissiveMap:stainTex,emissiveIntensity:0});
    nightGlowMats.push(stainMat);
    planeMesh(3,5.2,stainMat,2.5,4.2,4.1,g,0);
  })();
  addPOI(16,-3,'Church','⛪');
  var lib=makeBuilding({x:-14.5,z:0,w:15,d:8,h:8,type:'civic',name:'LIBRARY',signBg:'#3b2f2f',rotY:Math.PI/2,facadeIdx:7,roof:'pitch'});
  addPOI(-13,0,'Library','📚');
  makeBuilding({x:10,z:14.5,w:12,d:8,h:8,type:'pub',name:'THE CROWN INN',kind:'pub',signBg:'#3d2c1e',rotY:Math.PI,facadeIdx:6,roof:'flat'});
  makeBuilding({x:-8,z:14.5,w:11,d:8,h:7.5,type:'shop',name:'THE CORNER CAFÉ',kind:'cafe',signBg:'#31572c',rotY:Math.PI,facadeIdx:4});
  addPOI(10,10,'The Crown Inn','🍺');addPOI(-8,10,'Corner Café','☕');
  /* fountain */
  (function(){
    var g=new THREE.Group();g.position.set(0,0,2);
    var basin=new THREE.Mesh(new THREE.CylinderGeometry(3.7,4.0,0.85,18),pmat(0xa79c86));basin.position.y=0.42;basin.castShadow=true;g.add(basin);
    var rim=new THREE.Mesh(new THREE.TorusGeometry(3.75,0.22,8,24),pmat(0xbdb29a));rim.rotation.x=Math.PI/2;rim.position.y=0.86;g.add(rim);
    var water=new THREE.Mesh(new THREE.CircleGeometry(3.55,20),new THREE.MeshBasicMaterial({color:0x6fb9dd,transparent:true,opacity:0.85}));
    water.rotation.x=-Math.PI/2;water.position.y=0.78;g.add(water);
    var pillar=new THREE.Mesh(GEO.cyl,pmat(0xa79c86));pillar.scale.set(0.55,2.0,0.55);pillar.position.y=1.5;g.add(pillar);
    var bowl=new THREE.Mesh(new THREE.CylinderGeometry(1.15,0.42,0.42,14),pmat(0xbdb29a));bowl.position.y=2.55;g.add(bowl);
    var bowlWater=new THREE.Mesh(new THREE.CircleGeometry(1.0,16),new THREE.MeshBasicMaterial({color:0x6fb9dd,transparent:true,opacity:0.85}));
    bowlWater.rotation.x=-Math.PI/2;bowlWater.position.y=2.74;g.add(bowlWater);
    scene.add(g);
    var NP=130,pos=new Float32Array(NP*3),seeds=[];
    for(var i=0;i<NP;i++){seeds.push({a:rnd(0,6.28),v:rnd(1.4,2.6),ph:rnd(0,1)});}
    var sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(pos,3));
    var sp2=new THREE.Points(sg,new THREE.PointsMaterial({color:0xbfe6ff,size:0.16,map:SOFT_TEX,transparent:true,opacity:0.85,depthWrite:false}));
    scene.add(sp2);
    fountain={x:0,z:2,geo:sg,pos:pos,seeds:seeds};
    circleColliders.push({x:0,z:2,r:4.3});
  })();
  [[-6,-2,Math.PI/2],[6,-2,-Math.PI/2],[-6,6,Math.PI/2],[6,6,-Math.PI/2],[0,-6.5,0],[0,10.5,Math.PI]].forEach(function(bn){
    makeBench(bn[0],bn[1],bn[2]);
  });
  /* market stalls + bunting (animated during market) */
  makeMarketStall(-12,8.5,Math.PI,0xa41623,0xd94f30);makeMarketStall(-6.5,8.5,Math.PI,0x177245,0xf2b705);
  makeMarketStall(6.5,8.5,Math.PI,0x274690,0x7fb069);makeMarketStall(12,8.5,Math.PI,0xc77700,0xe85d04);
  makeMarketStall(-12,-5.5,0,0x4361ee,0xb3001b);makeMarketStall(12,-5.5,0,0x7b2d8b,0xf15bb5);
  makeBunting(-13,-8,0,2,7);makeBunting(13,-8,0,2,7);makeBunting(-13,9,0,2,6.5);makeBunting(13,9,0,2,6.5);
  /* phone box + post box */
  (function(){
    var g=new THREE.Group();g.position.set(-15.5,0,-10);g.rotation.y=0.5;
    boxMesh(1.05,2.6,1.05,pmat(0xc8102e),0,1.3,0,g).castShadow=true;
    var glass=new THREE.MeshLambertMaterial({color:0x223243,emissive:0xffd9a0,emissiveIntensity:0});
    buildingMats.push(glass);
    planeMesh(0.75,1.5,glass,0,1.55,0.54,g,0);
    var side=planeMesh(0.75,1.5,glass,0.54,1.55,0,g,0);side.rotation.y=Math.PI/2;
    var rf=new THREE.Mesh(roofPyramidGeo,pmat(0xc8102e));rf.scale.set(1.5,0.8,1.5);rf.position.y=3;rf.rotation.y=Math.PI/4;g.add(rf);
    planeMesh(0.95,0.3,new THREE.MeshBasicMaterial({map:signTexture('TELEPHONE','#f5f2e8','#17202c')}),0,2.42,0.54,g,0);
    scene.add(g);circleColliders.push({x:-15.5,z:-10,r:0.8});
    var pb=new THREE.Group();pb.position.set(-14,0,10);
    var pc=new THREE.Mesh(GEO.cyl,pmat(0xc8102e));pc.scale.set(0.72,1.3,0.72);pc.position.y=0.65;pc.castShadow=true;pb.add(pc);
    var cap=new THREE.Mesh(GEO.sph,pmat(0x222222));cap.scale.set(0.72,0.3,0.72);cap.position.y=1.32;pb.add(cap);
    boxMesh(0.42,0.08,0.05,pmat(0x111111),0,1.05,0.37,pb);
    scene.add(pb);circleColliders.push({x:-14,z:10,r:0.5});
  })();

  /* ---- SCHOOL (NW block) ---- */
  makeBuilding({x:-64,z:-80,w:28,d:11,h:9.5,type:'civic',name:'ST MARY’S SCHOOL',signBg:'#1d3557',signY:7.4,rotY:0,facadeIdx:3,roof:'pitch'});
  addPOI(-64,-72,'St Mary’s School','🎒');
  (function(){
    var pg=new THREE.Mesh(new THREE.PlaneGeometry(30,17),pmat(0x5b6066));
    pg.rotation.x=-Math.PI/2;pg.position.set(-64,0.03,-63);pg.receiveShadow=true;scene.add(pg);
    for(var i=0;i<5;i++)instLocal(GEO.box,pmat(0xe8e8e0),null,-76+i*6,0.05,-63,0,0,0,0.18,0.03,15,false,true);
    instLocal(GEO.box,pmat(0xe8e8e0),null,-64,0.05,-63,0,0,0,30,0.03,0.18,false,true);
    /* low fence wall with a gate gap on the school side */
    instLocal(GEO.box,pmat(0x9a8d76),null,-64,0.45,-54.6,0,0,0,30,0.9,0.25,false,false);
    instLocal(GEO.box,pmat(0x9a8d76),null,-79,0.45,-63,0,0,0,0.25,0.9,17,false,false);
    instLocal(GEO.box,pmat(0x9a8d76),null,-49,0.45,-63,0,0,0,0.25,0.9,17,false,false);
    addCollider(-64,-54.6,30,0.4);addCollider(-79,-63,0.4,17);addCollider(-49,-63,0.4,17);
    makeCarPark(-64,-44,22,10,false,0.3);
  })();
  genBlock(0,0,{skipNorth:true,skipSouth:true,
    skipWestFn:function(z){return z>-76&&z<-40;},
    skipEastFn:function(z){return z>-76&&z<-40;}});
  /* ---- POLICE (west edge, mid) ---- */
  makeBuilding({x:-80,z:-2,w:20,d:11,h:10,type:'civic',name:'POLICE',signBg:'#1d3fae',signY:7.6,rotY:-Math.PI/2,facadeIdx:5,roof:'flat'});
  addPOI(-72,-2,'Police Station','🚓');
  (function(){
    boxMesh(14,1.6,0.25,pmat(0x707880),-80,0.8,9.5,scene);
    boxMesh(0.25,1.6,8,pmat(0x707880),-73,0.8,5.5,scene);
    addCollider(-80,9.5,14,0.4);addCollider(-73,5.5,0.4,8);
    makeCarPark(-80,15,16,9,false,0.35);
  })();
  genBlock(0,1,{skipWest:true,skipSouthFn:function(x){return x<-68;}});
  /* ---- FIRE STATION (south, centre) ---- */
  makeBuilding({x:2,z:76,w:22,d:11,h:8.5,type:'civic',name:'FIRE STATION',signBg:'#b3001b',signY:6.6,rotY:0,facadeIdx:4,roof:'flat'});
  addPOI(2,80,'Fire Station','🚒');
  (function(){
    for(var i=0;i<3;i++){
      var d=boxMesh(4.6,4.2,0.25,pmat(0xc0272d),-3+i*6,2.1,81.8,scene);
      for(var l=0;l<4;l++)instLocal(GEO.box,pmat(0x7d171d),null,-3+i*6,1.2+l*1.05,81.97,0,0,0,4.6,0.12,0.06,false,false);
    }
    boxMesh(4,13,4,facadeMats[4],13.5,6.5,76,scene).castShadow=true;
    var rf=new THREE.Mesh(roofPyramidGeo,pmat(0x4b4e52));rf.scale.set(5.4,3,5.4);rf.position.set(13.5,14.5,76);rf.rotation.y=Math.PI/4;scene.add(rf);
    var yard=new THREE.Mesh(new THREE.PlaneGeometry(26,4.5),pmat(0x55585b));yard.rotation.x=-Math.PI/2;yard.position.set(2,0.03,83.7);yard.receiveShadow=true;scene.add(yard);
  })();
  genBlock(1,2,{skipSouth:true,skipNorthFn:function(x){return x>-24&&x<-7;},skipEastFn:function(z){return z>64;}});
  /* ---- HOSPITAL (NE block) ---- */
  var hosp=makeBuilding({x:62,z:-68,w:34,d:12,h:14,type:'civic',name:'CITYPULSE HOSPITAL',signBg:'#e8f4f8',signFg:'#c8102e',signY:11.5,rotY:0,facadeIdx:9,roof:'flat'});
  addPOI(62,-60,'Hospital','🏥');
  (function(){
    var g=hosp.group;
    /* entrance canopy + red cross */
    boxMesh(10,0.3,3.4,pmat(0xdfe6ea),0,3.4,7.4,g);
    var crossTex=ctex(256,256,function(x){
      x.fillStyle='#ffffff';x.fillRect(0,0,256,256);
      x.fillStyle='#d81f35';x.fillRect(96,28,64,200);x.fillRect(28,96,200,64);
    });
    planeMesh(3.4,3.4,new THREE.MeshBasicMaterial({map:crossTex}),-12,11.5,6.2,g,0);
    /* glazed curtain bands across the frontage */
    var hGlass=new THREE.MeshPhongMaterial({color:0x44657f,shininess:110,specular:0xaabbcc});
    planeMesh(31,3.4,hGlass,0,8.6,6.08,g,0);
    planeMesh(31,3.4,hGlass,0,4.9,6.08,g,0);
    /* ambulance bay doors on the side */
    for(var i=0;i<2;i++)boxMesh(4.4,3.8,0.25,pmat(0x8fa5b5),8+i*6,1.9,6.12,g);
    var helipad=new THREE.Mesh(new THREE.CircleGeometry(6,20),pmat(0x3f4245));
    helipad.rotation.x=-Math.PI/2;helipad.position.set(62,0.03,-82);helipad.receiveShadow=true;scene.add(helipad);
    instLocal(GEO.box,pmat(0xf2f2ea),null,60.6,0.05,-82,0,0,0,0.5,0.03,3.2,false,true);
    instLocal(GEO.box,pmat(0xf2f2ea),null,63.4,0.05,-82,0,0,0,0.5,0.03,3.2,false,true);
    instLocal(GEO.box,pmat(0xf2f2ea),null,62,0.05,-82,0,0,0,2.8,0.03,0.5,false,true);
    makeCarPark(62,-50,34,11,false,0.55);
  })();
  genBlock(2,0,{skipEast:true,skipSouth:true,skipWestFn:function(z){return z>-76&&z<-38;}});
  /* ---- SUPERMARKET + PETROL (east, High St) ---- */
  var sm=makeBuilding({x:80,z:0,w:26,d:11,h:8,type:'shop',name:'MARKETMART',kind:'supermarket',signBg:'#c8102e',signY:6.2,rotY:-Math.PI/2,facadeIdx:4,roof:'flat',bigSign:true});
  addPOI(73,0,'MarketMart','🛒');
  interactables.push({x:73,z:0,r:4,label:'Shop at MarketMart',kind:'building',ref:sm});
  makeCarPark(58,0,27,36,true,0.5);
  /* rooftop solar array + EV charging posts */
  (function(){
    var panelMat=new THREE.MeshPhongMaterial({color:0x1b2f4a,shininess:120,specular:0x99bbdd});
    for(var px2=76.5;px2<=83.5;px2+=3.6)for(var pz2=-8;pz2<=8;pz2+=4){
      instLocal(GEO.box,panelMat,null,px2,8.35,pz2,0.32,0,0,3,0.09,2.2,true,false);
    }
  })();
  (function(){
    /* trolley shelter */
    var g=new THREE.Group();g.position.set(66,0,14);
    boxMesh(5,0.15,2,pmat(0x8a8f94),0,2.4,0,g);
    [[-2.3,-0.8],[2.3,-0.8],[-2.3,0.8],[2.3,0.8]].forEach(function(p){
      instLocal(GEO.cyl,TL_POLE_MAT,null,66+p[0],1.2,14+p[1],0,0,0,0.14,2.4,0.14,false,false);
    });
    scene.add(g);circleColliders.push({x:66,z:14,r:2.2});
    [[50,-14],[50,14],[52,0]].forEach(function(ev){
      instLocal(GEO.box,pmat(0xe8ebee),null,ev[0],0.55,ev[1],0,0,0,0.5,1.1,0.35,true,false);
      boxMesh(0.34,0.3,0.06,new THREE.MeshBasicMaterial({color:0x2ee66b}),ev[0],0.85,ev[1]+0.2,scene);
      circleColliders.push({x:ev[0],z:ev[1],r:0.45});
    });
    /* petrol station */
    var pk=makeBuilding({x:66,z:8,w:12,d:7,h:4.6,type:'shop',name:'CITYPULSE PETROL',kind:'petrol',signBg:'#173a6b',signFg:'#ffd75e',rotY:Math.PI,facadeIdx:8,doorLX:0});
    addPOI(66,14,'Petrol Station','⛽');
    var fore=new THREE.Mesh(new THREE.PlaneGeometry(26,9),pmat(0x595c5f));
    fore.rotation.x=-Math.PI/2;fore.position.set(70,0.03,15.5);fore.receiveShadow=true;scene.add(fore);
    var canopy=boxMesh(17,0.35,7.5,pmat(0xe8ebee),70,5.1,15,scene);canopy.castShadow=true;
    var stripMat=new THREE.MeshLambertMaterial({color:0xf5f0e0,emissive:0xffc478,emissiveIntensity:0});
    buildingMats.push(stripMat);
    boxMesh(16.4,0.1,6.8,stripMat,70,4.9,15,scene);
    [[62.5,12],[77.5,12],[62.5,18],[77.5,18]].forEach(function(p){
      instLocal(GEO.cyl,pmat(0xb9bec4),null,p[0],2.5,p[1],0,0,0,0.3,5,0.3,true,false);
      circleColliders.push({x:p[0],z:p[1],r:0.4});
    });
    window.__fuelPumps=[];
    [64,70,76].forEach(function(px){
      instLocal(GEO.box,pmat(0xf0f0f0),null,px,0.68,15,0,0,0,0.85,1.35,0.55,true,false);
      instLocal(GEO.box,pmat(0xc8102e),null,px,1.3,15,0,0,0,0.9,0.3,0.58,true,false);
      instLocal(GEO.box,pmat(0x1c2733),null,px,1.0,15.3,0,0,0,0.5,0.4,0.06,true,false);
      addCollider(px,15,1.1,0.8);
      interactables.push({x:px,z:16.6,r:3.2,label:'Refuel here',kind:'fuel',ref:null});
      window.__fuelPumps.push({x:px,z:15});
    });
    interactables.push({x:66,z:6,r:4,label:'MOT, repairs & car wash',kind:'repair',ref:pk});
    /* price totem */
    var tot=new THREE.Group();tot.position.set(58.5,0,17.5);
    var tp=new THREE.Mesh(GEO.cyl,TL_POLE_MAT);tp.scale.set(0.25,6.4,0.25);tp.position.y=3.2;tot.add(tp);
    var priceMat=new THREE.MeshBasicMaterial({map:textTexture('PETROL 145.9','#173a6b','#ffd75e',256,300,44,'DIESEL 152.9')});
    planeMesh(2.5,2.9,priceMat,0,5.6,0,tot,0);
    var back=planeMesh(2.5,2.9,priceMat,0,5.6,0,tot,0);back.rotation.y=Math.PI;
    scene.add(tot);
  })();
  /* ---- CAR DEALERSHIP & GARAGE (block 1,0 facing Castle Street) ---- */
  var dealer=makeBuilding({x:0,z:-58,w:28,d:11,h:7.6,type:'shop',name:'CITYPULSE MOTORS',kind:'dealer',signBg:'#0f172a',signFg:'#ffb400',signY:6.2,rotY:0,facadeIdx:5,roof:'flat',bigSign:true});
  addPOI(0,-48,'Car Dealership','🏎️');
  (function(){
    var g=dealer.group;
    var showGlass=new THREE.MeshPhongMaterial({color:0x385878,shininess:130,specular:0xcce8ff});
    planeMesh(24,3.8,showGlass,0,2.3,5.58,g,0);
    boxMesh(28.4,0.32,2.6,pmat(0xf59e0b),0,4.55,6.5,g);
    var fc=new THREE.Mesh(new THREE.PlaneGeometry(34,11),pmat(0x474c54));
    fc.rotation.x=-Math.PI/2;fc.position.set(0,0.032,-47);fc.receiveShadow=true;scene.add(fc);
    for(var s=0;s<3;s++){
      instLocal(GEO.box,pmat(0xf8fafc),null,-12+s*12,0.045,-47,0,0,0,0.18,0.02,8.5,false,true);
    }
    var baySign=new THREE.MeshBasicMaterial({map:textTexture('SHOWROOM & GARAGE','#0f172a','#ffb400',512,96,42,'BUY · UPGRADE · DRIVE'),side:THREE.DoubleSide});
    instLocal(GEO.cyl,TL_POLE_MAT,null,-15.5,2.2,-44,0,0,0,0.16,4.4,0.16,false,false);
    var bp=planeMesh(5.6,1.1,baySign,-15.5,4.2,-44,scene,0);bp.rotation.y=0;
    circleColliders.push({x:-15.5,z:-44,r:0.45});
    interactables.push({x:0,z:-49.5,r:8.5,label:'CityPulse Motors (Garage)',kind:'dealer',ref:dealer});
  })();
  genBlock(1,0,{skipSouth:true,skipWestFn:function(z){return z>-65&&z<-42;},skipEastFn:function(z){return z>-65&&z<-42;}});
  /* block (2,1) is fully occupied by the supermarket, petrol station and their car park */
  genBlock(2,1,{skipNorth:true,skipSouth:true,skipWest:true,skipEast:true});
  /* fill remaining blocks */
  for(var bx=0;bx<3;bx++)for(var bz=0;bz<3;bz++){
    if((bx===1&&bz===1)||(bx===2&&bz===2)||(bx===2&&bz===0)||(bx===0&&bz===0)||(bx===0&&bz===1)||(bx===1&&bz===2)||(bx===2&&bz===1)||(bx===1&&bz===0))continue;
    genBlock(bx,bz,{});
  }
  /* ---- PARK (SE block) ---- */
  buildPark();
  /* ---- shop interactables ---- */
  buildings.forEach(function(b){
    if(b.type==='shop'||b.type==='pub'){
      var isSpecial=(b.kind==='supermarket'||b.kind==='petrol'||b.kind==='dealer');
      if(!isSpecial){
        interactables.push({x:b.door.x,z:b.door.z,r:3.4,label:'Enter '+(b.name||'shop'),kind:'building',ref:b});
        addPOI(b.door.x,b.door.z,b.name||'Shop',b.kind==='pub'?'🍺':b.kind==='cafe'?'☕':b.kind==='chippy'?'🍟':'🛍️');
      }
    }
  });
  /* ---- bus stops ---- */
  var BUS_GLASS_MAT=new THREE.MeshLambertMaterial({color:0x9fc4d8,transparent:true,opacity:0.35});
  var BUS_CAGE_MAT=new THREE.MeshBasicMaterial({color:0xf7c948});
  var BUS_CAGE_TEXT_MAT=null;
  function busStopRoadTex(){return ctex(512,128,function(x,w,h){x.clearRect(0,0,w,h);x.fillStyle='#f7c948';x.font='900 82px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('BUS STOP',w/2,h/2+4);});}
  function makeBusStop(name,sx,sz,laneX,laneZ,theta,rotY){
    var g=new THREE.Group();g.position.set(sx,0,sz);g.rotation.y=rotY;
    var bsBase=baseMatrix(sx,sz,rotY);
    var iron=pmat(0x24382c);
    [[-2.1,-0.75],[2.1,-0.75],[-2.1,0.75],[2.1,0.75]].forEach(function(p){
      instLocal(GEO.cyl,iron,bsBase,p[0],1.27,p[1],0,0,0,0.14,2.55,0.14,false,false);
    });
    instLocal(GEO.box,pmat(0x23272c),bsBase,0,2.6,0,0,0,0,4.9,0.14,2.1,true,false);
    instLocal(GEO.box,lampHeadMat,bsBase,0,2.5,0.6,0,0,0,4.4,0.06,0.18,false,false);
    instLocal(GEO.plane,BUS_GLASS_MAT,bsBase,0,1.35,-0.78,0,0,0,4.4,1.7,1,false,false);
    instLocal(GEO.box,pmat(0x7a5230),bsBase,0,0.6,-0.5,0,0,0,4.2,0.12,0.5,false,false);
    scene.add(g);
    circleColliders.push({x:sx,z:sz,r:1.4});
    /* sign pole */
    var spX=sx+(rotY===0?3: rotY===Math.PI?-3:0),spZ=sz+(rotY===Math.PI/2?3:rotY===-Math.PI/2?-3:0);
    var sp=new THREE.Group();sp.position.set(spX,0,spZ);
    instLocal(GEO.cyl,TL_POLE_MAT,null,spX,1.55,spZ,0,0,0,0.13,3.1,0.13,false,false);
    var sMat=new THREE.MeshBasicMaterial({map:textTexture('BUS STOP','#f5f5f5','#c8102e',256,300,52,'CITYPULSE'),side:THREE.DoubleSide});
    planeMesh(0.85,1.0,sMat,0,2.75,0,sp,0).rotation.y=rotY;
    scene.add(sp);
    /* UK bus stop cage: yellow rectangle + BUS STOP road text in the lane */
    var cageMat=BUS_CAGE_MAT;
    var alongX=(theta===0||theta===Math.PI);
    var cageL=15,cageW=3.4;
    if(alongX){
      instLocal(GEO.box,cageMat,null,laneX,0.055,laneZ-cageW/2,0,0,0,cageL,0.03,0.22,false,false);
      instLocal(GEO.box,cageMat,null,laneX,0.055,laneZ+cageW/2,0,0,0,cageL,0.03,0.22,false,false);
      instLocal(GEO.box,cageMat,null,laneX-cageL/2,0.055,laneZ,0,0,0,0.22,0.03,cageW,false,false);
      instLocal(GEO.box,cageMat,null,laneX+cageL/2,0.055,laneZ,0,0,0,0.22,0.03,cageW,false,false);
    }else{
      instLocal(GEO.box,cageMat,null,laneX-cageW/2,0.055,laneZ,0,0,0,0.22,0.03,cageL,false,false);
      instLocal(GEO.box,cageMat,null,laneX+cageW/2,0.055,laneZ,0,0,0,0.22,0.03,cageL,false,false);
      instLocal(GEO.box,cageMat,null,laneX,0.055,laneZ-cageL/2,0,0,0,cageW,0.03,0.22,false,false);
      instLocal(GEO.box,cageMat,null,laneX,0.055,laneZ+cageL/2,0,0,0,cageW,0.03,0.22,false,false);
    }
    if(!BUS_CAGE_TEXT_MAT)BUS_CAGE_TEXT_MAT=new THREE.MeshBasicMaterial({map:busStopRoadTex(),transparent:true,depthWrite:false});
    var cageTxt=planeMesh(9.5,1.9,BUS_CAGE_TEXT_MAT,laneX,0.062,laneZ,scene,0);
    cageTxt.rotation.x=-Math.PI/2;
    cageTxt.rotation.z=(theta===0)?-Math.PI/2:(theta===Math.PI)?Math.PI/2:(theta===Math.PI/2)?Math.PI:0;
    cageTxt.renderOrder=2;
    busStops.push({x:sx,z:sz,laneX:laneX,laneZ:laneZ,theta:theta,name:name,rotY:rotY});
    addPOI(sx,sz,name,'🚏');
  }
  makeBusStop('High Street · Market end',-60,21.2,-60,32-LANE_OFF,0,0);
  makeBusStop('High Street · East',58,21.2,58,32-LANE_OFF,0,0);
  makeBusStop('High Street · West',60,42.8,60,32+LANE_OFF,Math.PI,Math.PI);
  makeBusStop('High Street · opp. chippy',-58,42.8,-58,32+LANE_OFF,Math.PI,Math.PI);
  makeBusStop('Church Street · North',-21.2,-58,-32+LANE_OFF,-58,Math.PI/2,-Math.PI/2);
  makeBusStop('Church Street · South',-42.8,58,-32-LANE_OFF,58,-Math.PI/2,Math.PI/2);
  makeBusStop('Station Road',20,104.8,20,96+LANE_OFF,Math.PI,Math.PI);
  makeBusStop('King George Avenue',42.8,-58,32+LANE_OFF,-58,Math.PI/2,-Math.PI/2);
  /* ---- street signs + welcome signs ---- */
  [[1,2],[2,2],[1,1],[2,1]].forEach(function(pr){
    var cx=ROADS[pr[0]],cz=ROADS[pr[1]],hx=roadHalf(pr[0]),hz=roadHalf(pr[1]);
    makeStreetSign(cx+hx+1.6,cz-hz-1.6,Math.PI/2,ROAD_NAMES_X[pr[0]]);
    makeStreetSign(cx-hx-1.6,cz+hz+1.6,-Math.PI/2,ROAD_NAMES_Z[pr[1]]);
  });
  /* blue city-centre signs on the outer avenues */
  makeHighwaySign(150,-84,Math.PI/2);makeHighwaySign(-150,84,-Math.PI/2);
  makeHighwaySign(84,150,Math.PI);makeHighwaySign(-84,-150,0);
  makeWelcomeSign(-180,32+11,Math.PI/2);makeWelcomeSign(180,32-11,-Math.PI/2);
  makeWelcomeSign(-32-11,-180,0);makeWelcomeSign(-32+11,180,Math.PI); /* south sign beyond the river bridge, at the square edge */
  /* ---- bins ---- */
  for(var ri=0;ri<4;ri++){
    for(var bp=-170;bp<=170;bp+=34){
      if(Math.abs(bp)%68<20)continue;
      var side=(Math.floor(bp/34)%2===0)?1:-1;
      makeBin(bp+((ri*7)%5),ROADS[ri]+side*(roadHalf(ri)+2.2));
      if(bp<112||bp>144)makeBin(ROADS[ri]+side*(roadHalf(ri)+2.2),bp+((ri*3)%5)); /* no bins in the river */
    }
  }
  /* drop any car-park bays that fall inside a building or fence collider */
  parkedSpots=parkedSpots.filter(function(s){return !pointInColliders(s.x,s.z,1.3);});
}
function buildPark(){
  /* paths */
  var p1=tiledPlane(46,4.2,paveTex,12,1.2,null,0.03);p1.position.set(64,0.03,64);scene.add(p1);
  var p2=tiledPlane(4.2,46,paveTex,1.2,12,null,0.031);p2.position.set(64,0.031,64);scene.add(p2);
  /* pond + ducks */
  var pond=new THREE.Mesh(new THREE.CircleGeometry(7.5,22),new THREE.MeshLambertMaterial({color:0x6fb6d9,emissive:0x2a5a74,emissiveIntensity:0.35}));
  pond.rotation.x=-Math.PI/2;pond.position.set(74,0.028,76);pond.scale.set(1.25,0.9,1);pond.receiveShadow=true;scene.add(pond);
  /* timber boardwalk along the pond shore */
  var bw=tiledPlane(3.2,20,paveTex,1,8,new THREE.MeshLambertMaterial({color:0x9a7a54}),0.045);bw.position.set(84.5,0.045,74);scene.add(bw);
  /* outdoor gym corner */
  (function(){
    var gm=pmat(0x2456a6),gy=pmat(0xf2b705);
    boxMesh(0.16,2.4,0.16,gm,47,1.2,58,scene).castShadow=true;
    boxMesh(0.16,2.4,0.16,gm,50,1.2,58,scene).castShadow=true;
    boxMesh(3.2,0.14,0.14,gy,48.5,2.35,58,scene);
    var rimG=new THREE.Mesh(new THREE.TorusGeometry(0.55,0.06,6,14),gy);rimG.position.set(47,1.45,58);scene.add(rimG);
    boxMesh(1.6,0.1,0.5,gm,50,0.9,58,scene);
    boxMesh(0.14,0.9,0.14,gm,49.4,0.45,58,scene);boxMesh(0.14,0.9,0.14,gm,50.6,0.45,58,scene);
    circleColliders.push({x:48.5,z:58,r:1.6});
  })();
  for(var i=0;i<3;i++){
    var dk=new THREE.Group();
    var bd=new THREE.Mesh(GEO.sph,pmat(0xf5f2e8));bd.scale.set(0.55,0.4,0.4);bd.position.y=0.15;dk.add(bd);
    var hd=new THREE.Mesh(GEO.sph,pmat(0xf5f2e8));hd.scale.set(0.26,0.26,0.26);hd.position.set(0.3,0.38,0);dk.add(hd);
    var bk=new THREE.Mesh(GEO.cone,pmat(0xf29900));bk.scale.set(0.18,0.3,0.18);bk.rotation.z=-Math.PI/2;bk.position.set(0.48,0.36,0);dk.add(bk);
    dk.position.set(70+i*3,0.05,73+i*2.4);dk.rotation.y=rnd(0,6);scene.add(dk);
  }
  /* bandstand */
  (function(){
    var g=new THREE.Group();g.position.set(52,0,50);
    var plat=new THREE.Mesh(new THREE.CylinderGeometry(4.2,4.5,0.5,16),pmat(0x9a8d76));plat.position.y=0.25;plat.castShadow=true;g.add(plat);
    for(var i=0;i<6;i++){
      var a=i/6*Math.PI*2;
      instLocal(GEO.cyl,pmat(0x2e4a38),null,52+Math.cos(a)*3.7,2.05,50+Math.sin(a)*3.7,0,0,0,0.18,3.1,0.18,false,false);
    }
    var roof=new THREE.Mesh(new THREE.ConeGeometry(5.3,2.1,16),pmat(0x2e4a38));roof.position.y=4.6;roof.castShadow=true;g.add(roof);
    var fin=new THREE.Mesh(GEO.sph,pmat(0xd4af37));fin.scale.set(0.4,0.4,0.4);fin.position.y=5.9;g.add(fin);
    scene.add(g);circleColliders.push({x:52,z:50,r:4.6});
  })();
  /* playground */
  (function(){
    var base=new THREE.Mesh(new THREE.PlaneGeometry(15,11),pmat(0x7a9a4e));
    base.rotation.x=-Math.PI/2;base.position.set(47,0.03,79);base.receiveShadow=true;scene.add(base);
    var frame=pmat(0x38618c),yel=pmat(0xf2b705),red=pmat(0xc8102e);
    boxMesh(1.8,1.5,1.8,frame,43.5,0.75,77,scene).castShadow=true;
    var slide=boxMesh(0.9,0.15,4.4,yel,43.5,0.75,80.4,scene);slide.rotation.x=0.62;slide.castShadow=true;
    boxMesh(0.12,1.5,0.12,frame,42.8,0.75,75.8,scene);boxMesh(0.12,1.5,0.12,frame,44.2,0.75,75.8,scene);
    for(var st=0;st<3;st++)boxMesh(1.2,0.12,0.4,pmat(0xd8d8d8),43.5,0.4+st*0.45,75.6-st*0.1,scene);
    /* swings */
    [49.5,52].forEach(function(sx){
      var pivot=new THREE.Group();pivot.position.set(sx,2.5,77.5);
      [[-1],[1]].forEach(function(sgn){
        var leg=boxMesh(0.12,2.7,0.12,frame,sgn[0]*0.9,-1.25,0,pivot);
        leg.rotation.z=sgn[0]*0.35;
      });
      var swing=new THREE.Group();pivot.add(swing);
      var ropeMat=pmat(0x333333);
      var r1=new THREE.Mesh(GEO.cyl,ropeMat);r1.scale.set(0.05,1.5,0.05);r1.position.set(-0.35,-0.75,0);swing.add(r1);
      var r2=new THREE.Mesh(GEO.cyl,ropeMat);r2.scale.set(0.05,1.5,0.05);r2.position.set(0.35,-0.75,0);swing.add(r2);
      boxMesh(0.9,0.1,0.45,red,0,-1.55,0,swing);
      scene.add(pivot);swingsList.push(swing);
    });
    var bar=new THREE.Mesh(GEO.cyl,frame);bar.scale.set(0.14,5.4,0.14);bar.rotation.z=Math.PI/2;bar.position.set(50.7,2.5,77.5);scene.add(bar);
    /* roundabout */
    var ra=new THREE.Group();ra.position.set(50,0,82);
    var rp=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,0.25,14),red);rp.position.y=0.35;ra.add(rp);
    var pole2=new THREE.Mesh(GEO.cyl,frame);pole2.scale.set(0.16,1.1,0.16);pole2.position.y=0.7;ra.add(pole2);
    scene.add(ra);circleColliders.push({x:50,z:82,r:1.8});
    addCollider(47,79,15,11);
  })();
  /* park cafe */
  makeBuilding({x:48,z:44.5,w:10,d:6,h:4.2,type:'shop',name:'PARK CAFÉ',kind:'cafe',signBg:'#31572c',rotY:Math.PI,facadeIdx:8,roof:'pitch'});
  /* ferris wheel */
  (function(){
    var baseG=new THREE.Group();baseG.position.set(83,0,52);baseG.rotation.y=0.5;
    var legMat=pmat(0x8c1d2f);
    [-1,1].forEach(function(sgn){
      var leg=boxMesh(0.35,8.4,0.35,legMat,sgn*2.6,4,0,baseG);leg.rotation.z=-sgn*0.32;leg.castShadow=true;
      var leg2=boxMesh(0.35,8.4,0.35,legMat,sgn*2.6,4,1.6,baseG);leg2.rotation.z=-sgn*0.32;
    });
    boxMesh(7.5,0.4,2.6,pmat(0x6e6e6e),0,0.2,0.8,baseG);
    var wheel=new THREE.Group();wheel.position.set(0,7.6,0.8);
    var rim=new THREE.Mesh(new THREE.TorusGeometry(5.6,0.16,8,36),pmat(0xc8102e));wheel.add(rim);
    var spokeIM=new THREE.InstancedMesh(GEO.box,pmat(0xd8d8d8),4);
    for(var i=0;i<4;i++)spokeIM.setMatrixAt(i,localMatrix(null,0,0,0,0,0,i*Math.PI/4,0.14,11,0.14));
    spokeIM.instanceMatrix.needsUpdate=true;spokeIM.frustumCulled=false;wheel.add(spokeIM);
    var hub=new THREE.Mesh(GEO.cyl,pmat(0xf2b705));hub.scale.set(0.9,1.2,0.9);hub.rotation.x=Math.PI/2;wheel.add(hub);
    var cabCols=[0xe63946,0xffb020,0x2a9d8f,0x4361ee,0xf15bb5,0xf2b705,0x7fb069,0xe85d04];
    var cabIM=new THREE.InstancedMesh(GEO.box,new THREE.MeshLambertMaterial({color:0xffffff}),8);
    var cabCol=new THREE.Color();
    for(var c=0;c<8;c++){
      var a=c/8*Math.PI*2;
      cabIM.setMatrixAt(c,localMatrix(null,Math.cos(a)*5.6,Math.sin(a)*5.6,0,0,0,0,1.15,1.15,1.15));
      cabIM.setColorAt(c,cabCol.setHex(cabCols[c]));
    }
    cabIM.instanceMatrix.needsUpdate=true;if(cabIM.instanceColor)cabIM.instanceColor.needsUpdate=true;
    cabIM.castShadow=true;cabIM.frustumCulled=false;wheel.add(cabIM);
    ferrisBulbs=new THREE.MeshBasicMaterial({color:0x776644});
    var bulbIM=new THREE.InstancedMesh(GEO.sph,ferrisBulbs,16);
    for(var b=0;b<16;b++){
      var ba=b/16*Math.PI*2;
      bulbIM.setMatrixAt(b,localMatrix(null,Math.cos(ba)*5.6,Math.sin(ba)*5.6,0.28,0,0,0,0.32,0.32,0.32));
    }
    bulbIM.instanceMatrix.needsUpdate=true;bulbIM.frustumCulled=false;wheel.add(bulbIM);
    baseG.add(wheel);scene.add(baseG);
    ferrisWheel=wheel;
    circleColliders.push({x:83,z:52,r:6.5});
  })();
  /* benches along paths */
  [[56,60,0],[72,68,Math.PI],[60,72,-Math.PI/2],[68,56,Math.PI/2],[47,63,Math.PI],[80,60,Math.PI/2],[57,52,0]].forEach(function(bn){
    makeBench(bn[0],bn[1],bn[2]);
  });
  addPOI(64,64,'CityPulse Park','🌳');
}
function buildLampsAndTrees(){
  var poles=[]; /* {x,z,hx,hz} */
  function lampAt(x,z,dirX,dirZ){
    poles.push({x:x,z:z,hx:x+dirX*0.85,hz:z+dirZ*0.85});
  }
  for(var r=0;r<4;r++){
    var half=roadHalf(r);
    for(var p=-176;p<=176;p+=17){
      var nearInt=false;
      for(var j=0;j<4;j++)if(Math.abs(p-ROADS[j])<roadHalf(j)+4)nearInt=true;
      if(nearInt)continue;
      var side=((p/17|0)+r)%2===0?1:-1;
      lampAt(p,ROADS[r]+side*(half+1.1),0,-side);
      if(p<112||p>144)lampAt(ROADS[r]+side*(half+1.1),p,-side,0); /* north-south lamps pause over the river */
    }
  }
  [[-17,-17,-1,-1],[17,-17,1,-1],[-17,17,-1,1],[17,17,1,1],[56,60,0,-1],[72,68,0,1],[60,72,-1,0],[68,56,1,0],[-64,-52,0,-1],[64,-50,0,1],[70,17,0,-1],[-150,141,0,-1],[-90,141,0,-1],[90,141,0,-1],[150,141,0,-1],[-150,118,0,1],[150,118,0,1]].forEach(function(l){ /* riverside promenade lamps on both banks */
    lampAt(l[0],l[1],l[2],l[3]);
  });
  var poleMats=[],headMats=[],armMats=[];
  var m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),sc=new THREE.Vector3();
  var glowPos=new Float32Array(poles.length*3);
  poles.forEach(function(L,i){
    e.set(0,0,0);q.setFromEuler(e);v.set(L.x,2.7,L.z);sc.set(0.26,5.4,0.26);m4.compose(v,q,sc);poleMats.push(m4.clone());
    var hyaw=Math.atan2(-(L.hz-L.z),L.hx-L.x);
    e.set(0,hyaw,0);q.setFromEuler(e);v.set(L.hx,5.42,L.hz);sc.set(1.35,0.1,0.34);m4.compose(v,q,sc);headMats.push(m4.clone());
    var dx=L.hx-L.x,dz=L.hz-L.z,yaw=Math.atan2(-dz,dx);
    e.set(0,yaw,0);q.setFromEuler(e);v.set((L.x+L.hx)/2,5.3,(L.z+L.hz)/2);sc.set(1.1,0.12,0.12);m4.compose(v,q,sc);armMats.push(m4.clone());
    glowPos[i*3]=L.hx;glowPos[i*3+1]=5.45;glowPos[i*3+2]=L.hz;
    circleColliders.push({x:L.x,z:L.z,r:0.3});
  });
  makeCellIMs(GEO.cyl,pmat(0x3c4148),poleMats,false,false);
  makeCellIMs(GEO.box,lampHeadMat,headMats,false,false);
  makeCellIMs(GEO.box,pmat(0x3c4148),armMats,false,false);
  var gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.BufferAttribute(glowPos,3));
  var glowMat=new THREE.PointsMaterial({color:0xffbe78,size:2.3,map:GLOW_TEX,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true});
  var glow=new THREE.Points(gg,glowMat);scene.add(glow);
  window.__lampGlowMat=glowMat;
  /* volumetric cones under every lamp head (apex at the head, opening downward) */
  lampConeIM=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,20,1,true),lampVolMat,poles.length);
  poles.forEach(function(L,i){
    var cmm=new THREE.Matrix4();
    cmm.compose(new THREE.Vector3(L.hx,2.68,L.hz),new THREE.Quaternion(),new THREE.Vector3(2.5,5.36,2.5));
    lampConeIM.setMatrixAt(i,cmm);
  });
  lampConeIM.instanceMatrix.needsUpdate=true; lampConeIM.frustumCulled=false; lampConeIM.renderOrder=6;
  lampConeIM.layers.set(1); /* cones are main-view only; keeps them out of the mirror pass */
  scene.add(lampConeIM);
  /* trees (instanced) */
  var spots=[];
  function treeSpot(x,z,s){
    if(pointInColliders(x,z,1.1))return;
    spots.push({x:x,z:z,s:s||rnd(0.85,1.45),r:rnd(0,6.28)});
  }
  for(var t=0;t<240&&spots.length<110;t++){
    var bx=ri(0,2),bz=ri(0,2);
    if(bx===1&&bz===1)continue;
    var bd=blockBounds(bx,bz);
    var tx=sr(bd.x0+1,bd.x1-1),tz=sr(bd.z0+1,bd.z1-1);
    if(pointInColliders(tx,tz,2.2))continue;
    treeSpot(tx,tz);
  }
  for(var tp=0;tp<36;tp++){
    var px=sr(44,86),pz=sr(44,86);
    if(Math.abs(px-64)<3.4||Math.abs(pz-64)<3.4)continue;
    if(dist2d(px,pz,74,76)<10||dist2d(px,pz,52,50)<6||dist2d(px,pz,83,52)<8)continue;
    if(px>39&&px<55&&pz>73&&pz<86)continue;
    treeSpot(px,pz,sr(1.0,1.7));
  }
  [[-16,-8],[16,-8],[-16,8],[16,8],[-9,-15],[9,-15],[-9,15],[9,15]].forEach(function(p){treeSpot(p[0],p[1],rnd(0.9,1.2));});
  for(var ox=-110;ox<=110;ox+=16){treeSpot(ox,-106);treeSpot(ox+5,106);}
  for(var oz=-110;oz<=110;oz+=16){treeSpot(-106,oz);treeSpot(106,oz+5);}
  for(var hs=0;hs<9;hs++)treeSpot(sr(44,82),sr(-88,-78),rnd(0.9,1.3));
  /* outer-district trees: gardens and corners beyond the inner grid */
  for(var ot9=0;ot9<460&&spots.length<280;ot9++){
    var ox9=sr(-182,182),oz9=sr(-182,182);
    if(Math.abs(ox9)<104&&Math.abs(oz9)<104)continue;
    if(oz9>112&&oz9<144)continue; /* not in the river */
    var bad9=false;
    for(var oi9=0;oi9<4;oi9++){var oh9=roadHalf(oi9);if(Math.abs(ox9-ROADS[oi9])<oh9+2.6||Math.abs(oz9-ROADS[oi9])<oh9+2.6){bad9=true;break;}}
    if(bad9)continue;
    if(pointInColliders(ox9,oz9,2.0))continue;
    treeSpot(ox9,oz9);
  }
  var trunkMats=[],canMats=[],canCols=[],can2Mats=[];
  var col=new THREE.Color();
  spots.forEach(function(s,i){
    var sy=s.s*rnd(0.9,1.25);
    e.set(0,s.r,0);q.setFromEuler(e);
    v.set(s.x,sy,s.z);sc.set(s.s,sy,s.s);m4.compose(v,q,sc);trunkMats.push(m4.clone());
    v.set(s.x,2*sy+1.05*s.s,s.z);sc.set(s.s*rnd(0.9,1.25),s.s*rnd(0.75,1.0),s.s*rnd(0.9,1.25));
    m4.compose(v,q,sc);canMats.push(m4.clone());
    col.setHSL(rnd(0.24,0.34),rnd(0.4,0.6),rnd(0.26,0.42));
    canCols.push(col.clone());
    v.set(s.x+Math.sin(s.r)*0.75*s.s,sy*2+1.55*s.s,s.z+Math.cos(s.r)*0.75*s.s);sc.set(s.s*0.62,s.s*0.55,s.s*0.62);
    m4.compose(v,q,sc);can2Mats.push(m4.clone());
    circleColliders.push({x:s.x,z:s.z,r:0.55});
  });
  makeCellIMs(GEO.trunk,pmat(0x6a4a33),trunkMats,true,false);
  makeCellIMs(GEO.canopy,new THREE.MeshLambertMaterial({color:0xffffff}),canMats,true,false,canCols);
  makeCellIMs(GEO.canopy,new THREE.MeshLambertMaterial({color:0x4a6b35}),can2Mats,true,false);
  /* square point lights for night (few, cheap) */
  [[-14,-14],[14,-14],[-14,14],[14,14]].forEach(function(p){
    var pl=new THREE.PointLight(0xffbf78,0,42,1.6);
    pl.position.set(p[0],6,p[1]);scene.add(pl);
    if(!window.__squareLights)window.__squareLights=[];
    window.__squareLights.push(pl);
  });
}
function buildStreetFurniture(){
  /* handled inside buildSpecials (benches/bins made there) */
}
