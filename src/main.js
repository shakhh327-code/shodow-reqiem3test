import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $ = id => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x78827d);
scene.fog = new THREE.FogExp2(0x78827d, 0.012);
const camera = new THREE.PerspectiveCamera(58, innerWidth/innerHeight, .1, 260);
const renderer = new THREE.WebGLRenderer({antialias:false, powerPreference:'high-performance', alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('game').appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xc9d8d2, 0x202923, 1.7));
const key = new THREE.DirectionalLight(0xffdfbd, 2.2); key.position.set(-25,38,18); key.castShadow=true; key.shadow.mapSize.set(1024,1024); key.shadow.camera.left=-35; key.shadow.camera.right=35; key.shadow.camera.top=35; key.shadow.camera.bottom=-35; scene.add(key);
const fill = new THREE.DirectionalLight(0x8db8c0,.55); fill.position.set(20,12,-20); scene.add(fill);
const loader = new GLTFLoader();
const clock = new THREE.Clock();
const world = new THREE.Group(); scene.add(world);
const state = {started:false, locked:true, hp:100, mp:60, yaw:0, pitch:.28, joy:{x:0,y:0}, attackCd:0, dashCd:0, dialogueIndex:0, dialogueOpen:false, dialogueFocus:null, statueNear:false, enemyNear:false};
let player, playerMixer, playerActions={}, currentAction, enemy, enemyMixer, enemyActions={}, statue, sword;
const dialogueLines = [
 {fa:'وقتی کسی رنجی را واقعاً درک کند، دیگر به‌آسانی درباره درد دیگران قضاوت نمی‌کند.', en:'When someone truly understands suffering, they no longer judge another’s pain so easily.'},
 {fa:'درد، اگر ما را نابود نکند، می‌تواند ما را بالغ‌تر کند؛ اما بلوغ یعنی خودمان بیندیشیم و انتخاب کنیم.', en:'Pain can mature us if it does not destroy us. But maturity means thinking and choosing for ourselves.'},
 {fa:'شاید روزی بتوانیم رنج یکدیگر را بشنویم، نه برای آن‌که پاسخ بدهیم؛ برای آن‌که بفهمیم.', en:'Perhaps one day we will listen to one another’s suffering—not to answer, but to understand.'},
 {fa:'تنها آن‌وقت است که می‌توان از صلح گفت. عدالت از فهمیدن درد دیگری آغاز می‌شود.', en:'Only then can we speak of peace. Justice begins with understanding another person’s pain.'}
];

function toast(message){$('toast').textContent=message;$('toast').classList.remove('hidden');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.add('hidden'),2400)}
function setLocked(value){state.locked=value; for(const id of ['attackBtn','dashBtn','interactBtn']) $(id).disabled=value; $('touchControls').style.pointerEvents=value?'none':'auto';}
function showDialogue(){state.dialogueOpen=true;state.dialogueFocus=statue?statue.position.clone():null;state.dialogueIndex=0;setLocked(true);$('dialogue').classList.remove('hidden');$('interactBtn').classList.add('hidden');renderDialogue()}
function renderDialogue(){const line=dialogueLines[state.dialogueIndex];$('speaker').textContent='صدای مجسمه';$('faLine').textContent='«'+line.fa+'»';$('enLine').textContent='“'+line.en+'”';$('nextLine').textContent=state.dialogueIndex===dialogueLines.length-1?'پایان':'ادامه';
 // Browser TTS is a temporary development fallback; final recorded/AI voice assets are not bundled yet.
 if('speechSynthesis' in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(line.fa);u.lang='fa-IR';u.rate=.88;u.pitch=.72;speechSynthesis.speak(u);}}
function closeDialogue(){if('speechSynthesis'in window)speechSynthesis.cancel();$('dialogue').classList.add('hidden');state.dialogueOpen=false;state.dialogueFocus=null;setLocked(false);toast('کنترل‌ها دوباره فعال شدند.');}
$('nextLine').addEventListener('click',()=>{if(state.dialogueIndex<dialogueLines.length-1){state.dialogueIndex++;renderDialogue()}else closeDialogue()});

