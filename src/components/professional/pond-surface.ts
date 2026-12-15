// page = CSS viewport size and night flag.
// The reflection texture supplies multiple scales of wind-driven waves.
export const pondSurface = `
precision highp float;
varying vec2 uv;
uniform sampler2D floorPhoto, koiLayer, surfacePhoto, normals;
uniform float time;
uniform vec3 page, cascade;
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

  // The crest travels more slowly than the small ripples riding on it.
  float front = cascade.x + 5.*sin(px.x*.013+t*1.6) + 3.*sin(px.x*.027-t*2.)
              + (light-.5)*5.;
  float depth = px.y-front;
  float lip = exp(-abs(depth)*.12);
  float sheet = -100.;
  float streak = 0.;
  float spray = 0.;
  float down = px.y-spillOrigin.y;
  if (cascade.z > .001 && down >= 0. && px.y < cascade.y && depth < 35.) {
    // Travel time is proportional to the square root of falling distance.
    // Water accelerates, thinning the sheets and stretching reflections.
    float flight = sqrt(down+1.);
    float foam = relief(p*7.+vec2(0.,-t*.98));
    for (int i=-1; i<=1; i++) {
      float side = float(i);
      float source = i == 0 ? spillOrigin.w : .5+side*.4;
      float across = px.x-(spillOrigin.x+source*spillOrigin.z+side*flight*4.);
      vec2 motion = vec2(across*.009,flight*.057-t*.92);
      float eddy = relief(motion);
      float width = spillOrigin.z*cascade.z*(i==0 ? .12 : .053)/sqrt(1.+down/210.);
      float edge = width*(.9+.26*eddy)-abs(across+9.*(eddy-.5)+4.*sin(flight*.43-t*3.));
      float landing = 1.-smoothstep(0.,26.,abs(depth));
      spray = max(spray, landing * smoothstep(-20.,3.,edge) * smoothstep(.4,.86,foam));
      edge += 11.*(foam-.5)*landing;
      if (edge > sheet) {
        sheet = min(edge,cascade.y-px.y+(eddy-.5)*32.);
        streak = relief(vec2(across*.035+eddy*.13,flight*.035-t*.64));
      }
    }
  }
  if (max(depth,sheet)<-1.) { gl_FragColor = vec4(0.); return; }
  slope.y += lip*(.5+light*.3);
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

  float rush = smoothstep(-1.,3.,sheet)*(1.-smoothstep(-8.,34.,depth));
  vec3 falling = mix(vec3(.31,.62,.66),vec3(.04,.25,.32),night);
  falling += (streak-.45)*.29 + pow(streak,5.)*.35 + .25*exp(-abs(sheet)*.44);
  falling = falling*(1.-koi.a)+koi.rgb;
  water = mix(water,falling,rush);
  water -= lip*.14;
  water += exp(-abs(depth-1.6)*.58)*(.24 + light*.33);
  water += spray*.52;
  float alpha = max(smoothstep(-1.,2.,depth), smoothstep(-1.,2.,sheet)*(.62+.23*streak));
  gl_FragColor = vec4(water*alpha,alpha);
}
`;
