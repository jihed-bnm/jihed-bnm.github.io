/* The 3D worlds of the page. One renderer and one canvas draw everything, including the change from one page to the next. */
import * as THREE from './a/three.module.min.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,k)=>a+(b-a)*k,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const rnd=(a,b=0)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);

export function create({canvas,gl,phone,low,Sky,shader,calm}){
const R=new THREE.WebGLRenderer({canvas,context:gl,antialias:false,alpha:false});
R.shadowMap.enabled=true;R.shadowMap.type=phone||low?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.toneMapping=THREE.NeutralToneMapping;R.setPixelRatio(1);R.autoClear=true;
const lite=phone||low;let W=1,H=1,T=0,vw=1,vh=1,tall=false,dt=.016,snap=false,OUT=null,fr=0,practice=false;
const shade=()=>{R.shadowMap.needsUpdate=true};
const maxAniso=Math.min(phone?2:8,R.capabilities.getMaxAnisotropy());
/* wait for a quiet moment: used before every piece of heavy preparation, so none of it lands in the middle of a scroll */
const quiet=async()=>{for(let i=0;i<90;i++){await new Promise(q=>requestAnimationFrame(q));if(i>1&&calm())return}};
const tex=async(n,srgb=true,flip=true,max=0)=>{let t;try{const b=await(await fetch('a/'+n)).blob(),o={imageOrientation:flip?'flipY':'none',premultiplyAlpha:'none',colorSpaceConversion:'none'};if(max){o.resizeWidth=max;o.resizeQuality='high'}const m=await createImageBitmap(b,o);t=new THREE.Texture(m);t.flipY=false;t.onUpdate=()=>{t.onUpdate=null;m.close()}}catch(e){t=await new THREE.TextureLoader().loadAsync('a/'+n);t.flipY=flip}
 if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=maxAniso;t.needsUpdate=true;return t};
let job=0,thread=null;const jobs={};try{thread=new Worker('unpack.js');thread.onmessage=({data:d})=>{const j=jobs[d.id];delete jobs[d.id];d.err?j[1](Error(d.err)):j[0](d.o)};thread.onerror=e=>{e.preventDefault?.();thread=null;for(const k in jobs){jobs[k][2]();delete jobs[k]}}}catch{thread=null}
let own=null;const inPage=q=>(own??=new Promise((ok,no)=>{const x=document.createElement('script');x.src='unpack.js';x.onload=ok;x.onerror=no;document.head.append(x)})).then(()=>self.unpack(q));
const unpack=q=>thread?new Promise((ok,no)=>{q.id=++job;jobs[q.id]=[ok,no,()=>inPage(q).then(ok,no)];thread.postMessage(q)}):inPage(q);
const cam=(fov=35,near=.1,far=200)=>new THREE.PerspectiveCamera(fov,1,near,far);
const aim=(c,fov)=>{c.aspect=W/H;if(fov)c.fov=fov;c.updateProjectionMatrix()};
const quadScene=mat=>{const s=new THREE.Scene(),m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat);m.frustumCulled=false;s.add(m);return s};
const flat=new THREE.OrthographicCamera(-1,1,1,-1,0,1);

/* ============ people: Microsoft Rocketbox avatars (MIT), standing or walking ============ */
const PEOPLE={Female_Adult_05:[2464,9447,1.46],Female_Adult_09:[2457,10296,1.46],Female_Adult_15:[2945,11208,1.46],Female_Adult_06:[1899,7968,1.46],Male_Adult_03:[1919,8205,1.21],Male_Adult_07:[2042,8649,1.21],Male_Adult_13:[1656,7647,1.21],Male_Adult_14:[1670,7794,1.21],Business_Female_04:[2338,9426,1.46],Business_Male_02:[2042,8490,1.21]},NAMES=Object.keys(PEOPLE);
const F=19,folk={};
const person=n=>folk[n]??=(async()=>{const[v,i,stride]=PEOPLE[n],[d,map]=await Promise.all([unpack({n,kind:'person',v,i}),tex(n+'.webp',true,false,phone?768:0)]);
 const pose=new THREE.DataTexture(d.pose,v,F,THREE.RGBAFormat,THREE.FloatType);pose.needsUpdate=true;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(d.pos,3));g.setAttribute('normal',new THREE.BufferAttribute(d.nor,3));g.setAttribute('uv',new THREE.BufferAttribute(d.uv,2,true));g.setIndex(new THREE.BufferAttribute(d.index,1));await quiet();R.initTexture(map);R.initTexture(pose);return{g,map,pose,stride}})();
const POSE=`uniform highp sampler2D pose; attribute vec4 who; varying float vOwn;
vec3 unp(float w){ return vec3(floor(w/65536.),floor(mod(w,65536.)/256.),mod(w,256.))/127.-1.; }
void body(out vec3 P,out vec3 N){ P=position; N=normal; if(who.x>.002){ float f=who.y*18.; int a=int(mod(floor(f),18.))+1, b=int(mod(floor(f)+1.,18.))+1; float k=fract(f);
 vec4 A=texelFetch(pose,ivec2(gl_VertexID,a),0), B=texelFetch(pose,ivec2(gl_VertexID,b),0);
 P=mix(position,mix(A.xyz,B.xyz,k),who.x); N=normalize(mix(normal,mix(unp(A.w),unp(B.w),k),who.x)); } }\n`;
let simple=null;const farIndex=n=>(simple??=fetch('a/far.json?v=4').then(q=>q.json())).then(j=>{const t=atob(j[n]),u=new Uint8Array(t.length);for(let k=0;k<t.length;k++)u[k]=t.charCodeAt(k);return new THREE.BufferAttribute(new Uint16Array(u.buffer),1)});
function crowdMesh(d,count,clay,shadows=true,index=null){const g=new THREE.BufferGeometry();for(const k in d.g.attributes)g.setAttribute(k,d.g.attributes[k]);g.setIndex(index||d.g.index);const who=new THREE.InstancedBufferAttribute(new Float32Array(count*4),4);who.setUsage(THREE.DynamicDrawUsage);g.setAttribute('who',who);
 const patch=s=>{s.uniforms.pose={value:d.pose};s.uniforms.clay={value:new THREE.Color(clay)};s.vertexShader=POSE+s.vertexShader.replace('#include <beginnormal_vertex>','vec3 bP,objectNormal; body(bP,objectNormal); vOwn=who.z;').replace('#include <begin_vertex>','vec3 transformed=bP;')};
 const m=new THREE.MeshLambertMaterial({map:d.map,alphaTest:.45,side:THREE.DoubleSide});
 m.onBeforeCompile=s=>{patch(s);s.fragmentShader='uniform vec3 clay; varying float vOwn;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(clay*(.80+.35*dot(diffuseColor.rgb,vec3(.4))),diffuseColor.rgb*1.55,vOwn);')};
 const z=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:d.map,alphaTest:.45,side:THREE.DoubleSide});z.onBeforeCompile=s=>{s.uniforms.pose={value:d.pose};s.vertexShader=POSE+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed,bN; body(transformed,bN); vOwn=0.;')};
 const q=new THREE.InstancedMesh(g,m,count);q.customDepthMaterial=z;q.castShadow=shadows;q.receiveShadow=shadows;q.frustumCulled=false;q.who=who;return q}

/* ============ AXIS: business papers find their place on three axes ============ */
function paperAtlas(){const c=document.createElement('canvas'),x=c.getContext('2d'),w=512,h=724;c.width=w*4;c.height=h*2;const ink='#1b2233',soft='#b9c1cf';
 const line=(X,Y,L,t=9,col=soft)=>{x.fillStyle=col;x.fillRect(X,Y,L,t)};const text=(s,X,Y,z,b=700,col=ink)=>{x.fillStyle=col;x.font=`${b} ${z}px Onest,system-ui,sans-serif`;x.fillText(s,X,Y)};
 for(let i=0;i<8;i++){const X=i%4*w,Y=(i>>2)*h;x.save();x.translate(X,Y);x.fillStyle=['#ffffff','#fffdf6','#ffffff','#f4f8ff','#ffffff','#fffbe9','#ffffff','#f7f7fb'][i];x.fillRect(0,0,w,h);
  if(i===0||i===5){text('Invoice',44,92,46);line(44,120,150);line(330,64,136,30,i?'#ffb020':'#e23b2e');for(let k=0;k<7;k++){line(44,200+k*50,190+rnd(k,i)*90);line(390,200+k*50,76,9,ink);line(44,226+k*50,424,2,'#e6e9ef')}line(300,590,166,40,ink);line(44,640,220)}
  if(i===1||i===6){x.fillStyle=i===1?'#2f6bff':'#12a57a';x.beginPath();x.arc(112,116,58,0,7);x.fill();text(i===1?'Client':'Contact',196,108,44);line(196,130,190);for(let k=0;k<4;k++){line(44,232+k*104,100,9,ink);line(44,256+k*104,424,54,'#eef1f6')}}
  if(i===2){text('Sales',44,92,46);line(44,116,180);for(let k=0;k<6;k++){const H=90+rnd(k,4)*300;x.fillStyle=k===4?'#ff5a1f':'#2f6bff';x.fillRect(48+k*72,600-H,48,H)}line(44,604,424,5,ink)}
  if(i===3){text('Accounts',44,84,42);for(let k=0;k<12;k++)for(let j=0;j<4;j++){x.fillStyle=k?'#ffffff':'#cfdcff';x.fillRect(44+j*107,120+k*46,103,42);line(54+j*107,136+k*46,j?46:76,9,k?soft:ink)}}
  if(i===4){line(44,60,200,22,ink);for(let k=0;k<13;k++)line(44,140+k*38,k%5===4?230:424-rnd(k)*50);x.strokeStyle='#2f6bff';x.lineWidth=5;x.beginPath();x.moveTo(300,672);x.bezierCurveTo(330,600,360,700,390,640);x.bezierCurveTo(410,610,420,680,462,646);x.stroke()}
  if(i===7){text('Quarter',44,92,46);x.strokeStyle='#ff5a1f';x.lineWidth=9;x.beginPath();for(let k=0;k<9;k++){const v=540-k*36-rnd(k,8)*80;k?x.lineTo(56+k*50,v):x.moveTo(56,v)}x.stroke();line(44,600,424,5,ink);for(let k=0;k<3;k++)line(44+k*146,640,120,30,'#eef1f6')}
  x.restore()}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=maxAniso;return t}
