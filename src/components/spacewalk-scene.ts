import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createExteriorModel, type DeckSources } from './exterior-model';
import { MAP_SCALE, WORLD, rooms, corridorRoutes } from '@/data/station-world';
import { advanceFlight, SPACEWALK_SUIT_SCALE, type FlightBody, type FlightObstacle } from '@/data/spacewalk-flight';
import type { SpaceMood } from './use-space-mood';
import { createSpacewalkAstronaut } from './spacewalk-astronaut';
import { frameShip } from './exterior-scene';

export type SpacewalkReport = { speed: number; distance: number; returning: boolean; nearBall: boolean };
export function createSpacewalkScene(host: HTMLDivElement, sources: DeckSources, mood: SpaceMood, keys: Set<string>, report: (data: SpacewalkReport) => void, onDock: () => void, onFailure: () => void) {
  const resources: (THREE.BufferGeometry | THREE.Material)[] = [];
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, .05, 200);
  let renderer: THREE.WebGLRenderer | undefined;
  let controls: OrbitControls | undefined;
  let model: ReturnType<typeof createExteriorModel> | undefined;
  let observer: ResizeObserver | undefined;
  let disposed = false, frame = 0, previous = 0, elapsed = 0, reporting = 0;
  let cameraMode: 'follow'|'station' = 'follow';
  const shipBounds = new THREE.Box3();
  let active = false, returning = false, returnTime = 0, docked = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const unit = MAP_SCALE * 100;
  const xAt = (x: number) => (x - WORLD.width / 2) / unit;
  const zAt = (y: number) => (y - WORLD.height / 2) / unit;
  const contact = rooms.contact;
  const dock = new THREE.Vector3(xAt(contact.x + contact.width * .5), .55, zAt(contact.y + contact.height) + .42);
  let body: FlightBody = { position: { ...dock }, velocity: { x: 0, y: .025, z: .5 } };
  const returningFrom = new THREE.Vector3();
  let returnPath: THREE.Vector3[] = [];
  const obstacles: FlightObstacle[] = Object.values(rooms).map(r => ({ min: { x: xAt(r.x), y: -.4, z: zAt(r.y) }, max: { x: xAt(r.x + r.width), y: 1.25, z: zAt(r.y + r.height) } }));
  for (const route of corridorRoutes) for(let i=1;i<route.points.length;i++) {
    const a=route.points[i-1],b=route.points[i];
    obstacles.push({min:{x:xAt(Math.min(a.x,b.x)*MAP_SCALE)-.17,y:-.4,z:zAt(Math.min(a.y,b.y)*MAP_SCALE)-.17},max:{x:xAt(Math.max(a.x,b.x)*MAP_SCALE)+.17,y:1.15,z:zAt(Math.max(a.y,b.y)*MAP_SCALE)+.17}});
  }
  const material = (color: string, metalness = .18, roughness = .55) => { const m = new THREE.MeshStandardMaterial({ color, metalness, roughness }); resources.push(m); return m; };
  const cream = material('#edf0e9'), rim = material('#8ba2ba'), navy = material('#172638'), blue = material('#65c8ff');
  function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material, x=0, y=0, z=0) {
    resources.push(geometry); const m = new THREE.Mesh(geometry, mat); m.position.set(x,y,z); parent.add(m); return m;
  }
  const box = (p: THREE.Object3D, w:number,h:number,d:number,m:THREE.Material,x=0,y=0,z=0) => mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
  const astronaut = createSpacewalkAstronaut();
  const suit = astronaut.group, exhaust = astronaut.exhaust;
  suit.scale.setScalar(SPACEWALK_SUIT_SCALE);
  scene.add(suit);
  const tetherMaterial = new THREE.LineBasicMaterial({color:'#c8b687'}); resources.push(tetherMaterial);
  const tetherGeometry = new THREE.BufferGeometry(); resources.push(tetherGeometry);
  const tetherPositions = new Float32Array(33*3); tetherGeometry.setAttribute('position',new THREE.BufferAttribute(tetherPositions,3));
  const tether = new THREE.Line(tetherGeometry,tetherMaterial); tether.frustumCulled=false; scene.add(tether);
  const hatch = new THREE.Group(); hatch.position.copy(dock); hatch.position.z-=.28; scene.add(hatch);
  box(hatch,.84,1.18,.32,navy,0,0,-.2);
  box(hatch,.82,1.18,.12,rim,0,0,0); box(hatch,.69,1.06,.13,navy,0,0,.035); box(hatch,.32,.035,.015,blue,0,.47,.11);
  const hatchLeaves = [-1,1].map(side=>box(hatch,.32,.98,.04,cream,side*.165,-.01,.115));
  const ball = mesh(scene,new THREE.IcosahedronGeometry(.13,1),cream,dock.x+1.3,dock.y+.35,dock.z+2.2);
  // Panels face outward in the ball's local coordinates.
  const directions=[new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,-1),new THREE.Vector3(1,0,0),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,-1,0)];
  for(const normal of directions){const panel=mesh(ball,new THREE.CircleGeometry(.057,5),navy);panel.position.copy(normal).multiplyScalar(.132);panel.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);}
  const ballVelocity = new THREE.Vector3();
  let discovered=false;
  function recall() {
    if(returning || !active) return;
    returning=true;returnTime=0;returningFrom.copy(suit.position);keys.clear();
    const blocked=obstacles.some(box=>Array.from({length:20},(_,i)=>returningFrom.clone().lerp(dock,i/20)).some(p=>p.x>box.min.x-.24&&p.x<box.max.x+.24&&p.y>box.min.y-.4&&p.y<box.max.y+.4&&p.z>box.min.z-.24&&p.z<box.max.z+.24));
    returnPath=blocked?[returningFrom.clone(),new THREE.Vector3(returningFrom.x,4,returningFrom.z),new THREE.Vector3(dock.x,4,dock.z+.6),dock.clone()]:[returningFrom.clone(),dock.clone()];
  }
  function kick() {
    if(suit.position.distanceTo(ball.position)>1) return false;
    ballVelocity.copy(ball.position).sub(suit.position).normalize().multiplyScalar(1.4); discovered=true; return true;
  }
  function measure() {
    if(!renderer) return;
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,w<700?1.25:1.5)); renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
  }
  function dispose() {
    if(disposed) return; disposed=true; cancelAnimationFrame(frame); observer?.disconnect();
    document.removeEventListener('visibilitychange',visibility); renderer?.domElement.removeEventListener('webglcontextlost',lost);
    controls?.dispose(); model?.dispose(); astronaut.dispose(); resources.forEach(r=>r.dispose());
    scene.traverse(o=>{if(o instanceof THREE.Light)o.dispose();}); scene.clear(); renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove();
  }
  function lost(event:Event){ event.preventDefault(); dispose(); onFailure(); }
  function visibility(){previous=0; keys.clear(); if(document.hidden){cancelAnimationFrame(frame);frame=0;}else if(!disposed&&!frame)frame=requestAnimationFrame(tick);}
  const forward=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),lastTarget=new THREE.Vector3(),target=new THREE.Vector3();
  function tick(time:number) {
    if(disposed||!renderer||!controls||!model) return;
    const dt=previous?Math.min(.04,(time-previous)/1000):0;previous=time;
    if(active&&!docked) {
      elapsed+=dt;
      if(returning){
        returnTime+=dt; const t=Math.min(1,returnTime/(reduced?.4:returnPath.length>2?4.5:2.4));const ease=t*t*(3-2*t);
        const segment=Math.min(returnPath.length-2,Math.floor(ease*(returnPath.length-1)));
        suit.position.lerpVectors(returnPath[segment],returnPath[segment+1],ease*(returnPath.length-1)-segment); body.position={...suit.position}; body.velocity={x:0,y:0,z:0};
        if(t===1){docked=true;onDock();}
      } else {
        camera.getWorldDirection(forward);forward.y=0;forward.normalize();right.crossVectors(forward,up).normalize();
        const horizontal=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
        const depth=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
        const vertical=Number(keys.has('q'))-Number(keys.has('z'));
        const thrust=forward.clone().multiplyScalar(depth).addScaledVector(right,horizontal);thrust.y=vertical;
        body=advanceFlight(body,thrust,keys.has(' '),dt,dock,obstacles);suit.position.copy(body.position);
        exhaust.visible=thrust.lengthSq()>.01;exhaust.scale.y=reduced?1:.8+Math.sin(time*.035)*.2;
        if(elapsed>3&&suit.position.distanceTo(dock)<.4)recall();
      }
    } else {suit.position.copy(dock);exhaust.visible=false;}
    if(returning)exhaust.visible=false;
    const doorOpen=active&&!docked;hatchLeaves.forEach((leaf,i)=>{leaf.position.x=THREE.MathUtils.damp(leaf.position.x,(i?1:-1)*(doorOpen?.34:.165),5,dt);});
    const velocity=new THREE.Vector3(body.velocity.x,body.velocity.y,body.velocity.z);
    if(!reduced){suit.rotation.z=THREE.MathUtils.damp(suit.rotation.z,-velocity.x*.15,3,dt);suit.rotation.x=THREE.MathUtils.damp(suit.rotation.x,velocity.z*.12,3,dt);}
    // The suit turns with its flight direction, so orbiting reveals its actual
    // sides and life-support pack rather than a permanently camera-facing face.
    if(velocity.lengthSq()>.01){
      const heading=returning?Math.atan2(dock.x-suit.position.x,dock.z-suit.position.z):Math.atan2(velocity.x,velocity.z);
      const turn=THREE.MathUtils.euclideanModulo(heading-suit.rotation.y+Math.PI,Math.PI*2)-Math.PI;
      suit.rotation.y+=turn*(1-Math.exp(-4*dt));
    }
    astronaut.animate(time,exhaust.visible,reduced);
    const end=suit.position.clone().add(new THREE.Vector3(0,-.1,-.18).multiplyScalar(SPACEWALK_SUIT_SCALE).applyQuaternion(suit.quaternion));const slack=Math.max(.06,.45*(1-dock.distanceTo(end)/7));
    for(let i=0;i<=32;i++){const t=i/32; const p=dock.clone().lerp(end,t);p.y-=Math.sin(t*Math.PI)*slack;tetherPositions.set([p.x,p.y,p.z],i*3);}
    tetherGeometry.attributes.position.needsUpdate=true;
    ball.position.addScaledVector(ballVelocity,dt);ballVelocity.multiplyScalar(Math.exp(-.15*dt));if(!reduced){ball.rotation.y+=dt*.3;ball.rotation.z+=dt*.15;}
    if(ball.position.distanceTo(dock)>6){ballVelocity.multiplyScalar(-.5);ball.position.sub(dock).setLength(5.9).add(dock);}
    // Move the orbit centre with the suit without overriding the visitor's orbit angle.
    if(cameraMode==='station') shipBounds.clone().expandByPoint(suit.position).getCenter(target);
    else {target.copy(suit.position).multiplyScalar(.62).addScaledVector(dock,.38);target.y+=.2;}
    const follow=lastTarget.clone().lerp(target,1-Math.exp(-3*dt));camera.position.add(follow.clone().sub(lastTarget));controls.target.copy(follow);lastTarget.copy(follow);
    if(cameraMode==='follow'&&active&&elapsed<2.6&&!reduced&&!returning){camera.position.addScaledVector(camera.position.clone().sub(controls.target).normalize(),dt*.6);}
    controls.update(); model.animate(time,reduced);
    renderer.render(scene,camera);
    if(time-reporting>150){reporting=time;report({speed:velocity.length(),distance:suit.position.distanceTo(dock),returning,nearBall:suit.position.distanceTo(ball.position)<1});}
    host.dataset.phase=returning?'returning':active?'floating':'ready';host.dataset.position=suit.position.toArray().map(v=>v.toFixed(2)).join(',');host.dataset.discovered=String(discovered);
    frame=requestAnimationFrame(tick);
  }
  try {
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NeutralToneMapping;renderer.setClearColor(0,0);renderer.domElement.setAttribute('aria-hidden','true');renderer.domElement.addEventListener('webglcontextlost',lost);host.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight('#dce8ff','#182333',2));const key=new THREE.DirectionalLight(mood==='meteor-shower'?'#ffd7a2':'#fff0df',3.2);key.position.set(-6,12,8);scene.add(key);const fill=new THREE.DirectionalLight(mood==='nebula-drift'?'#bba5ff':'#7ecaff',2);fill.position.set(6,4,-8);scene.add(fill);
    model=createExteriorModel(sources,()=>{});model.group.scale.y=2.2;scene.add(model.group);model.group.updateMatrixWorld(true);shipBounds.setFromObject(model.group);
    suit.position.copy(dock);lastTarget.copy(dock).add(new THREE.Vector3(0,.2,0));camera.position.copy(lastTarget).add(new THREE.Vector3(...(host.clientWidth<host.clientHeight*.85?[-11,8,4] as const:[-4.5,4.8,8] as const)));
    controls=new OrbitControls(camera,renderer.domElement);controls.target.copy(lastTarget);controls.enablePan=false;controls.enableDamping=!reduced;controls.dampingFactor=.1;controls.minDistance=3;controls.maxDistance=27;controls.minPolarAngle=.2;controls.maxPolarAngle=Math.PI*.8;controls.rotateSpeed=.45;controls.zoomSpeed=.65;controls.update();
    observer=new ResizeObserver(measure);observer.observe(host);document.addEventListener('visibilitychange',visibility);measure();frame=requestAnimationFrame(tick);
  } catch(error){dispose();throw error;}
  return { dispose, toggleView() {
    if(!controls)return cameraMode;
    cameraMode=cameraMode==='follow'?'station':'follow';
    if(cameraMode==='station') { const framing=frameShip(camera,shipBounds.clone().expandByPoint(suit.position));controls.maxDistance=Math.max(27,camera.position.distanceTo(framing.target)*1.5);controls.target.copy(framing.target);lastTarget.copy(framing.target); }
    else {lastTarget.copy(suit.position).multiplyScalar(.62).addScaledVector(dock,.38);lastTarget.y+=.2;controls.target.copy(lastTarget);camera.position.copy(lastTarget).add(new THREE.Vector3(...(host.clientWidth<host.clientHeight*.85?[-11,8,4] as const:[-4.5,4.8,8] as const)));}
    controls.update();return cameraMode;
  }, launch(){active=true;elapsed=0;}, recall, kick };
}
