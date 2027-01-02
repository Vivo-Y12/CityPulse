/* ============ CITYPULSE GAME CORE ============ */
'use strict';
function mulberry(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
var SR = mulberry(20261227); // seeded rng for city layout
function sr(a,b){return a+SR()*(b-a);}
function ri(a,b){return Math.floor(sr(a,b+1));}
function pickR(arr){return arr[Math.floor(SR()*arr.length)];}
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function lerp(a,b,t){return a+(b-a)*t;}
function rnd(a,b){return a+Math.random()*(b-a);}
function dist2d(x1,z1,x2,z2){var dx=x2-x1,dz=z2-z1;return Math.sqrt(dx*dx+dz*dz);}
function wrapAngle(a){while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a;}
function angleToward(cur,target,maxStep){var d=wrapAngle(target-cur);if(Math.abs(d)<=maxStep)return target;return cur+Math.sign(d)*maxStep;}
function fmtMoney(n){return '£'+Math.round(n).toLocaleString('en-GB');}
function el(id){return document.getElementById(id);}

/* ---- world constants ---- */
var ROADS=[-96,-32,32,96];           // road centre coordinates (both axes)
var CITY_HALF=184, WORLD_HALF=198; /* square city: avenues run to +/-184, square land/beach to +/-198 */
var AVENUE_EDGE=184, BOUNDARY_HALF=186;
var LANE_OFF=3.4;                     // lane centre offset from road centre
var ROAD_HALF_MAIN=9, ROAD_HALF=7;    // half width: main avenues (index 1,2 = -32,32) wider
function roadHalf(idx){return (idx===1||idx===2)?ROAD_HALF_MAIN:ROAD_HALF;}
var HIGH_ST_Z=32, CHURCH_ST_X=-32;    // idx of high st in ROADS is 2, church st idx 1
var ROAD_NAMES_X=['Westfield Road','Church Street','King George Avenue','Eastbrook Lane'];
var ROAD_NAMES_Z=['Mill Lane','Castle Street','High Street','Station Road'];

var G={
  started:false, paused:false, over:null,
  clockMin:0, timeScale:1.2, timeBtnIdx:0, /* 24h day in 20 real minutes: 1440 game-min / 1200 sec */
  money:120, energy:100,
  quality:'low', qualityLevel:'low',
  soundOn:true, volume:0.55, trafficDensity:2,
  weather:'clear', weatherTarget:0, nextWx:0, tempC:11,
  fpsAvg:16, lowQTimer:0,
  eventTimer:55, activeMajorEvent:null,
  dayEver:0,
  ownedCars:['hatch'], activeCarId:'hatch',
  wanted:0, wantedHeat:0, wantedGrace:0, policeBustT:0, policeCd:0
};
var BASE_DATE=new Date(2026,11,27,9,15,0);
function gameDate(){return new Date(BASE_DATE.getTime()+G.clockMin*60000);}
var BASE_MINUTES=9*60+15; /* 09:15, matches BASE_DATE */
function minutesOfDay(){var m=(BASE_MINUTES+G.clockMin)%(60*24);return m<0?m+60*24:m;}

var IS_TOUCH=('ontouchstart' in window)||navigator.maxTouchPoints>0;
var IS_MOBILE=IS_TOUCH&&Math.min(screen.width,screen.height)<900;
if(IS_TOUCH)document.body.classList.add('touch');

/* ---- renderer / scene ---- */
var renderer;
try{
  renderer=new THREE.WebGLRenderer({antialias:!IS_MOBILE,powerPreference:'high-performance'});
}catch(webglErr){
  var ltEl=el('loadTxt');
  if(ltEl)ltEl.textContent='😢 WebGL isn’t available in this browser — please try a recent Chrome, Edge, Firefox or Safari';
  throw webglErr;
}
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
var scene=new THREE.Scene();
scene.background=bloomBGInv(new THREE.Color(0x8ec8ee));
scene.fog=new THREE.Fog(0x9fc6e8,120,380);
var camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,0.1,900);
camera.layers.enable(1); /* layer 1: main-camera-only objects, excluded from the reflection pass */
el('gl').appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost',function(e){
  e.preventDefault();
  G._ctxLost=true;
  if(typeof showToast==='function')showToast('Graphics paused — restoring display...');
},false);
renderer.domElement.addEventListener('webglcontextrestored',function(){
  G._ctxLost=false;
  G._forceRender=true;
  _reflFrame=0;
  _qPrev={shadowOn:null,shadowType:null,aniso:null,reflOn:null,msaa:null};
  for(var dbi=0;dbi<DYN_ORDER.length;dbi++)DYN_ORDER[dbi].dirty=true;
  if(typeof applyQuality==='function')applyQuality(G.qualityLevel||'low');
  if(typeof showToast==='function')showToast('Display restored');
},false);
/* ---- planar reflections: one mirrored pass at plane y=0 (oblique frustum) ----
   updateReflection() renders the scene from a mirrored virtual camera into
   reflectRT before the main render; horizontal PBR surfaces sample it
   projectively (see makeReflMaterial in 08-photos consumers / 02-city). */