function answerSheet(k){const c=document.createElement('canvas'),x=c.getContext('2d');c.width=1000;c.height=720;x.fillStyle='#fff';x.fillRect(0,0,1000,720);const t=(s,X,Y,z,b=650,col='#141a2b',al='left')=>{x.textAlign=al;x.fillStyle=col;x.font=`${b} ${z}px Onest,system-ui,sans-serif`;x.fillText(s,X,Y)};
 if(k===0){t('3 clients still owe you',60,110,58,800);[['Atelier Nour','1,240 DT','18 days late'],['Café Medina','860 DT','9 days late'],['Dar Zine','2,310 DT','4 days late']].forEach((r,i)=>{const y=230+i*140;x.fillStyle='#fff0ec';x.fillRect(40,y-62,920,112);t(r[0],70,y+12,44);t(r[1],620,y+12,44,800,'#141a2b','right');t(r[2],930,y+12,34,600,'#d9341c','right')})}
 if(k===1){t('Most likely to close',60,110,58,800);[['Carthage Foods',.91],['Sahel Print',.74],['Blue Door Hotel',.38]].forEach((r,i)=>{const y=220+i*150;t(r[0],60,y,42);t(Math.round(r[1]*100)+'%',940,y,48,800,'#141a2b','right');x.fillStyle='#e8ecf5';x.fillRect(60,y+24,880,34);x.fillStyle=r[1]>.5?'#2f6bff':'#aab6cf';x.fillRect(60,y+24,880*r[1],34)})}
 if(k===2){t('Up 12% on last quarter',60,110,58,800);const v=[.42,.5,.47,.6,.58,.7,.66,.8,.78,.9,.88,.98];x.lineWidth=14;x.lineJoin='round';x.strokeStyle='#ff5a1f';x.beginPath();v.forEach((a,i)=>{const X=70+i*78,Y=640-a*430;i?x.lineTo(X,Y):x.moveTo(X,Y)});x.stroke();x.fillStyle='#ff5a1f';x.beginPath();x.arc(70+11*78,640-.98*430,20,0,7);x.fill();x.fillStyle='#141a2b';x.fillRect(60,650,880,6)}
 t('Example',940,700,24,500,'#8a93a8','right');const q=new THREE.CanvasTexture(c);q.colorSpace=THREE.SRGBColorSpace;q.anisotropy=maxAniso;return q}
const axis={async load(){await document.fonts.ready;await quiet();const n=this.n=phone?210:low?300:390,s=this.s=new THREE.Scene();s.background=new THREE.Color('#ff6a2b');this.c=cam(30,.1,80);
  s.add(new THREE.HemisphereLight('#ffffff','#ff9a66',1.9));const l=new THREE.DirectionalLight('#fff4e6',2.6);l.position.set(5,9,7);l.castShadow=true;l.shadow.mapSize.set(lite?1024:2048,lite?1024:2048);Object.assign(l.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:30});l.shadow.bias=-.0006;l.shadow.normalBias=.02;s.add(l);
  const g=new THREE.PlaneGeometry(1,1.414,6,1),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.cos(p.getX(i)*2.2)*.05);g.computeVertexNormals();const cell=new Float32Array(n),lit=new Float32Array(n);for(let i=0;i<n;i++){const a=i%3;cell[i]=[[0,5,3][Math.floor(rnd(i,3)*3)],[1,6,2][Math.floor(rnd(i,3)*3)],[7,4,3][Math.floor(rnd(i,3)*3)]][a]}
  g.setAttribute('cell',new THREE.InstancedBufferAttribute(cell,1));this.lit=new THREE.InstancedBufferAttribute(lit,1);g.setAttribute('lit',this.lit);
  const m=new THREE.MeshLambertMaterial({map:paperAtlas(),side:THREE.DoubleSide});m.onBeforeCompile=q=>{q.vertexShader='attribute float cell,lit; varying float vL;\n'+q.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=(uv+vec2(mod(cell,4.),1.-floor(cell/4.)))/vec2(4.,2.); vL=lit;');q.fragmentShader='varying float vL;\n'+q.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.97,.66,.52),diffuseColor.rgb,vL);')};
  const o=this.o=new THREE.InstancedMesh(g,m,n);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;s.add(o);
  this.ans=[0,1,2].map(k=>{const a=new THREE.Mesh(new THREE.PlaneGeometry(2.5,1.8),new THREE.MeshBasicMaterial({map:answerSheet(k),toneMapped:false}));a.visible=false;a.renderOrder=5;s.add(a);return a});
  this.from=[];for(let i=0;i<n;i++){const a=rnd(i,1)*6.283,r=2.2+rnd(i,2)*5.2,y=(rnd(i,5)-.5)*8;this.from.push([V(Math.cos(a)*r,y,Math.sin(a)*r),new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(i,7)*6,rnd(i,8)*6,rnd(i,9)*6)),rnd(i,11)])}
  const Q=(x,y)=>new THREE.Quaternion().setFromUnitVectors(V(0,0,1),V(x,y,0).normalize());this.dir=[V(1,0,0),V(0,1,0),V(0,0,1)];this.q=[new THREE.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2),new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-Math.PI/2),new THREE.Quaternion()]},
 draw(p){const M=new THREE.Matrix4(),n=this.n,L=n/3,pos=V(),qq=new THREE.Quaternion(),e=new THREE.Euler(),k3=[0,1,2].map(i=>{const k=(p-.40-i*.2)/.2;return ss(.02,.30,k)*(1-(i===2?0:ss(.86,1,k)))}),any=Math.max(...k3);
  const move=p<.44||this.lp===undefined||Math.abs(p-this.lp)>1e-5;this.lp=p;if(move){for(let i=0;i<n;i++){const a=i%3,j=Math.floor(i/3),[f,fq,r]=this.from[i],k=ss(0,1,(p-.06-r*.12)/.22),out=k3[a]*(rnd(j,77)>.84?1:0),d=this.dir[a];
   const wob=(1-k)*.35;pos.copy(f);pos.x+=Math.sin(T*.5+i)*wob;pos.y+=Math.cos(T*.43+i*1.7)*wob;pos.applyAxisAngle(V(0,1,0),(T*.05+p*2.2)*(1-k));
   const at=.62+j/L*4.1;pos.lerp(V(d.x*at,d.y*at,d.z*at),k);const lift=Math.sin(k*Math.PI)*.8;pos.y+=lift*(r-.5);
   if(out)pos.add(a===1?V(.55*out,0,.55*out):V(0,.85*out,0));qq.copy(fq).slerp(this.q[a],k);if(k<1)qq.multiply(new THREE.Quaternion().setFromEuler(e.set(Math.sin(T*.6+i)*.3*(1-k),0,Math.cos(T*.5+i)*.3*(1-k))));
   M.compose(pos,qq,V(1,1,1).multiplyScalar(lerp(.78,.80,k)));this.o.setMatrixAt(i,M);this.lit.array[i]=lerp(1,k3[a]>.0?lerp(1,1,k3[a]):.0,any)}
  this.lit.needsUpdate=true;this.o.instanceMatrix.needsUpdate=true;this.due=true}if(this.due&&(!lite||snap||REST||fr%3===0)){this.due=false;shade()}
  const s=ss(.05,.38,p),turn=lerp(-.55,0,s)+Math.sin(T*.2)*.03+(p-.4)*.35,dist=(tall?20.5:12.6)*lerp(1.0,1.06,s),c=this.c,t=V(1.35,1.35,1.35),dir=V(1,.80,1).normalize().applyAxisAngle(V(0,1,0),turn);c.position.copy(t).addScaledVector(dir,dist);c.up.set(0,1,0);c.lookAt(t);aim(c);
  c.projectionMatrix.elements[8]=tall?0:-.24;c.projectionMatrix.elements[9]=tall?-.10:.02;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  const right=V(1,0,0).applyQuaternion(c.quaternion),up=V(0,1,0).applyQuaternion(c.quaternion),fw=V(0,0,-1).applyQuaternion(c.quaternion);
  this.ans.forEach((a,i)=>{const k=k3[i];a.visible=k>.01;if(!a.visible)return;const src=this.dir[i].clone().multiplyScalar(3),dst=c.position.clone().addScaledVector(fw,dist*.55).addScaledVector(right,tall?0:.75).addScaledVector(up,tall?-.62:-.15);a.position.lerpVectors(src,dst,k);a.quaternion.copy(c.quaternion);a.rotateZ(lerp(.5,-.035+i*.03,k));a.scale.setScalar(k*(tall?.90:.98))});
  R.render(this.s,c)}};

