// The picture and the swinging ball, written ONCE.
// This text is plain numbers-only code in a style that both a graphics card and a browser can read.
// The GPU gets it as shader code. The CPU workers get it after toJS() swaps the type words
// (float, int, void) for JavaScript ones. So both really do run the same maths.
const SHARED_SRC = `
float sat(float v){ return min(1.0, max(0.0, v)); }
float smo(float a, float b, float v){ float t = min(1.0, max(0.0, (v-a)/(b-a))); return t*t*(3.0-2.0*t); }
float len2(float x, float y){ return sqrt(x*x+y*y); }
float len3(float x, float y, float z){ return sqrt(x*x+y*y+z*z); }
float box(float x, float y, float z, float hx, float hy, float hz, float r){
  float a = abs(x)-hx+r; float b = abs(y)-hy+r; float c = abs(z)-hz+r;
  float m = max(a, max(b, c));
  if (m <= 0.0) { return m-r; }
  a = max(a, 0.0); b = max(b, 0.0); c = max(c, 0.0);
  return sqrt(a*a+b*b+c*c)-r;
}
float rep(float v, float s, float lim){ return v - s*max(-lim, min(lim, floor(v/s+0.5))); }

float mat = 0.0;
/* cooler tower: base, copper pipes, fins */
float cooler(float x, float y, float z, float want){
  float b = box(x, y-1.62, z, 1.08, 1.66, 0.74, 0.05);
  if (want < 0.5 && b > 0.5) { return b+0.02; }
  float fy = y-0.72-0.13*8.0;
  float ry = rep(fy, 0.13, 8.0);
  float ax = abs(x); float az = abs(z);
  float fin = box(x, ry, z, 1.0, 0.021, 0.66, 0.012);
  /* cut a shallow V into the front and back edge of the fins, like a real tower */
  fin = max(fin, (az-0.60+0.16*abs(ax-0.5)*2.0-0.08)*0.92);
  float top = box(x, y-2.93, z, 1.0, 0.035, 0.66, 0.02);
  float base = box(x, y-0.17, z, 0.84, 0.17, 0.52, 0.03);
  float px = min(abs(ax-0.27), abs(ax-0.72));
  float pz = abs(az-0.24);
  float py = max(y-3.12, 0.2-y);
  float pr = len2(px, pz);
  float pipe = py > 0.0 ? sqrt(pr*pr+py*py)-0.075 : pr-0.075;
  float d = min(min(fin, top), min(base, pipe));
  if (want > 0.5) { mat = d == pipe ? 2.0 : (d == top ? 9.0 : 1.0); }
  return d;
}
/* case fan: square frame, round hole, hub, seven swept blades */
float fan(float x, float y, float z, float want){
  float b = box(x, y, z, 0.98, 0.98, 0.24, 0.05);
  if (want < 0.5 && b > 0.5) { return b+0.02; }
  float r = len2(x, y);
  float fr = box(x, y, z, 0.96, 0.96, 0.22, 0.09);
  fr = max(fr, 0.86-r);
  fr = max(fr, 0.055-len2(abs(x)-0.82, abs(y)-0.82));
  /* a groove round the outside edge so the frame reads as two flanges */
  float rim = max(abs(x), abs(y));
  fr = max(fr, min(0.935-rim, 0.0)+min(0.0, 0.5)+max(-1.0, min(rim-0.90, 0.12-abs(z))));
  float hz = abs(z)-0.17;
  float hub = max(r-0.30, hz);
  float cap = max(r-0.21, abs(z)-0.185);
  float bl = 9.0;
  if (r > 0.02) {
    float tw = 0.8975979;
    float a = atan(y, x) + 0.95*r - z*1.9/max(r, 0.25);
    a = a - tw*floor(a/tw+0.5);
    bl = abs(a*r)*0.62-0.016;
    bl = max(bl, max(r-0.80, max(0.26-r, abs(z)-0.15)))*0.72;
  }
  float d = min(min(fr, hub), min(bl, cap));
  if (want > 0.5) { mat = d == fr ? 3.0 : (d == bl ? 4.0 : (d == cap ? 10.0 : 4.5)); }
  return d;
}
/* processor: green board, metal lid, gold triangle in one corner */
float chip(float x, float y, float z, float want){
  float b = box(x, y, z, 0.62, 0.12, 0.62, 0.02);
  if (want < 0.5 && b > 0.4) { return b+0.02; }
  float pcb = box(x, y+0.045, z, 0.58, 0.032, 0.58, 0.012);
  float lip = box(x, y-0.004, z, 0.49, 0.022, 0.46, 0.02);
  float lid = box(x, y-0.035, z, 0.40, 0.050, 0.40, 0.035);
  float d = min(pcb, min(lip, lid));
  if (want > 0.5) {
    mat = d == pcb ? 5.0 : 6.0;
    float tx = x+0.555; float tz = 0.555-z;
    if (mat == 5.0 && tx > 0.0 && tz > 0.0 && tx+tz < 0.17) { mat = 7.0; }
  }
  return d;
}
/* memory stick: board, eight chips, gold contacts along one edge */
float stick(float x, float y, float z, float want){
  float b = box(x, y, z, 1.62, 0.12, 0.40, 0.02);
  if (want < 0.5 && b > 0.4) { return b+0.02; }
  float pcb = box(x, y, z, 1.58, 0.028, 0.36, 0.01);
  pcb = max(pcb, 0.045-len2(x-0.12, z-0.38));
  pcb = max(pcb, 0.05-len2(abs(x)-1.58, z-0.05));
  float cx = rep(x-0.18, 0.36, 3.0);
  cx = x < -1.08 ? x+1.26 : cx;
  float ch = box(cx, y-0.052, z+0.06, 0.135, 0.034, 0.19, 0.012);
  float d = min(pcb, ch);
  if (want > 0.5) {
    mat = d == ch ? 8.0 : 5.5;
    if (mat == 5.5 && z > 0.25 && abs(x) < 1.52 && abs(x-0.12) > 0.05) {
      float gx = x/0.052; gx = gx-floor(gx);
      if (gx < 0.68) { mat = 7.0; }
    }
  }
  return d;
}
float scene(float x, float y, float z, float want){
  float d = y; float m = 0.0; float e = 0.0;
  if (want > 0.5) { mat = 0.0; }
  float g = 0.0;
  /* each part is only worked out if the ball drawn round it is near enough to matter */
  /* cooler, turned a little */
  float u = x+1.25; float v = z+0.75; g = y-1.6; e = d+2.08;
  if (u*u+v*v+g*g < e*e) {
    e = cooler(u*0.8776-v*0.4794, y, u*0.4794+v*0.8776, want);
    if (e < d) { d = e; m = mat; }
  }
  /* fan, turned the other way and leaning back */
  u = x-1.45; v = z+0.45; g = y-0.975; e = d+1.42;
  if (u*u+v*v+g*g < e*e) {
  float fx = u*0.9211+v*0.3894; float fz = v*0.9211-u*0.3894;
  float fy = (y-0.975)*0.9888+fz*0.1494; fz = fz*0.9888-(y-0.975)*0.1494;
  e = fan(fx, fy, fz, want);
  if (e < d) { d = e; m = mat; }
  }
  /* processor, propped up to face us */
  u = x-0.36; v = z-1.42; g = y-0.44; e = d+0.92;
  if (u*u+v*v+g*g < e*e) {
  float px = u*0.9553+v*0.2955; float pz = v*0.9553-u*0.2955;
  float py = (y-0.44)*0.8253+pz*0.5646; pz = pz*0.8253-(y-0.44)*0.5646;
  e = chip(px, py, pz, want);
  if (e < d) { d = e; m = mat; }
  /* little stand that holds the processor up */
  e = box(px, py+0.16, pz+0.1, 0.16, 0.085, 0.40, 0.03);
  if (e < d) { d = e; m = 11.0; }
  }
  /* memory stick, lying in front */
  u = x+1.42; v = z-1.62; e = d+1.70;
  if (u*u+v*v+y*y < e*e) {
  e = stick(u*0.9801-v*0.1987, y-0.032, u*0.1987+v*0.9801, want);
  if (e < d) { d = e; m = mat; }
  }
  if (want > 0.5) { mat = m; }
  return d;
}

float envr = 0.0; float envg = 0.0; float envb = 0.0;
/* the room: dark wall, one big window-shaped lamp, one strip lamp, one warm lamp */
void room(float x, float y, float z, float rough){
  float g = sat(y*0.9+0.18);
  envr = 0.060+0.10*g; envg = 0.085+0.145*g; envb = 0.125+0.20*g;
  float w = 0.03+rough*0.35;
  float a = 0.0; float b = 0.0; float k = 0.0;
  if (y > 0.05) {
    a = x/y; b = z/y;
    k = smo(-1.75-w, -1.75+w, a)*(1.0-smo(-0.45-w, -0.45+w, a))*smo(-0.9-w, -0.9+w, b)*(1.0-smo(0.9-w, 0.9+w, b));
    k = k*3.4/(1.0+rough*1.6);
    envr += k*1.0; envg += k*0.97; envb += k*0.90;
  }
  /* tall strip on the right, seen in metal edges */
  if (x > 0.1) {
    a = z/x; b = y/x;
    k = smo(0.10-w, 0.10+w, a)*(1.0-smo(0.55-w, 0.55+w, a))*smo(0.0-w, 0.12+w, b)*(1.0-smo(1.5-w, 1.5+w, b))*1.7/(1.0+rough);
    envr += k*0.62; envg += k*0.86; envb += k*1.0;
  }
  /* warm glow low on the back wall */
  if (z < 0.0) {
    k = max(0.0, 1.0-len2((x-0.25)*1.1, (y-0.10)*2.1)); k = k*k*0.95;
    envr += k*0.95; envg += k*0.50; envb += k*0.24;
  }
}

float outr = 0.0; float outg = 0.0; float outb = 0.0;
/* follow one ray of light from the camera through the picture, up to three bounces */
void ray(float sx, float sy){
  float ox = 0.15; float oy = 3.55; float oz = 7.7;
  /* camera looks at (-0.08, 1.06, 0) */
  float dx = -0.0282+sx*0.9996-sy*0.0092; float dy = -0.3076+sy*0.9514; float dz = -0.9511-sx*0.0296-sy*0.3075;
  float n = 1.0/len3(dx, dy, dz); dx *= n; dy *= n; dz *= n;
  float tr = 1.0; float tg = 1.0; float tb = 1.0;
  outr = 0.0; outg = 0.0; outb = 0.0;
  float rough = 0.0; float gone = 0.0;
  for (int bounce = 0; bounce < 3; bounce++) {
    float t = 0.02; float d = 0.0; float hit = 0.0;
    for (int i = 0; i < 110; i++) {
      d = scene(ox+dx*t, oy+dy*t, oz+dz*t, 0.0);
      if (d < 0.0007*(1.0+t*0.3)) { hit = 1.0; break; }
      t += d;
      if (t > 22.0) { break; }
    }
    if (hit < 0.5) {
      room(dx, dy, dz, rough);
      outr += tr*envr; outg += tg*envg; outb += tb*envb;
      break;
    }
    float x = ox+dx*t; float y = oy+dy*t; float z = oz+dz*t;
    scene(x, y, z, 1.0);
    float m = mat;
    /* which way does the surface face */
    float nx = 0.0; float ny = 0.0; float nz = 0.0;
    float e = 0.0012;
    for (int i = 0; i < 4; i++) {
      float ex = (i == 0 || i == 3) ? 1.0 : -1.0;
      float ey = (i == 2 || i == 3) ? 1.0 : -1.0;
      float ez = (i == 1 || i == 3) ? 1.0 : -1.0;
      d = scene(x+ex*e, y+ey*e, z+ez*e, 0.0);
      nx += ex*d; ny += ey*d; nz += ez*d;
    }
    n = 1.0/max(0.0000001, len3(nx, ny, nz)); nx *= n; ny *= n; nz *= n;
    /* colour, shine (0..1 mirror share), roughness, metal */
    float cr = 0.030; float cg = 0.050; float cb = 0.075; float sp = 0.05; float ro = 0.05; float me = 0.0;
    if (m == 0.0) { sp = 0.09; ro = 0.02; }
    else if (m == 1.0) { cr = 0.80; cg = 0.83; cb = 0.87; sp = 0.55; ro = 0.28; me = 1.0; }
    else if (m == 2.0) { cr = 0.94; cg = 0.42; cb = 0.20; sp = 0.85; ro = 0.08; me = 1.0; }
    else if (m == 3.0) { cr = 0.62; cg = 0.56; cb = 0.46; sp = 0.045; ro = 0.18; }
    else if (m == 4.0) { cr = 0.01; cg = 0.26; cb = 0.30; sp = 0.06; ro = 0.10; }
    else if (m == 4.5) { cr = 0.01; cg = 0.20; cb = 0.24; sp = 0.06; ro = 0.10; }
    else if (m == 5.0) { cr = 0.012; cg = 0.13; cb = 0.055; sp = 0.05; ro = 0.12; }
    else if (m == 5.5) { cr = 0.012; cg = 0.13; cb = 0.055; sp = 0.05; ro = 0.10; }
    else if (m == 6.0) { cr = 0.84; cg = 0.85; cb = 0.87; sp = 0.62; ro = 0.22; me = 1.0; }
    else if (m == 7.0) { cr = 1.00; cg = 0.60; cb = 0.13; sp = 0.70; ro = 0.10; me = 1.0; }
    else if (m == 8.0) { cr = 0.025; cg = 0.027; cb = 0.032; sp = 0.05; ro = 0.22; }
    else if (m == 9.0) { cr = 0.88; cg = 0.90; cb = 0.93; sp = 0.70; ro = 0.10; me = 1.0; }
    else if (m == 10.0) { cr = 0.85; cg = 0.20; cb = 0.04; sp = 0.05; ro = 0.10; }
    else { cr = 0.03; cg = 0.03; cb = 0.035; }
    /* soft shadow from the big lamp */
    float lx = -0.6247; float ly = 0.7356; float lz = 0.2620;
    float dif = sat(nx*lx+ny*ly+nz*lz);
    float sh = 1.0;
    float qx = x+nx*0.004; float qy = y+ny*0.004; float qz = z+nz*0.004;
    if (dif > 0.0) {
      float s = 0.015;
      for (int i = 0; i < 48; i++) {
        d = scene(qx+lx*s, qy+ly*s, qz+lz*s, 0.0);
        sh = min(sh, 0.5+0.5*d/(0.11*s+0.004));
        if (sh <= 0.0) { break; }
        s += max(0.012, min(0.30, abs(d)*0.85));
        if (qy+ly*s > 3.4) { break; }
      }
      sh = sat(sh); sh = sh*sh*(3.0-2.0*sh);
    }
    /* corners and gaps get less light from the room */
    float ao = 0.0; float w = 1.0;
    for (int i = 0; i < 5; i++) {
      float h = i == 0 ? 0.02 : (i == 1 ? 0.07 : (i == 2 ? 0.16 : (i == 3 ? 0.30 : 0.50)));
      d = scene(x+nx*h, y+ny*h, z+nz*h, 0.0);
      ao += max(0.0, h-d)*w/h;
      w *= 0.72;
    }
    ao = sat(1.0-ao*0.36);
    float up = 0.5+0.5*ny;
    float k = 2.9*dif*sh;
    float ar = (0.10+0.24*up)*ao; float ag = (0.13+0.30*up)*ao; float ab = (0.17+0.36*up)*ao;
    float body = 1.0-me*0.72;
    float warm = sat(0.25-nz*0.5+nx*0.2)*0.16*ao;
    /* far away, the bench melts into the wall */
    float far = m == 0.0 ? smo(6.0, 16.0, t) : 0.0;
    if (far > 0.0) { room(dx, 0.0, dz, 0.3); outr += tr*envr*far; outg += tg*envg*far; outb += tb*envb*far; tr *= 1.0-far; tg *= 1.0-far; tb *= 1.0-far; }
    outr += tr*cr*body*(k*1.0+ar+warm*1.0); outg += tg*cg*body*(k*0.95+ag+warm*0.55); outb += tb*cb*body*(k*0.86+ab+warm*0.28);
    /* shiny highlight of the lamp on rougher things */
    float hx = lx-dx; float hy = ly-dy; float hz = lz-dz;
    n = 1.0/len3(hx, hy, hz);
    float nh = sat((nx*hx+ny*hy+nz*hz)*n);
    float gl = 1.0/(ro*ro*3.0+0.002); float spec = pow(nh, gl)*sh*dif*min(3.5, 0.06*gl+0.4)*(me > 0.5 ? 0.55 : 0.10);
    outr += tr*spec*(me > 0.5 ? cr : 1.0); outg += tg*spec*(me > 0.5 ? cg : 1.0); outb += tb*spec*(me > 0.5 ? cb : 1.0);
    /* bounce: glancing views reflect more */
    float nd = dx*nx+dy*ny+dz*nz;
    float f = 1.0-sat(-nd); f = f*f*f*f*f;
    float re = sp+(1.0-sp)*f*(1.0-ro)*0.85;
    dx -= 2.0*nd*nx; dy -= 2.0*nd*ny; dz -= 2.0*nd*nz;
    tr *= re*(me > 0.5 ? cr : 1.0); tg *= re*(me > 0.5 ? cg : 1.0); tb *= re*(me > 0.5 ? cb : 1.0);
    /* reflections deep inside gaps are dimmer */
    float oc = 0.35+0.65*ao; tr *= oc; tg *= oc; tb *= oc;
    rough = max(rough, ro);
    if (max(tr, max(tg, tb)) < 0.012) { break; }
    ox = qx; oy = qy; oz = qz;
    if (bounce == 2) { room(dx, dy, dz, rough); outr += tr*envr*0.5; outg += tg*envg*0.5; outb += tb*envb*0.5; }
  }
}
float film(float v){ v = v*0.68; v = (v*(2.51*v+0.03))/(v*(2.43*v+0.59)+0.14); return pow(sat(v), 0.4545); }

float sumr = 0.0; float sumg = 0.0; float sumb = 0.0;
/* one dot of the picture: the average of several rays, placed a little apart */
void dot1(float px, float py, float wide, float high, int rays){
  sumr = 0.0; sumg = 0.0; sumb = 0.0;
  float jx = 0.5; float jy = 0.5; float count = 0.0;
  for (int i = 0; i < 64; i++) {
    if (i >= rays) { break; }
    float sx = (px+jx-wide*0.5)/high*0.645; float sy = (high*0.5-py-jy)/high*0.645;
    ray(sx, sy);
    sumr += film(outr); sumg += film(outg); sumb += film(outb); count += 1.0;
    jx += 0.7548777; jx -= floor(jx); jy += 0.5698403; jy -= floor(jy);
  }
  float vx = (px-wide*0.5)/wide; float vy = (py-high*0.5)/high;
  float vig = (1.0-0.55*(vx*vx+vy*vy))/count;
  sumr *= vig; sumg *= vig; sumb *= vig;
}

/* the chain: a steel ball swinging over six magnets, moved forward in tiny steps */
float bx = 0.0; float by = 0.0; float bu = 0.0; float bv = 0.0;
void swing(int steps, float dt){
  float x = bx; float y = by; float u = bu; float v = bv;
  for (int i = 0; i < 65536; i++) {
    if (i >= steps) { break; }
    float ax = -0.55*x; float ay = -0.55*y;
    MAGNETS
    u += ax*dt; v += ay*dt;
    x += u*dt; y += v*dt;
  }
  bx = x; by = y; bu = u; bv = v;
}
`;
// Where the magnets sit: [x, y, pull]. Not quite even, so the path is not neat.
const MAGNETS = [[0, .72, .19], [.66, .33, .17], [.61, -.37, .19], [-.03, -.71, .17], [-.64, -.36, .20], [-.60, .35, .18]];
const lit = v => { const s = String(v); return s.includes('.') ? s : s + '.0'; };
const FULL_SRC = SHARED_SRC.replace('MAGNETS', MAGNETS.map(([mx, my, p], i) =>
  `float dx${i} = ${lit(mx)}-x; float dy${i} = ${lit(my)}-y; float r${i} = dx${i}*dx${i}+dy${i}*dy${i}+0.035; float w${i} = ${lit(p)}/(r${i}*sqrt(r${i})); ax += dx${i}*w${i}; ay += dy${i}*w${i};`).join('\n    '));
// Swap the shader type words for JavaScript ones. Nothing else changes.
function toJS(src) {
  return 'var min=Math.min,max=Math.max,abs=Math.abs,sqrt=Math.sqrt,floor=Math.floor,pow=Math.pow,atan=Math.atan2;\n' +
    src.replace(/\b(?:float|void)\s+(\w+)\s*\(([^)]*)\)\s*\{/g, (_, n, a) => `function ${n}(${a.replace(/\b(float|int)\s+/g, '')}){`)
      .replace(/\b(?:float|int)\s+(?=\w)/g, 'var ');
}
if (typeof module !== 'undefined') module.exports = { FULL_SRC, MAGNETS, toJS };
