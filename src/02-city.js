/* ============ CITY BUILDING ============ */
var colliders=[];        // {x0,x1,z0,z1}
var circleColliders=[];  // {x,z,r}
var buildings=[];        // {x,z,w,d,h,type,name,kind,door:{x,z}}
var interactables=[];    // {x,z,r,label,kind,ref}
var pois=[];             // {x,z,name,icon}
var busStops=[];         // {x,z, lane:{x,z}, name, dir}
var benches=[];          // {x,z,y,rotY}
var parkedSpots=[];      // {x,z,heading}
var garbageBins=[];      // {x,z}
var lightHeads=[];       // {axis:'NS'|'EW', red,amber,green}
var marketStalls=[], buntingGroups=[], swingsList=[];
var fountain=null, clockHands=null, ferrisWheel=null, ferrisBulbs=null;
var lampHeadMat=new THREE.MeshLambertMaterial({color:0x8a8d90,emissive:0xffc478,emissiveIntensity:0});
var LAMP_POINTS=[];

function addCollider(x,z,w,d){
  colliders.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
}
function pointInColliders(x,z,pad){
  for(var i=0;i<colliders.length;i++){var c=colliders[i];
    if(x>c.x0-pad&&x<c.x1+pad&&z>c.z0-pad&&z<c.z1+pad)return true;}
  return false;
}
/* ground batch (roads, pavements) */
function Batch(){
  this.pos=[];this.uv=[];this.nor=[];this.idx=[];this.n=0;
}
Batch.prototype.rect=function(cx,cz,w,d,y,uvDiv){
  var x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2,n=this.n;
  this.pos.push(x0,y,z0, x0,y,z1, x1,y,z1, x1,y,z0);
  this.uv.push(x0/uvDiv,z0/uvDiv, x0/uvDiv,z1/uvDiv, x1/uvDiv,z1/uvDiv, x1/uvDiv,z0/uvDiv);
  for(var i=0;i<4;i++)this.nor.push(0,1,0);
  this.idx.push(n,n+1,n+2, n,n+2,n+3);this.n+=4;
};
Batch.prototype.build=function(mat){
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(this.nor,3));
  g.setIndex(this.idx);
  var m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m;
};
var roadBatch=new Batch(), paveBatch=new Batch();
var roadMat=new THREE.MeshStandardMaterial({map:asphaltTex,normalMap:asphaltNorTex,roughnessMap:asphaltRoughTex,color:0xffffff,roughness:1,metalness:0});
roadMat.normalScale.set(1.1,1.1); /* PBR: photo diffuse + normal + roughness (08-photos.js) */
var paveMat=new THREE.MeshStandardMaterial({map:paveTex,normalMap:paveNorTex,roughnessMap:paveRoughTex,color:0xffffff,roughness:1,metalness:0});
var grassMat=new THREE.MeshStandardMaterial({map:grassTex,normalMap:grassNorTex,roughnessMap:grassRoughTex,color:0xcfe3b8,roughness:1,metalness:0}); /* tint: leafy photo alone reads autumn-brown */
grassMat.normalScale.set(0.65,0.65);
/* ring road + turning discs sample roadMat-sized UV space differently (planar 0..1),
   so they get their own repeat instances of the same asphalt PBR set */
var ringRoadMat=new THREE.MeshStandardMaterial({map:phPBR('asphalt','diff',48,48),normalMap:phPBR('asphalt','nor',48,48),roughnessMap:phPBR('asphalt','rough',48,48),color:0xffffff,roughness:1,metalness:0});
ringRoadMat.normalScale.set(1.1,1.1);
var discMat=new THREE.MeshStandardMaterial({map:phPBR('asphalt','diff',5,5),normalMap:phPBR('asphalt','nor',5,5),roughnessMap:phPBR('asphalt','rough',5,5),color:0xffffff,roughness:1,metalness:0});
makeReflMaterial(roadMat,0.85,0.02,0.05);makeReflMaterial(paveMat,0.6,0.02,0.05);makeReflMaterial(ringRoadMat,0.85,0.02,0.05);makeReflMaterial(discMat,0.85,0.02,0.05); /* planar reflections: shader mixes dryBase->1 by rain intensity, so dry roads stay matte and wet roads mirror */

var MARKS=[], YMARKS=[], GMARKS=[];
function addMark(x,z,w,d,rot,yellow){(yellow?YMARKS:MARKS).push({x:x,z:z,w:w,d:d,rot:rot||0});}
function addGMark(x,z,w,d){GMARKS.push({x:x,z:z,w:w,d:d});}