/* ============ churn: a hall full of customers ============ */
const churn={async load(){const d=await Promise.all(NAMES.map(person)),dist=await Promise.all(NAMES.map(farIndex)),s=this.s=new THREE.Scene(),bg='#0b5a43';s.background=new THREE.Color(bg);s.fog=new THREE.Fog(bg,13,34);this.c=cam(34,.1,80);
  s.add(new THREE.HemisphereLight('#d9fff0','#0b5a43',1.5));const l=this.l=new THREE.DirectionalLight('#fff3dc',3.1);l.position.set(-7,12,7);l.castShadow=true;l.shadow.mapSize.set(lite?1024:2048,lite?1024:2048);Object.assign(l.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:40});l.shadow.bias=-.0004;l.shadow.normalBias=.03;l.shadow.radius=5;s.add(l);
  const fl=this.fl=new THREE.Mesh(new THREE.PlaneGeometry(140,140),new THREE.MeshLambertMaterial({color:bg}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;this.scan={value:-99};fl.material.onBeforeCompile=q=>{q.uniforms.scan=this.scan;q.vertexShader='varying float wx;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wx=position.x;');q.fragmentShader='uniform float scan; varying float wx;\n'+q.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.rgb+=vec3(1.,.95,.75)*exp(-abs(wx-scan)*9.)*.9+vec3(.5,.9,.7)*exp(-max(scan-wx,0.)*1.2)*step(wx,scan)*.12;')};s.add(fl);
  const spots=[],gx=phone?1.35:1.28,gz=1.5,X=phone?5:low?7:9,Z=phone?8:low?8:9;for(let j=0;j<Z;j++)for(let i=-X;i<=X;i++){if(rnd(i+40,j)<.10)continue;spots.push([i*gx+(j%2)*.6+(rnd(i,j)-.5)*.34,-j*gz+(rnd(j,i+3)-.5)*.34+2.2,rnd(i+7,j+13)])}
  spots.sort((a,b)=>a[2]-b[2]);const K=NAMES.length,G=[...NAMES,...NAMES].map(()=>[]);this.all=spots.map((q,i)=>{const back=q[1]<(lite?-.2:-3.4),n=i%K+(back?K:0),go=i%8===3&&q[1]<2.4,o={x:q[0],z:q[1],h:(rnd(i,4)-.5)*.9,n,go,d:0,v:0,ph:rnd(i),k:G[n].length,late:rnd(i,9),st:d[n%K].stride,size:.96+rnd(i,6)*.08};G[n].push(o);return o});
  fl.renderOrder=2;G.forEach(g=>{g.sort((a,b)=>b.z-a.z);g.forEach((o,k)=>o.k=k)});this.m=G.map((g,n)=>{const m=crowdMesh(d[n%K],Math.max(1,g.length),'#a9dcc4',true,n<K?null:dist[n-K]);m.count=g.length;m.renderOrder=n<K?0:1;s.add(m);return m});this.G=G},
 draw(p){const M=new THREE.Matrix4(),q=new THREE.Quaternion(),Y=V(0,1,0),scan=lerp(-14,14,ss(.10,.46,p));this.scan.value=p>.09&&p<.47?scan:-99;
  let go=snap||!this.once;this.once=true;this.G.forEach((g,n)=>{const m=this.m[n];g.forEach(o=>{let x=o.x,z=o.z,h=o.h,w=0;if(o.go){const far=20,goal=ss(.50+o.late*.16,.98+o.late*.1,p)*far,step=snap?1e3:1.5*dt*(1+Math.abs(goal-o.d)*.35),was=o.d;o.d+=clamp(goal-o.d,-step,step);if(Math.abs(o.d-was)>1e-4)go=true;const mv=(o.d-was)/Math.max(dt,.001);o.v=snap?(o.d>.05&&o.d<far-.1?1:0):lerp(o.v,clamp(Math.abs(mv)/1.0),.12);w=o.v;
     const side=.72,a=Math.min(o.d,side)/side,b=Math.max(0,o.d-side);z+=a*.72;x+=b*.94;z+=b*.33;const th=o.d<=side?0:lerp(0,Math.PI/2-.34,ss(0,.5,b));h=lerp(o.h,o.d<.02?o.h:th+(mv<-.05?Math.PI:0),clamp(o.d*3));o.ph+=snap?0:Math.abs(mv)*dt/o.st}
    const own=o.go?ss(0,1,(scan-o.x)/.9)*(p>.09?1:0):0;M.compose(V(x,0,z),q.setFromAxisAngle(Y,h),V(1,1,1).multiplyScalar(o.size));m.setMatrixAt(o.k,M);m.who.setXYZW(o.k,w,o.ph%1,own,0)});m.instanceMatrix.needsUpdate=true;m.who.needsUpdate=true});if(go)this.due=true;if(this.due&&(!lite||snap||fr%3===0||!go)){this.due=false;shade()}this.idle=!go&&!this.due&&this.scan.value===-99;
  const r=ss(.02,.60,p),c=this.c;c.position.set(lerp(-1.2,1.6,r),lerp(1.75,tall?9.2:6.6,r),lerp(7.6,tall?12.5:10.4,r));c.lookAt(lerp(.2,.4,r),lerp(1.42,tall?1.2:.35,r),lerp(-2,-3.2,r));aim(c,tall?42:34);c.projectionMatrix.elements[9]=tall?.12:lerp(.12,.17,r);R.render(this.s,c)}};

/* ============ satellite: Earth, then real pictures all the way down ============ */
const MAPS=[['med',1133795,4423089,5120000],['eg650',3533837,3505092,650000],['eg130',3533837,3505092,130000],['new_before',3533837,3505092,26000],['new_after',3533837,3505092,26000],['tn1024',1133789,4423089,1024000],['tn205',1133789,4423089,204800],['tn41',1133789,4423089,40960],['fields',1118900,4430600,10000]];
const land={async load(){const[e,cl,marks,ls,...m]=await Promise.all([tex('earth.webp',true,true,phone?2048:0),tex('clouds.webp',false,true,phone?1024:0),tex('marks.webp',false),unpack({n:'landsat',kind:'raw'}).then(o=>o.buf),...MAPS.map(a=>tex(a[0]+'.webp',false))]);for(const t of[e,cl,marks,...m]){await quiet();R.initTexture(t)}
  const s=this.s=new THREE.Scene();s.background=new THREE.Color('#02040a');this.c=cam(32,.01,60);const g=this.g=new THREE.Group();s.add(g);
  const sun=this.sun=new THREE.DirectionalLight('#fff6e8',3.4);sun.position.set(-3.5,2.4,5);s.add(sun);s.add(new THREE.AmbientLight('#6f8fd0',.18));
  const ball=new THREE.SphereGeometry(1,96,64);g.add(new THREE.Mesh(ball,new THREE.MeshStandardMaterial({map:e,roughness:.72,metalness:.02})));
  this.cl=new THREE.Mesh(new THREE.SphereGeometry(1.008,96,64),new THREE.MeshLambertMaterial({color:'#fff',alphaMap:cl,transparent:true,depthWrite:false}));g.add(this.cl);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(1.16,64,48),new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,vertexShader:'varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:'varying vec3 n,w;void main(){vec3 v=normalize(w-cameraPosition);float d=dot(n,v);float l=clamp(dot(normalize(w),normalize(vec3(-3.5,2.4,5.)))*.8+.35,0.,1.);gl_FragColor=vec4(vec3(.28,.55,1.)*pow(clamp(d*1.75,0.,1.),3.2)*1.5*l,1.);}'})));
  const st=new Float32Array(2400*3);for(let i=0;i<2400;i++){const u=rnd(i)*2-1,a=rnd(i,2)*6.283,q=Math.sqrt(1-u*u);st.set([q*Math.cos(a)*40,u*40,q*Math.sin(a)*40],i*3)}const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(st,3));s.add(new THREE.Points(sg,new THREE.PointsMaterial({color:'#cfe0ff',size:1.6,sizeAttenuation:false,transparent:true,opacity:.75})));
  const N=50871,lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.BufferAttribute(new Int16Array(ls,0,N*3),3,true));lg.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(ls,N*6,N*3),3,true));lg.setAttribute('paint',new THREE.BufferAttribute(new Uint8Array(ls,N*9,N*4),4,true));
  const lm=new THREE.MeshStandardMaterial({roughness:.36,metalness:1,side:THREE.DoubleSide});lm.onBeforeCompile=q=>{q.vertexShader='attribute vec4 paint; varying vec4 vP;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vP=paint;');q.fragmentShader='varying vec4 vP;\n'+q.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb=vP.rgb;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vP.a*.75;')};
  this.sat=new THREE.Mesh(lg,lm);s.add(this.sat);const env=new THREE.Scene();env.background=new THREE.Color('#0a0f1c');const pan=(c,i,x,y,z,w,h)=>{const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));q.position.set(x,y,z);q.lookAt(0,0,0);env.add(q)};pan('#fff2dc',9,-4,4,4,4,4);pan('#4f8dff',3,2,-5,0,9,6);pan('#ffffff',2,5,1,3,2,5);const pm=new THREE.PMREMGenerator(R);lm.envMap=pm.fromScene(env,.03).texture;lm.envMapIntensity=1.3;pm.dispose();
  const u={bg:{value:new THREE.Color()},c:{value:new THREE.Vector2()},w:{value:new THREE.Vector2()},a:{value:1},wipe:{value:0},hot:{value:0},crop:{value:0},t:{value:0},marks:{value:marks},box:{value:MAPS.map(a=>new THREE.Vector3(a[1],a[2],a[3]))}};m.forEach((t,i)=>u['m'+i]={value:t});
  this.u=u;this.map=quadScene(new THREE.ShaderMaterial({transparent:true,depthTest:false,toneMapped:false,uniforms:u,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`precision highp float;varying vec2 q;uniform vec2 c,w;uniform float a,wipe,hot,crop,t;uniform vec3 box[9];uniform sampler2D m0,m1,m2,m3,m4,m5,m6,m7,m8,marks;
   float cov(vec2 u,float f){vec2 e=min(u,1.-u);return smoothstep(0.,f,min(e.x,e.y));}
   vec2 at(vec3 b){vec2 P=c+(q-.5)*w;return (P-b.xy)/vec2(b.z,b.z*.6)+.5;}
   #define LAY(S,B,G) {vec2 u=at(B);float k=cov(u,.14)*smoothstep(B.z*2.6,B.z*1.15,w.x*.5+w.y*.8);if(k>0.){vec3 z=texture2D(S,u).rgb;o=mix(o,z*G,k);}}
   void main(){vec3 o=texture2D(m0,at(box[0])).rgb*1.12;
    LAY(m5,box[5],1.25) LAY(m6,box[6],1.35) LAY(m7,box[7],1.35) LAY(m8,box[8],1.45) LAY(m1,box[1],1.05) {vec2 u=at(box[2]);float k=cov(u,.2)*smoothstep(1.9e5,0.95e5,w.x*.5+w.y*.8);if(k>0.)o=mix(o,texture2D(m2,u).rgb,k);}
    vec2 u=at(box[3]);float k=cov(u,.10)*smoothstep(box[3].z*2.6,box[3].z*1.15,w.x*.5+w.y*.8);
    if(k>0.){vec3 b=texture2D(m3,u).rgb*1.05,n=texture2D(m4,u).rgb*1.12;float s=step(q.x,wipe);float mk=texture2D(marks,u).r;vec2 px=vec2(.0016,.0026);float ed=clamp(abs(texture2D(marks,u+vec2(px.x,0.)).r-texture2D(marks,u-vec2(px.x,0.)).r)+abs(texture2D(marks,u+vec2(0.,px.y)).r-texture2D(marks,u-vec2(0.,px.y)).r),0.,1.);
     vec3 z=mix(b,n,s);z=mix(z,mix(z,vec3(1.,.10,.42),.30*mk+.70*ed),s*hot);o=mix(o,z,k);}
    o+=vec3(1.,.85,.8)*exp(-abs(q.x-wipe)*420.)*step(.001,wipe)*step(wipe,1.02)*k;
    if(crop>0.){vec2 v=at(box[8]);float kk=cov(v,.10);vec3 h=texture2D(marks,v).rgb;float g=h.g,r=smoothstep(0.,.14,crop*1.5-length(q-.5)*.75);vec3 H=g<.5?mix(vec3(.86,.13,.13),vec3(1.,.80,.16),g*2.):mix(vec3(1.,.80,.16),vec3(.05,.72,.33),g*2.-1.);float lum=dot(o,vec3(.3,.6,.1));o=mix(o,H*(.45+lum*1.5),r*kk*h.b*.80);}
    gl_FragColor=vec4(o,a);}`}))},
 view(p){const K=[[0,1133795,4423089,4.3e6],[.24,1133795,4423089,4.3e6],[.46,3533837,3505092,24000],[.63,3533837,3505092,19500],[.72,2150000,4050000,2.6e6],[.86,1118900,4430600,8600],[1,1118900,4430600,6900]];let i=0;while(i<K.length-2&&p>K[i+1][0])i++;const A=K[i],B=K[i+1],raw=clamp((p-A[0])/(B[0]-A[0])),k=i===2||i===5?raw:raw*raw*(3-2*raw),w=Math.exp(lerp(Math.log(A[3]),Math.log(B[3]),k)),m=Math.abs(A[3]-B[3])<1?k:(w-A[3])/(B[3]-A[3]);return[lerp(A[1],B[1],m),lerp(A[2],B[2],m),w]},
 draw(p){const u=this.u,asp=W/H,[x,y,w]=this.view(p),big=asp>1?w:w*1/ .72/ (1/asp)*.72*1/asp*.62;const A=ss(.20,.255,p);
  if(A<1){const c=this.c,lon=10.185,lat=36.885,k=ss(0,.235,p),d=lerp(tall?6.4:4.0,1.62,k),g=this.g;aim(c,32);
   g.rotation.set(0,0,0);const la=lat*Math.PI/180,lo=(lon+90)*Math.PI/180;g.quaternion.setFromEuler(new THREE.Euler(la*lerp(.35,1,k),0,0)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0,1,0),-lo+Math.PI/2*0-lerp(1.15,0,k)-Math.PI/2+Math.PI/2));g.children[0].rotation.y=0;
   const off=(1-k);c.position.set(0,0,d);c.lookAt(0,0,0);c.projectionMatrix.elements[8]=tall?0:-.34*off;c.projectionMatrix.elements[9]=tall?.10*off:0;this.cl.rotation.y=T*.004;this.cl.material.opacity=.85*(1-ss(.16,.23,p));
   const q=this.sat,f=ss(0,.17,p);q.visible=p<.2;q.scale.setScalar((tall?.24:.30)*lerp(1,2.1,f*f));q.position.set(lerp(tall?-.12:-.66,tall?-.9:-1.35,f*f),lerp(tall?.36:-.16,tall?.9:-.75,f*f),d-lerp(1.9,1.25,f));q.rotation.set(.35+Math.sin(T*.13)*.06,.6+T*.03+p*2.4,-.35);R.render(this.s,c)}
  if(A>0){u.a.value=A;const ref=asp>1?w:w*.6;u.c.value.set(x,y);u.w.value.set(asp>1?ref:ref*asp,asp>1?ref/asp:ref);u.t.value=T;const wp=ss(.475,.60,p);u.wipe.value=p<.46?0:wp*1.06;u.hot.value=ss(.47,.50,p)*(1-ss(.62,.66,p)*.0);u.crop.value=ss(.86,.985,p);R.autoClear=A>=1;R.render(this.map,flat);R.autoClear=true}
  this.wx=p>.476&&u.wipe.value<.985&&p<.63?u.wipe.value:-1}};

