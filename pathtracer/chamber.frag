float i_THRESHOLD = .001;
float i_FOVDegrees = 85;
float i_pi = acos(-1.);
uint i_SAMPLES = 400;
uint i_BOUNCES = 4;
// uint state=uint(dot(gl_FragCoord.xy,vec2(1,4e3)));
uint state = uint(length(gl_FragCoord.xy) * 100000);
float brake = 1;
out vec4 Frag;
struct MA {
  vec3 A;  // Albedo
  float E; // emission
  float M; // Roughness
} material;

MA i_MWalls = MA(vec3(.01), 0, .3);
MA i_Mred = MA(vec3(.6, .002, .002), 0, .2);
MA i_Mblack = MA(vec3(.02), 0, .95);
MA i_Mvelvet = MA(vec3(.02), 0, .65);
MA i_Mdisplay = MA(vec3(1), 10, 0);
MA i_Mclock = MA(vec3(.5, 0, 0), 0, .4);
MA i_Mwhite = MA(vec3(1), .05, .1);
MA i_Mceramic = MA(vec3(.9), 0, .4);
MA i_Mfloor = MA(vec3(.12, .045, .015), 0, .8);
MA i_Mbrown = MA(vec3(.7, .4, .2), 0, .1);
MA i_Mchair = MA(vec3(.6, .3, .03), 0, .05);
MA i_Mgreenlight = MA(vec3(.21, .95, .22), 1.2, 0);
MA i_Mgray = MA(vec3(.1), 0, 0);
MA i_Msilver = MA(vec3(1), 0, 1);
MA i_Mlight = MA(vec3(.5, .5, .6), 1.6, 0);
MA i_Mylight = MA(vec3(.99, .29, 0), 13, 0);
vec3 attentuation;

