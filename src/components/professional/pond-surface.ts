// page = CSS viewport size and night flag.
// The reflection texture supplies multiple scales of wind-driven waves.
export const pondSurface = `
precision highp float;
varying vec2 uv;
uniform sampler2D floorPhoto, koiLayer, surfacePhoto, normals;
uniform float time;
uniform vec3 page, spillPool;
uniform vec4 spillOrigin;

float relief(vec2 p) {
  return texture2D(surfacePhoto, abs(mod(p, 2.) - 1.)).r;
}

void main() {
  vec2 px = uv * page.xy;
  float night = page.z;
  float t = time;
  vec2 current = vec2(sin(px.y*.013+t*.7), cos(px.x*.009-t*.48));
  vec2 p = (px + current*12.) / vec2(680.,370.);
  float swell = relief(p*.67+vec2(t*.022,-t*.012));
  vec2 q = p + swell*.085 - vec2(t*.034, -t*.025);
  float light = relief(q);
  vec2 slope = vec2(relief(q+vec2(.012,0.)),relief(q+vec2(0.,.018))) - light;
  vec2 tap = (texture2D(normals,uv).rg * 255. - 128.) / 128.;
  slope += tap*.9;

  // The falling stream widens under the frame, feeding the pool below.
  vec2 source = spillOrigin.xy;
  float down = px.y - source.y;
  float center = source.x + 12.*sin(down*.02-t*3.)*clamp(down/100.,0.,1.);
  float head = spillOrigin.z - px.y;
  float tip = sqrt(clamp(head/30.,0.,1.));
  float edge = (spillOrigin.w + max(0.,down)*.14)*tip - abs(px.x-center);
  float stream = min(min(edge,down),head);
  float across = (px.x-source.x)/max(1.,spillPool.y);
  float front = spillPool.x - spillPool.z*(1.-.075*across*across)
              + 5.*sin(across*12.+t*2.) + 4.*sin(px.x*.02-t*2.1) + (swell-.5)*12.;
  float pool = min(spillPool.y-abs(px.x-source.x),px.y-front);
  float depth = max(stream,pool);
  if (depth < -1.) { gl_FragColor = vec4(0.); return; }
  float lip = exp(-abs(depth)*.09);
  slope.y += lip*(.5 + light*.3);
  vec2 bend = (slope * 19. + current * 1.4) / page.xy;
  vec2 bedUV = uv + (current*1.8 + tap*2.5) / page.xy;
  if (page.y > page.x) bedUV = vec2(bedUV.y, 1.-bedUV.x);
  vec3 photo = texture2D(floorPhoto,bedUV).rgb;
  float leaf = smoothstep(.0,.16,photo.g-photo.b);
  float glint = dot(slope,vec2(-.55,.83));
  float shine = max(0.,glint + light*.18 - .13);
  float tone = (swell-.5)*.09 + (light-.5)*.075 + (photo.b-.23)*.37;
  vec3 daylight = vec3(.60,.79,.76) + tone;
  vec3 moonlight = vec3(.025,.135,.177) + tone*.56;
  vec3 water = mix(daylight,moonlight,night);
  vec4 koi = texture2D(koiLayer,uv + bend*.42);
  water = water*(1.-koi.a) + koi.rgb*mix(vec3(.98,1.,.97),vec3(.72,.84,.91),night);
  water += (glint*.18 + shine*shine*.56) * mix(1.,.67,night);
  water += (dot(tap,vec2(-.16,.23)) + .10*length(tap)) * mix(.88,.45,night);
  water = mix(water, photo * mix(1.06,.69,night),leaf*.74);

  // Translucent meniscus with a thin sunward edge and a softer trough.
  water -= lip*(.24+.09*swell);
  water += .041*cos(depth*.45+light*3.)*exp(-abs(depth)*.061);
  water += exp(-abs(depth-1.6)*.5)*(.18 + light*.32);
  float alpha = smoothstep(-1.,2.,depth);
  gl_FragColor = vec4(water*alpha,alpha);
}
`;
