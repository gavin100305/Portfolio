// page = CSS viewport size and night flag.
// The reflection texture supplies multiple scales of wind-driven waves.
export const pondSurface = `
precision highp float;
varying vec2 uv;
uniform sampler2D floorPhoto, koiLayer, surfacePhoto, normals;
uniform float time;
uniform vec3 page;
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

  // A pressure wave throws lobes of water outwards. Gravity pulls the
  // centre down as the advancing edge breaks into smaller fingers.
  vec2 offset = px - spillOrigin.xy;
  float radius = spillOrigin.z;
  float amplitude = spillOrigin.w;
  float distance = length(offset);
  vec2 outward = offset / max(distance, .01);
  float depth = radius - distance;
  if (amplitude > 0.) {
    float angle = atan(offset.y,offset.x+.001);
    float lobes = sin(5.*angle+t) + .48*sin(13.*angle-2.*t) + .28*cos(21.*angle+t);
    float turbulence = relief(p*2.4-outward*t*.49);
    depth += amplitude*(lobes+.56*(swell-.5)+.38*(turbulence-.5));
  }
  // Small drops separate from the crest and rejoin it as it spreads.
  if (depth < 0. && depth > -48. && amplitude > 6.) {
    vec2 cell = floor(px / 22.);
    float seed = fract(sin(dot(cell,vec2(47.2,31.7))) * 4173.7);
    vec2 bead = mod(px,22.) - vec2(4.+seed*14., 11.+sin(seed*72.)*6.);
    float drop = (1.5+seed*2.6)*smoothstep(-48.,0.,depth) - length(bead);
    depth = max(depth,drop);
  }
  if (depth < -1. || radius < .1) { gl_FragColor = vec4(0.); return; }
  float lip = exp(-abs(depth)*.09);
  slope += outward*lip*(.5 + light*.3);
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
  if (depth < 42.) {
    float foam = relief(p*5.-outward*t*.32);
    water += smoothstep(.54,.9,foam)*exp(-abs(depth)*.085)*.32;
  }
  water -= lip*(.24+.09*swell);
  water += .041*cos(depth*.45+light*3.)*exp(-abs(depth)*.061);
  water += exp(-abs(depth-1.6)*.5)*(.18 + light*.32);
  float alpha = smoothstep(-1.,2.,depth);
  gl_FragColor = vec4(water*alpha,alpha);
}
`;