function buildGround(){
  /* square city land: square sand border, square grass, sea beyond.
     The old circular island disc, beach ring and circular ring road are gone:
     the city is one full square filled corner to corner. */
  var sand=new THREE.Mesh(new THREE.PlaneGeometry(396,396),new THREE.MeshStandardMaterial({map:sandTex,normalMap:sandNorTex,roughnessMap:sandRoughTex,color:0xe9d9ae,roughness:1,metalness:0}));
  sand.rotation.x=-Math.PI/2;sand.position.y=-0.12;sand.receiveShadow=true;scene.add(sand);
  var base=new THREE.Mesh(new THREE.PlaneGeometry(380,380),grassMat);
  base.rotation.x=-Math.PI/2;base.position.y=-0.02;base.receiveShadow=true;scene.add(base);
  var sea=new THREE.Mesh(new THREE.CircleGeometry(620,40),new THREE.MeshStandardMaterial({color:0x24507e,roughness:0.42,metalness:0,normalMap:seaNorTex}));
  sea.material.normalScale.set(0.3,0.3); /* grazing sun-glitter tamed: deeper colour + higher roughness */
  seaMesh=sea;makeReflMaterial(sea.material,0.8,0.1,1.0);
  sea.rotation.x=-Math.PI/2;sea.position.y=-0.55;scene.add(sea);
  /* square city boundary: hedge line at +/-186 with gaps at the avenue ends,
     bollards across each avenue end, solid colliders so nobody leaves the square */
  (function(){
    var B=BOUNDARY_HALF,spans=[],cur=-B;
    for(var gi2=0;gi2<4;gi2++){
      var g0=ROADS[gi2]-roadHalf(gi2)-1.6,g1=ROADS[gi2]+roadHalf(gi2)+1.6;
      if(g0>cur)spans.push([cur,g0]);
      cur=Math.max(cur,g1);
    }
    if(cur<B)spans.push([cur,B]);
    spans.forEach(function(sp){
      var len=sp[1]-sp[0],mid=(sp[0]+sp[1])/2;if(len<0.5)return;
      instLocal(GEO.box,pmat(0x3f5a34),null,mid,0.55,-B,0,0,0,len,1.1,0.7,false,false);
      instLocal(GEO.box,pmat(0x3f5a34),null,mid,0.55,B,0,0,0,len,1.1,0.7,false,false);
      instLocal(GEO.box,pmat(0x3f5a34),null,-B,0.55,mid,0,Math.PI/2,0,len,1.1,0.7,false,false);
      instLocal(GEO.box,pmat(0x3f5a34),null,B,0.55,mid,0,Math.PI/2,0,len,1.1,0.7,false,false);
      addCollider(mid,-B,len,0.8);addCollider(mid,B,len,0.8);addCollider(-B,mid,0.8,len);addCollider(B,mid,0.8,len);
    });
    for(var bi6=0;bi6<4;bi6++){
      var bh6=roadHalf(bi6);
      for(var bo6=-bh6;bo6<=bh6;bo6+=3){
        [[ROADS[bi6]+bo6,-184],[ROADS[bi6]+bo6,184],[-184,ROADS[bi6]+bo6],[184,ROADS[bi6]+bo6]].forEach(function(pp6){
          instLocal(GEO.cyl,pmat(0xb9bec4),null,pp6[0],0.5,pp6[1],0,0,0,0.32,1.0,0.32,false,false);
          circleColliders.push({x:pp6[0],z:pp6[1],r:0.35});
        });
      }
    }
    /* solid limit across each avenue end (the bollards are the visual cue):
       stops cars and pedestrians squeezing between them onto the beach and sea */
    for(var ai8=0;ai8<4;ai8++){
      var ah8=roadHalf(ai8);
      addCollider(185,ROADS[ai8],1.2,ah8*2+4);addCollider(-185,ROADS[ai8],1.2,ah8*2+4);
      addCollider(ROADS[ai8],185,ah8*2+4,1.2);addCollider(ROADS[ai8],-185,ah8*2+4,1.2);
    }
  })();
  /* distant hills on a square ring beyond the city edge */
  [[-330,-330],[0,-345],[330,-330],[330,0],[330,330],[0,345],[-330,330],[-330,0]].forEach(function(hp){
    var hrad=sr(55,95);
    instLocal(GEO.sph,pmat(0x71856a),null,hp[0]+sr(-25,25),-sr(18,30),hp[1]+sr(-25,25),0,0,0,hrad*2,hrad*2*0.32,hrad*2,false,false);
  });
  /* roads + pavements as batched quads */
  function segsForRoad(idx,isH){
    /* returns pavement/road segment spans along the road axis between intersections */
    var eNeg=-AVENUE_EDGE,ePos=AVENUE_EDGE; /* avenues run edge to edge; southbound ones cross the river on their bridges */
    var spans=[],cur=eNeg;
    for(var j=0;j<4;j++){
      var c=ROADS[j],hh=roadHalf(j);
      if(c-hh>cur)spans.push([cur,c-hh]);
      cur=c+hh;
    }
    if(cur<ePos)spans.push([cur,ePos]);
    return spans;
  }
  for(var a=0;a<4;a++){
    for(var b=0;b<4;b++){
      var hx=roadHalf(a),hz=roadHalf(b);
      roadBatch.rect(ROADS[a],ROADS[b],hx*2,hz*2,0.02,6);
    }
  }
  ['H','V'].forEach(function(axis){
    for(var r=0;r<4;r++){
      var half=roadHalf(r),spans=segsForRoad(r,axis==='H');
      spans.forEach(function(sp){
        var mid=(sp[0]+sp[1])/2,len=sp[1]-sp[0];if(len<=0.1)return;
        if(axis==='H'){
          roadBatch.rect(mid,ROADS[r],len,half*2,0.02,6);
          paveBatch.rect(mid,ROADS[r]-half-1.7,len,3.4,0.035,4);
          paveBatch.rect(mid,ROADS[r]+half+1.7,len,3.4,0.035,4);
          paveBatch.rect(mid,ROADS[r]-half-0.28,len,0.55,0.055,2);
          paveBatch.rect(mid,ROADS[r]+half+0.28,len,0.55,0.055,2);
        }else{
          roadBatch.rect(ROADS[r],mid,half*2,len,0.02,6);
          paveBatch.rect(ROADS[r]-half-1.7,mid,3.4,len,0.035,4);
          paveBatch.rect(ROADS[r]+half+1.7,mid,3.4,len,0.035,4);
          paveBatch.rect(ROADS[r]-half-0.28,mid,0.55,len,0.055,2);
          paveBatch.rect(ROADS[r]+half+0.28,mid,0.55,len,0.055,2);
        }
      });
    }
  });
  /* pavement corner pads at intersections */
  for(var ia=0;ia<4;ia++)for(var ib=0;ib<4;ib++){
    var ihx=roadHalf(ia),ihz=roadHalf(ib);
    paveBatch.rect(ROADS[ia]-ihx-1.7,ROADS[ib]-ihz-1.7,3.4,3.4,0.035,4);
    paveBatch.rect(ROADS[ia]+ihx+1.7,ROADS[ib]-ihz-1.7,3.4,3.4,0.035,4);
    paveBatch.rect(ROADS[ia]-ihx-1.7,ROADS[ib]+ihz+1.7,3.4,3.4,0.035,4);
    paveBatch.rect(ROADS[ia]+ihx+1.7,ROADS[ib]+ihz+1.7,3.4,3.4,0.035,4);
  }
  roadBatch.build(roadMat);paveBatch.build(paveMat);
  /* river along the south edge, crossed by a bridge on every southbound road */
  (function(){
    var river=new THREE.Mesh(new THREE.PlaneGeometry(380,14),new THREE.MeshStandardMaterial({color:0x16425e,emissive:0x0a1f30,emissiveIntensity:0.15,roughness:0.22,metalness:0,normalMap:riverNorTex}));
    river.material.normalScale.set(0.4,0.4);
    riverMesh=river;makeReflMaterial(river.material,0.75,0.07,1.0);
    river.rotation.x=-Math.PI/2;river.position.set(0,0.012,129);river.receiveShadow=true;scene.add(river);
    [-1,1].forEach(function(sg){
      var bank=new THREE.Mesh(new THREE.PlaneGeometry(380,2.6),new THREE.MeshLambertMaterial({color:0xb8a888}));
      bank.rotation.x=-Math.PI/2;bank.position.set(0,0.03,129+sg*8.3);bank.receiveShadow=true;scene.add(bank);
    });
    /* solid riverbanks: colliders along both banks, gaps only at the four bridges */
    [121.0,139.0].forEach(function(bz3){
      var cur3=-190;
      for(var gi3=0;gi3<4;gi3++){
        var gx3=ROADS[gi3]-roadHalf(gi3)-1.8,gx4=ROADS[gi3]+roadHalf(gi3)+1.8;
        if(gx3>cur3)addCollider((cur3+gx3)/2,bz3,gx3-cur3,1.6);
        cur3=Math.max(cur3,gx4);
      }
      if(cur3<190)addCollider((cur3+190)/2,bz3,190-cur3,1.6);
    });
    var deckMat=new THREE.MeshStandardMaterial({color:0xffffff,map:plankTex,normalMap:plankNorTex,roughnessMap:plankRoughTex,roughness:0.9,metalness:0}),parMat=new THREE.MeshLambertMaterial({color:0x9aa0a6});
    for(var br2=0;br2<4;br2++){
      var bx2=ROADS[br2],bh2=roadHalf(br2);
      var deck=boxMesh(bh2*2+1.4,0.14,15.5,deckMat,bx2,-0.015,129,scene);deck.receiveShadow=true;
      boxMesh(0.35,0.8,15.5,parMat,bx2-bh2+0.18,0.42,129,scene);
      boxMesh(0.35,0.8,15.5,parMat,bx2+bh2-0.18,0.42,129,scene);
      [-1,1].forEach(function(ps){
        var pil=new THREE.Mesh(GEO.cyl,parMat);pil.scale.set(1.1,1.1,1.1);pil.position.set(bx2+ps*(bh2-1.2),-0.5,129);scene.add(pil);
      });
    }
    /* south avenues continue past the river into the riverside/south-dock districts */
  })();
  /* dual-carriageway medians on every avenue, gaps at junctions and at the river crossing */
  (function(){
    var segs=[];
    for(var r4=0;r4<4;r4++){
      var hh4=roadHalf(r4);
      var spansM=[[-AVENUE_EDGE,-96-hh4],[-96+hh4,-32-hh4],[-32+hh4,32-hh4],[32+hh4,96-hh4]];
      spansM.forEach(function(sp4){
        var len4=sp4[1]-sp4[0];if(len4<4)return;
        var mid4=(sp4[0]+sp4[1])/2;
        segs.push({x:mid4,z:ROADS[r4],len:len4,vert:false});
        segs.push({x:ROADS[r4],z:mid4,len:len4,vert:true});
      });
      var eEnd=AVENUE_EDGE-(96+hh4);
      if(eEnd>=4)segs.push({x:(96+hh4+AVENUE_EDGE)/2,z:ROADS[r4],len:eEnd,vert:false});
      var sEnd=119-(96+hh4);
      if(sEnd>=4)segs.push({x:ROADS[r4],z:(96+hh4+119)/2,len:sEnd,vert:true});
      var sbLen=AVENUE_EDGE-142; /* south-bank median resumes below the river */
      if(sbLen>=4)segs.push({x:ROADS[r4],z:(142+AVENUE_EDGE)/2,len:sbLen,vert:true});
    }
    var medMats=[];
    var mm4=new THREE.Matrix4(),mq4=new THREE.Quaternion(),me4=new THREE.Euler(),mv4=new THREE.Vector3(),ms4=new THREE.Vector3();
    segs.forEach(function(sg4,i4){
      me4.set(0,sg4.vert?Math.PI/2:0,0);mq4.setFromEuler(me4);
      mv4.set(sg4.x,0.3,sg4.z);ms4.set(sg4.len,0.55,0.45);
      mm4.compose(mv4,mq4,ms4);medMats.push(mm4.clone());
    });
    makeCellIMs(GEO.box,new THREE.MeshLambertMaterial({color:0x82888f}),medMats,true,true);
  })();
  buildMarkings();
  /* riverside promenade benches on both banks (the old east sheep field is city districts now) */
  [-150,-90,50,90,150].forEach(function(bx9){makeBench(bx9,141.5,Math.PI);});
  [-150,-60,60,150].forEach(function(bx9){makeBench(bx9,118.5,0);});
  benches.length=0; /* promenade benches are scenery only (built first, so the pool is still just these):
    the pavement graph has no river-crossing links, so routing peds to them sent them diagonally across districts */
}
function buildMarkings(){
  /* centre dashes + edge lines along segments */
  var ext=AVENUE_EDGE;
  for(var r=0;r<4;r++){
    var half=roadHalf(r);
    for(var s=-ext;s<ext;s+=5){
      var nearInt=false;
      for(var j=0;j<4;j++)if(Math.abs(s-ROADS[j])<roadHalf(j)+4.6)nearInt=true;
      if(nearInt)continue; /* clear of zebras */
      addMark(s,ROADS[r],2.4,0.18,0); /* east-west dashes run the full square width */
      if(s<117||s>141)addMark(ROADS[r],s,0.18,2.4,0); /* north-south dashes pause across the river bridges */
    }
    /* edge lines per span */
    var spans=[],cur=-ext;
    for(var j2=0;j2<4;j2++){var c=ROADS[j2],hh=roadHalf(j2);if(c-hh>cur)spans.push([cur,c-hh]);cur=c+hh;}
    if(cur<ext)spans.push([cur,ext]);
    spans.forEach(function(sp){
      var mid=(sp[0]+sp[1])/2,len=sp[1]-sp[0];if(len<3)return;
      var eOff=(r===1)?0.25:0.35; /* white edge line sits clear of cycle lanes */
      if(r!==2){ /* on the centre avenue the double yellows take the edge line's place */
        addMark(mid,ROADS[r]-half+eOff,len,0.16,0);
        addMark(mid,ROADS[r]+half-eOff,len,0.16,0);
        addMark(ROADS[r]-half+eOff,mid,0.16,len,0);
        addMark(ROADS[r]+half-eOff,mid,0.16,len,0);
      }
      if(r===1||r===2){ /* green cycle lanes on the main avenues */
        addGMark(mid,ROADS[r]-half+1.15,len,1.3);
        addGMark(mid,ROADS[r]+half-1.15,len,1.3);
        addGMark(ROADS[r]-half+1.15,mid,1.3,len);
        addGMark(ROADS[r]+half-1.15,mid,1.3,len);
      }
      if(r===2){ /* double yellows at the kerb, outside the cycle lane */
        addMark(mid,ROADS[r]-half+0.42,len,0.15,0,true);
        addMark(mid,ROADS[r]-half+0.72,len,0.15,0,true);
        addMark(mid,ROADS[r]+half-0.42,len,0.15,0,true);
        addMark(mid,ROADS[r]+half-0.72,len,0.15,0,true);
        addMark(ROADS[r]-half+0.42,mid,0.15,len,0,true);
        addMark(ROADS[r]-half+0.72,mid,0.15,len,0,true);
        addMark(ROADS[r]+half-0.42,mid,0.15,len,0,true);
        addMark(ROADS[r]+half-0.72,mid,0.15,len,0,true);
      }
    });
  }
  /* direction arrows on the main avenues (two-way clarity) */
  (function(){
    var arrowGeo=new THREE.ConeGeometry(0.85,2.4,3);arrowGeo.rotateX(-Math.PI/2);arrowGeo.scale(1,0.14,1);
    var list=[];
    function arrowAt(x,z,yaw){list.push({x:x,z:z,yaw:yaw});}
    for(var r3=1;r3<=2;r3++){
      for(var s3=-168;s3<=168;s3+=28){
        var nearJ=false;
        for(var j3=0;j3<4;j3++)if(Math.abs(s3-ROADS[j3])<roadHalf(j3)+7)nearJ=true;
        if(nearJ)continue;
        arrowAt(s3,ROADS[r3]-LANE_OFF,-Math.PI/2);   /* eastbound lane */
        arrowAt(s3+14,ROADS[r3]+LANE_OFF,Math.PI/2); /* westbound lane */
        if(!(s3>114&&s3<144)){arrowAt(ROADS[r3]+LANE_OFF,s3,Math.PI); arrowAt(ROADS[r3]-LANE_OFF,s3+14,0);} /* south/northbound lanes, paused over the river */
      }
    }
    var arrowMats=[];
    var am4=new THREE.Matrix4(),aq4=new THREE.Quaternion(),ae4=new THREE.Euler(),av4=new THREE.Vector3(),aone4=new THREE.Vector3(1,1,1);
    list.forEach(function(a2,i2){ae4.set(0,a2.yaw,0);aq4.setFromEuler(ae4);av4.set(a2.x,0.065,a2.z);am4.compose(av4,aq4,aone4);arrowMats.push(am4.clone());});
    makeCellIMs(arrowGeo,new THREE.MeshLambertMaterial({color:0xf2f2ea}),arrowMats,false,true);
  })();
  /* zebra crossings + stop lines */
  for(var a=0;a<4;a++)for(var b=0;b<4;b++){
    var cx=ROADS[a],cz=ROADS[b],hx=roadHalf(a),hz=roadHalf(b);
    /* crossings over the vertical road (north & south sides): stripes elongated in Z, spaced across X */
    var zLimX=hx>=9?hx-2.3:hx-1.3,zLimZ=hz>=9?hz-2.3:hz-1.3; /* zebra stripes stay off the cycle lanes */
    [-1,1].forEach(function(sgn){
      var zz=cz+sgn*(hz+1.5);
      for(var q=0;q<6;q++){
        var xoff=-zLimX+q*((zLimX*2)/5);
        addMark(cx+xoff,zz,0.75,3.0,0);
      }
      /* crossings over the horizontal road (west & east sides): stripes elongated in X, spaced across Z */
      var xx=cx+sgn*(hx+1.5);
      for(var q2=0;q2<6;q2++){
        var zoff=-zLimZ+q2*((zLimZ*2)/5);
        addMark(xx,cz+zoff,3.0,0.75,0);
      }
    });
    /* stop lines on each approach lane, set back behind the zebra stripes */
    addMark(cx-(hx+3.7),cz-LANE_OFF,0.45,LANE_OFF*2,'x');       // eastbound approach
    addMark(cx+(hx+3.7),cz+LANE_OFF,0.45,LANE_OFF*2,'x');       // westbound
    addMark(cx-LANE_OFF,cz-(hz+3.7),LANE_OFF*2,0.45,'x');       // southbound
    addMark(cx+LANE_OFF,cz+(hz+3.7),LANE_OFF*2,0.45,'x');       // northbound
  }
  var markGeo=new THREE.PlaneGeometry(1,1);markGeo.rotateX(-Math.PI/2);
  var markMat=new THREE.MeshLambertMaterial({color:0xf2f2ea});
  var yMat=new THREE.MeshLambertMaterial({color:0xf7c948});
  function buildInst(list,mat,y){
    if(!list.length)return;
    var mats=[];
    var m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),sc=new THREE.Vector3();
    list.forEach(function(mk,i){
      e.set(0,0,0);q.setFromEuler(e);v.set(mk.x,y,mk.z);sc.set(mk.w,1,mk.d);
      m4.compose(v,q,sc);mats.push(m4.clone());
    });
    makeCellIMs(markGeo,mat,mats,false,true);
  }
  buildInst(MARKS.filter(function(m){return m.rot!=='x';}),markMat,0.065);
  buildInst(MARKS.filter(function(m){return m.rot==='x';}),markMat,0.065);
  buildInst(YMARKS,yMat,0.065);
  buildInst(GMARKS,new THREE.MeshLambertMaterial({color:0x1e7a4c}),0.06);
}