var seaMesh=null, riverMesh=null;
var reflectRT=new THREE.WebGLRenderTarget(640,360);
var reflCam=new THREE.PerspectiveCamera();
reflCam.layers.set(0); /* mirror pass renders layer 0 only */
var reflTexMatrix=new THREE.Matrix4();
var REFL_U={ tReflect:{value:reflectRT.texture}, uTextureMatrix:{value:reflTexMatrix}, uReflWet:{value:0} }; /* uReflWet = rain intensity 0..1, set per-frame from G.wxIntensity */
var _reflDummyTex=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat); _reflDummyTex.needsUpdate=true;
var _reflPasses=0; /* mirror passes actually rendered (tier-rate probe) */ /* bound during the mirror pass: reflective surfaces must never sample the target being rendered (WebGL feedback loop) */
var _reflPlane=new THREE.Plane(), _reflClip=new THREE.Vector4(), _reflQ=new THREE.Vector4();
var _rp=new THREE.Vector3(), _cp=new THREE.Vector3(), _rotM=new THREE.Matrix4(), _look=new THREE.Vector3(), _tgt=new THREE.Vector3(), _view=new THREE.Vector3();
var REFL_NORMAL=new THREE.Vector3(0,1,0);
function makeReflMaterial(mat,strength,distort,dryBase){ /* dryBase: reflection floor when dry (1 = always, water; ~0.05 = roads) */
  mat.onBeforeCompile=function(sh){
    sh.uniforms.tReflect=REFL_U.tReflect;
    sh.uniforms.uTextureMatrix=REFL_U.uTextureMatrix;
    sh.uniforms.uReflStrength={value:strength};
    sh.uniforms.uReflDistort={value:distort};
    sh.uniforms.uReflWet=REFL_U.uReflWet;
    sh.uniforms.uReflDry={value:(dryBase===undefined?0: dryBase)};
    sh.vertexShader='varying vec3 vReflWorldPos;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n vReflWorldPos=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=('varying vec3 vReflWorldPos;\nuniform sampler2D tReflect;\nuniform mat4 uTextureMatrix;\nuniform float uReflStrength;\nuniform float uReflDistort;\nuniform float uReflWet;\nuniform float uReflDry;\n'+sh.fragmentShader).replace('#include <emissivemap_fragment>',[
      '#include <emissivemap_fragment>',
      '{',
      ' mat3 _vm=mat3(viewMatrix);',
      ' vec3 _wN=vec3(dot(vec3(_vm[0][0],_vm[1][0],_vm[2][0]),normal),dot(vec3(_vm[0][1],_vm[1][1],_vm[2][1]),normal),dot(vec3(_vm[0][2],_vm[1][2],_vm[2][2]),normal));',
      ' vec4 _rp4=uTextureMatrix*vec4(vReflWorldPos,1.0);',
      ' _rp4.xy+=_wN.xz*uReflDistort*_rp4.w;',
      ' vec3 _reflCol=texture2D(tReflect,_rp4.xy/_rp4.w).rgb;',
      ' float _fres=0.04+0.96*pow(1.0-saturate(dot(normal,normalize(vViewPosition))),5.0);',
      ' totalEmissiveRadiance+=_reflCol*_fres*uReflStrength*mix(uReflDry,1.0,uReflWet);',
      '}'
    ].join('\n'));
  };
  mat.customProgramCacheKey=function(){return 'planarReflV1';};
}
var _reflFrame=0;
function reflResizeCheck(force){
  if(Q_TIER&&!Q_TIER.refl)return;
  var dbw=renderer.domElement.width||640, dbh=renderer.domElement.height||360;
  var sc=Q_TIER?Q_TIER.refl:0.18;
  var w=Math.max(256,Math.min(1024,Math.round(dbw*sc)));
  var h=Math.max(144,Math.round(w*dbh/Math.max(1,dbw)));
  if(force||Math.abs(w-reflectRT.width)>16||Math.abs(h-reflectRT.height)>16)reflectRT.setSize(w,h);
}
function updateReflection(){
  if(!seaMesh)return;
  if(Q_TIER&&!Q_TIER.refl){
    REFL_U.uReflWet.value=0;
    REFL_U.tReflect.value=_reflDummyTex;
    return;
  }
  REFL_U.uReflWet.value=G.wxIntensity||0;
  if((_reflFrame++%120)===0)reflResizeCheck(false);
  if(Q_TIER&&Q_TIER.reflEvery>1&&(_reflFrame%Q_TIER.reflEvery)!==0)return; /* low tiers refresh reflections at a reduced rate; the stale target keeps sampling */
  REFL_U.tReflect.value=reflectRT.texture;
  camera.updateMatrixWorld();
  _rp.set(0,0,0);
  _cp.setFromMatrixPosition(camera.matrixWorld);
  _view.subVectors(_rp,_cp);
  if(_view.dot(REFL_NORMAL)>0)return; /* camera below the mirror plane */
  _view.reflect(REFL_NORMAL).negate(); _view.add(_rp);
  _rotM.extractRotation(camera.matrixWorld);
  _look.set(0,0,-1).applyMatrix4(_rotM).add(_cp);
  _tgt.subVectors(_rp,_look);
  _tgt.reflect(REFL_NORMAL).negate(); _tgt.add(_rp);
  reflCam.position.copy(_view);
  reflCam.up.set(0,1,0).applyMatrix4(_rotM);
  reflCam.up.reflect(REFL_NORMAL);
  reflCam.lookAt(_tgt);
  reflCam.updateMatrixWorld();
  reflCam.projectionMatrix.copy(camera.projectionMatrix);
  reflTexMatrix.set(0.5,0,0,0.5, 0,0.5,0,0.5, 0,0,0.5,0.5, 0,0,0,1);
  reflTexMatrix.multiply(reflCam.projectionMatrix);
  reflTexMatrix.multiply(reflCam.matrixWorldInverse);
  /* oblique near-plane clip exactly on y=0 so below-plane geometry never leaks in */
  _reflPlane.setFromNormalAndCoplanarPoint(REFL_NORMAL,_rp);
  _reflPlane.applyMatrix4(reflCam.matrixWorldInverse);
  _reflClip.set(_reflPlane.normal.x,_reflPlane.normal.y,_reflPlane.normal.z,_reflPlane.constant);
  var pm=reflCam.projectionMatrix;
  _reflQ.x=(Math.sign(_reflClip.x)+pm.elements[8])/pm.elements[0];
  _reflQ.y=(Math.sign(_reflClip.y)+pm.elements[9])/pm.elements[5];
  _reflQ.z=-1.0;
  _reflQ.w=(1.0+pm.elements[10])/pm.elements[14];
  _reflClip.multiplyScalar(2.0/_reflClip.dot(_reflQ));
  pm.elements[2]=_reflClip.x; pm.elements[6]=_reflClip.y; pm.elements[10]=_reflClip.z; pm.elements[14]=_reflClip.w;
  seaMesh.visible=false; if(riverMesh)riverMesh.visible=false;
  renderer.shadowMap.autoUpdate=false; /* reuse last frame's shadow maps for the mirror pass */
  var prevTM=renderer.toneMapping; renderer.toneMapping=THREE.NoToneMapping; /* reflection target is linear HDR, sampled pre-tonemap in the main pass */
  REFL_U.tReflect.value=_reflDummyTex;
  renderer.setRenderTarget(reflectRT);
  _reflPasses++; renderer.render(scene,reflCam);
  renderer.setRenderTarget(null);
  REFL_U.tReflect.value=reflectRT.texture;
  renderer.toneMapping=prevTM;
  renderer.shadowMap.autoUpdate=true;
  seaMesh.visible=true; if(riverMesh)riverMesh.visible=true;
}
/* ---- emissive bloom: HDR scene -> bright pass -> multi-level blur -> ACES composite ----
   The scene renders into a half-float target in linear space (renderer tonemapping
   suspended for that pass); bright emissive energy is downsampled into 4 levels,
   separable-blurred per level, and added back in the composite, which applies the
   same ACES + sRGB output transform as the direct path. Low quality = direct render. */
var bloomType=THREE.UnsignedByteType;
try{ if(renderer.extensions.get('EXT_color_buffer_half_float'))bloomType=THREE.HalfFloatType; }catch(e){}
function bloomRT(w,h,sceneDepth){
  return new THREE.WebGLRenderTarget(Math.max(2,w),Math.max(2,h),{type:bloomType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping,depthBuffer:!!sceneDepth});
}
var bloomSceneRT=(renderer.capabilities.isWebGL2&&typeof THREE.WebGLMultisampleRenderTarget==='function')?new THREE.WebGLMultisampleRenderTarget(640,360,{type:bloomType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping,depthBuffer:true}):bloomRT(640,360,true); /* MSAA resolve, like the canvas had */
var bloomLevels=[], bloomTmp=[];
for(var bq=0;bq<4;bq++){ bloomLevels.push(bloomRT(16,16,false)); bloomTmp.push(bloomRT(16,16,false)); }
var BLOOM_VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
var bloomBrightMat=new THREE.ShaderMaterial({uniforms:{tSrc:{value:null},uThreshold:{value:1.0}},vertexShader:BLOOM_VERT,depthTest:false,depthWrite:false,
  fragmentShader:['varying vec2 vUv;','uniform sampler2D tSrc;','uniform float uThreshold;',
  'void main(){ vec3 c=texture2D(tSrc,vUv).rgb; float l=max(dot(c,vec3(0.2126,0.7152,0.0722)),max(c.r,max(c.g,c.b))*0.55); float t=smoothstep(uThreshold,uThreshold+0.4,l); gl_FragColor=vec4(c*t,1.0); }'].join('\n')});
var bloomBlurMat=new THREE.ShaderMaterial({uniforms:{tSrc:{value:null},uTexel:{value:new THREE.Vector2(1,1)},uDir:{value:new THREE.Vector2(1,0)},uRadius:{value:1}},vertexShader:BLOOM_VERT,depthTest:false,depthWrite:false,
  fragmentShader:['varying vec2 vUv;','uniform sampler2D tSrc;','uniform vec2 uTexel;','uniform vec2 uDir;','uniform float uRadius;',
  'void main(){ vec2 o=uDir*uTexel*uRadius; vec3 c=texture2D(tSrc,vUv).rgb*0.227027;',
  ' c+=texture2D(tSrc,vUv+o).rgb*0.1945946; c+=texture2D(tSrc,vUv-o).rgb*0.1945946;',
  ' c+=texture2D(tSrc,vUv+o*2.0).rgb*0.1216216; c+=texture2D(tSrc,vUv-o*2.0).rgb*0.1216216;',
  ' c+=texture2D(tSrc,vUv+o*3.0).rgb*0.0540541; c+=texture2D(tSrc,vUv-o*3.0).rgb*0.0540541;',
  ' c+=texture2D(tSrc,vUv+o*4.0).rgb*0.016216; c+=texture2D(tSrc,vUv-o*4.0).rgb*0.016216;',
  ' gl_FragColor=vec4(c,1.0); }'].join('\n')});
