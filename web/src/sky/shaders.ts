/**
 * The sky, written once as a fragment shader. Nothing is downloaded: the cabin wall, the window, the sun and the clouds are
 * all computed, which is why the page can carry a flight through a window without an image or a clip (the site's policy
 * allows no image from another origin, and a frame sequence would be tens of megabytes).
 *
 * uP is the flight: 0 is the cabin wall with the shade half down, 1 is open sky above the cloud deck. Everything between is
 * the camera steering at the window, passing the glass, and the frame leaving. uDim pulls the open sky down to deep blue so
 * the pages that are read, rather than watched, keep their contrast.
 */
import { CENTRED_BY, GROWN_BY } from "./flight";

export const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

export const FRAGMENT = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uP; uniform float uDim; uniform float uDrift; uniform vec2 uMouse;
float asp;
float hash(vec2 p){ p = fract(p*vec2(0.1031,0.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<6;i++){ v+=a*noise(p); p=p*2.03+vec2(17.3,9.1); a*=0.5; } return v; }

// What is seen through the glass: sky and three drifting layers of cloud, tied to the window.
vec3 viewWindow(vec2 q, vec2 sun){
  float y = 0.5 + q.y*0.95;
  vec3 top=vec3(0.06,0.30,0.80), mid=vec3(0.30,0.60,0.93), hor=vec3(0.82,0.91,0.99);
  vec3 sky = mix(hor, mid, smoothstep(0.0,0.45,y)); sky = mix(sky, top, smoothstep(0.40,1.0,y));
  float sd = length(q-sun);
  sky += vec3(1.0,0.92,0.76)*exp(-sd*2.6)*0.42 + vec3(1.0,0.97,0.90)*exp(-sd*11.0)*0.55;
  vec3 col = sky;
  for(int i=0;i<3;i++){
    float fi=float(i);
    float scale = mix(4.2,1.5,fi/2.0);
    float speed = mix(0.010,0.034,fi/2.0);
    vec2 w = q*scale + vec2(uTime*speed + fi*13.7, fi*5.3);
    float mask = smoothstep(mix(0.70,0.92,fi/2.0), 0.02, y);
    float base = fbm(w);
    float dens = smoothstep(0.50, 0.70, base + mask*0.42 - 0.20);
    float lit = fbm(w + vec2(0.13,0.10));
    float sh = clamp((base-lit)*5.0 + 0.58, 0.0, 1.0);
    vec3 cc = mix(vec3(0.52,0.64,0.85), vec3(1.0,0.99,0.96), sh*sh*(3.0-2.0*sh));
    cc += vec3(1.0,0.90,0.72)*exp(-sd*1.8)*0.16;
    cc = mix(cc, hor, (1.0-fi/2.0)*0.32);
    col = mix(col, cc, dens*mix(0.62,0.97,fi/2.0));
  }
  return col;
}

// The open sky: a deep-blue dome over a deck of cloud seen from above.
vec3 viewOpen(vec2 pos, float hz, vec2 sun){
  vec2 p = vec2(pos.x + uMouse.x*0.02, pos.y + 0.5);
  float yy = pos.y + 0.5;
  vec3 deep=vec3(0.012,0.085,0.40), blue=vec3(0.10,0.40,0.84), haze=vec3(0.78,0.89,0.98);
  float sd = length(p-vec2(sun.x, sun.y+0.5));
  vec3 col;
  if(yy >= hz){
    float t = (yy-hz)/(1.0-hz);
    vec3 sky = mix(haze, blue, pow(t,0.5));
    sky = mix(sky, deep, smoothstep(0.30,1.0,t));
    sky += vec3(1.0,0.92,0.76)*exp(-sd*2.4)*0.30 + vec3(1.0,0.97,0.9)*exp(-sd*12.0)*0.42;
    col = sky;
  } else {
    float d = hz-yy;
    float z = 0.17/(d+0.018);
    vec2 w = vec2(p.x*z, z + uTime*0.04 + uDrift);
    vec2 q = w*1.25;
    float base = fbm(q);
    float deck = fbm(q*0.55+vec2(7.7,3.1));
    vec3 under = mix(vec3(0.17,0.32,0.64), vec3(0.50,0.66,0.88), deck);
    float dens = smoothstep(0.49,0.59, base + 0.20*(fbm(q*3.3)-0.5));
    float l2 = fbm(q + vec2(0.11,0.085)/(0.55+z*0.25));
    float sh = clamp(0.58 + (base-l2)*7.5, 0.0, 1.0);
    sh = sh*sh*(3.0-2.0*sh);
    vec3 cloud = mix(vec3(0.55,0.66,0.86), vec3(1.0,0.99,0.965), sh);
    cloud += vec3(1.0,0.9,0.72)*exp(-sd*1.6)*0.10;
    col = mix(under, cloud, dens);
    col = mix(col, haze, 1.0-exp(-z*0.20));
  }
  return col;
}

void main(){
  asp = uRes.x/uRes.y;
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 pos = (uv-0.5)*vec2(asp,1.0);           // centred, one unit is the height of the screen
  float P = uP;

  // The camera steers toward the window and then through it.
  float u = clamp(P/${GROWN_BY.toFixed(2)}, 0.0, 1.0);
  float sc = 1.0 + 6.0*u*sqrt(u);
  bool wide = asp > 0.95;
  vec2 c0 = wide ? vec2(0.22*asp, -0.02) : vec2(0.0, 0.19);
  vec2 c = mix(c0, vec2(0.0), smoothstep(0.0, ${CENTRED_BY.toFixed(2)}, P));
  float rx = wide ? min(0.19, 0.27*asp) : min(0.25*asp, 0.145);   // a tablet held upright keeps the rim clear of the header
  vec2 r = vec2(rx, rx*1.42)*sc;
  vec2 q = (pos-c)/r;
  float d = (length(q)-1.0)*min(r.x, r.y);      // distance from the edge of the glass, in screen units
  float ringW = 0.034*sc;
  float aa = 1.6/uRes.y;
  vec2 n = normalize(q/r + 1e-5);
  float lighting = dot(n, normalize(vec2(-0.6,0.8)));

  // The cabin wall: warm white, lit from the window.
  vec3 wall = mix(vec3(0.89,0.86,0.81), vec3(0.97,0.95,0.92), smoothstep(1.3,0.0,length(pos-c)));
  wall *= 1.0 - exp(-max(d-ringW,0.0)/(0.045*sc))*(0.10 - 0.07*lighting);   // the frame's shadow on the wall

  // The frame: white plastic with a bevel, brighter at the top left, a dark lip against the glass.
  float f = clamp(d/ringW, 0.0, 1.0);
  vec3 ring = vec3(0.985,0.975,0.955) * (0.93 + 0.10*lighting);
  ring *= 0.86 + 0.14*smoothstep(0.0, 0.30, f);
  ring *= 1.0 - 0.10*smoothstep(0.55, 1.0, f);

  vec3 col = wall;
  col = mix(col, ring, 1.0 - smoothstep(ringW-aa, ringW+aa, d));

  if(d < aa*2.0){
    vec2 m = uMouse*0.04;
    vec2 sun = vec2(0.20, 0.10);
    vec3 sky = vec3(0.0);
    float x = smoothstep(0.30, 0.85, P);
    if(P < 0.88) sky = viewWindow(pos-c+m, sun);
    if(P > 0.28){
      float hz = mix(0.52, 0.34, smoothstep(0.35, 1.0, P));
      // Seen from above the clouds the sun belongs on the empty side, away from the words.
      vec3 open = viewOpen(pos, hz, wide ? vec2(0.26*asp, 0.12) : sun);
      sky = P > 0.88 ? open : mix(sky, open, x);
    }
    // Glass: a shadow where the recess meets it, a glare streak, and the shade.
    float glassK = 1.0 - smoothstep(0.35, 0.85, P);
    sky *= 1.0 - glassK*0.50*exp(-(-d)/(0.05*sc))*(0.55+0.45*q.y);
    sky += glassK*0.10*smoothstep(0.45, 0.0, abs(dot(q, normalize(vec2(1.0,-0.8)))+0.55));
    float qs = 1.0 - 2.0*0.17*(1.0-smoothstep(0.0, 0.16, P));
    if(P < 0.2 && q.y > qs){
      sky = vec3(0.945,0.925,0.885) * (0.97 + 0.03*step(0.5, fract(q.y*r.y/0.011)));
    } else if(P < 0.2){
      sky *= 1.0 - 0.35*exp(-(qs-q.y)*r.y/0.02);
    }
    // The line in the sky needs a calm ground: darker behind it at the left on a wide screen, over the dome on a tall one.
    // The dome only reaches deep blue at the very top, so without this the middle of the sky is too bright for white type.
    float reading = wide ? smoothstep(0.80, 0.56, uv.x) : smoothstep(0.34, 0.58, uv.y);
    sky *= 1.0 - 0.45*reading*smoothstep(0.5, 0.9, P)*(1.0-uDim);
    // Reading pages: the same sky, pulled down to deep blue.
    sky = mix(sky, sky*vec3(0.30,0.38,0.58), uDim*smoothstep(0.5, 0.9, P));
    col = mix(col, sky, 1.0 - smoothstep(-aa, aa, d));
  }
  col = pow(col, vec3(0.98));
  col += (hash(gl_FragCoord.xy+uTime)-0.5)*0.02;
  gl_FragColor = vec4(col, 1.0);
}`;
