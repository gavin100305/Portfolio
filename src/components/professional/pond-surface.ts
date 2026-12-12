// page = CSS viewport size, height of the advancing front, night flag.
// The reflection texture supplies multiple scales of wind-driven waves.
export const pondSurface = `
precision highp float;
varying vec2 uv;
uniform sampler2D floorPhoto, koiLayer, surfacePhoto, normals;
uniform float time;
uniform vec4 page;

float relief(vec2 p) {
  return texture2D(surfacePhoto, abs(mod(p, 2.) - 1.)).r;
}

void main() {
  vec2 px = uv * page.xy;
  float night = page.w;
  float t = time;
  vec2 current = vec2(sin(px.y*.013+t*.7), cos(px.x*.009-t*.48));
  vec2 p = (px + current*12.) / vec2(680.,370.);
  float swell = relief(p*.67+vec2(t*.022,-t*.012));
  vec2 q = p + swell*.085 - vec2(t*.034, -t*.025);
  float light = relief(q);
  vec2 slope = vec2(relief(q+vec2(.012,0.)),relief(q+vec2(0.,.018))) - light;
  vec2 tap = (texture2D(normals,uv).rg * 255. - 128.) / 128.;
  slope += tap*.9;

  // Slower long swells carry fine capillary waves and broken reflections.
  float front = page.z + 10.*sin(px.x*.009+t*1.7) + 5.*sin(px.x*.021-t*2.1)
              + (relief(vec2(px.x*.003-t*.055,t*.082))-.5)*17.;
  float depth = px.y - front;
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
  water += exp(-abs(depth-1.6)*.72)*(.29 + light*.46);
  float alpha = smoothstep(-1.,1.,depth);
  gl_FragColor = vec4(water*alpha,alpha);
}
`;