/* ---- color grading: dual 32^3 film LUTs (day / night) sampled in the bloom composite,
   blended by time of day; weather desaturation, vignette and grain sit alongside.
   The LUTs bake temperature, S-curve contrast, saturation and split toning. ---- */
function makeGradeLUT(night){
  function cl01(x){ return x<0?0:(x>1?1:x); }
  var N=32, data=new Uint8Array(N*N*N*4);
  var gain=night?[0.94,0.99,1.10]:[1.03,1.00,0.96];
  var expo=night?[1.04,1.02,0.98]:[0.98,1.00,1.03];
  var scurve=night?0.30:0.18, sat=night?0.97:1.07;
  var sMul=night?[0.92,0.99,1.12]:[0.95,1.01,1.07];
  var hMul=night?[1.05,1.00,0.94]:[1.07,1.00,0.92];
  var lift=night?[0.004,0.010,0.030]:[0.000,0.008,0.018];
  for(var b=0;b<N;b++)for(var g=0;g<N;g++)for(var r=0;r<N;r++){
    var cc=[r/(N-1),g/(N-1),b/(N-1)];
    for(var i=0;i<3;i++){ cc[i]=cl01(Math.pow(cc[i],expo[i])*gain[i]); cc[i]+=(cc[i]*cc[i]*(3-2*cc[i])-cc[i])*scurve; }
    var lum=cl01(cc[0]*0.2126+cc[1]*0.7152+cc[2]*0.0722);
    for(var j=0;j<3;j++){ cc[j]=lum+(cc[j]-lum)*sat; cc[j]*=sMul[j]+(hMul[j]-sMul[j])*lum; cc[j]=cl01(cc[j]+lift[j]*(1-lum)*(1-lum)); }
    var idx=(g*N*N+b*N+r)*4;
    data[idx]=Math.round(cc[0]*255); data[idx+1]=Math.round(cc[1]*255); data[idx+2]=Math.round(cc[2]*255); data[idx+3]=255;
  }
  var tex=new THREE.DataTexture(data,N*N,N,THREE.RGBAFormat,THREE.UnsignedByteType);
  tex.minFilter=THREE.LinearFilter; tex.magFilter=THREE.LinearFilter; tex.generateMipmaps=false; tex.needsUpdate=true;
  return tex;
}
var gradeTexDay=makeGradeLUT(false), gradeTexNight=makeGradeLUT(true);
var bloomCompositeMat=new THREE.ShaderMaterial({uniforms:{tScene:{value:null},tB0:{value:null},tB1:{value:null},tB2:{value:null},tB3:{value:null},tGradeDay:{value:gradeTexDay},tGradeNight:{value:gradeTexNight},uWeights:{value:new THREE.Vector4(0.25,0.35,0.65,1.0)},uStrength:{value:0.55},uExposure:{value:1.12},uGradeNight:{value:0},uGradeSat:{value:1},uVig:{value:0.22},uGrain:{value:0.012},uGradeTime:{value:0},uGradeStrength:{value:1}},vertexShader:BLOOM_VERT,depthTest:false,depthWrite:false,
  fragmentShader:['varying vec2 vUv;','uniform sampler2D tScene;','uniform sampler2D tB0;','uniform sampler2D tB1;','uniform sampler2D tB2;','uniform sampler2D tB3;','uniform sampler2D tGradeDay;','uniform sampler2D tGradeNight;',
  'uniform vec4 uWeights;','uniform float uStrength;','uniform float uExposure;','uniform float uGradeNight;','uniform float uGradeSat;','uniform float uVig;','uniform float uGrain;','uniform float uGradeTime;','uniform float uGradeStrength;',
  'vec3 bloomACES(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }',
  'vec3 bloomSRGB(vec3 c){ return mix(1.055*pow(c,vec3(1.0/2.4))-0.055, c*12.92, step(c,vec3(0.0031308))); }',
  'vec3 gradeLUT(sampler2D t, vec3 c){ c=clamp(c,0.0,1.0); float b=c.b*31.0; float b0=floor(b); float f=b-b0; float b1=min(b0+1.0,31.0);',
  ' vec2 uvA=vec2((b0*32.0+c.r*31.0+0.5)/1024.0,(c.g*31.0+0.5)/32.0); vec2 uvB=vec2((b1*32.0+c.r*31.0+0.5)/1024.0,(c.g*31.0+0.5)/32.0);',
  ' return mix(texture2D(t,uvA).rgb,texture2D(t,uvB).rgb,f); }',
  'float gradeHash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }',
  'void main(){ vec3 c=texture2D(tScene,vUv).rgb;',
  ' vec3 b=texture2D(tB0,vUv).rgb*uWeights.x+texture2D(tB1,vUv).rgb*uWeights.y+texture2D(tB2,vUv).rgb*uWeights.z+texture2D(tB3,vUv).rgb*uWeights.w;',
  ' c+=b*uStrength; c=bloomACES(c*uExposure); c=bloomSRGB(c);',
  ' vec3 graded=mix(gradeLUT(tGradeDay,c),gradeLUT(tGradeNight,c),uGradeNight);',
  ' float lum=dot(graded,vec3(0.2126,0.7152,0.0722)); graded=mix(vec3(lum),graded,uGradeSat);',
  ' float vd=length((vUv-0.5)*vec2(1.6,1.0)); graded*=1.0-uVig*smoothstep(0.55,0.95,vd);',
  ' vec2 gp=vUv*vec2(1280.0,720.0)+fract(uGradeTime*0.6173)*371.0; graded+=(gradeHash(gp)-0.5)*uGrain;',
  ' c=mix(c,clamp(graded,0.0,1.0),uGradeStrength); gl_FragColor=vec4(c,1.0); }'].join('\n')});