/* ---- traffic lights ---- */
var TL_RED_ON=new THREE.MeshBasicMaterial({color:0xff2b2b});TL_RED_ON.color.multiplyScalar(2.2); /* HDR so lit signals bloom */
var TL_RED_OFF=new THREE.MeshBasicMaterial({color:0x380d0d});
var TL_AMB_ON=new THREE.MeshBasicMaterial({color:0xffb020});TL_AMB_ON.color.multiplyScalar(2.2);
var TL_AMB_OFF=new THREE.MeshBasicMaterial({color:0x352807});
var TL_GRN_ON=new THREE.MeshBasicMaterial({color:0x2ee66b});TL_GRN_ON.color.multiplyScalar(2.2);
var TL_GRN_OFF=new THREE.MeshBasicMaterial({color:0x0a2c15});
var TL_HEAD_MAT=pmat(0x1c1e22), TL_POLE_MAT=pmat(0x3c4148);
var signalized={};
function phaseAt(t){
  var c=t%18;
  if(c<7)return{ns:'green',ew:'red'};
  if(c<8.2)return{ns:'amber',ew:'red'};
  if(c<9)return{ns:'red',ew:'red'};
  if(c<16)return{ns:'red',ew:'green'};
  if(c<17.2)return{ns:'red',ew:'amber'};
  return{ns:'red',ew:'red'};
}
function isSignalized(ix,iz){return !!signalized[ix+','+iz];}
function lightForDir(dir){ /* dir: 0=E,1=S,2=W,3=N (theta idx) */
  var ph=phaseAt(G.elapsed||0);
  return (dir===0||dir===2)?ph.ew:ph.ns;
}
var TL_LAMP_GEO=new THREE.CircleGeometry(0.13,14);
var TL_ON_IMS=null;
function makeSignalHead(x,z,faceRotY,axis,acc){
  var base=baseMatrix(x,z,faceRotY);
  instLocal(GEO.cyl,TL_POLE_MAT,null,x,2.1,z,0,faceRotY,0,0.16,4.2,0.16,false,false);
  instLocal(GEO.box,TL_HEAD_MAT,base,0,3.62,0.08,0,0,0,0.4,1.18,0.3,false,false);
  var onAcc=(axis==='NS')?acc.onNS:acc.onEW;
  acc.off.red.push(localMatrix(base,0,3.97,0.24,0,0,0,1,1,1));
  acc.off.amber.push(localMatrix(base,0,3.62,0.24,0,0,0,1,1,1));
  acc.off.green.push(localMatrix(base,0,3.27,0.24,0,0,0,1,1,1));
  onAcc.red.push(localMatrix(base,0,3.97,0.248,0,0,0,1,1,1));
  onAcc.amber.push(localMatrix(base,0,3.62,0.248,0,0,0,1,1,1));
  onAcc.green.push(localMatrix(base,0,3.27,0.248,0,0,0,1,1,1));
  lightHeads.push({axis:axis});
  circleColliders.push({x:x,z:z,r:0.35});
}
function sigIM(mat,mats){return makeCellIMs(TL_LAMP_GEO,mat,mats,false,false);}
function buildTrafficLights(){
  var acc={off:{red:[],amber:[],green:[]},onNS:{red:[],amber:[],green:[]},onEW:{red:[],amber:[],green:[]}};
  for(var a=0;a<4;a++)for(var b=0;b<4;b++){
    /* signals at every junction — modern city standard */
    signalized[a+','+b]=true;
    var cx=ROADS[a],cz=ROADS[b],hx=roadHalf(a),hz=roadHalf(b);
    /* 4 heads at corners, facing the approaching traffic */
    makeSignalHead(cx+hx+0.9,cz-hz-0.9,-Math.PI/2,'EW',acc);  /* faces west -> eastbound */
    makeSignalHead(cx-hx-0.9,cz+hz+0.9,Math.PI/2,'EW',acc);   /* faces east -> westbound */
    makeSignalHead(cx+hx+0.9,cz+hz+0.9,Math.PI,'NS',acc);     /* faces north -> southbound */
    makeSignalHead(cx-hx-0.9,cz-hz-0.9,0,'NS',acc);           /* faces south -> northbound */
  }
  sigIM(TL_RED_OFF,acc.off.red);sigIM(TL_AMB_OFF,acc.off.amber);sigIM(TL_GRN_OFF,acc.off.green);
  TL_ON_IMS={
    NS:{red:sigIM(TL_RED_ON,acc.onNS.red),amber:sigIM(TL_AMB_ON,acc.onNS.amber),green:sigIM(TL_GRN_ON,acc.onNS.green)},
    EW:{red:sigIM(TL_RED_ON,acc.onEW.red),amber:sigIM(TL_AMB_ON,acc.onEW.amber),green:sigIM(TL_GRN_ON,acc.onEW.green)}
  };
}
var _tlLastNS=null,_tlLastEW=null;
function updateTrafficLights(){
  if(!TL_ON_IMS)return;
  var ph=phaseAt(G.elapsed||0);
  if(ph.ns!==_tlLastNS){
    _tlLastNS=ph.ns;
    var ns=TL_ON_IMS.NS,i;
    for(i=0;i<ns.red.length;i++)ns.red[i].visible=(ph.ns==='red');
    for(i=0;i<ns.amber.length;i++)ns.amber[i].visible=(ph.ns==='amber');
    for(i=0;i<ns.green.length;i++)ns.green[i].visible=(ph.ns==='green');
  }
  if(ph.ew!==_tlLastEW){
    _tlLastEW=ph.ew;
    var ew=TL_ON_IMS.EW,j;
    for(j=0;j<ew.red.length;j++)ew.red[j].visible=(ph.ew==='red');
    for(j=0;j<ew.amber.length;j++)ew.amber[j].visible=(ph.ew==='amber');
    for(j=0;j<ew.green.length;j++)ew.green[j].visible=(ph.ew==='green');
  }
}