function fitModel(root, targetHeight){const box=new THREE.Box3().setFromObject(root);const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());const scale=targetHeight/Math.max(size.y,.001);root.scale.setScalar(scale);root.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){o.material.side=THREE.FrontSide}}});}
async function loadCharacter(path,height){const gltf=await loader.loadAsync(path);const root=gltf.scene;fitModel(root,height);return {root,clips:gltf.animations};}
async function loadAnim(path){try{const gltf=await loader.loadAsync(path);return gltf.animations?.[0]||null}catch(e){console.warn('Animation unavailable',path,e);return null}}
async function buildPlayer(){
 const base=await loadCharacter('./assets/characters/farmer-idle.glb',2.05);player=base.root;player.position.set(0,player.position.y,4);world.add(player);
 playerMixer=new THREE.AnimationMixer(player);
 const clips={Idle:base.clips[0]};
 const paths={Walk:'farmer-walk.glb',Sprint:'farmer-sprint.glb',Jab:'farmer-jab.glb',Slash:'farmer-sword-slash.glb',Death:'farmer-death.glb',Jump:'farmer-jump-takeoff.glb'};
 await Promise.all(Object.entries(paths).map(async([name,file])=>{clips[name]=await loadAnim('./assets/characters/'+file)}));
 for(const [name,clip] of Object.entries(clips)){if(clip){const a=playerMixer.clipAction(clip);a.enabled=true;playerActions[name]=a}}
 playPlayer('Idle');
}
function playPlayer(name){if(!playerActions[name]||currentAction===playerActions[name])return;const next=playerActions[name];next.reset().fadeIn(.18).play();if(currentAction)currentAction.fadeOut(.18);currentAction=next;}
async function buildEnemy(){
 const base=await loadCharacter('./assets/characters/orc-idle.glb',1.9);enemy=base.root;enemy.position.set(5,enemy.position.y,-8);world.add(enemy);enemy.userData.hp=100;enemy.userData.alive=true;
 enemyMixer=new THREE.AnimationMixer(enemy);const clips={Idle:base.clips[0]};
 for(const [name,file] of Object.entries({Walk:'orc-walk.glb',Sprint:'orc-sprint.glb',Jab:'orc-jab.glb',Death:'orc-death.glb'}))clips[name]=await loadAnim('./assets/characters/'+file);
 for(const [name,clip] of Object.entries(clips)){if(clip)enemyActions[name]=enemyMixer.clipAction(clip)}
 if(enemyActions.Idle)enemyActions.Idle.play();
}
function ground(){const g=new THREE.Mesh(new THREE.PlaneGeometry(150,150,60,60),new THREE.MeshStandardMaterial({color:0x555d52,roughness:1}));g.rotation.x=-Math.PI/2;g.receiveShadow=true;const p=g.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getY(i);p.setZ(i,Math.sin(x*.08)*.35+Math.cos(z*.07)*.3+Math.sin((x+z)*.035)*.4)}g.geometry.computeVertexNormals();world.add(g)}
async function addEnvironment(){
 ground();
 const environment=['./assets/environment/rocky_terrain_02_2k.gltf','./assets/environment/namaqualand_cliff_02_2k.gltf','./assets/environment/dry_branches_medium_01_2k.gltf','./assets/environment/tree_stump_01_2k.gltf'];
 for(let i=0;i<environment.length;i++){try{const gltf=await loader.loadAsync(environment[i]);const obj=gltf.scene;obj.scale.setScalar(i===1?2.3:1.5);obj.position.set((i-1.5)*7,0,-10-(i%2)*8);obj.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});world.add(obj)}catch(e){console.warn('Environment asset failed',environment[i],e)}}
 // Low-cost tree silhouettes supplement the supplied terrain assets.
 const trunkMat=new THREE.MeshStandardMaterial({color:0x3a3028,roughness:1}), leafMat=new THREE.MeshStandardMaterial({color:0x253d35,roughness:1});
 for(let i=0;i<34;i++){const a=i/34*Math.PI*2,r=15+(i%5)*2.8,x=Math.cos(a)*r,z=Math.sin(a)*r-5;const t=new THREE.Group();const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.16,.27,2.7,6),trunkMat);trunk.position.y=1.35;trunk.castShadow=true;t.add(trunk);for(let j=0;j<3;j++){const c=new THREE.Mesh(new THREE.ConeGeometry(1.35-j*.2,2.5,6),leafMat);c.position.y=2.3+j*.8;c.castShadow=true;t.add(c)}t.position.set(x,0,z);world.add(t)}
 // Ancient stone circle
 const stoneMat=new THREE.MeshStandardMaterial({color:0x6a716c,roughness:.92});for(let i=0;i<7;i++){const a=i/7*Math.PI*2;const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.45,.6,3.8+(i%3)*.6,7),stoneMat);pillar.position.set(Math.cos(a)*8,1.9,Math.sin(a)*8-12);pillar.rotation.z=(i%2?.08:-.08);pillar.castShadow=true;world.add(pillar)}
}
async function addStatue(){const gltf=await loader.loadAsync('./assets/props/marble-bust-01-polyhaven.glb');statue=gltf.scene;const box=new THREE.Box3().setFromObject(statue);const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());const s=2.2/Math.max(size.y,.001);statue.scale.setScalar(s);statue.position.set(-center.x*s,-box.min.y*s,-center.z*s);statue.position.add(new THREE.Vector3(0,0,-15));statue.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});world.add(statue);const light=new THREE.PointLight(0x9abdb9,1.3,5);light.position.set(0,2.2,-14.5);world.add(light);}