var bloomQuadScene=new THREE.Scene();
var bloomQuad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),bloomBrightMat);
bloomQuad.frustumCulled=false; bloomQuadScene.add(bloomQuad);
var bloomQuadCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
function bloomResize(){
  var w=renderer.domElement.width||2, h=renderer.domElement.height||2;
  if(bloomSceneRT.width!==w||bloomSceneRT.height!==h)bloomSceneRT.setSize(w,h);
  for(var i=0;i<4;i++){
    var lw=Math.max(8,Math.floor(w/Math.pow(2,i+1))), lh=Math.max(8,Math.floor(h/Math.pow(2,i+1)));
    if(bloomLevels[i].width!==lw||bloomLevels[i].height!==lh){ bloomLevels[i].setSize(lw,lh); bloomTmp[i].setSize(lw,lh); }
  }
}
function renderFrame(){
  if(G._ctxLost)return;
  updateReflection(); /* mirrored pass first: feeds sea/river/wet-road planar reflections */
  if(!Q_TIER.bloom){ renderer.setRenderTarget(null); renderer.render(scene,camera); return; }
  bloomResize();
  var prevTM=renderer.toneMapping;
  renderer.toneMapping=THREE.NoToneMapping; /* HDR linear into the target; composite tonemaps once */
  renderer.setRenderTarget(bloomSceneRT);
  renderer.render(scene,camera);
  renderer.toneMapping=prevTM;
  var nLev=Q_TIER.bloom;
  bloomBrightMat.uniforms.tSrc.value=bloomSceneRT.texture;
  bloomQuad.material=bloomBrightMat;
  for(var i=0;i<nLev;i++){
    var L=bloomLevels[i], T=bloomTmp[i];
    renderer.setRenderTarget(L); renderer.render(bloomQuadScene,bloomQuadCam);
    bloomBlurMat.uniforms.uTexel.value.set(1/L.width,1/L.height);
    bloomBlurMat.uniforms.uRadius.value=1.0+i*0.35;
    bloomQuad.material=bloomBlurMat;
    bloomBlurMat.uniforms.tSrc.value=L.texture; bloomBlurMat.uniforms.uDir.value.set(1,0);
    renderer.setRenderTarget(T); renderer.render(bloomQuadScene,bloomQuadCam);
    bloomBlurMat.uniforms.tSrc.value=T.texture; bloomBlurMat.uniforms.uDir.value.set(0,1);
    renderer.setRenderTarget(L); renderer.render(bloomQuadScene,bloomQuadCam);
    bloomQuad.material=bloomBrightMat;
  }
  var cm=bloomCompositeMat;
  cm.uniforms.tScene.value=bloomSceneRT.texture;
  cm.uniforms.tB0.value=bloomLevels[0].texture;
  cm.uniforms.tB1.value=bloomLevels[1].texture;
  cm.uniforms.tB2.value=bloomLevels[2].texture;
  cm.uniforms.tB3.value=bloomLevels[3].texture;
  if(Q_TIER.bloom===3){ cm.uniforms.uWeights.value.set(0.3,0.5,0.9,0); }
  else{ cm.uniforms.uWeights.value.set(0.25,0.35,0.65,1.0); }
  cm.uniforms.uStrength.value=Q_TIER.bloomStrength;
  cm.uniforms.uExposure.value=renderer.toneMappingExposure;
  bloomQuad.material=cm;
  renderer.setRenderTarget(null);
  renderer.render(bloomQuadScene,bloomQuadCam);
}
function bloomBGFwd(v){ var x=v*renderer.toneMappingExposure; x=(x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14); if(x<0)x=0; if(x>1)x=1; return x<=0.0031308?x*12.92:1.055*Math.pow(x,1/2.4)-0.055; }
function bloomBGInvChan(t){
  if(t<=0)return 0;
  if(t>=0.9999)return 4;
  var ex=renderer.toneMappingExposure||1;
  var y=t<=0.04045?t/12.92:Math.pow((t+0.055)/1.055,2.4);
  var a=2.51-2.43*y, b=0.03-0.59*y, c=-0.14*y;
  if(Math.abs(a)<1e-6)return clamp((-c/b)/ex,0,4);
  var disc=Math.max(0,b*b-4*a*c);
  return clamp(((-b+Math.sqrt(disc))/(2*a))/ex,0,4);
}
function bloomBGInv(col){ /* undo composite ACES+sRGB for the clear colour so the sky displays as authored (direct path bypassed tonemapping for clear) */
  if(!Q_TIER||!Q_TIER.bloom)return col;
  col.r=bloomBGInvChan(col.r); col.g=bloomBGInvChan(col.g); col.b=bloomBGInvChan(col.b);
  return col;
}



var hemi=new THREE.HemisphereLight(0xbfe3ff,0x6a7a52,0.75);scene.add(hemi);
var amb=new THREE.AmbientLight(0xffffff,0.18);scene.add(amb);
var sun=new THREE.DirectionalLight(0xfff2d8,1.15);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-132;sun.shadow.camera.right=132;sun.shadow.camera.top=132;sun.shadow.camera.bottom=-132;
sun.shadow.camera.near=10;sun.shadow.camera.far=520;sun.shadow.bias=-0.0006;
scene.add(sun);scene.add(sun.target);
var moonLight=new THREE.DirectionalLight(0x8fb4ff,0);scene.add(moonLight);scene.add(moonLight.target);

/* soft round sprite texture */
function radialTex(inner,outer){
  var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d');
  var g=x.createRadialGradient(64,64,2,64,64,62);g.addColorStop(0,inner);g.addColorStop(1,outer);
  x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);
}
var GLOW_TEX=radialTex('rgba(255,255,255,1)','rgba(255,255,255,0)');
var SOFT_TEX=radialTex('rgba(255,255,255,0.9)','rgba(255,255,255,0)');
/* ---- volumetric light: lamp cones + headlight beams + sun/moon halos ----
   Fake-volume cone shader: fresnel-soft silhouette falloff x vertical
   gradient (apex brightest), additive blending. Lamp cones are a single
   InstancedMesh; beams are per-vehicle meshes sharing geometry/material
   (the disposal sweep only touches materials with .map, so they are safe). */