/* ============ depth: a real photo and its measured depth (Middlebury 2014 motorcycle, CC0) ============ */
const depth={async load(){const[a,b,d]=await Promise.all([tex('moto.webp',false),tex('motobg.webp',false),tex('motod.png',false)]);d.minFilter=d.magFilter=THREE.LinearFilter;d.generateMipmaps=false;d.needsUpdate=true;for(const t of[a,b,d]){await quiet();R.initTexture(t)}
  const s=this.s=new THREE.Scene();s.background=new THREE.Color('#000');this.c=cam(30,.05,60);const gx=phone?300:low?480:560,gy=phone?202:low?324:378,g=new THREE.PlaneGeometry(1,1,gx,gy);this.u={img:{value:a},bg:{value:b},dep:{value:d},rise:{value:0},heat:{value:0},cool:{value:0}};
  const mk=(back)=>{const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:this.u,toneMapped:false,side:THREE.DoubleSide,defines:back?{BACK:1}:{},vertexShader:`uniform sampler2D dep;uniform float rise;varying vec2 v;varying float z;
    void main(){v=uv;vec3 e=texture2D(dep,uv).rgb;
    #ifdef BACK
    float d=e.g*0.+e.g;
    #else
    float d=e.r;
    #endif
    z=d;float Z=mix(2.6,1.55+d*5.4,rise);vec2 r=(uv-.5)*vec2(1.482,1.)*1.02;vec3 P=vec3(r*Z,-Z);gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);}`,
   fragmentShader:`uniform sampler2D img,bg,dep;uniform float heat,cool,rise;varying vec2 v;varying float z;
    void main(){
    #ifndef BACK
    vec2 a=dFdx(v),b=dFdy(v);float det=a.x*b.y-a.y*b.x;vec2 gz=vec2(dFdx(z)*b.y-dFdy(z)*a.y,dFdy(z)*a.x-dFdx(z)*b.x)/(abs(det)<1e-12?1e-12:det);if(length(gz)>11.&&rise>.02)discard;
    vec3 c=texture2D(img,v).rgb;
    #else
    vec3 c=texture2D(bg,v).rgb*.9;
    #endif
    float k=clamp(z*1.15,0.,1.);vec3 h=k<.12?mix(vec3(1.,.98,.62),vec3(1.,.62,.16),k/.12):k<.34?mix(vec3(1.,.62,.16),vec3(.88,.20,.38),(k-.12)/.22):mix(vec3(.88,.20,.38),vec3(.20,.06,.48),(k-.34)/.66);
    float l=dot(c,vec3(.3,.6,.1));float on=smoothstep(-.06,.06,heat*1.2-v.x-.08)*(1.-smoothstep(-.10,.10,cool*1.3-k-.1));c=mix(c,h*(.62+l*.75),on);c+=vec3(1.,.9,.6)*exp(-abs(heat*1.2-v.x-.08)*120.)*step(.001,heat)*step(heat,.999);gl_FragColor=vec4(c,1.);}`}));m.frustumCulled=false;return m};
  const back=mk(true);back.renderOrder=0;s.add(back);const front=mk(false);front.renderOrder=1;s.add(front);this.back=back;back.material.polygonOffset=true;back.material.polygonOffsetFactor=2;back.material.polygonOffsetUnits=40},
 draw(p){const u=this.u,c=this.c,rise=ss(.30,.52,p);u.heat.value=ss(.10,.32,p);u.cool.value=ss(.52,.70,p);u.rise.value=rise;this.back.visible=rise>.02;
  const asp=W/H,fit=asp>1.482?1.02*1.482/asp:1.02,fov=2*Math.atan(fit/2)*180/Math.PI;const yaw=rise*(lerp(-.24,.25,ss(.36,1,p))+Math.sin(T*.35)*.03),pitch=rise*(.10+Math.sin(T*.27)*.015),piv=V(tall?.05:0,-.12,-2.55),back=rise*(tall?1.9:.55),o=V(0,0,2.55+back);o.applyAxisAngle(V(1,0,0),-pitch).applyAxisAngle(V(0,1,0),yaw);c.position.copy(piv).add(o);const look=piv.clone().lerp(V(0,0,-2.55),1-rise);if(rise===0)c.position.set(0,0,0);else c.position.lerp(V(0,0,0),1-ss(0,.25,rise));c.lookAt(look);aim(c,fov);R.render(this.s,c)}};