float hash_fast(inout uint s) {
  return float(s = s * 74776405 + 2891336453) * 2.3283e-10;
}
vec3 rndVector(inout uint s) {
  return normalize(vec3(hash_fast(s), hash_fast(s), hash_fast(s)) - .5);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

float noise21(vec2 p) {
  vec2 i = floor(p);
  vec2 f = smoothstep(0, 1, fract(p));
  float i_h1 = hash(i);
  float i_h2 = hash(i + vec2(1, 0));
  float i_h3 = hash(i + vec2(0, 1));
  float i_h4 = hash(i + 1);
  return mix(mix(i_h1, i_h2, f.x), mix(i_h3, i_h4, f.x), f.y);
}
float wood(vec2 p) {
  vec3 i_p = p * vec2(50, 2);
  float i_n = noise21(i_p);
  return fract(i_n * 5.0) * .5;
}

float softmin(float f1, float f2, float val) {
  float i_diff = abs(f1 - f2);
  return min(f1, f2) - max(val - i_diff, 0.0) * (val - i_diff) * 0.25 / val;
}

mat2 rotate2d(float r) {
  float i_c = cos(r);
  float i_s = sin(r);
  return mat2(i_c, i_s, -i_s, i_c);
}

vec3 rotate(vec3 p, vec3 t) {
  p.yz *= rotate2d(t.x);
  p.zx *= rotate2d(t.y);
  p.xy *= rotate2d(t.z);
  return p;
}

float fCappedCone(vec3 p, float h, float r1, float r2) {
  vec2 k = vec2(r2 - r1, h + h);
  vec2 q = vec2(length(p.xz), p.y);
  vec2 d = q - vec2(r2, h);
  vec2 ca = vec2(max(0., q.x - (q.y < 0. ? r1 : r2)), abs(q.y) - h);
  vec2 cb = d + k * clamp(dot(-d, k) / dot(k, k), 0., 1.);
  return (cb.x < 0. && ca.y < 0. ? -1. : 1.) * min(length(ca), length(cb));
}

float fPlane(vec3 p, vec3 n, float distance) {
  return dot(p, n) + distance;
}

float fBox(vec3 p, vec3 d) {
  vec3 q = abs(p) - d;
  return length(max(q, .0)) + min(max(q.x, max(q.y, q.z)), .0);
}

float pModInterval1(inout float p, float s, float a, float b) {
  float c = clamp(floor(p / s + .5), a, b);
  p -= c * s;
  return c;
}

float fTorus(vec3 p, vec2 t) {
  vec2 i_q = vec2(length(p.xy) - t.x, p.z);
  return length(i_q) - t.y;
}

float fTable(vec3 p, vec3 o, vec3 s, float L) {
  p += o;
  float i_t = fBox(p, s);
  vec2 q = abs(p.xz) - (s.xz - L);
  return min(i_t, fBox(vec3(q.x, p.y + 1., q.y), vec3(s.y, 1., s.y))) - .005;
}

float fCapsule(vec3 p, float h, float r) {
  p.y -= clamp(p.y, 0., h);
  return length(p) - r;
}

float getmodifier(float idx) {
  return cos(idx * 1234) * .012;
}

float fBook(vec3 p, vec3 size, float idx) {
  float i_shell = fBox(p, size);
  float i_inner = fBox(p + vec3(.011, 0, 0), size + vec3(.002, .1, -.002));
  return (max(i_shell, -i_inner) - .005);
}

vec3 getBookCol(float t) {
  return (int(t) % 5 < 1 ? .1 : 1.) * (.5 + .5 * cos(6.28 * (t + vec3(.1, .33, .67))));
}

float getRevisionLogo(vec2 p) {
  int r = int(length(p) * 7);
  int i_d[] = int[](0, -1, 0x7C, 0xC0F03C00, 0xF7FBFF01, -1, 0, 0x8320D39F, -1, 0x1F0010, 0);
  int i_a = int(atan(p.y, p.x) * 5.1 + 16);
  return r > 10 ? 0 : float(i_d[r] >> i_a & 1);
}

float fSpeaker(vec3 p) {
  float i_foot = fCappedCone(p, .015, .1, .1);
  float i_stand = fCappedCone(p + vec3(0, -.05, -.07), .1, .01, .01);
  vec3 pp = rotate(p + (vec3(0, -.3, -.035)), vec3(.33, 0, 0));
  float i_cube = fBox(pp, vec3(.075, .15, .075)) - .002;
  float i_hole1 = fCappedCone(rotate(pp - vec3(0, .07, -.07), vec3(i_pi * .5, 0, 0)), .01, .05, .02);
  float i_hole2 = fCappedCone(rotate(pp - vec3(0, -.07, -.07), vec3(i_pi * .5, 0, 0)), .01, .05, .02);
  float i_speaker = max(max(min(min(i_foot, i_stand), i_cube), -i_hole1), -i_hole2);
  return i_speaker;
}

float gimmeKeys(vec3 p, vec3 s, float c) {
  float i_half = floor(c * .5);
  float i_mod = mod(c, 2.) - 1.;
  // pModInterval1(p.x, s.x+.025, -c*.5, c*.5);
  pModInterval1(p.x, s.x + .025, -i_half, i_half + i_mod);
  return fBox(p, s) - .001;
}

float scene(vec3 p) {
  p = rotate(p, vec3(-.7, 1, 0)) + vec3(.8, -1.3, 0);
  float i_Light = fBox(p + vec3(1, -6, 5), vec3(0)) - 4;
  float i_YLight = fBox(p + vec3(1, -5.5, 3), vec3(0)) - 2;
  float i_ground = fPlane(p, vec3(0, 1, 0), 2);
  float wall1 = fBox(p + vec3(0, .6, 0), vec3(2, 1.3, 3)) - .05;
  float wall2 = fBox(p + vec3(-.2, .3, .2), vec3(2, 2, 3));
  float i_rail1 = fBox(p + vec3(2., 1.8, 0), vec3(.1, .1, 4.)) - .2;
  float i_rail2 = fBox(p + vec3(0, 1.8, -3.), vec3(3, .1, .1)) - .2;
  float i_rails = min(i_rail2, i_rail1);
  float i_railsc = max(max(max(i_rails, wall1 - .05), wall2), wall1);
  float i_room = max(wall1, -wall2);
  float i_table = fTable(p, vec3(-.13, .81, -2.0), vec3(1.85, .05, .75), .1) - .01;

  vec3 p_chair = rotate(p + vec3(0, 1.3, 0), vec3(0, -.28, 0));
  float i_seatpillow = fBox(p_chair + vec3(-.056, -.28, 0), vec3(.26, .02, .32)) - .01;
  float i_chair1 = fBox(p_chair + vec3(0, .25, 0), vec3(.28, .53, .32));
  float i_chair2 = fBox(p_chair + vec3(.1, .14, 0), vec3(.45, .34, .28));
  float i_chair3 = fBox(p_chair + vec3(.05, .14, 0), vec3(.28, .34, .45));
  float i_chair4 = fBox(p_chair + vec3(0, .15, 0), vec3(.28, .02, .28));
  float i_chair5 = fBox(p_chair + vec3(0, .15, 0), vec3(.27, .05, .27));
  float i_rrest = fBox(p_chair + vec3(.25, -.26, -.30), vec3(.025, .78, .025));
  float i_brest = fBox(p_chair + vec3(.26, -.66, 0), vec3(.001, .30, .28)) - .002;
  float i_bcut1 = fBox(p_chair + vec3(.26, -.65, -.07), vec3(.05, .25, .03));
  float i_bcut2 = fBox(p_chair + vec3(.26, -.65, -.2), vec3(.05, .25, .05));
  float i_rounding = fCappedCone(rotate(p_chair + vec3(.26, -.86, 0), vec3(0, 0, i_pi * .5)), .001, .14, .14) - .002;
  p_chair.z = abs(p_chair.z) - .001;

  float i_chair = max(max(min(min(min(max(min(max(max(i_chair1, -i_chair2), -i_chair3), i_chair4), -i_chair5), i_rrest), i_brest), i_rounding), -i_bcut1), -i_bcut2) - .012;

  float i_shelf1 = fBox(p + vec3(0, -.35, -2.6), vec3(1, .02, .25)) - .01;
  float i_shelf2 = fBox(p + vec3(1.6, .30, .4), vec3(.15, .02, 1)) - .01;

  float i_bed1 = fBox(p + vec3(.3, 1.5, 2.2), vec3(1.6, .25, .5)) - .1;
  float i_bed2 = fBox(p + vec3(.3, 1.25, 2.2), vec3(1.7, .1, .6)) - .1;
  float i_bed = min(i_bed1, i_bed2);

  vec3 i_p_stand = p + vec3(1.3, 1.35, 1.2);
  float i_nightstand_base = fBox(i_p_stand, vec3(.3, .4, .3));
  float i_nightstand_top = fBox(i_p_stand + vec3(0, -.4, 0), vec3(.36, .02, .31)) - .01;
  float i_nightstand_door = fBox(i_p_stand + vec3(-.32, .1, 0), vec3(.001, .22, .22)) - .02;
  float i_nightstand_drawer = fBox(i_p_stand + vec3(-.32, -.25, 0), vec3(.001, .075, .22)) - .02;
  float i_nightstand_knob1 = fBox(i_p_stand + vec3(-.37, -.25, 0), vec3(0)) - .035;
  float i_nightstand_knob2 = fBox(i_p_stand + vec3(-.37, .1, .17), vec3(0)) - .035;
  float i_nightstand = min(min(min(min(min(i_nightstand_base, i_nightstand_top), i_nightstand_door), i_nightstand_drawer), i_nightstand_knob1), i_nightstand_knob2);

  vec3 p_book1 = p + vec3(1.68, .16, .35);
  vec3 p_book2 = rotate(p + vec3(1.55, .15, 1.35), vec3(i_pi * .5, 0, i_pi * .5));
  vec3 p_book3 = rotate(p + vec3(1.58, .093, -.52), vec3(-.2, 0, 0));
  vec3 size1 = vec3(.1, .16, .0325);
  vec3 size2 = size1;
  vec3 i_size3 = size1;
  int idx1 = int(pModInterval1(p_book1.z, .077, -11., 10.));
  int idx2 = int(pModInterval1(p_book2.z, .077, -1., 1.));
  float modifier1 = getmodifier(idx1);
  float modifier2 = getmodifier(idx2);
  size1.xy += modifier1;
  size2.y += modifier2;
  p_book1.y -= modifier1;
  p_book2 = rotate(p_book2, vec3(0, i_pi * (idx2 % 2), 0));
  p_book2.y -= modifier2;
  float i_books1 = fBook(p_book1, size1, idx1);
  float i_books2 = fBook(p_book2, size2, idx2);
  float i_books3 = fBook(p_book3, i_size3, 0);
  float i_paper1 = fBox(p_book1, vec3(.091, .15 + modifier1, .0299));
  float i_paper2 = fBox(p_book2, vec3(.091, .15 + modifier2, .0299));
  float i_paper3 = fBox(p_book3, vec3(.091, .15, .0299));

  vec3 p_blanket = p + vec3(-.3, 1., 2.2);
  vec3 i_p_blanket2 = p + vec3(-.3, 1., 2.2);
  p_blanket.y += sin(p_blanket.x * 5) * .05 + sin(p_blanket.y * 5) * .1 + sin(p_blanket.x * 20) * .01 + sin(p_blanket.y * 20) * .01 + sin(p_blanket.x * 10) * .01 + sin(p_blanket.y * 10) * .01;

  p_blanket.x += sin(p_blanket.x * 5) * .03;
  p_blanket.z += sin(p_blanket.y * 5) * .03;
  float i_blanket1 = fBox(p_blanket, vec3(.9, .00001, .42)) - .07;
  float i_blanket2 = fBox(i_p_blanket2, vec3(.98, .001, .52)) - .05;

  p_blanket.y += sin(p_blanket.x * 10) * .01;
  p_blanket.y += sin(p_blanket.x * 2) * .01;
  p_blanket.y += sin(p_blanket.z * 6) * .01;
  p_blanket.y += sin(p_blanket.z * 12) * .015;
  p_blanket = rotate(p_blanket, vec3(0, p_blanket.y * 3, 0));
  p_blanket.y += sin(p_blanket.z * 2) * .02;
  p_blanket = rotate(p_blanket, vec3(0, -p_blanket.y * 3, 0));
  p_blanket.y += sin(p_blanket.x * 25) * .025;
  p_blanket = rotate(p_blanket, vec3(0, p_blanket.y, 0));

  float i_blanket3 = fBox(p_blanket, vec3(.8, .00001, .32)) - .01;
  float i_blanket = softmin(i_blanket3, softmin(i_blanket1, i_blanket2, .15), .02);

  float i_pillow1 = fBox(p + vec3(1.1, 1.0, 2.2), vec3(.2, .0125, .5)) - .1;
  float i_pillow2 = fBox(p + vec3(1.1, 1.0, 2.2), vec3(.018, .001, .048));
  float i_pillow = softmin(i_pillow1, i_pillow2, .75);

  float i_monitor1 = fBox(p + vec3(-.25, .25, -2.4), vec3(.495, .295, .015));
  float monitor2 = fBox(p + vec3(-.25, .25, -2.38), vec3(.47, .27, .02));
  float display = fBox(p + vec3(-.25, .25, -2.39), vec3(.47, .27, .0001));
  float i_monitor = max(i_monitor1, -monitor2) - .009;
  float i_monitorfoot1 = fCappedCone(p + vec3(-.25, .75, -2.5), .03, .2, .2);
  float i_monitorfoot2 = fCappedCone(p + vec3(-.25, .75, -2.5), .06, .15, .15);
  float i_monitorfoot = max(i_monitorfoot1, -i_monitorfoot2) - .006;

  float i_speaker1 = fSpeaker(rotate(p + vec3(.9, .75, -2.5), vec3(0, -.4, 0)));
  float i_speaker2 = fSpeaker(rotate(p + vec3(-1.2, .75, -2.5), vec3(0, .3, 0)));
  float x_offset = sin(p.z * 8 - 1.2) * .05 + sin(p.z * 32) * .025;
  float y_offset = sin(p.z * 3 - 1.2) * .05 + sin(p.z * 23) * .025;
  // float speakercablel = fCapsule(rotate(p+vec3(.9+x_offset,.73+y_offset*4,-2.82),vec3(-i_pi*.25,.5,0)),.2,.005);
  // float speakercabler = fCapsule(rotate(p+vec3(-1.3+x_offset,.73+y_offset*4,-2.82),vec3(-i_pi*.25,.5,0)),.4,.005);
  // float speakercables=min(speakercablel,speakercabler);

  float x_offset = -sin(p.z * 6 - 1.8) * .1;
  float i_keycable = fCapsule(rotate(p + vec3(-.3 + x_offset, .7 - abs(-x_offset * .1), -1.85), vec3(i_pi * .5, i_pi * .25, 0)), 1, .005);

  vec3 pp = p + vec3(-.2, .675, -1.85);
  pModInterval1(pp.x, .05, -6.0, 6.0);
  pModInterval1(pp.z, .05, -2.0, 2.0);
  vec3 ppp = rotate(p + vec3(-.3, .7, -1.9), vec3(0, -.1, 0));
  vec3 p_keys1 = ppp;
  pModInterval1(p_keys1.x, .175, -1, 1);
  float i_fkeys = gimmeKeys(p_keys1, vec3(.015), 4);
  float i_esc = gimmeKeys(ppp + vec3(.31, .0, 0), vec3(.015), 1);
  float i_del = gimmeKeys(ppp + vec3(-.24, .0, .05), vec3(.031, .015, .015), 1);
  float i_numkeys = gimmeKeys(ppp + (vec3(.03, 0, .05)), vec3(.015), 14);
  float i_qwertz = gimmeKeys(ppp + (vec3(.03, 0, .1)), vec3(.015), 14);
  float i_asdfg = gimmeKeys(ppp + (vec3(.03, 0, .15)), vec3(.015), 14);
  float i_yxcvb = gimmeKeys(ppp + (vec3(.03, 0, .2)), vec3(.015), 14);
  float i_space = gimmeKeys(ppp + (vec3(.075, 0, .25)), vec3(.13, .015, .015), 1);
  float i_lmod = gimmeKeys(ppp + (vec3(.27, 0, .25)), vec3(.015), 3);
  float i_rmod = gimmeKeys(ppp + (vec3(-.12, 0, .25)), vec3(.015), 3);
  float i_enter = gimmeKeys(ppp + (vec3(-.26, 0, .135)), vec3(.015, .015, .046), 1);
  vec3 p_cursor = ppp + vec3(-.25, 0, .255);
  float i_cursorrow = gimmeKeys(p_cursor + vec3(-.015, 0, 0), vec3(.015), 3);
  float i_cursorup = gimmeKeys(p_cursor + vec3(-.015, 0, -.045), vec3(.015), 1);
  float i_cursor = min(i_cursorrow, i_cursorup);
  vec3 p_func = rotate(ppp + vec3(-.317, 0, .16), vec3(0, i_pi * .5, 0));
  float i_func = gimmeKeys(p_func, vec3(.015), 4);
  float i_knob = fCappedCone(p_func + vec3(.16, 0, 0), .03, .025, .025);

  float Okeys = min(min(min(min(min(min(min(min(min(min(min(min(min(i_fkeys, i_numkeys), i_qwertz), i_asdfg), i_yxcvb), i_space), i_lmod), i_rmod), i_esc), i_del), i_enter), i_cursor), i_func), i_knob);
  float i_housing = fBox(ppp + vec3(-.015, .02, .13), vec3(.35, .015, .165)) - .0075;
  float i_backlight = fBox(ppp + vec3(-.015, .015, .13), vec3(.35, .013, .16));
  float i_keyboard = max(i_housing, -(Okeys - .012));

  float i_carpet = fBox(p + vec3(-.15, 1.775, -.4), vec3(1.65, .002, .8)) - .01;

  float i_stand = fCappedCone(p + vec3(0, -.42, -2.55), .05, .1, .1);
  float i_cube = fBox(rotate(p + vec3(0, -.54, -2.55), vec3(i_pi * .25, i_pi * .25, 0)), vec3(.05));

  float i_mousebody = fBox(rotate(p + vec3(-.9, .725, -1.85), vec3(0, -.13, 0)), vec3(.02, .03, .08)) - .02;
  float i_mousecurve = fCappedCone(rotate(p + vec3(-.9, .8, -1.86), vec3(0, -.13, i_pi * .5)), .03, .1, .1) - .02;
  float i_mousewheel = fCappedCone(rotate(p + vec3(-.9, .67, -1.92), vec3(i_pi * .5, -.13, i_pi * .5)), .007, .03, .03);
  float i_mouselight = fCappedCone(rotate(p + vec3(-.9, .67, -1.92), vec3(i_pi * .5, -.13, i_pi * .5)), .0071, .025, .025);
  float x_offset = sin(p.z * 8 - 1.2) * .05 + sin(p.z * 32) * .025;
  float y_offset = abs(sin(p.z * 7) * .025);
  float mousecable = fCapsule(rotate(p + vec3(-.95 + x_offset, .74 - y_offset, -1.92), vec3(i_pi * .5, 0, 0)), 1, .005);
  float i_mouse = min(min(softmin(i_mousebody, i_mousecurve, .1), i_mousewheel), mousecable);

  float i_mousepad = fBox(p + vec3(-.35, .745, -1.85), vec3(.75, .001, .4)) - .002;

  float i_bin1 = fCappedCone(p + vec3(1, 1.5, -1.7), .3, .2, .3);
  float i_bin2 = fCappedCone(p + vec3(1, 1.48, -1.7), .3, .21, .31);
  float i_bin3 = fBox(rotate(p + vec3(1, 1.28, -1.7), vec3(0, -.5, 0)), vec3(.04, .01, .4)) - .02;
  float i_bin = max(max(i_bin1, -i_bin2), -i_bin3) - .005;

  float i_pc = fBox(rotate(p + vec3(-1.5, 1.35, -1.7), vec3(0, .2, 0)), vec3(.175, .4, .35)) - .02;
  float i_fan1 = fTorus(rotate(p + vec3(-1.4, 1.2, -1.34), vec3(0, .2, 0)), vec2(.1, .01));
  ;
  float i_fan2 = fTorus(rotate(p + vec3(-1.4, 1.5, -1.34), vec3(0, .2, 0)), vec2(.1, .01));

  vec3 p_hands = rotate(p + vec3(1.3, .8, 1.12), vec3(0, .5, 0));
  vec3 p_big = rotate(p_hands + vec3(-.035, 0, 0), vec3(.5, 0, 0));
  vec3 p_small = rotate(p_hands + vec3(-.035, 0, 0), vec3(-.4, 0, 0));
  float i_big = fCapsule(p_big, .062, .003);
  float i_small = fCapsule(p_small, .03, .003);

  vec3 p_clock = rotate(p_hands, vec3(0, 0, i_pi * .5));
  float i_clock1 = fCappedCone(p_clock, .035, .1, .1);
  float i_clock2 = fCappedCone(p_clock + vec3(0, .034, 0), .16, .08, .08);
  float i_clock3 = fBox(p_clock + vec3(.1, 0, 0), vec3(.01, .05, .12));
  float i_clock4 = fCappedCone(p_clock + vec3(.0, .016, 0), .001, .08, .08);
  float i_clock = min(max(i_clock1, -i_clock2), i_clock3) - .002;

  vec3 pCup = rotate(p + vec3(-1.5, .65, -1.7), vec3(0, .6, 0));
  float i_cup1 = fCappedCone(pCup, .09, .085, .085);
  float i_cup2 = fCappedCone(pCup + vec3(0, -.12, 0), .12, .08, .08);
  float i_handle = fTorus(pCup + vec3(-.1, 0, 0), vec2(.05, .01));
  float i_slider = fCappedCone(pCup + vec3(.02, .0925, .03), .01, .15, .15);
  float i_cup = max(min(i_cup1, i_handle), -i_cup2) - .0025;

  float Olights = min(min(min(i_fan1, i_fan2), i_backlight), i_mouselight);
  float Owhite = min(min(min(min(min(i_room, i_blanket), i_pillow), i_paper1), i_paper2), i_paper3);
  float Oceramic = min(min(min(i_cup, Okeys), i_bin), i_clock4);
  float Okeyboard = i_keyboard;
  float Oblack = min(min(min(min(min(min(min(min(i_pc, i_mouse), i_speaker1), i_speaker2), i_monitorfoot), i_monitor), i_stand), i_big), i_small);
  float Ogray = min(min(i_bed, i_mousepad), i_seatpillow);
  float Otable = min(i_table, i_shelf1);
  float Ochair = i_chair;
  float Onightstand = min(i_shelf2, i_nightstand);
  float Osilver = i_cube;
  float Olight = i_Light;
  float Oylight = i_YLight;

  pp = p + vec3(0, 1.85, 0);
  pModInterval1(pp.z, .245, -12.0, 12.0);
  float Oplank = min(fBox(pp, vec3(2.05, .05, .1)) - .02, i_railsc);
  float Ocarpet = i_carpet;

  pp = rotate(p, vec3(0, .4, 0)) + vec3(1.8, 0.52, -1.4);
  float i_stick = fCappedCone(pp + vec3(0, .03, 0), .1, .015, .025);
  float i_ball = fBox(pp + vec3(.0, -.1, .0), vec3(0)) - .05;
  float i_ring1 = fCappedCone(pp + vec3(0, .06, 0), .005, .03, .03);
  float i_ring2 = fCappedCone(pp + vec3(0, .1, 0), .03, .06, .06);
  float i_base1 = fBox(pp + vec3(0, 0.14, 0), vec3(.08, .01, .08)) - .025;
  float i_base2 = fBox(pp + vec3(.05, .185, 0), vec3(.145, .007, .105)) - .045;
  float i_bbase = fCappedCone(vec3(pp.xy, abs(pp.z)) + vec3(.175, .134, -.075), .005, .055, .045);
  float i_buttons = fCappedCone(vec3(pp.xy, abs(pp.z)) + vec3(.175, .127, -.075), .005, .04, .04);

  float i_ppx_offset = sin(pp.z * 8 - 1.2) * .1;
  float i_ppy_offset = abs(sin(pp.z * 16)) * .01;
  float i_stickcable = fCapsule(rotate(pp + vec3(.4 + i_ppx_offset, .184 - i_ppy_offset, 0), vec3(i_pi * .5, -i_pi * .25, 0)), 1, .006);

  float Ocompetition_red = min(min(softmin(i_ball, i_stick, .005), i_buttons), i_bbase);
  float Ocompetition_black = min(min(softmin(softmin(softmin(i_base1, i_base2, .005), i_ring1, .005), i_ring2, .005), i_stickcable), i_keycable);
  float Obooks1 = i_books1;
  float Obooks2 = i_books2;
  float Obooks3 = i_books3;
  float Oclock = min(i_clock, i_slider);
  float Oground = i_ground;
  float sdf = min(min(min(min(min(min(min(min(min(min(min(min(min(min(min(min(min(min(min(min(min(Owhite, Oblack), Otable), Oground), Ogray), Olights), Osilver), Oplank), Ocompetition_black), Ocompetition_red), Ochair), Olight), Obooks1), Oceramic), Oylight), Obooks2), Obooks3), Oclock), Onightstand), Okeyboard), Ocarpet), display);

  float i_logo = -getRevisionLogo(p.xy * 6.0 - vec2(1.5, -1.5)) + 1.0;
  brake = min(min(min(min(min(min(min(Obooks1, Obooks2), Obooks3), mousecable), Otable), Okeys), Ocompetition_black), Ochair);
  brake = (sdf == brake && sdf < .4 ? .3 : 1);
  material =
      (sdf == display) ? (material = i_Mdisplay, material.A *= i_logo, material.E *= i_logo, material) : (sdf == Ochair)           ? (material = i_Mbrown, material.A += material.A * wood(p.zy + p.x), material)
                                                                                                     : (sdf == Onightstand)        ? (material = i_Mbrown, material.A += material.A * wood(p.xz * p.y), material)
                                                                                                     : (sdf == Otable)             ? (material = i_Mbrown, material.A += material.A * wood(p.zx * p.y), material)
                                                                                                     : (sdf == Obooks1)            ? (material = i_Mred, material.A = getBookCol(float(abs(idx1 + 15)) * 243523.132) * 0.8, material)
                                                                                                     : (sdf == Obooks2)            ? (material = i_Mred, material.A = getBookCol(float(abs(idx2 + 3)) * 243523.132) * 0.8, material)
                                                                                                     : (sdf == Oplank)             ? (material = i_Mfloor, material.M *= wood(p.zx + p.y) * 2, material)
                                                                                                     : (sdf == Owhite)             ? i_Mwhite
                                                                                                     : (sdf == Olight)             ? i_Mlight
                                                                                                     : (sdf == Oceramic)           ? i_Mceramic
                                                                                                     : (sdf == Oblack)             ? i_Mblack
                                                                                                     : (sdf == Ogray)              ? i_Mgray
                                                                                                     : (sdf == Olights)            ? i_Mgreenlight
                                                                                                     : (sdf == Oylight)            ? i_Mylight
                                                                                                     : (sdf == Osilver)            ? i_Msilver
                                                                                                     : (sdf == Ocompetition_black) ? i_Mvelvet
                                                                                                     : (sdf == Oclock)             ? i_Mclock
                                                                                                     : (sdf == Ocompetition_red)   ? i_Mred
                                                                                                     : (sdf == Obooks3)            ? i_Mred
                                                                                                                                   : i_MWalls;
  return sdf == Ocarpet ? (pModInterval1(p.x, .5, -10, 10), p.x += sin(p.z * 10) * .05, material = abs(p.x) < .1 ? (material.A = vec3(.1), material.M = .4, material) : material, sdf) : sdf;
}

vec3 normal(vec3 p) {
  mat3 k = mat3(p, p, p) - mat3(.001);
  return normalize(scene(p) - vec3(scene(k[0]), scene(k[1]), scene(k[2])));
}

bool march(inout vec3 p, vec3 dir) {
  float dst = scene(p);
  float travel = 0;

  while (p.z > -5.3 && travel < 26 && dst > i_THRESHOLD) {
    travel += dst *= brake;
    dst = scene(p += dir * dst);
  }
  return dst < i_THRESHOLD;
}

void main() {
  Frag *= 0;
  vec2 uv = (gl_FragCoord.xy * 2. - vec2(i_X, i_Y)) / i_X;
  vec3 n;
  vec3 ro;
  vec3 d;
  float i_cameraDistance = 1. / tan(i_FOVDegrees * .008727);
  for (int j = 0; j < int(i_SAMPLES); j++) {
    vec3 i_d = vec3(uv, i_cameraDistance);
    d = normalize(mix(i_d, rndVector(state), .0006));
    ro = vec3(uv, -5.0);
    attentuation = vec3(.65, .7, .99);
    for (int i = 0; i < i_BOUNCES && march(ro, d); i++) {
      n = normal(ro);
      vec3 i_spec = attentuation * material.E;
      vec3 i_reflection = reflect(d, n);
      ro += n * .034 * brake;
      vec3 i_rnd = normalize(n + rndVector(state));

      d = normalize(mix(i_rnd, i_reflection, material.M));

      // material.M*=1.-max(0,dot(n,d));
      // material.M=max(1.,material.M);
      attentuation *= material.A;
      // Frag += vec4(material.E * material.A + spec, 1.0);
      Frag += vec4(mix(material.E * material.A, i_spec, .3), 1.);
      if (max(attentuation.r, max(attentuation.g, attentuation.b)) < 0.001)
        break;
    }
    Frag.rgb += attentuation;
  }
  Frag = sqrt(Frag / Frag.w);                         // Color space
  Frag.rgb *= min(1, 1.1 - length(uv * vec2(.7, 1))); // Vignette
  Frag.rgb = pow(Frag.rgb, vec3(1.3));                // Contrast
}