function volConeMat(color,flicker){
  return new THREE.ShaderMaterial({
    uniforms:{uColor:{value:new THREE.Color(color)},uIntensity:{value:0},uTime:{value:0},uFlicker:{value:flicker}},
    vertexShader:[
      'varying vec3 vN;','varying vec3 vV;','varying float vY;','varying vec3 vWp;',
      'void main(){',
      ' vY=position.y+0.5;',
      ' vec4 wp;',
      '#ifdef USE_INSTANCING',
      ' wp=modelMatrix*instanceMatrix*vec4(position,1.0);',
      ' vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);',
      '#else',
      ' wp=modelMatrix*vec4(position,1.0);',
      ' vN=normalize(mat3(modelMatrix)*normal);',
      '#endif',
      ' vWp=wp.xyz;',
      ' vec4 mv=viewMatrix*wp;',
      ' vV=-mv.xyz;',
      ' gl_Position=projectionMatrix*mv;',
      '}'].join('\n'),
    fragmentShader:[
      'uniform vec3 uColor;','uniform float uIntensity;','uniform float uTime;','uniform float uFlicker;',
      'varying vec3 vN;','varying vec3 vV;','varying float vY;','varying vec3 vWp;',
      'void main(){',
      ' vec3 N=normalize(vN); vec3 V=normalize(vV);',
      ' float fres=pow(abs(dot(N,V)),1.6);',
      ' float vert=pow(clamp(vY,0.0,1.0),1.7);',
      ' float ph=fract(sin(dot(vWp.xz,vec2(12.9898,78.233)))*43758.5453)*6.28318;',
      ' float fl=1.0-uFlicker*(0.10+0.08*sin(ph+uTime*9.0+sin(uTime*0.7+ph)*2.0));',
      ' float a=fres*vert*uIntensity*fl;',
      ' gl_FragColor=vec4(uColor,a);',
      '}'].join('\n'),
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
}
var lampVolMat=volConeMat(0xffc478,1.0);
var beamVolMat=volConeMat(0xcfe4ff,0.0);
var BEAM_GEO=new THREE.ConeGeometry(1.7,7,18,1,true);
var lampConeIM=null;
var sunHaloMat=new THREE.SpriteMaterial({map:GLOW_TEX,color:0xffe9b0,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
var sunHalo=new THREE.Sprite(sunHaloMat); sunHalo.scale.set(170,170,1); scene.add(sunHalo);
var moonHaloMat=new THREE.SpriteMaterial({map:GLOW_TEX,color:0xaac4ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
var moonHalo=new THREE.Sprite(moonHaloMat); moonHalo.scale.set(64,64,1); scene.add(moonHalo);


/* sky objects */
var sunBall=new THREE.Mesh(new THREE.SphereGeometry(9,16,12),new THREE.MeshBasicMaterial({color:0xffdf8a,fog:false}));
var moonBall=new THREE.Mesh(new THREE.SphereGeometry(6,16,12),new THREE.MeshBasicMaterial({color:0xe8eefa,fog:false}));
scene.add(sunBall);scene.add(moonBall);
var starGeo=new THREE.BufferGeometry();var starPos=[];
for(var si=0;si<700;si++){var th=rnd(0,Math.PI*2),ph=Math.acos(rnd(0.05,1));starPos.push(430*Math.sin(ph)*Math.cos(th),430*Math.cos(ph),430*Math.sin(ph)*Math.sin(th));}
starGeo.setAttribute('position',new THREE.Float32BufferAttribute(starPos,3));
var starMat=new THREE.PointsMaterial({color:0xffffff,size:1.7,sizeAttenuation:false,transparent:true,opacity:0,fog:false});
var stars=new THREE.Points(starGeo,starMat);scene.add(stars); stars.layers.set(1);
var cloudGroups=[];var cloudMat=new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:0.82});
var CLOUD_GEO=new THREE.SphereGeometry(0.5,9,7);
for(var ci=0;ci<11;ci++){
  var cg=new THREE.Group();var ncl=ri(3,5);
  var cloudIM=new THREE.InstancedMesh(CLOUD_GEO,cloudMat,ncl+1);
  var cm4=new THREE.Matrix4(),cq4=new THREE.Quaternion(),cv4=new THREE.Vector3(),cs4=new THREE.Vector3();
  for(var cj=0;cj<ncl+1;cj++){
    var crad=rnd(5,9.5);
    cv4.set(cj*rnd(4,6)-9,rnd(-1,1.2),rnd(-3,3));cs4.set(crad*2,crad*1.1,crad*2);
    cm4.compose(cv4,cq4,cs4);cloudIM.setMatrixAt(cj,cm4);
  }
  cloudIM.instanceMatrix.needsUpdate=true;cloudIM.frustumCulled=false;cloudIM.layers.set(1);cg.add(cloudIM);
  cg.position.set(rnd(-260,260),rnd(65,95),rnd(-260,260));scene.add(cg);cloudGroups.push(cg);
}

/* ---- canvas textures ---- */
function ctex(w,h,draw,repeat){
  var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  var t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;
  if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;}
  t.anisotropy=2;return t;
}
var asphaltTex=null, paveTex=null, grassTex=null; /* populated with PBR textures in 08-photos.js */

function textTexture(text,bg,fg,w,h,fontPx,sub){
  return ctex(w||512,h||96,function(x,W,H){
    x.fillStyle=bg;x.fillRect(0,0,W,H);
    x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';
    var fs=fontPx||52;
    x.font='800 '+fs+'px Arial, Helvetica, sans-serif';
    while(x.measureText(text).width>W*0.9&&fs>10){fs-=3;x.font='800 '+fs+'px Arial, Helvetica, sans-serif';}
    x.fillText(text,W/2,sub?H*0.38:H/2);
    if(sub){
      var fs2=fontPx?fontPx*0.42:24;
      x.font='600 '+fs2+'px Arial';
      while(x.measureText(sub).width>W*0.9&&fs2>8){fs2-=2;x.font='600 '+fs2+'px Arial';}
      x.fillText(sub,W/2,H*0.74);
    }
  });
}

/* building facade textures with matching night-emissive windows */
var buildingMats=[];
var FACADE_STYLES=[
  {base:'#ddd8ce',dark:'#c0b9aa',trim:'#262b31',win:'#5d7688',shop:false},
  {base:'#96503c',dark:'#7d4030',trim:'#2c211c',win:'#71879a',shop:false},
  {base:'#46525f',dark:'#39434e',trim:'#141a20',win:'#8fb0c6',shop:false},
  {base:'#c9ced2',dark:'#aab1b7',trim:'#22262b',win:'#6d879c',shop:false},
  {base:'#ece7db',dark:'#cfc9b8',trim:'#23272c',win:'#54707f',shop:true},
  {base:'#33465c',dark:'#28384a',trim:'#10161d',win:'#a3c2d6',shop:true},
  {base:'#a35a44',dark:'#8a4a38',trim:'#33241f',win:'#6b8296',shop:true},
  {base:'#ded3bd',dark:'#c0b298',trim:'#4a4234',win:'#76909f',shop:true},
  {base:'#7d8a76',dark:'#66715f',trim:'#232a20',win:'#7e99a8',shop:false},
  {base:'#f0f1ec',dark:'#d3d8d2',trim:'#23272c',win:'#4d6a7d',shop:false}
];
function makeFacade(style,seed){
  var rng=mulberry(seed);
  var W=256,H=256,cols=5,rows=4,wins=[];
  for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){
    wins.push({x:18+c*(W-36)/cols+8,y:16+r*(H-40)/rows,w:(W-36)/cols-16,h:(H-40)/rows-18,lit:rng()<0.45});
  }
  var map=ctex(W,H,function(x){
    x.fillStyle=style.base;x.fillRect(0,0,W,H);
    for(var i=0;i<700;i++){x.fillStyle='rgba(0,0,0,'+(rng()*0.07)+')';x.fillRect(rng()*W,rng()*H,3,3);}
    for(var b=0;b<4;b++){x.fillStyle=style.dark;x.fillRect(0,b*(H/4),W,3);}
    wins.forEach(function(wn){
      x.fillStyle=style.trim;x.fillRect(wn.x-2,wn.y-2,wn.w+4,wn.h+4);
      var gr=x.createLinearGradient(wn.x,wn.y,wn.x,wn.y+wn.h);
      gr.addColorStop(0,'#aebfd0');gr.addColorStop(0.45,style.win);gr.addColorStop(1,'#33424f');
      x.fillStyle=gr;x.fillRect(wn.x,wn.y,wn.w,wn.h);
      x.fillStyle='rgba(255,255,255,0.45)';x.fillRect(wn.x+2,wn.y+2,Math.max(3,wn.w*0.26),wn.h*0.5);
      x.fillStyle=style.dark;x.fillRect(wn.x+wn.w/2-1,wn.y,2,wn.h);
    });
  });
  var emis=ctex(W,H,function(x){
    x.fillStyle='#000';x.fillRect(0,0,W,H);
    wins.forEach(function(wn){if(wn.lit){x.fillStyle=rng()<0.8?'#ffb45e':'#cfe6ff';x.fillRect(wn.x,wn.y,wn.w,wn.h);}});
  });
  var m=new THREE.MeshLambertMaterial({map:map,emissive:0xffc98a,emissiveMap:emis,emissiveIntensity:0});
  buildingMats.push(m);return m;
}
var facadeMats=FACADE_STYLES.map(function(s,i){return makeFacade(s,1000+i*77);});
var stoneMat=new THREE.MeshLambertMaterial({map:facadeMats[7].map,color:0xcfc4ae});
var roofMats=[0x3a3d40,0x54423a,0x2f3336,0x6b5a4c].map(function(c){return new THREE.MeshLambertMaterial({color:c});});
var plainMats={};
var SHARED_MATS=new Set(); /* cached/shared materials: safe to instance dynamically */
function pmat(color){if(!plainMats[color]){plainMats[color]=new THREE.MeshLambertMaterial({color:color});SHARED_MATS.add(plainMats[color]);}return plainMats[color];}
var paintMats={};
function paintMat(color){if(!paintMats[color]){paintMats[color]=new THREE.MeshPhongMaterial({color:color,shininess:70,specular:0x555555});SHARED_MATS.add(paintMats[color]);}return paintMats[color];}

/* shared geometries */
var GEO={
  box:new THREE.BoxGeometry(1,1,1),
  cyl:new THREE.CylinderGeometry(0.5,0.5,1,10),
  sph:new THREE.SphereGeometry(0.5,10,8),
  cone:new THREE.ConeGeometry(0.5,1,8),
  wheel:new THREE.CylinderGeometry(0.34,0.34,0.24,12),
  trunk:new THREE.CylinderGeometry(0.16,0.26,2.0,7),
  canopy:new THREE.IcosahedronGeometry(1.5,1),
  plane:new THREE.PlaneGeometry(1,1)
};
GEO.wheel.rotateX(Math.PI/2);
function boxMesh(w,h,d,mat,x,y,z,parent){
  var m=new THREE.Mesh(GEO.box,mat);m.scale.set(w,h,d);m.position.set(x||0,y||0,z||0);
  if(parent)parent.add(m);return m;
}
function planeMesh(w,h,mat,x,y,z,parent,rx){
  var m=new THREE.Mesh(GEO.plane,mat);m.scale.set(w,h,1);m.position.set(x||0,y||0,z||0);
  if(rx!==undefined)m.rotation.x=rx;if(parent)parent.add(m);return m;
}

/* ---- procedural instancing: static repeats collected here, flushed as InstancedMeshes in initGame ---- */
var INST_BUCKETS={},INST_ORDER=[],INST_FLUSHED=false;
function instBucket(geo,mat,cast,recv){
  var k=geo.uuid+'|'+mat.uuid,b=INST_BUCKETS[k];
  if(!b){b={geo:geo,mat:mat,mats:[],cast:!!cast,recv:!!recv};INST_BUCKETS[k]=b;INST_ORDER.push(b);}
  else{if(cast)b.cast=true;if(recv)b.recv=true;}
  return b;
}
function instAdd(geo,mat,m4,cast,recv){instBucket(geo,mat,cast,recv).mats.push(m4);}
function baseMatrix(x,z,rotY,y){
  var m=new THREE.Matrix4();m.makeRotationY(rotY||0);m.setPosition(x,y||0,z);return m;
}
function localMatrix(base,x,y,z,rx,ry,rz,sx,sy,sz){
  var m=new THREE.Matrix4();
  m.compose(new THREE.Vector3(x||0,y||0,z||0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),
    new THREE.Vector3(sx,sy,sz));
  if(base)m.premultiply(base);
  return m;
}
function instLocal(geo,mat,base,x,y,z,rx,ry,rz,sx,sy,sz,cast,recv){
  var m=localMatrix(base,x,y,z,rx,ry,rz,sx,sy,sz);
  instAdd(geo,mat,m,cast,recv);return m;
}
/* split a static instance list into world cells: one InstancedMesh per cell,
   positioned at the cell centre with a bounding sphere covering the cell so
   off-camera cells are frustum-culled (r128 has no per-instance bounds) */
var CELL_SIZE=48;
function makeCellIMs(geo,mat,mats,cast,recv,colors){
  var cells={},order=[];
  for(var i=0;i<mats.length;i++){
    var m=mats[i];
    var k=Math.floor(m.elements[12]/CELL_SIZE)+','+Math.floor(m.elements[14]/CELL_SIZE);
    if(!cells[k]){cells[k]={list:[],cols:[]};order.push(k);}
    cells[k].list.push(m);if(colors)cells[k].cols.push(colors[i]);
  }
  if(!geo.boundingSphere)geo.computeBoundingSphere();
  var geoR=geo.boundingSphere?geo.boundingSphere.radius:1;
  var out=[];
  order.forEach(function(k){
    var c=cells[k];
    /* tight bounding sphere from this cell's actual instances (centroid + farthest reach) */
    var ax=0,ay=0,az=0;
    c.list.forEach(function(m){ax+=m.elements[12];ay+=m.elements[13];az+=m.elements[14];});
    ax/=c.list.length;ay=Math.max(2,Math.min(10,ay/c.list.length));az/=c.list.length;
    var rad=2;
    c.list.forEach(function(m){
      var e=m.elements;
      var ext=geoR*Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]));
      var dd=Math.hypot(e[12]-ax,e[13]-ay,e[14]-az)+ext;
      if(dd>rad)rad=dd;
    });
    var g=geo.clone();g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,ay,0),rad*1.05);
    var im=new THREE.InstancedMesh(g,mat,c.list.length);
    for(var j=0;j<c.list.length;j++){
      var mm=c.list[j].clone();mm.elements[12]-=ax;mm.elements[14]-=az;
      im.setMatrixAt(j,mm);
      if(colors)im.setColorAt(j,c.cols[j]);
    }
    im.instanceMatrix.needsUpdate=true;
    if(colors&&im.instanceColor)im.instanceColor.needsUpdate=true;
    im.castShadow=!!cast;im.receiveShadow=!!recv;
    im.position.set(ax,0,az);
    scene.add(im);out.push(im);
  });
  return out;
}
function flushInstanced(){
  if(INST_FLUSHED)return;INST_FLUSHED=true;
  var nIM=0,nInst=0;
  INST_ORDER.forEach(function(b){
    if(!b.mats.length)return;
    nIM+=makeCellIMs(b.geo,b.mat,b.mats,b.cast,b.recv).length;
    nInst+=b.mats.length;
  });
  window.__instStats={meshes:nIM,instances:nInst};
}