/* ============ sentiment: three people, three reviews ============ */
const HEADS=[['Female_Adult_05_h',15619,84807,'#3d5a80'],['Male_Adult_14_h',11448,65589,'#7a2e2a'],['Female_Adult_15_h',19939,108087,'#ffc31f']];
const mood={async load(){const s=this.s=new THREE.Scene();this.c=cam(24,.05,30);this.bg=new THREE.Color();s.background=this.bg;s.add(this.h=new THREE.HemisphereLight('#ffffff','#8a6a5a',1.35));const k=new THREE.DirectionalLight('#fff1e0',2.9);k.position.set(-1.6,2.2,2.6);k.castShadow=false;s.add(k);s.add(k.target);this.k=k;const r=this.r=new THREE.DirectionalLight('#ffffff',2.4);r.position.set(2.4,1.6,-2.2);s.add(r);s.add(r.target);
  this.m=await Promise.all(HEADS.map(async([n,v,i],q)=>{const[d,map]=await Promise.all([unpack({n,kind:'head',v,i}),tex(n+'.webp',true,false,phone?1024:0)]),g=new THREE.BufferGeometry(),A=x=>new THREE.BufferAttribute(x,3);await quiet();R.initTexture(map);g.setAttribute('position',A(d.pos));g.setAttribute('normal',A(d.nor));g.setAttribute('uv',new THREE.BufferAttribute(d.uv,2,true));g.setIndex(new THREE.BufferAttribute(d.index,1));g.morphTargetsRelative=true;g.morphAttributes.position=[A(d.p1),A(d.p2)];g.morphAttributes.normal=[A(d.n1),A(d.n2)];const p0=d.pos;
   const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map,roughness:.62,alphaTest:.4,alphaToCoverage:true,side:THREE.DoubleSide}));m.position.x=q*2;m.frustumCulled=false;let top=0;for(let j=1;j<v*3;j+=3)top=Math.max(top,p0[j]);m.position.y=-top+.12;s.add(m);return m}))},
 at(p){return p<.5?ss(.27,.40,p):1+ss(.58,.71,p)},
 draw(p){const a=this.at(p),i=Math.floor(a),f=a-i,C=HEADS.map(h=>new THREE.Color(h[3]));this.bg.copy(C[i]).lerp(C[Math.min(2,i+1)],f);const feel=[ss(.10,.24,p),ss(.42,.55,p),ss(.74,.90,p)];
  this.m.forEach((m,j)=>{m.visible=Math.abs(j-a)<.99;const b=Math.max(0,1-Math.abs(((T+j*1.3)%3.7)-.12)/.10);m.morphTargetInfluences[0]=feel[j];m.morphTargetInfluences[1]=clamp(b)*.95;m.rotation.y=Math.sin(T*.5+j*2)*.05+[.16,-.05,.14][j]*(1-feel[j]*.6)+(tall?0:.12);m.rotation.x=[.10,.0,-.05][j]*feel[j]+Math.sin(T*.7+j)*.012});
  const c=this.c,x=a*2;this.k.position.x=x-1.6;this.k.target.position.x=x;this.r.position.x=x+2.4;this.r.target.position.x=x;this.k.target.updateMatrixWorld();this.r.target.updateMatrixWorld();c.position.set(x,-.02,tall?1.75:1.28);c.lookAt(x,-.05,0);aim(c,24);c.projectionMatrix.elements[8]=tall?0:-.40;c.projectionMatrix.elements[9]=tall?.10:-.02;R.render(this.s,c)}};