/* ---- buildings ---- */
var SHOP_LIST=[
  ['THE CORNER CAFÉ','cafe','#31572c'],["MORGAN'S BAKERY",'bakery','#7a3b2e'],
  ['POST OFFICE','post','#b3001b'],['NEWS & WINE','newsagent','#274690'],
  ['PHARMACY','pharmacy','#177245'],["THE BARBER'S",'barber','#3b3b4f'],
  ['CHIPPY — FISH & CHIPS','chippy','#c77700'],['INDIAN PALACE','restaurant','#8c2f39'],
  ['PIZZA NAPOLI','restaurant','#a41623'],['BOOKS & COFFEE','bookshop','#4a3728'],
  ['FLORIST','florist','#5e8c61'],["BUTCHER'S",'butcher','#7f1d1d'],
  ['CHARITY SHOP','charity','#38618c'],['HARDWARE & DIY','hardware','#5b5b5b'],
  ['PET SHOP','petshop','#8a6d3b'],['TRAVEL AGENT','travel','#087f8c'],
  ['ESTATE AGENT','estate','#1d4e89'],['THE CROWN','pub','#3d2c1e'],
  ['NOODLE BAR','restaurant','#9d4e00'],['BARISTA COFFEE','cafe','#2f2f2f'],
  ['GREENGROCER','greengrocer','#3f7a2e'],['TOY SHOP','toyshop','#7b2d8b']
];
var shopNameIdx=0;
function nextShop(){
  var s=SHOP_LIST[shopNameIdx%SHOP_LIST.length];shopNameIdx++;
  return s;
}
var signTexCache={};
function signTexture(name,bg,fg,big){
  var key=name+bg;
  if(signTexCache[key])return signTexCache[key];
  var t=textTexture(name,bg,fg,512,big?128:88,big?54:44);
  signTexCache[key]=t;return t;
}
function prismGeo(){
  /* roof prism: ridge along X, slopes facing ±Z */
  var v=[
    -0.5,0,-0.5,  0.5,0,-0.5,  0,0.62,-0.5,
    -0.5,0,0.5,   0,0.62,0.5,   0.5,0,0.5,
    -0.5,0,-0.5,  0,0.62,-0.5,  0,0.62,0.5,
    -0.5,0,-0.5,  0,0.62,0.5,  -0.5,0,0.5,
    0.5,0,-0.5,   0.5,0,0.5,   0,0.62,0.5,
    0.5,0,-0.5,   0,0.62,0.5,   0,0.62,-0.5
  ];
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  g.computeVertexNormals();return g;
}
var ROOF_GEO=prismGeo();
var roofPyramidGeo=new THREE.ConeGeometry(0.72,1,4);