/* ---- dynamic instancing: vehicle & pedestrian parts ----
   Parts are registered at build time when geometry AND material are shared.
   The original meshes stay as invisible transform sources (all animation
   code keeps writing their rotations); each frame their world matrices are
   copied into per-(geometry,material) InstancedMesh buckets. Parts whose
   material swaps at runtime (brake lamps) move buckets automatically. */
var DYN_BUCKETS={},DYN_ORDER=[],DYN_ALL=[],DYN_GEOS=null;
var DYN_ZERO=new THREE.Matrix4().makeScale(0,0,0);
function dynGeos(){
  if(DYN_GEOS)return DYN_GEOS;
  DYN_GEOS=new Set(Object.keys(GEO).map(function(k){return GEO[k].uuid;}));
  if(typeof pedLegGeo!=='undefined')DYN_GEOS.add(pedLegGeo.uuid);
  if(typeof pedArmGeo!=='undefined')DYN_GEOS.add(pedArmGeo.uuid);
  if(typeof pedUmbrellaGeo!=='undefined')DYN_GEOS.add(pedUmbrellaGeo.uuid);
  return DYN_GEOS;
}
function dynMakeIM(b){
  var im=new THREE.InstancedMesh(b.geo,b.mat,b.cap);
  im.castShadow=true;im.frustumCulled=false;im.count=0;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return im;
}
function dynBucket(geo,mat){
  var k=geo.uuid+'|'+mat.uuid,b=DYN_BUCKETS[k];
  if(!b){
    b={geo:geo,mat:mat,parts:[],cap:64,im:null,dirty:true};
    b.im=dynMakeIM(b);scene.add(b.im);
    DYN_BUCKETS[k]=b;DYN_ORDER.push(b);
  }
  return b;
}
function dynGrow(b){
  var parts=b.parts;
  b.cap*=2;b.im=dynMakeIM(b);
  for(var i=0;i<parts.length;i++){
    var pr=parts[i];
    b.im.setMatrixAt(i,(pr._lastVis&&pr._m)?pr._m:DYN_ZERO);
  }
  b.im.count=parts.length;b.im.instanceMatrix.needsUpdate=true;
  b.dirty=true;
  /* scene swap handled by caller via old ref below */
  return b.im;
}
function dynAssign(rec){
  var o=rec.obj,g=o.geometry,m=o.material;
  if(!g||!m)return;
  var k=g.uuid+'|'+m.uuid;
  if(rec.bucket&&rec.key===k)return;
  if(rec.bucket){
    var ob=rec.bucket,last=ob.parts.pop();
    if(rec.slot<ob.parts.length){last.slot=rec.slot;last._dirty=true;ob.parts[rec.slot]=last;}
    ob.dirty=true;
    rec.bucket=null;rec.slot=-1;
  }
  var b=dynBucket(g,m),grew=null;
  if(b.parts.length>=b.cap){
    var oldIM=b.im;grew=dynGrow(b);scene.remove(oldIM);if(oldIM)oldIM.dispose();scene.add(grew);
  }
  rec.slot=b.parts.length;rec._dirty=true;b.dirty=true;b.parts.push(rec);rec.bucket=b;rec.key=k;
}
function dynRegister(mesh){
  var rec={obj:mesh,bucket:null,slot:-1,key:null,_m:new THREE.Matrix4(),_lastVis:null,_dirty:true};
  dynAssign(rec);
  DYN_ALL.push(rec);
  mesh.visible=false; /* the InstancedMesh draws it now */
  return rec;
}
function dynUnregister(rec){
  if(rec.bucket){
    var ob=rec.bucket,last=ob.parts.pop();
    if(rec.slot<ob.parts.length){last.slot=rec.slot;last._dirty=true;ob.parts[rec.slot]=last;}
    ob.dirty=true;
    rec.bucket=null;rec.slot=-1;
  }
  var i=DYN_ALL.indexOf(rec);
  if(i>=0){DYN_ALL[i]=DYN_ALL[DYN_ALL.length-1];DYN_ALL.pop();}
}
function dynRegisterGroup(group){
  var recs=[];
  group.traverse(function(o){
    if(o.isMesh&&o.material&&SHARED_MATS.has(o.material)&&dynGeos().has(o.geometry.uuid))recs.push(dynRegister(o));
  });
  return recs;
}
function dynMatEq(a,b){
  var ae=a.elements,be=b.elements;
  for(var i=0;i<16;i++)if(ae[i]!==be[i])return false;
  return true;
}
function syncDynamicInstances(){
  if(!DYN_ALL.length)return;
  for(var i=0;i<vehicles.length;i++){var vg=vehicles[i].group;if(vg&&vg.visible)vg.updateMatrixWorld(true);}
  for(var j=0;j<PEDS.length;j++){var pg=PEDS[j].group;if(pg&&pg.visible)pg.updateMatrixWorld(true);}
  if(typeof PLAYER_GROUP!=='undefined'&&PLAYER_GROUP&&PLAYER_GROUP.visible)PLAYER_GROUP.updateMatrixWorld(true);
  for(var d=0;d<DYN_ALL.length;d++){
    var rec=DYN_ALL[d];dynAssign(rec);
    var b=rec.bucket;if(!b)continue;
    var o=rec.obj,vis=true,p=o.parent;
    while(p){if(!p.visible){vis=false;break;}p=p.parent;}
    if(vis){
      if(rec._dirty||rec._lastVis!==true||!dynMatEq(rec._m,o.matrixWorld)){
        rec._m.copy(o.matrixWorld);
        rec._lastVis=true;rec._dirty=false;
        b.im.setMatrixAt(rec.slot,rec._m);
        b.dirty=true;
      }
    }else if(rec._dirty||rec._lastVis!==false){
      rec._lastVis=false;rec._dirty=false;
      b.im.setMatrixAt(rec.slot,DYN_ZERO);
      b.dirty=true;
    }
  }
  for(var bi=0;bi<DYN_ORDER.length;bi++){
    var bk=DYN_ORDER[bi],cnt=bk.parts.length;
    if(bk.im.count!==cnt){bk.im.count=cnt;bk.dirty=true;}
    if(bk.dirty){bk.im.instanceMatrix.needsUpdate=true;bk.dirty=false;}
  }
}