/* ============ the way here: a train across shallow water ============ */
const STOPS=7,GAP=34;
const path={async load(){const d=await Promise.all(NAMES.map(person)),s=this.s=new THREE.Scene();this.c=cam(26,.5,300);s.add(new THREE.HemisphereLight('#ffe9dc','#7a86c8',1.7));const l=this.l=new THREE.DirectionalLight('#ffd0a0',3.3);l.position.set(14,9,16);l.castShadow=true;l.shadow.mapSize.set(1024,1024);Object.assign(l.shadow.camera,{left:-20,right:20,top:10,bottom:-6,near:1,far:60});l.shadow.bias=-.0008;l.shadow.normalBias=.04;s.add(l);s.add(l.target);
  const std=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.6,...o}),add=(p,g,m,x=0,y=0,z=0,sh=true)=>{const q=new THREE.Mesh(g,m);q.position.set(x,y,z);q.castShadow=q.receiveShadow=sh;p.add(q);return q};
  const rr=(sh,x,y,w,h,r)=>{r=Array.isArray(r)?r:[r,r,r,r];sh.moveTo(x+r[0],y);sh.lineTo(x+w-r[1],y);sh.quadraticCurveTo(x+w,y,x+w,y+r[1]);sh.lineTo(x+w,y+h-r[2]);sh.quadraticCurveTo(x+w,y+h,x+w-r[2],y+h);sh.lineTo(x+r[3],y+h);sh.quadraticCurveTo(x,y+h,x,y+h-r[3]);sh.lineTo(x,y+r[0]);sh.quadraticCurveTo(x,y,x+r[0],y);return sh};
  const cream=std('#fff7ea',{roughness:.42}),blue=std('#2b6cc9',{roughness:.42}),dark=std('#27304a'),warm=new THREE.MeshBasicMaterial({color:new THREE.Color('#ffd9a0').multiplyScalar(1.25)}),inside=std('#ffe3bd',{emissive:'#ffb46a',emissiveIntensity:.55}),glass=new THREE.MeshStandardMaterial({color:'#bcd8ff',transparent:true,opacity:.16,roughness:.05,metalness:.2}),rail=std('#8a6f63');
  const L=11.4,Hh=2.75,D=2.7,train=this.train=new THREE.Group();s.add(train);
  const car=(X,nose)=>{const g=new THREE.Group();g.position.set(X,.62,0);train.add(g);const rad=nose>0?[.22,.5,1.25,.35]:nose<0?[.5,.22,.35,1.25]:[.22,.22,.35,.35];
   const side=(z,fz)=>{const o=rr(new THREE.Shape(),-L/2,0,L,Hh,rad);const win=[];for(let k=0;k<6;k++){const w=1.18,x=-4.72+k*1.64+(k>2?.62:0);win.push(x);const h=new THREE.Path();rr(h,x,1.18,w,1.02,.2);o.holes.push(h)}const e=new THREE.ExtrudeGeometry(o,{depth:.1,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2,curveSegments:10});add(g,e,cream,0,0,z);return win};
   const win=side(D/2-.1);side(-D/2);const band=rr(new THREE.Shape(),-L/2+.04,.34,L-.08,.46,.08);add(g,new THREE.ExtrudeGeometry(band,{depth:.03,bevelEnabled:false}),blue,0,0,D/2+.035,false);
   const pr=rr(new THREE.Shape(),-L/2+.02,0,L-.04,Hh,rad),top=pr.getPoints(16);/* roof and ends: the outline swept across the width */const G=[],I=[],n=top.length;for(const q of top)for(let k=0;k<=8;k++){const a=k/8*2-1;const bulge=q.y>1.6?(1-a*a)*.24*ss(1.6,Hh,q.y):0;G.push(q.x,q.y+bulge,a*(D/2-.06))}for(let a=0;a<n;a++)for(let k=0;k<8;k++){const A=a*9+k,B=((a+1)%n)*9+k;I.push(A,B,A+1,B,B+1,A+1)}const sw=new THREE.BufferGeometry();sw.setAttribute('position',new THREE.Float32BufferAttribute(G,3));sw.setIndex(I);sw.computeVertexNormals();add(g,sw,std('#fff7ea',{roughness:.45,side:THREE.DoubleSide}));
   add(g,new THREE.PlaneGeometry(L-.4,1.9),inside,0,1.35,-D/2+.16,false);add(g,new THREE.PlaneGeometry(L-.4,D-.3),inside,0,.36,0,false).rotation.x=-Math.PI/2;for(let k=0;k<3;k++)add(g,new THREE.BoxGeometry(2.2,.05,.3),warm,-3.4+k*3.4,2.45,0,false);
   for(const x of win){const h=new THREE.Shape();rr(h,x,1.18,1.18,1.02,.2);add(g,new THREE.ShapeGeometry(h),glass,0,0,D/2-.06,false);add(g,new THREE.BoxGeometry(1.0,.75,.12),std('#2b6cc9'),x+.59,.98,-.85,false)}
   for(const dx of[0]){const o=rr(new THREE.Shape(),dx-.02,.12,.74,2.2,.12),h=new THREE.Path();rr(h,dx+.12,1.15,.46,.98,.1);o.holes.push(h);add(g,new THREE.ExtrudeGeometry(o,{depth:.02,bevelEnabled:false}),std('#e9eef7',{roughness:.4}),0,0,D/2+.04,false)}
   for(const x of[-3.7,3.7]){add(g,new THREE.BoxGeometry(2.4,.34,1.9),dark,x,-.14,0);for(const w of[-.75,.75]){const q=add(g,new THREE.CylinderGeometry(.36,.36,.16,24),dark,x+w,-.24,D/2-.45);q.rotation.x=Math.PI/2}}
   if(nose){const lamp=add(g,new THREE.SphereGeometry(.13,16,12),new THREE.MeshBasicMaterial({color:new THREE.Color('#fff2c8').multiplyScalar(1.6)}),nose*(L/2-.02),.62,.7,false)}return win};
  car(-5.95,-1);car(5.95,1);add(train,new THREE.BoxGeometry(.7,1.9,2),dark,0,1.75,0);
  /* passengers, and people waiting at the stops */
  this.rail=new THREE.Group();s.add(this.rail);add(this.rail,new THREE.BoxGeometry(400,.09,.1),rail,0,.02,1.0,false);add(this.rail,new THREE.BoxGeometry(400,.09,.1),rail,0,.02,-.6,false);const sl=new THREE.InstancedMesh(new THREE.BoxGeometry(.24,.08,2.3),std('#5c463f'),260);const M=new THREE.Matrix4();for(let i=0;i<260;i++)sl.setMatrixAt(i,M.makeTranslation((i-130)*1.1,-.03,.2));this.rail.add(sl);this.sl=sl;
  const per=NAMES.map(()=>[]);[-9.6,-6.3,-3.1,3.0,6.2,9.9].forEach((x,i)=>per[(i*3+1)%10].push({train:1,x,y:.98,z:-.15-(i%2)*.4,h:(i%3-1)*.7}));for(let i=0;i<STOPS;i++){const k=i===0||i===3||i===6?2:1;for(let j=0;j<k;j++)per[(i*2+j*5)%10].push({x:i*GAP-3.0+j*1.0-(i%2)*1.2,y:.62,z:3.5+j*.35,h:Math.PI+(rnd(i,j)-.5)*1.5+(j?.5:-.3)})}
  this.per=per;this.pm=per.map((g,n)=>{if(!g.length)return null;const m=crowdMesh(d[n],g.length,'#fff',true);g.forEach((o,k)=>m.who.setXYZW(k,0,0,1,0));s.add(m);return m});
  const deck=std('#c9a27e',{roughness:.85}),leg=std('#7b5c4b'),iron=std('#23407c',{roughness:.5});for(let i=0;i<STOPS;i++){const g=new THREE.Group();g.position.set(i*GAP,0,3.9);s.add(g);const o=rr(new THREE.Shape(),-5.4,-1.5,10.8,3,.35);const q=add(g,new THREE.ExtrudeGeometry(o,{depth:.16,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:3}),deck,0,.42,0);q.rotation.x=-Math.PI/2;for(const x of[-4.6,-1.6,1.6,4.6])for(const z of[-1.1,1.1])add(g,new THREE.CylinderGeometry(.09,.11,1.4,10),leg,x,-.2,z);
   const lx=4.2;add(g,new THREE.CylinderGeometry(.05,.075,3.5,12),iron,lx,2.3,-.7);const ar=add(g,new THREE.TorusGeometry(.42,.035,10,24,Math.PI),iron,lx-.42,4.03,-.7);add(g,new THREE.SphereGeometry(.17,20,14),new THREE.MeshBasicMaterial({color:new THREE.Color('#ffe7b0').multiplyScalar(1.35)}),lx-.84,3.9,-.7,false);
   add(g,new THREE.BoxGeometry(2.1,.09,.5),std('#a5563f'),1.2,1.05,-.6);add(g,new THREE.BoxGeometry(2.1,.42,.07),std('#a5563f'),1.2,1.45,-.86);for(const x of[.35,2.05])add(g,new THREE.BoxGeometry(.08,.5,.45),iron,x,.8,-.6)}
  this.two=[lite?2:4,phone?2:4].map(samples=>new THREE.WebGLRenderTarget(4,4,{samples,type:THREE.HalfFloatType}));this.rt=this.two[0];this.u={img:{value:this.rt.texture},wl:{value:.5},t:{value:0},R:{value:new THREE.Vector2()}};
  this.post=quadScene(new THREE.ShaderMaterial({transparent:true,depthTest:false,toneMapped:false,uniforms:this.u,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`precision highp float;varying vec2 q;uniform sampler2D img;uniform float wl,t;uniform vec2 R;
   vec3 enc(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
   float n(vec2 p){return sin(p.x*1.3+sin(p.y*1.7+t)*1.4)*.5+sin(p.x*2.9-p.y*2.1+t*1.3)*.3;}
   void main(){vec4 a=texture2D(img,q);vec3 c=a.a>0.?a.rgb/a.a:vec3(0.);c=c/(1.+max(c-.8,0.)*.9);c=enc(c);float A=a.a;
    if(q.y<wl){float d=(wl-q.y);vec2 u=vec2(q.x*R.x/R.y*34./(1.+d*9.),d*150./(1.+d*5.));vec2 o=vec2(n(u)*.0045,n(u.yx+4.)*.010)*(.25+d*9.);vec4 b=texture2D(img,vec2(q.x+o.x,wl+d*1.03+o.y));vec3 e=b.a>0.?enc(b.rgb/b.a):vec3(0.);e=mix(e*vec3(.80,.74,.92),vec3(.62,.50,.78),.20+d*.9);float k=b.a*.74*exp(-d*3.2)*step(wl+d*1.03,1.);
     float under=step(.5,A)*exp(-d*90.);c=mix(e,c,under);A=mix(k,A,under);}
    gl_FragColor=vec4(c*A,A);}`,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}))},
 x(p){return lerp(-24,(STOPS-1)*GAP+3,p)},
 draw(p){const x=this.x(p),c=this.c,z=tall?50:35,y=2.3,hor=1-2*(tall?.60:.62);aim(c,26);const f=1/Math.tan(13*Math.PI/180);c.position.set(x,y,z);c.rotation.set(0,0,0);c.projectionMatrix.elements[9]=-hor;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld();
  const tx=x+(tall?-1.5:-2.5)+Math.sin(T*.35)*.35;this.train.position.set(tx,Math.sin(T*7)*.008*this.go,.2);this.rail.position.x=Math.round(x/1.1)*1.1;this.l.position.set(x+12,9,17);this.l.target.position.set(x,1,0);this.l.target.updateMatrixWorld();
  const M=new THREE.Matrix4(),q=new THREE.Quaternion(),Y=V(0,1,0);this.per.forEach((g,n)=>{const m=this.pm[n];if(!m)return;g.forEach((o,k)=>m.setMatrixAt(k,M.compose(V(o.train?tx+o.x:o.x,o.y,o.z+(o.train?.2:0)),q.setFromAxisAngle(Y,o.h),V(1,1,1))));m.instanceMatrix.needsUpdate=true});
  this.rt=this.two[REST?1:0];this.u.img.value=this.rt.texture;if(this.rt.width!==W||this.rt.height!==H)this.rt.setSize(W,H);if(this.lp===undefined||Math.abs(p-this.lp)>1e-5){this.lp=p;this.due=true}if(this.due&&(!lite||snap||REST||fr%3===0)){this.due=false;shade()}const back=practice?null:Sky.look();R.setRenderTarget(this.rt);R.setClearColor(0,0);R.clear();R.render(this.s,c);R.setRenderTarget(OUT);const w=V(x,0,.6).project(c);this.u.wl.value=w.y*.5+.5;this.u.t.value=T*1.4;this.u.R.value.set(W,H);copy(practice?plain.path:back);R.autoClear=false;R.render(this.post,flat);R.autoClear=true},
 go:1,where(i){const v=V(i*GAP,5.0,0).project(this.c);return[(v.x*.5+.5)*vw,(.5-v.y*.5)*vh]}};

