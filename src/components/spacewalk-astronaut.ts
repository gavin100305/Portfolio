import * as THREE from 'three';

/** A solid, stepped suit built from the deck astronaut's original silhouette. */
export function createSpacewalkAstronaut() {
  const group = new THREE.Group();
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const metal = (color: string, roughness = .65, metalness = .08) => {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.add(material); return material;
  };
  const white = metal('#f0f1e9'), shade = metal('#a8b6c4'), edge = metal('#263747'), dark = metal('#111d2b');
  const cyan = metal('#64caff'), blue = metal('#397cac'), amber = metal('#ffc875');
  const glass = new THREE.MeshPhysicalMaterial({ color: '#102b40', roughness: .22, metalness: .18, clearcoat: 1, clearcoatRoughness: .12 });
  materials.add(glass);
  function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x=0,y=0,z=0) {
    geometries.add(geometry); const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x,y,z); parent.add(mesh); return mesh;
  }
  function block(parent: THREE.Object3D, w:number,h:number,d:number,material:THREE.Material,x:number,y:number,z:number,bevel=.008) {
    const shape = new THREE.Shape();
    shape.moveTo(-w/2,-h/2);shape.lineTo(w/2,-h/2);shape.lineTo(w/2,h/2);shape.lineTo(-w/2,h/2);shape.closePath();
    const mesh=add(parent,new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel,steps:1}),material,x,y,z-d/2);
    return mesh;
  }
  function plate(points:number[][], depth:number, material:THREE.Material,z:number,scale=1) {
    const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2((x-24)*.015*scale,(30-y)*.015*scale)));
    shape.closePath();
    return add(group,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:1,steps:1}),material,0,0,z);
  }
  // Thick stepped helmet, with a visible back shell and an inset face seal.
  const helmet=[[15,7],[33,7],[33,11],[38,11],[38,17],[42,17],[42,32],[38,32],[38,37],[33,37],[33,40],[15,40],[15,37],[10,37],[10,32],[6,32],[6,17],[10,17],[10,11],[15,11]];
  plate(helmet,.23,edge,-.16);
  plate(helmet,.24,shade,-.155,.94);
  plate(helmet,.255,white,-.15,.89);
  // The visor is flat recessed glass; it cannot intersect the helmet shell.
  const face=[[15,17],[33,17],[33,20],[37,20],[37,28],[33,28],[33,31],[15,31],[15,28],[11,28],[11,20],[15,20]];
  plate(face,.026,dark,.115,1.04);
  plate(face,.009,glass,.145,.92);
  block(group,.13,.036,.003,cyan,-.063,.143,.169,.001);
  block(group,.055,.022,.003,cyan,-.1,.076,.17,.001);
  block(group,.19,.014,.008,white,0,.315,.13,.002);
  block(group,.085,.035,.075,edge,0,.365,-.005,.004);
  block(group,.065,.024,.055,amber,0,.388,-.005,.003);
  // Side communications pods and fasteners give the helmet depth from profile.
  for(const side of [-1,1]) {
    block(group,.045,.13,.15,shade,side*.265,.08,-.025,.008);
    block(group,.017,.07,.085,dark,side*.294,.08,-.025,.003);
    for(const y of [.025,.135])add(group,new THREE.CylinderGeometry(.012,.012,.014,6),edge,side*.29,y,.056).rotation.x=Math.PI/2;
  }
  block(group,.18,.035,.14,dark,0,-.165,0,.006);
  block(group,.23,.19,.18,white,0,-.245,0,.012);
  block(group,.18,.095,.025,shade,0,-.235,.109,.005);
  block(group,.14,.065,.018,cyan,0,-.218,.13,.003);
  block(group,.12,.025,.018,dark,0,-.28,.125,.002);
  for(const x of [-.038,0,.038])block(group,.017,.009,.004,white,x,-.28,.138,.001);
  block(group,.215,.035,.195,edge,0,-.331,0,.006);
  block(group,.045,.027,.012,amber,0,-.331,.112,.002);
  // Life-support pack, ribbing and paired canisters remain visible from behind.
  block(group,.21,.24,.12,edge,0,-.235,-.145,.012);
  block(group,.175,.205,.055,shade,0,-.23,-.217,.007);
  for(let i=0;i<4;i++)block(group,.115,.013,.008,dark,0,-.18-i*.027,-.25,.001);
  for(const side of [-1,1]) {
    add(group,new THREE.CylinderGeometry(.035,.035,.16,8),white,side*.133,-.23,-.15);
    block(group,.064,.025,.077,blue,side*.133,-.23,-.15,.003);
  }
  const arms: THREE.Group[]=[];
  const legs: THREE.Group[]=[];
  for(const side of [-1,1]) {
    const arm=new THREE.Group();arm.position.set(side*.153,-.205,0);group.add(arm);arms.push(arm);
    block(arm,.078,.065,.115,shade,0,0,0,.012);
    block(arm,.075,.1,.095,white,0,-.07,0,.009);
    block(arm,.078,.03,.095,edge,0,-.125,0,.004);
    const forearm=new THREE.Group();forearm.position.set(0,-.14,0);forearm.rotation.x=-.35;arm.add(forearm);
    block(forearm,.075,.072,.095,white,0,-.025,0,.009);
    block(forearm,.078,.032,.099,cyan,0,-.068,0,.004);
    block(forearm,.084,.057,.105,shade,0,-.108,.008,.011);
    block(forearm,.065,.018,.085,dark,0,-.138,.018,.004);
    const leg=new THREE.Group();leg.position.set(side*.065,-.35,0);group.add(leg);legs.push(leg);
    block(leg,.087,.085,.115,white,0,-.035,0,.01);
    block(leg,.082,.028,.12,edge,0,-.09,0,.004);
    block(leg,.08,.075,.11,white,0,-.136,0,.008);
    block(leg,.084,.04,.12,cyan,0,-.151,.005,.003);
    block(leg,.106,.07,.16,shade,0,-.205,.025,.009);
    block(leg,.112,.025,.168,dark,0,-.247,.028,.003);
  }
  const exhaust=new THREE.Group();group.add(exhaust);
  const plume=new THREE.MeshBasicMaterial({color:'#9ce8ff',transparent:true,opacity:.65,depthWrite:false});materials.add(plume);
  for(const side of [-1,1]) {
    add(group,new THREE.CylinderGeometry(.025,.03,.045,8),edge,side*.105,-.37,-.15);
    const flame=add(exhaust,new THREE.ConeGeometry(.023,.13,8),plume,side*.105,-.452,-.15);flame.rotation.z=Math.PI;
  }
  exhaust.visible=false;
  // Centre the complete helmet-to-sole silhouette on the flight collider.
  group.children.forEach(part=>{part.position.y+=.095;});
  return {
    group, exhaust,
    animate(time:number,moving:boolean,reduced:boolean) {
      const drift=reduced?0:Math.sin(time*.0014)*.025;
      arms.forEach((arm,i)=>{arm.rotation.z=(i?1:-1)*(.25+drift);arm.rotation.x=-.14;});
      legs.forEach((leg,i)=>{leg.rotation.z=(i?1:-1)*.1;leg.rotation.x=(i?.16:-.12)+(reduced?0:Math.sin(time*.0011+i)*.02);});
      exhaust.visible=moving;exhaust.scale.y=reduced?1:.9+Math.sin(time*.035)*.1;
    },
    dispose(){geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());group.clear();},
  };
}