/* ============ AUDIO (all procedural) ============ */
var AU={ctx:null,master:null,rainGain:null,cityGain:null,noiseBuf:null,engine:null,birdT:3};
function audioInit(){
  if(AU.ctx)return;
  var C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  var ctx=new C();AU.ctx=ctx;
  AU.master=ctx.createGain();AU.master.gain.value=G.soundOn?(G.volume!==undefined?G.volume:0.55):0;AU.master.connect(ctx.destination);
  var len=ctx.sampleRate*2,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
  for(var i=0;i<len;i++)d[i]=Math.random()*2-1;
  AU.noiseBuf=buf;
  function loopNoise(filterType,freq,gainVal){
    var src=ctx.createBufferSource();src.buffer=buf;src.loop=true;
    var f=ctx.createBiquadFilter();f.type=filterType;f.frequency.value=freq;
    var g=ctx.createGain();g.gain.value=gainVal;
    src.connect(f);f.connect(g);g.connect(AU.master);src.start();return g;
  }
  AU.cityGain=loopNoise('lowpass',420,0.045);            // distant city hum
  AU.rainGain=loopNoise('lowpass',1800,0);               // rain
  AU.rainGain.gain.value=0;
}
function audioResume(){
  if(AU.ctx&&AU.ctx.state==='suspended'){try{AU.ctx.resume();}catch(e){}}
}
function auGain(){return G.soundOn?1:0;}
function tone(freq,dur,type,vol,slideTo,when){
  if(!AU.ctx)return;var ctx=AU.ctx,t=ctx.currentTime+(when||0);
  var o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(freq,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(slideTo,1),t+dur);
  var peak=Math.max(0.0001,vol*auGain());
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(peak,t+0.015);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g);g.connect(AU.master);o.start(t);o.stop(t+dur+0.05);
}
function noiseBurst(dur,freq,vol,type){
  if(!AU.ctx)return;var ctx=AU.ctx,t=ctx.currentTime;
  var src=ctx.createBufferSource();src.buffer=AU.noiseBuf;src.playbackRate.value=rnd(0.7,1.1);
  var f=ctx.createBiquadFilter();f.type=type||'lowpass';f.frequency.value=freq;
  var g=ctx.createGain();g.gain.setValueAtTime(Math.max(0.0001,vol*auGain()),t);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  src.connect(f);f.connect(g);g.connect(AU.master);src.start(t,rnd(0,1.5));src.stop(t+dur+0.05);
}
function auHorn(dist){
  var v=clamp(1-dist/95,0,1)*0.16;if(v<=0.01||!AU.ctx)return;
  tone(370,0.32,'square',v);tone(440,0.32,'square',v*0.8);
  tone(185,0.32,'sawtooth',v*0.5);
}
function auCash(){tone(1560,0.12,'sine',0.16);tone(2090,0.22,'sine',0.16,null,0.09);}
function auDing(){tone(880,0.3,'sine',0.12);tone(1318,0.4,'sine',0.08,null,0.05);}
function auCrash(speed){
  var v=clamp(speed/14,0.15,1)*0.5;noiseBurst(0.35,700,v);tone(90,0.3,'sine',v*0.8,40);
  noiseBurst(0.12,3000,v*0.4,'highpass');
}
function auStep(run){noiseBurst(0.05,900,run?0.05:0.025);}
function auDoor(){noiseBurst(0.5,3500,0.10,'highpass');tone(660,0.18,'sine',0.07);}
function auBird(){
  var base=rnd(2400,3600),n=2+(Math.random()*3|0);
  for(var i=0;i<n;i++)tone(base*rnd(0.9,1.15),0.09,'sine',0.035,base*rnd(1.2,1.5),i*0.13);
}
function engineStart(){
  if(!AU.ctx||AU.engine)return;var ctx=AU.ctx;
  var o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=55;
  var o2=ctx.createOscillator();o2.type='square';o2.frequency.value=28;
  var f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=420;
  var g=ctx.createGain();g.gain.value=0.0;
  o.connect(f);o2.connect(f);f.connect(g);g.connect(AU.master);o.start();o2.start();
  AU.engine={o:o,o2:o2,f:f,g:g};
}
function engineUpdate(rpm01,on){
  if(!AU.engine||!AU.ctx||AU.ctx.state!=='running')return;var e=AU.engine,t=AU.ctx.currentTime;
  var fr=48+rpm01*150;
  e.o.frequency.setTargetAtTime(fr,t,0.08);e.o2.frequency.setTargetAtTime(fr/2,t,0.08);
  e.f.frequency.setTargetAtTime(350+rpm01*900,t,0.1);
  e.g.gain.setTargetAtTime(on?0.055+rpm01*0.075:0,t,0.12);
}
function sirenFor(veh,kind){
  if(!AU.ctx||veh._siren)return veh._siren;
  var ctx=AU.ctx,o=ctx.createOscillator();o.type='sine';o.frequency.value=800;
  var g=ctx.createGain();g.gain.value=0;
  var f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=900;f.Q.value=0.7;
  o.connect(f);f.connect(g);g.connect(AU.master);o.start();
  veh._siren={o:o,g:g,kind:kind};return veh._siren;
}
function sirenKill(veh){
  if(!veh||!veh._siren)return;
  try{veh._siren.g.gain.value=0;veh._siren.o.stop();}catch(e){}
  veh._siren=null;
}
function sirenUpdate(veh,camPos,time){
  if(!veh._siren||!AU.ctx||AU.ctx.state!=='running')return;var s=veh._siren;
  var d=dist2d(veh.group.position.x,veh.group.position.z,camPos.x,camPos.z);
  var v=clamp(1-d/150,0,1)*0.11*auGain();
  s.g.gain.setTargetAtTime(v,AU.ctx.currentTime,0.1);
  var ph=Math.floor(time*2.6)%2;
  var f=s.kind==='police'?(ph?965:720):(s.kind==='fire'?(ph?880:660):(ph?1020:780));
  s.o.frequency.setTargetAtTime(f,AU.ctx.currentTime,0.03);
}