/* ============ the two worlds that are pure shader ============ */
const shaderWorld=(id,fs)=>({async load(){this.s=quadScene(new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,toneMapped:false,uniforms:this.u={R:{value:new THREE.Vector2()},t:{value:0},prog:{value:0}},vertexShader:'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}',fragmentShader:shader(fs)}));this.s.children[0].geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(9),3));this.c=flat},draw(p){this.u.R.value.set(W,H);this.u.t.value=T;this.u.prog.value=p;R.render(this.s,flat)}});
const seals=shaderWorld('seals','orbfs'),veil=shaderWorld('veil','veilfs');

/* ============ targets ============ */
/* these hold finished pictures, in screen colours */
const target=o=>{const t=new THREE.WebGLRenderTarget(4,4,{colorSpace:THREE.SRGBColorSpace,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});t.isXRRenderTarget=true;t.texture.internalFormat='RGBA8';return t};
/* two sets: one for reading (always full size, best edges), one for while the page is moving */
const set=()=>{const S=n=>[0,1].map(()=>target({samples:n,depthBuffer:true}));return S},pool=[{soft:set()(0),hard:set()(lite?2:4)},{soft:set()(0),hard:set()(phone?2:4)}],tiny=target({samples:lite?2:4,depthBuffer:true});tiny.setSize(48,30);
const blend=target({samples:0,depthBuffer:false});
const SMOOTH=new Set(['axis','churn','land','mood']);let CW=1,CH=1,REST=true,Q=()=>1;
const held=[null,null];
const flatCol={seals:'#120a35',veil:'#ffffff',axis:'#ff6a2b',churn:'#0b5a43',land:'#02040a',depth:'#000000',mood:'#3d5a80',path:'#8d86d8',me:'#f4412c'},plain={};
for(const k in flatCol){const c=new THREE.Color(flatCol[k]).convertLinearToSRGB(),t=new THREE.DataTexture(new Uint8Array([c.r*255,c.g*255,c.b*255,255].map(Math.round)),1,1);t.needsUpdate=true;plain[k]=t}
const skyTex={};for(const n of['word','look']){const x=skyTex[n]=new THREE.Texture(),q=R.properties.get(x);q.__webglInit=true;q.__version=0;x.version=0}
const cp={img:{value:null}},cpS=quadScene(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:cp,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D img;varying vec2 q;void main(){gl_FragColor=vec4(texture2D(img,q).rgb,1.);}'}));
const copy=t=>{cp.img.value=t;R.render(cpS,flat)};
/* the sky is his own WebGL code: it borrows the same graphics context, then hands it back clean */
function skyPicture(s,k=1,use='word'){const w=Math.round(CW*k),h=Math.round(CH*k);gl.bindVertexArray(null);for(const k of[gl.DEPTH_TEST,gl.CULL_FACE,gl.BLEND,gl.SCISSOR_TEST,gl.STENCIL_TEST])gl.disable(k);gl.colorMask(true,true,true,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL);gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
 const t=Sky.draw(s.word,s.zoom,s.rise,s.dusk,w,h,vw,use);R.resetState();R.properties.get(skyTex[use]).__webglTexture=t;return skyTex[use]}
Sky.look=()=>skyPicture({word:'',zoom:1,rise:0,dusk:1.8},Math.min(lite?.8:1,Q('path')),'look');

/* ============ from one page to the next ============ */
const mixU={a:{value:null},b:{value:null},e:{value:0},t:{value:0},kind:{value:0},R:{value:new THREE.Vector2()},quad:{value:[0,1,2,3].map(()=>new THREE.Vector2())},k:{value:1},sharp:{value:0}};
const mixS=quadScene(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:mixU,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`precision highp float;varying vec2 q;uniform sampler2D a,b;uniform float e,t,k,sharp;uniform int kind;uniform vec2 R;uniform vec2 quad[4];
 float h(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 float fb(vec2 p){return n(p)*.55+n(p*2.1+3.)*.28+n(p*4.3+7.)*.17;}
 vec2 M(vec2 u){return 1.-abs(1.-mod(u,2.));}
 vec3 A(vec2 u){return texture2D(a,M(u)).rgb;} vec3 B(vec2 u){return texture2D(b,M(u)).rgb;}
 float S(float x){x=clamp(x,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
 void main(){vec2 as=vec2(R.x/R.y,1.);vec3 c;float s=S(e);
  if(kind==0){c=texture2D(a,q).rgb;if(sharp>0.){vec2 o=1./vec2(textureSize(a,0));vec3 n1=texture2D(a,q+vec2(o.x,0.)).rgb,n2=texture2D(a,q-vec2(o.x,0.)).rgb,n3=texture2D(a,q+vec2(0.,o.y)).rgb,n4=texture2D(a,q-vec2(0.,o.y)).rgb;c=clamp(c+(c*4.-n1-n2-n3-n4)*.16,min(c,min(min(n1,n2),min(n3,n4))),max(c,max(max(n1,n2),max(n3,n4))));}}
  else if(kind==1){vec2 p=vec2(q.x,1.-q.y)*R;float d=1e9,g=1.;for(int i=0;i<4;i++){vec2 u=quad[i],v=quad[i==3?0:i+1],w=v-u;d=min(d,(w.x*(p.y-u.y)-w.y*(p.x-u.x))/max(length(w),1e-3));}float m=smoothstep(-.7,.7,d);c=mix(texture2D(a,q).rgb,texture2D(b,(q-.5)/k+.5).rgb,m);}
  else if(kind==2){vec2 o=vec2(.5)+(R.x<R.y?vec2(0.,.05):vec2(.04,.04))*min(R.x,R.y)/R;vec2 v=(q-o)*as;float r=length(v),rad=s*(length(as)*.62+.35)-.05;float ed=rad+(fb(v*2.6+t*.15)-.5)*.16*sin(3.14*s);float ring=exp(-pow((r-ed)*7.,2.))*sin(3.14*clamp(e,0.,1.));
   c=mix(A(q-v/as*ring*.22),B(q),smoothstep(ed+.05,ed-.10,r));c+=vec3(.62,.42,1.)*ring*.75+vec3(1.)*exp(-pow((r-ed)*18.,2.))*sin(3.14*e)*.6;}
  else if(kind==3){float x=q.x*as.x,w=(sin(x*2.1+t*.7)*.045+sin(x*4.7-t*.9+1.)*.020)*sin(3.14*clamp(e*1.05,0.,1.));float y0=s*1.42-.16+w+(q.x-.5)*.16*sin(3.14*s);float d=q.y-y0;
   if(d>0.){float f=exp(-d*6.)*sin(3.14*min(e*1.2,1.));vec2 u=vec2(q.x+cos(x*2.1+t*.7)*.03*f,y0+d*(1.+f*.9)-s*.0);c=A(u);float fold=.5+.5*sin(d*34.-1.2+w*30.);c*=1.-f*.30*fold;c+=vec3(.10,.11,.16)*f*(1.-fold);c=mix(c,vec3(.72,.76,.97),smoothstep(.030,.0,d)*.55);}
   else{c=B(q);c*=1.-.42*exp(d*11.)*sin(3.14*clamp(e*1.02,0.,1.));}}
  else if(kind==4){float bl=sin(3.14*s);vec3 x=vec3(0),y=vec3(0);vec2 v=q-.5;float za=1./(1.+s*1.9),zb=1.+(1.-s)*.55;float j=h(gl_FragCoord.xy)*.125;for(int i=0;i<8;i++){float f=float(i)/8.+j;x+=A(.5+v*za*(1.-f*.22*bl));y+=B(.5+v*zb*(1.-f*.20*bl));}c=mix(x,y,smoothstep(.34,.68,s))/8.;}
  else if(kind==5){float bl=sin(3.14*s)*.16,m=0.;vec3 x=vec3(0);float j=h(gl_FragCoord.xy)/8.;for(int i=0;i<8;i++){float o=s+(float(i)/8.+j-.5)*bl,y=q.y+o;float g=smoothstep(.86,1.14,y);x+=mix(A(vec2(q.x,min(y,1.))),B(vec2(q.x,max(y-1.,0.))),g);}c=x/8.;}
  else if(kind==6){vec3 x=A(.5+(q-.5)*(1.-s*.10)),y=B(.5+(q-.5)*(1.08-s*.08));float l=dot(x,vec3(.3,.6,.1)),g=l*.55+fb(q*as*3.)*.45;float m=smoothstep(g-.20,g+.20,s*1.5-.25);c=mix(x,y,m);c+=vec3(1.,.72,.35)*m*(1.-m)*.55;}
  else if(kind==7){float w=fb(vec2(q.y*2.4,t*.10+e))*.34+sin(q.y*5.+t*.6)*.03;float x0=s*1.62-.22-w*(.35+.65*sin(3.14*s));float d=(x0-q.x)*as.x;float z=exp(-abs(d)*7.)*sin(3.14*clamp(e,0.,1.));vec3 x=A(q+vec2(z*.10,0.)),y=B(q-vec2(z*.12,0.));c=mix(x,y,smoothstep(-.006,.006,d));c*=1.-.28*exp(-max(-d,0.)*16.)*step(d,0.)*sin(3.14*e);c+=vec3(.20)*exp(-pow((d-.02)*34.,2.))*sin(3.14*e);}
  else if(kind==8){float x=q.x*as.x,am=sin(3.14*clamp(e,0.,1.));float y0=s*1.24-.10+(sin(x*3.1+t*1.5)*.022+sin(x*7.3-t*2.1)*.010+(fb(vec2(x*2.,t*.4))-.5)*.05)*am;float d=y0-q.y;if(d<0.)c=A(q+vec2(0.,exp(d*18.)*.02*am));else{vec2 rf=vec2(sin(q.y*40.+t*3.+x*6.),cos(x*30.-t*2.))*.010*exp(-d*3.)*am;vec3 u=A(q+rf*1.6+vec2(0.,.02*am));u=mix(u*vec3(.55,.62,.95),vec3(.30,.34,.80),smoothstep(0.,.5,d));c=mix(u,B(q+rf*.6),smoothstep(.02,.42,d)*mix(1.,1.,s)+smoothstep(.85,1.,e)*(1.-smoothstep(.02,.42,d)));}c+=vec3(1.,.93,.88)*exp(-pow(d*110.,2.))*.75*am;}
  else if(kind==9){float bl=sin(3.14*s)*.42;vec3 x=vec3(0);float j=h(gl_FragCoord.xy)/12.;for(int i=0;i<12;i++){float X=q.x+s+(float(i)/12.+j-.5)*bl;x+=X<1.?A(vec2(X,q.y)):B(vec2(X-1.,q.y));}c=x/12.;}
  else{vec2 v=q*as;float f=fb(v*2.2+vec2(t*.05,-e*.9))*.75+(1.-q.y)*.25;float m=smoothstep(f-.10,f+.10,s*1.32-.16);float rim=m*(1.-m)*4.;c=mix(A(q+vec2(0.,rim*.03)),B(q),m);c=mix(c,vec3(1.,.93,.95),rim*.62);}
  c+=(h(gl_FragCoord.xy+t)-.5)/300.;gl_FragColor=vec4(c,1.);}`}));