function makeBuilding(o){
  /* o: {x,z,w,d,h,type:'house'|'shop'|'civic'|'school'|'pub', rotY, name, sub, signBg, signFg, kind, roofMat, facadeIdx, doorColor} */
  var g=new THREE.Group();g.position.set(o.x,0,o.z);g.rotation.y=o.rotY||0;
  var gBase=baseMatrix(o.x,o.z,o.rotY||0); /* world transform for instanced building details */
  var facBase=o.facadeIdx!==undefined?facadeMats[o.facadeIdx]:facadeMats[ri(0,o.type==='shop'?9:5)];
  var fac=facBase;
  if(o.repeat!==false&&facBase.map){
    fac=facBase.clone();
    fac.map=facBase.map.clone();fac.map.needsUpdate=true;
    fac.map.wrapS=fac.map.wrapT=THREE.RepeatWrapping;
    fac.map.repeat.set(Math.max(1,Math.round(o.w/11)),Math.max(1,Math.round(o.h/11)));
    if(facBase.emissiveMap){
      fac.emissiveMap=facBase.emissiveMap.clone();fac.emissiveMap.needsUpdate=true;
      fac.emissiveMap.wrapS=fac.emissiveMap.wrapT=THREE.RepeatWrapping;
      fac.emissiveMap.repeat.copy(fac.map.repeat);
    }
    buildingMats.push(fac);
  }
  var body=new THREE.Mesh(GEO.box,fac);
  body.scale.set(o.w,o.h,o.d);body.position.y=o.h/2;
  body.castShadow=true;body.receiveShadow=true;g.add(body);
  var roofType=o.roof||(o.type==='house'?'pitch':'flat');
  if(roofType==='pitch'){
    var rMat2=o.roofMat||pickR(roofMats);
    instLocal(ROOF_GEO,rMat2,gBase,0,o.h,0,0,0,0,o.w+0.7,Math.min(o.w,o.d)*0.42,o.d+0.7,true,false);
  }else if(roofType==='pyramid'){
    var pMat2=o.roofMat||pickR(roofMats);
    var pSY=Math.min(o.w,o.d)*0.5;
    instLocal(roofPyramidGeo,pMat2,gBase,0,o.h+pSY/2-0.2,0,0,Math.PI/4,0,Math.max(o.w,o.d)*1.25,pSY,Math.max(o.w,o.d)*1.25,true,false);
  }else{
    instLocal(GEO.box,pmat(0x3f4247),gBase,0,o.h+0.12,0,0,0,0,o.w+0.4,0.35,o.d+0.4,true,false);
    if(o.parapet!==false){
      instLocal(GEO.box,fac,gBase,0,o.h+0.2,o.d/2,0,0,0,o.w+0.25,0.55,0.22,false,false);
      instLocal(GEO.box,fac,gBase,0,o.h+0.2,-o.d/2,0,0,0,o.w+0.25,0.55,0.22,false,false);
      instLocal(GEO.box,fac,gBase,o.w/2,o.h+0.2,0,0,0,0,0.22,0.55,o.d+0.25,false,false);
      instLocal(GEO.box,fac,gBase,-o.w/2,o.h+0.2,0,0,0,0,0.22,0.55,o.d+0.25,false,false);
    }
    /* rooftop plant: AC units, a vent, and a setback penthouse on tall blocks */
    if(o.h>6.5){
      var nAC=1+Math.floor(SR()*2.4);
      for(var ai3=0;ai3<nAC;ai3++){
        var acW=sr(1.2,2.2),acH=sr(0.7,1.1),acD=sr(1.2,2),acX=sr(-o.w/4,o.w/4),acZ=sr(-o.d/4,o.d/4);
        instLocal(GEO.box,pmat(0x9aa0a6),gBase,acX,o.h+0.65,acZ,0,0,0,acW,acH,acD,true,false);
      }
      var ventX=sr(-o.w/4,o.w/4),ventZ=sr(-o.d/4,o.d/4);
      instLocal(GEO.cyl,pmat(0x8f959c),gBase,ventX,o.h+0.8,ventZ,0,0,0,0.55,1.1,0.55,false,false);
    }
    if(o.h>11){
      instLocal(GEO.box,fac,gBase,0,o.h+1.45,0,0,0,0,o.w*0.52,2.4,o.d*0.52,true,false);
      instLocal(GEO.box,pmat(0x33373c),gBase,0,o.h+2.75,0,0,0,0,o.w*0.56,0.25,o.d*0.56,false,false);
    }
  }
  /* chimney on houses */
  if(o.type==='house'&&SR()<0.7){
    instLocal(GEO.box,pmat(0x8a5a44),gBase,o.w*0.28,o.h+Math.min(o.w,o.d)*0.35,0,0,0,0,0.8,1.6,0.8,false,false);
  }
  /* balconies on taller residential blocks */
  if(o.type==='house'&&o.h>7.6){
    var nBal=Math.min(3,Math.floor(o.h/3.4));
    for(var bl2=0;bl2<nBal;bl2++){
      var by2=2.9+bl2*3.1;
      instLocal(GEO.box,pmat(0xb9bec4),gBase,-o.w*0.18,by2,o.d/2+0.52,0,0,0,o.w*0.46,0.16,1.05,false,false);
      instLocal(GEO.box,pmat(0x39424c),gBase,-o.w*0.18,by2+0.36,o.d/2+1.0,0,0,0,o.w*0.46,0.55,0.06,false,false);
    }
  }
  var doorLX=o.doorLX!==undefined?o.doorLX:(o.type==='shop'?0:o.w*0.22);
  var doorCol=o.doorColor||pickR([0x33526e,0x6e3333,0x2e5941,0x3a3a3a,0x715c1f]);
  instLocal(GEO.box,pmat(doorCol),gBase,doorLX,1.15,o.d/2+0.07,0,0,0,1.15,2.3,0.16,false,false);
  if(o.type==='shop'||o.type==='pub'||o.shopfront){
    var shopMat=new THREE.MeshLambertMaterial({color:0x1d2733,emissive:0xffd9a0,emissiveIntensity:0});
    var sf=planeMesh(o.w*0.78,1.9,shopMat,doorLX*0.3,1.25,o.d/2+0.06,g,0);
    buildingMats.push(shopMat);
    /* mullions */
    for(var mi=-1;mi<=1;mi++)instLocal(GEO.box,pmat(0xd8d8d8),gBase,doorLX*0.3+mi*o.w*0.2,1.25,o.d/2+0.09,0,0,0,0.09,1.9,0.05,false,false);
    /* awning */
    instLocal(GEO.box,pmat(o.awnColor||pickR([0x23272c,0x7a2e2e,0x1f4d3a,0x274690,0x3a3f46])),gBase,0,2.62,o.d/2+0.8,0.3,0,0,o.w*0.86,0.09,1.6,false,false);
  }
  if(o.name){
    var sbg=o.signBg||'#20304a',sfg=o.signFg||'#ffffff';
    var sw=Math.min(o.w*0.9,12),sh2=o.type==='house'?0.85:1.05;
    var signMat=new THREE.MeshBasicMaterial({map:signTexture(o.name,sbg,sfg,o.bigSign)});
    var sign=planeMesh(sw,sh2,signMat,0,o.type==='shop'||o.type==='pub'?3.15:Math.min(o.h-0.8,4.6),o.d/2+0.14,g,0);
    if(o.signY)sign.position.y=o.signY;
  }
  scene.add(g);
  /* world door point (just outside front) */
  var rot=o.rotY||0,cs=Math.cos(rot),sn=Math.sin(rot);
  function toWorld(lx,lz){return{x:o.x+lx*cs+lz*sn,z:o.z-lx*sn+lz*cs};}
  var dw=toWorld(doorLX,o.d/2),doorOut=toWorld(doorLX,o.d/2+1.7);
  var swapped=(Math.abs(Math.sin(rot))>0.5);
  var ww=swapped?o.d:o.w,wd=swapped?o.w:o.d;
  addCollider(o.x,o.z,ww+0.15,wd+0.15);
  var b={x:o.x,z:o.z,w:ww,d:wd,h:o.h,type:o.type,name:o.name||null,kind:o.kind||null,
    door:{x:doorOut.x,z:doorOut.z},doorSX:dw.x,doorSZ:dw.z,rotY:rot,group:g,frontX:toWorld(0,1).x-o.x,frontZ:toWorld(0,1).z-o.z};
  buildings.push(b);
  return b;
}
function blockBounds(bx,bz){
  return{
    x0:ROADS[bx]+roadHalf(bx)+3.3,x1:ROADS[bx+1]-roadHalf(bx+1)-3.3,
    z0:ROADS[bz]+roadHalf(bz)+3.3,z1:ROADS[bz+1]-roadHalf(bz+1)-3.3
  };
}
function genEdge(bd,edge,forceShop,skipFn){
  var isH=(edge==='north'||edge==='south');
  var len=isH?(bd.x1-bd.x0):(bd.z1-bd.z0);
  var pos=0;
  while(pos<len-9){
    var pw=sr(11,15);
    var centre=pos+pw/2;
    pos+=pw+sr(0.4,1.6);
    if(centre<7)continue;
    var along=(isH?bd.x0:bd.z0)+centre;
    if(skipFn&&skipFn(along))continue;
    if(SR()<0.10)continue; /* gap: garden / parking */
    var dstr=bd.district||'mixed';
    var isShop=forceShop?(SR()<0.85):(SR()<0.16);
    var depth=isShop?sr(10.5,12.5):sr(8.5,10.5);
    var w=pw-0.8,h=isShop?sr(6.8,9.5):sr(5.6,8.2);
    var roofO=null,facO=null;
    if(!isShop){
      if(dstr==='office'){h=sr(9,17);depth=sr(11,13);roofO='flat';facO=pickR([2,5,3,5]);}
      else if(dstr==='res'||dstr==='hospitalRes'){h=SR()<0.45?sr(9,15):sr(5.8,8.4);if(h>8.6)roofO='flat';facO=pickR([0,3,9,0]);}
      else if(dstr==='suburb'){h=sr(5.4,7.6);roofO=SR()<0.8?'pitch':'flat';facO=pickR([0,1,9,8]);}
      else if(dstr==='civicRes'){h=SR()<0.5?sr(8,13):sr(5.6,8);facO=pickR([1,7,0]);}
    }else if(dstr==='office'){h=sr(8,12);}
    var x,z,rotY;
    if(edge==='south'){x=along;z=bd.z1-depth/2-0.8;rotY=0;}
    else if(edge==='north'){x=along;z=bd.z0+depth/2+0.8;rotY=Math.PI;}
    else if(edge==='west'){x=bd.x0+depth/2+0.8;z=along;rotY=-Math.PI/2;}
    else{x=bd.x1-depth/2-0.8;z=along;rotY=Math.PI/2;}
    /* never place a generic building overlapping an existing one (corners, special sites) */
    var swappedEdge=Math.abs(Math.sin(rotY))>0.5;
    var ew2=swappedEdge?depth:w, ed2=swappedEdge?w:depth;
    var clash=false;
    for(var bi2=0;bi2<buildings.length;bi2++){
      var eb=buildings[bi2];
      var ox2=Math.min(x+ew2/2,eb.x+eb.w/2)-Math.max(x-ew2/2,eb.x-eb.w/2);
      var oz2=Math.min(z+ed2/2,eb.z+eb.d/2)-Math.max(z-ed2/2,eb.z-eb.d/2);
      if(ox2>0.4&&oz2>0.4){clash=true;break;}
    }
    if(clash)continue;
    var onAve=false; /* corner plots can poke past the block bound into the cross carriageway: skip those */
    for(var ai7=0;ai7<4;ai7++){
      var ah7=roadHalf(ai7);
      if(Math.abs(x-ROADS[ai7])<ew2/2+ah7+0.4||Math.abs(z-ROADS[ai7])<ed2/2+ah7+0.4){onAve=true;break;}
    }
    if(onAve)continue;
    if(isShop){
      var s=nextShop();
      makeBuilding({x:x,z:z,w:w,d:depth,h:h,type:(s[1]==='pub'?'pub':'shop'),name:s[0],kind:s[1],signBg:s[2],rotY:rotY,roof:'flat'});
    }else{
      makeBuilding({x:x,z:z,w:w,d:depth,h:h,type:'house',rotY:rotY,roof:roofO||(SR()<0.55?'pitch':(SR()<0.5?'flat':'pyramid')),facadeIdx:facO===null?undefined:facO});
    }
  }
}
function genBlock(bx,bz,opts){
  opts=opts||{};
  var bd=blockBounds(bx,bz);
  bd.district=({'0,0':'suburb','1,0':'office','2,0':'hospitalRes','0,1':'civicRes','1,1':'civic','2,1':'retail','0,2':'suburb','1,2':'res','2,2':'park'})[bx+','+bz]||'mixed';
  var highEdgeN=(bz===1), highEdgeS=(bz===2);
  var churchEdgeW=(bx===1), churchEdgeE=(bx===0);
  if(!opts.skipNorth)genEdge(bd,'north',highEdgeN||churchEdgeSForce(bx,bz,'north'),opts.skipNorthFn);
  if(!opts.skipSouth)genEdge(bd,'south',highEdgeS||churchEdgeSForce(bx,bz,'south'),opts.skipSouthFn);
  if(!opts.skipWest)genEdge(bd,'west',churchEdgeW,opts.skipWestFn);
  if(!opts.skipEast)genEdge(bd,'east',churchEdgeE,opts.skipEastFn);
}
function churchEdgeSForce(bx,bz,edge){
  /* shops also face Church St from the block east of it on its west edge handled above; keep simple */
  return false;
}
/* ---- square-city outer districts ----
   The inner 4x4 grid keeps its proven traffic/ped simulation core; everything
   beyond it is rebuilt as a full square city: avenue-fronting rows on the
   extended avenues plus filled district blocks in all four corners up to the
   square land edge. No circular ring road, no circular outer arc of houses. */