function bindJoystick(){const base=$('joystick'),knob=$('stickKnob');let active=false,id=null;const move=e=>{if(!active)return;const r=base.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const max=r.width*.34,len=Math.hypot(dx,dy);if(len>max){dx=dx/len*max;dy=dy/len*max}state.joy.x=dx/max;state.joy.y=dy/max;knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`};base.addEventListener('pointerdown',e=>{active=true;id=e.pointerId;base.setPointerCapture(id);move(e)});base.addEventListener('pointermove',move);const end=()=>{active=false;state.joy.x=state.joy.y=0;knob.style.transform='translate(-50%,-50%)'};base.addEventListener('pointerup',end);base.addEventListener('pointercancel',end)}
let drag=null;renderer.domElement.addEventListener('pointerdown',e=>{if(e.clientX<innerWidth*.35&&e.clientY>innerHeight*.55)return;drag={x:e.clientX,y:e.clientY}});renderer.domElement.addEventListener('pointermove',e=>{if(!drag||state.locked)return;state.yaw-=(e.clientX-drag.x)*.004;state.pitch=THREE.MathUtils.clamp(state.pitch+(e.clientY-drag.y)*.002,-.1,.8);drag={x:e.clientX,y:e.clientY}});renderer.domElement.addEventListener('pointerup',()=>drag=null);renderer.domElement.addEventListener('pointercancel',()=>drag=null);
function attack(){if(state.locked||state.attackCd>0||!player)return;state.attackCd=.55;playPlayer('Slash');if(enemy?.userData.alive&&player.position.distanceTo(enemy.position)<3.2){enemy.userData.hp-=35;toast('ضربه وارد شد');if(enemy.userData.hp<=0){enemy.userData.alive=false;enemy.visible=false;$('questText').textContent='راه به‌سوی مجسمه باز است؛ به آن نزدیک شو.';toast('دشمن شکست خورد.')}}}
function dash(){if(state.locked||state.dashCd>0||!player)return;state.dashCd=1.2;const dir=new THREE.Vector3(Math.sin(state.yaw),0,Math.cos(state.yaw));player.position.addScaledVector(dir,2.5);playPlayer('Jump')}
$('attackBtn').addEventListener('click',attack);$('dashBtn').addEventListener('click',dash);
$('interactBtn').addEventListener('click',()=>{if(state.statueNear&&!state.dialogueOpen)showDialogue()});

function update(dt){if(!state.started)return;if(playerMixer)playerMixer.update(dt);if(enemyMixer)enemyMixer.update(dt);state.attackCd=Math.max(0,state.attackCd-dt);state.dashCd=Math.max(0,state.dashCd-dt);
 if(!state.locked&&player){const moveX=state.joy.x,moveZ=state.joy.y;const moving=Math.hypot(moveX,moveZ)>.12;if(moving){const forward=new THREE.Vector3(-Math.sin(state.yaw),0,-Math.cos(state.yaw));const right=new THREE.Vector3(Math.cos(state.yaw),0,-Math.sin(state.yaw));const dir=right.multiplyScalar(moveX).add(forward.multiplyScalar(-moveZ)).normalize();player.position.addScaledVector(dir,dt*4.1);player.rotation.y=Math.atan2(dir.x,dir.z);playPlayer('Walk')}else if(!state.attackCd)playPlayer('Idle');
  if(enemy?.userData.alive){const d=enemy.position.distanceTo(player.position);if(d>1.8&&d<13){const dir=player.position.clone().sub(enemy.position).setY(0).normalize();enemy.position.addScaledVector(dir,dt*1.25);enemy.rotation.y=Math.atan2(dir.x,dir.z);if(enemyActions.Walk&&!enemyActions.Walk.isRunning()){Object.values(enemyActions).forEach(a=>a.fadeOut(.15));enemyActions.Walk.reset().fadeIn(.15).play()}}else if(d>=13&&enemyActions.Idle&&!enemyActions.Idle.isRunning()){Object.values(enemyActions).forEach(a=>a.fadeOut(.15));enemyActions.Idle.reset().fadeIn(.15).play()}}
 }
 if(player&&statue){const d=player.position.distanceTo(statue.position);state.statueNear=d<4.2;if(state.statueNear&&!state.dialogueOpen){$('interactBtn').classList.remove('hidden');$('questText').textContent='برای شنیدن صدای مجسمه، تعامل را بزن.'}else if(!state.dialogueOpen)$('interactBtn').classList.add('hidden')}
 if(player){const focus=state.dialogueOpen&&state.dialogueFocus?state.dialogueFocus:player.position;const target=state.dialogueOpen?new THREE.Vector3(focus.x+Math.sin(state.yaw)*5,focus.y+3.1,focus.z+Math.cos(state.yaw)*5):new THREE.Vector3(player.position.x+Math.sin(state.yaw)*8,player.position.y+5.2+state.pitch*3,player.position.z+Math.cos(state.yaw)*8);camera.position.lerp(target,1-Math.pow(.001,dt));camera.lookAt(focus.x,focus.y+(state.dialogueOpen?1.5:1.15),focus.z)}
 $('hpBar').style.width=state.hp+'%';$('mpBar').style.width=state.mp+'%';
}
function loop(){requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.04);update(dt);renderer.render(scene,camera)}
async function start(){ $('startScreen').classList.add('hidden');$('loading').classList.remove('hidden');try{await addEnvironment();await Promise.all([buildPlayer(),buildEnemy(),addStatue()]);state.started=true;setLocked(false);$('loading').classList.add('hidden');$('topHud').classList.remove('hidden');$('touchControls').classList.remove('hidden');$('location').classList.remove('hidden');toast('آسترا بیدار شد. مجسمه مرمری را پیدا کن.');loop()}catch(e){console.error(e);$('loading').classList.add('hidden');$('startScreen').classList.remove('hidden');toast('بارگذاری کامل نشد؛ گزارش خطا در کنسول موجود است.')}}
$('startBtn').addEventListener('click',start);bindJoystick();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))});