const all={seals,veil,axis,churn,land,depth,mood,path},state={};
const load=id=>state[id]??=(async()=>{const w=all[id];await w.load();await quiet();R.setRenderTarget(tiny);if(w.s&&w.c&&R.compileAsync)await R.compileAsync(w.s,w.c).catch(()=>{});await quiet();
  /* one practice drawing at stamp size, so the first real one is instant */
  const o=[W,H,snap,OUT];W=48;H=30;snap=true;practice=true;OUT=tiny;shade();R.setRenderTarget(tiny);w.draw(id==='land'?.1:.3);await 0;if(id==='land'){R.setRenderTarget(tiny);w.draw(.5)}practice=false;[W,H,snap,OUT]=o;R.setRenderTarget(null);if(w===churn)w.G.forEach(g=>g.forEach(q=>{q.d=0;q.v=0}));w.lp=undefined;w.once=false;w.ready=true})().catch(e=>{console.warn(id,e)});
function picture(i,{id,p,sky}){if(sky)return Sky.ok?skyPicture(sky,Q('sky')):plain.veil;const w=all[id];if(!w)return plain[id];if(!w.ready){load(id);return plain[id]}
 const rt=pool[REST?1:0][SMOOTH.has(id)?'hard':'soft'][i],k=Q(id),w0=W,h0=H;W=Math.round(W*k);H=Math.round(H*k);if(rt.width!==W||rt.height!==H)rt.setSize(W,H);OUT=rt;R.setRenderTarget(rt);w.draw(p);W=w0;H=h0;return rt.texture}
return{R,all,load,maxed:lite,async loadAll(done){let n=0;for(const id of['seals','veil','axis','churn','land','depth','mood','path']){await load(id);done?.(++n/8)}},
 warm(){R.setRenderTarget(null);mixU.a.value=mixU.b.value=plain.me;R.compile(mixS,flat)},
 /* A is the page being left, B the one arriving, e how far along (0 to 1) */
 frame({A,B,e=0,kind=0,quad,k=1},o){fr++;T=o.T;dt=o.dt;snap=!!o.snap;vw=o.vw;vh=o.vh;tall=vh>vw;REST=!!o.rest;Q=o.quality;const z=Math.min(o.dpr,2,Math.sqrt(o.budget/(vw*vh)));W=CW=Math.max(2,Math.round(vw*z));H=CH=Math.max(2,Math.round(vh*z));if(canvas.width!==W||canvas.height!==H)R.setSize(W,H,false);
  /* while two pages share the screen, refresh them in turns: the picture still moves every frame, at half the work.
     and a scene where nothing moves is drawn once and kept */
  const draw=(i,x)=>{const t=picture(i,x),w=all[x.id];held[i]={id:x.id,t,W,H,p:x.p,rest:REST,q:Q(x.sky?'sky':x.id),ready:!!x.sky||x.id==='me'||w.ready};return t},keep=(i,x)=>{const h=held[i];return h&&h.id===x.id&&h.W===W&&h.H===H&&h.rest===REST&&h.q===Q(x.sky?'sky':x.id)&&h.ready};
  let a,b=null;if(!B)a=!snap&&keep(0,A)&&held[0].p===A.p&&all[A.id]?.idle?held[0].t:draw(0,A);else{const turn=fr&1;a=!snap&&turn&&keep(0,A)?held[0].t:draw(0,A);b=!snap&&!turn&&keep(1,B)?held[1].t:draw(1,B)}
  const u=mixU,m=B&&!REST?Q('mix'):1,small=m<.97,w=small?Math.round(W*m):W,h=small?Math.round(H*m):H;u.a.value=a;u.b.value=b||a;u.e.value=e;u.t.value=T;u.kind.value=B?kind:0;u.R.value.set(w,h);u.sharp.value=!B&&!A.sky&&!REST&&Q(A.id)<.97?1:0;if(!B&&A.sky&&!REST&&Q('sky')<.97)u.sharp.value=1;if(quad){quad.forEach((q,i)=>u.quad.value[i].set(q[0]/vw*w,q[1]/vh*h));u.k.value=k}OUT=null;
  if(small){if(blend.width!==w||blend.height!==h)blend.setSize(w,h);R.setRenderTarget(blend);R.render(mixS,flat);u.a.value=blend.texture;u.b.value=plain.path;u.kind.value=0;u.sharp.value=1;u.R.value.set(W,H)}
  R.setRenderTarget(null);R.render(mixS,flat)}}}