var DISTRICTS=[
  {name:'NORTHGATE',x:-138,z:-138},
  {name:'EASTBROOK BUSINESS PARK',x:138,z:-138},
  {name:'RIVERSIDE QUARTER',x:-138,z:158},
  {name:'SOUTH DOCK INDUSTRIAL',x:138,z:158}
];
var CFG_RES={h0:8.5,h1:15,w0:11,w1:15,dep0:9,dep1:11,facades:[0,3,9,0],shopP:0.10,flat:true};
var CFG_OFFICE={h0:10,h1:18,w0:13,w1:18,dep0:11,dep1:13,facades:[2,5,3,5],shopP:0.05,flat:true};
var CFG_SUBURB={h0:5.4,h1:8.2,w0:10,w1:13,dep0:8.5,dep1:10.5,facades:[0,1,9,8],shopP:0.16};
var CFG_RIVER={h0:5.6,h1:9,w0:10,w1:13,dep0:8.5,dep1:10.5,facades:[0,1,9,8],shopP:0.12};
var CFG_INDUSTRIAL={h0:5,h1:7.5,w0:13,w1:19,dep0:12,dep1:16,facades:[8,5,2],shopP:0,flat:true};
function squareCfg(x,z){
  if(z>104)return x>104?CFG_INDUSTRIAL:(x<-104?CFG_RIVER:CFG_SUBURB);
  if(z<-104&&x>104)return CFG_OFFICE;
  if(z<-104&&x<-104)return CFG_RES;
  return CFG_SUBURB;
}
function districtClash(x,z,ew,ed){
  for(var i=0;i<buildings.length;i++){
    var b=buildings[i];
    var ox=Math.min(x+ew/2,b.x+b.w/2)-Math.max(x-ew/2,b.x-b.w/2);
    var oz=Math.min(z+ed/2,b.z+b.d/2)-Math.max(z-ed/2,b.z-b.d/2);
    if(ox>0.4&&oz>0.4)return true;
  }
  return false;
}
function districtClear(x,z,ew,ed){
  var ex=ew/2,ez=ed/2;
  if(Math.abs(x)+ex>182||Math.abs(z)+ez>182)return false; /* inside the square land edge */
  if(z+ez>120&&z-ez<140)return false; /* river water + banks (building edges stop at the bank strip) */
  for(var i=0;i<4;i++){
    var hh=roadHalf(i);
    if(Math.abs(x-ROADS[i])<ex+hh+2.6)return false; /* vertical avenue corridor */
    if(Math.abs(z-ROADS[i])<ez+hh+2.6)return false; /* horizontal avenue corridor */
  }
  return true;
}
function placeDistrictBuilding(x,z,w,dep,rotY,cfg,isShop){
  var swapped=Math.abs(Math.sin(rotY))>0.5;
  var ew=swapped?dep:w,ed=swapped?w:dep;
  if(!districtClear(x,z,ew,ed))return false;
  if(districtClash(x,z,ew,ed))return false;
  var h=sr(cfg.h0,cfg.h1),fac=pickR(cfg.facades);
  var roofO=isShop||cfg.flat?'flat':(SR()<0.55?'pitch':(SR()<0.45?'flat':'pyramid'));
  if(isShop){
    var s=nextShop();
    makeBuilding({x:x,z:z,w:w,d:dep,h:h,type:(s[1]==='pub'?'pub':'shop'),name:s[0],kind:s[1],signBg:s[2],rotY:rotY,roof:'flat',facadeIdx:fac,repeat:false});
  }else{
    makeBuilding({x:x,z:z,w:w,d:dep,h:h,type:'house',rotY:rotY,roof:roofO,facadeIdx:fac,repeat:false});
  }
  return true;
}
/* street walls along every avenue beyond the inner grid (both sides, both axes) */
function avenueFrontage(){
  for(var i=0;i<4;i++){
    var hh=roadHalf(i),c=ROADS[i];
    [[-178,-106],[146,178]].forEach(function(sp){ /* vertical avenue stubs: north, then south bank */
      var pos=sp[0];
      while(pos<sp[1]-9){
        var cfg=squareCfg(c,pos+6);
        var w=sr(cfg.w0,cfg.w1),dep=sr(cfg.dep0,cfg.dep1);
        var zc=pos+w/2;pos+=w+sr(0.8,1.8);
        if(SR()<0.07)continue;
        var shopW=SR()<0.5,shopE=SR()<0.5;
        [-1,1].forEach(function(side){
          var xc=c+side*(hh+4.0+dep/2);
          var rotY=side<0?Math.PI/2:-Math.PI/2; /* west side faces east, east side faces west */
          placeDistrictBuilding(xc,zc,w,dep,rotY,cfg,(side<0?shopW:shopE)&&SR()<cfg.shopP*2);
        });
      }
    });
    [[-178,-106],[106,178]].forEach(function(sp){ /* horizontal avenue stubs: west + east */
      var pos=sp[0];
      while(pos<sp[1]-9){
        var cfg=squareCfg(pos+6,c);
        var w=sr(cfg.w0,cfg.w1),dep=sr(cfg.dep0,cfg.dep1);
        var xc=pos+w/2;pos+=w+sr(0.8,1.8);
        if(SR()<0.07)continue;
        [-1,1].forEach(function(side){
          var zc=c+side*(hh+4.0+dep/2);
          var rotY=side<0?0:Math.PI; /* north side faces south, south side faces north */
          placeDistrictBuilding(xc,zc,w,dep,rotY,cfg,SR()<cfg.shopP);
        });
      }
    });
  }
}
/* fill a rectangular district band with building rows (courts/gardens between rows) */
function fillDistrictBand(x0,x1,z0,z1,maxDep){
  var pitch=maxDep+4.2,rowIdx=0;
  for(var rz=z0+maxDep/2+0.6;rz<z1-3;rz+=pitch,rowIdx++){
    var x=x0+sr(0,1.5);
    while(x<x1-8){
      var bc=squareCfg(x+6,rz);
      var w=sr(bc.w0,bc.w1),dep=sr(bc.dep0,bc.dep1);
      var xc=x+w/2;x+=w+sr(0.8,2.2);
      if(SR()<0.09)continue; /* garden gap (trees fill these later) */
      var rotY=(rowIdx%2===0)?0:Math.PI;
      var isShop=(rowIdx<=1)&&SR()<bc.shopP*0.6;
      placeDistrictBuilding(xc,rz,w,dep,rotY,bc,isShop);
    }
  }
}
function genOuterRows(){
  /* corner landmarks first, so district fills flow around them */
  makeBuilding({x:-140,z:-142,w:30,d:12,h:11,type:'civic',name:'NORTHGATE HALL',signBg:'#31572c',signY:8.6,rotY:0,facadeIdx:3,roof:'flat'});
  addPOI(-140,-134,'Northgate Hall','\u{1F3EB}');
  makeBuilding({x:140,z:-142,w:32,d:13,h:15,type:'civic',name:'EASTBROOK BUSINESS CENTRE',signBg:'#274690',signY:12,rotY:0,facadeIdx:5,roof:'flat'});
  addPOI(140,-134,'Eastbrook Business Centre','\u{1F3E2}');
  makeBuilding({x:-140,z:154,w:28,d:12,h:9,type:'civic',name:'RIVERSIDE ARTS CENTRE',signBg:'#5e8c61',signY:6.8,rotY:Math.PI,facadeIdx:1,roof:'pitch'});
  addPOI(-140,146,'Riverside Arts Centre','\u{1F3AD}');
  makeBuilding({x:140,z:154,w:34,d:14,h:8,type:'civic',name:'SOUTH DOCK DEPOT',signBg:'#3f4247',signFg:'#ffd75e',signY:6.2,rotY:Math.PI,facadeIdx:8,roof:'flat'});
  addPOI(140,146,'South Dock Depot','\u{1F3ED}');
  avenueFrontage();
  fillDistrictBand(-178,178,-178,-105,13);   /* north band */
  fillDistrictBand(-178,-105,-105,105,10.5); /* west band */
  fillDistrictBand(105,178,-105,105,10.5);   /* east band */
  fillDistrictBand(-178,-105,144,178,10.5); /* riverside south bank */
  fillDistrictBand(-105,105,144,178,10.5);  /* south-bank middle */
  fillDistrictBand(105,178,144,178,16);     /* South Dock industrial rows */
  /* district car parks (bays inside buildings are filtered out in buildSpecials) */
  makeCarPark(-140,-118,30,10,false,0.5);
  makeCarPark(140,-120,30,10,false,0.5);
  makeCarPark(140,168,36,10,false,0.45);
  makeCarPark(-118,168,28,10,false,0.4);
}
function buildBlocks(){
  /* Generic block generation lives in buildSpecials() (02b-city.js), which places
     each special site first and then fills its block edges. Generating blocks here
     as well produced a second, overlapping set of buildings on every plot. */
  genOuterRows();
}