/* ============ INPUT STATE ============ */
var keys={};
var joy={x:0,y:0,active:false};
var touchFlags={gas:false,brake:false,jump:false,interact:false};
var camDrag={dragging:false,lastX:0,lastY:0,movedAt:0};
function keyDown(k){return !!keys[k];}
var keysJustDown={};
addEventListener('keydown',function(e){
  /* a focused button/input owns Enter and Space (activation) — don't also feed them to the game */
  var t=e.target;
  if(t&&(t.tagName==='BUTTON'||t.tagName==='INPUT'||t.tagName==='SELECT'||t.tagName==='TEXTAREA'||t.isContentEditable)
     &&(e.code==='Enter'||e.code==='Space'))return;
  keys[e.code]=true;
  if(!e.repeat)keysJustDown[e.code]=true; /* latched until consumed: quick taps can't be missed between slow frames */
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].indexOf(e.code)>=0)e.preventDefault();
});
addEventListener('keyup',function(e){keys[e.code]=false;});
/* alt-tabbing mid-press must not leave keys (or the joystick) stuck down */
function clearStuckInput(){
  keys={};keysJustDown={};joy.active=false;joy.x=0;joy.y=0;
  touchFlags.gas=false;touchFlags.brake=false;touchFlags.jump=false;touchFlags.interact=false;
  var jb=el('joyBase'),jk=el('joyKnob');
  if(jb)jb.classList.remove('active');
  if(jk)jk.style.transform='translate(0px,0px)';
  ['tGas','tBrake','tJump','tInteract','tHorn'].forEach(function(id){var b=el(id);if(b)b.classList.remove('held');});
}
addEventListener('blur',clearStuckInput);
document.addEventListener('visibilitychange',function(){if(document.hidden)clearStuckInput();});

/* resize */
function onResize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
  reflResizeCheck(true); bloomResize(); /* reflection/bloom targets follow the canvas immediately */
  G._forceRender=true;
}
addEventListener('resize',onResize);

/* quality */
/* quality tiers: every option is a real, distinct renderer configuration —
   pixel-ratio cap, shadow map size/type, HDR target MSAA, reflection
   resolution + refresh rate, bloom levels/strength, volumetric amounts,
   grade grain and texture anisotropy all change per tier.
   Auto = a sensible per-device default, then the loop ladder steps down under load. */
var QT={
  low:     {pr:1,   shadow:0,    shadowType:THREE.PCFShadowMap,     refl:0,    reflEvery:0, bloom:0, bloomStrength:0,    vol:0,   grain:1,   aniso:1,  msaa:0, rain:0.45},
  medium:  {pr:1.25,shadow:1024, shadowType:THREE.PCFShadowMap,     refl:0.35, reflEvery:2, bloom:3, bloomStrength:0.5,  vol:0,   grain:1,   aniso:2,  msaa:0, rain:0.7},
  high:    {pr:1.5, shadow:2048, shadowType:THREE.PCFShadowMap,     refl:0.6,  reflEvery:1, bloom:4, bloomStrength:0.55, vol:1,   grain:1,   aniso:4,  msaa:2, rain:1},
  veryhigh:{pr:2,   shadow:2048, shadowType:THREE.PCFSoftShadowMap, refl:0.8,  reflEvery:1, bloom:4, bloomStrength:0.55, vol:1.15,grain:1.15,aniso:8,  msaa:4, rain:1},
  ultra:   {pr:2.5, shadow:4096, shadowType:THREE.PCFSoftShadowMap, refl:1.0,  reflEvery:1, bloom:4, bloomStrength:0.62, vol:1.3, grain:1.3, aniso:8,  msaa:4, rain:1},
  extreme: {pr:3,   shadow:4096, shadowType:THREE.PCFSoftShadowMap, refl:1.0,  reflEvery:1, bloom:4, bloomStrength:0.7,  vol:1.5, grain:1.5, aniso:16, msaa:4, rain:1}
};
var Q_TIER=QT.low;
var _qPrev={shadowOn:null,shadowType:null,aniso:null,reflOn:null,msaa:null};
function setBloomMSAA(n){
  if(n>0&&!(renderer.capabilities.isWebGL2&&typeof THREE.WebGLMultisampleRenderTarget==='function'))n=0;
  if((bloomSceneRT.samples||0)===n)return;
  var w=bloomSceneRT.width||640, h=bloomSceneRT.height||360, rt=null;
  try{
    if(n>0){ rt=new THREE.WebGLMultisampleRenderTarget(w,h,{type:bloomType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping,depthBuffer:true}); rt.samples=n; }
  }catch(e){ rt=null; }
  if(!rt)rt=bloomRT(w,h,true);
  bloomSceneRT.dispose(); bloomSceneRT=rt;
}
function applyQuality(level){
  if(!QT[level])level='low';
  var t=QT[level]; Q_TIER=t; G.qualityLevel=level;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,t.pr));
  var shadowOn=t.shadow>0;
  if(shadowOn){
    renderer.shadowMap.enabled=true; renderer.shadowMap.type=t.shadowType; sun.castShadow=true;
    if(sun.shadow.mapSize.x!==t.shadow){ sun.shadow.mapSize.set(t.shadow,t.shadow); if(sun.shadow.map){sun.shadow.map.dispose(); sun.shadow.map=null;} }
  }else{
    renderer.shadowMap.enabled=false; sun.castShadow=false;
  }
  var reflOn=t.refl>0;
  if(reflOn&&_qPrev.reflOn!==true)_reflFrame=0;
  setBloomMSAA(t.msaa);
  var maxA=renderer.capabilities.getMaxAnisotropy?renderer.capabilities.getMaxAnisotropy():1;
  var an=Math.min(t.aniso,maxA);
  var needMatRecompile=_qPrev.shadowOn!==shadowOn||_qPrev.shadowType!==t.shadowType||_qPrev.msaa!==t.msaa;
  var needAniso=_qPrev.aniso!==an;
  if(needMatRecompile||needAniso){
    scene.traverse(function(o){
      if(!o.material)return;
      var ms=Array.isArray(o.material)?o.material:[o.material];
      for(var mi=0;mi<ms.length;mi++){
        var mm=ms[mi]; if(!mm)continue;
        if(needMatRecompile)mm.needsUpdate=true;
        if(needAniso){
          ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'].forEach(function(k){
            var tx=mm[k]; if(tx&&tx.anisotropy!==an){ tx.anisotropy=an; tx.needsUpdate=true; }
          });
        }
      }
    });
  }
  _qPrev={shadowOn:shadowOn,shadowType:t.shadowType,aniso:an,reflOn:reflOn,msaa:t.msaa};
  onResize();
}
function detectQuality(){
  if(G.quality&&QT[G.quality])return G.quality;
  return IS_MOBILE?'medium':'high'; /* auto */
}
