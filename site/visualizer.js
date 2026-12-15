(() => {
  'use strict';

  // A full-screen triangle. The only input texture is repeatable random noise.
  const vertex = `
    attribute vec2 position;
    void main() { gl_Position = vec4(position, 0., 1.); }
  `;
  const fragment = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif
    uniform sampler2D film;
    uniform vec2 size;
    uniform float time, bass, high;

    vec4 noise(vec2 p) { return texture2D(film, p / 256.) - .5; }

    float skyTexture(vec2 p) {
      vec2 drift = vec2(time * .08, .0);
      p.y += .6 * noise(p * vec2(.28, .095) + drift).x;
      return .55 * noise(p - drift).r
           + .31 * noise(p * 2.11 - drift * 1.8).g
           + .19 * noise(p * 4.62 - drift * 2.6).b
           + .11 * noise(p * 9.6 - drift * 4.0).a;
    }

    vec3 sky(vec2 p, float radius, float height) {
      float y = p.y;
      float d = length(p - vec2(0.,height));
      float r = d / radius;
      float aura = 1. + .15 * bass;
      float vapor = skyTexture(p * vec2(3.2, 19.5) + 38.);
      float streaks = skyTexture(p * vec2(6., 124.) + 150.);
      float haze = .6 * vapor + .34 * streaks;
      float t = max(0.,y + .06 * haze);

      vec3 c = vec3(.048, .031, .043);
      c += vec3(.45, .071, .034) * exp(-t * 5.0) * (1. + .61 * vapor);
      c += vec3(.37, .072, .014) * exp(-t * 13.) * exp(-abs(p.x) * 1.1);
      c += vec3(.81,.128,.017) * exp(-.73 * r) * aura;
      c += vec3(.57,.222,.034) * exp(-1.18 * abs(1. - r)) * aura;
      c += vec3(.28,.196,.057) * exp(-13.0 * abs(1. - r));
      c *= .95 + .21 * vapor + .075 * streaks;

      // A warm disc seen through horizontal banks of seaside haze.
      float arc = (y-height) / radius;
      float edge = (d - radius) * size.y;
      float sun = 1. - smoothstep(-1.0, 1.0, edge + .5 * streaks);
      vec3 core = mix(vec3(1.13, .385, .067), vec3(1.1, .84, .525), smoothstep(-1.26, .95, arc));
      core += vec3(.0,.11,.15) * (1. - min(r*r, 1.));
      core += vec3(.0,.048,.028) * bass;
      float wisp = smoothstep(.07, .43, -haze - .15 * arc);
      core *= 1. - vec3(.025,.23,.21) * wisp;
      c = mix(c,core,sun);

      // Jagged silhouettes at the far ends of the horizon.
      float coast = abs(p.x) + .03 * sin(p.x * 7.5);
      float ridge = .14 * noise(vec2(5.*p.x,2.)).r + .05 * noise(vec2(17.*p.x,7.)).g
                  + .019 * noise(vec2(68.*p.x,3.)).b + .006 * noise(vec2(233.*p.x,8.)).a;
      float level = max(0., (coast - .32) * .143 + ridge * smoothstep(.21, .6, coast));
      float hill = smoothstep(-.001,.001,level-y) * smoothstep(.0,.009,level);
      return mix(c,vec3(.092,.041,.038) + vec3(.28,.033,.012) * exp(-level*38.),hill);
    }

    vec3 sea(vec2 p, float radius) {
      float h = max(.0,-p.y);
      float depth = 1. / (.092 + h);
      vec2 q = vec2(p.x * depth * 8.5, 11.5 * depth);
      vec2 drift = vec2(time * .22, time * .42);
      vec4 swell = noise(q * vec2(.13, .39) - drift * .63);
      vec4 chop = noise(q * vec2(.46, .87) + 1.23 * swell.rg + drift * .83);
      vec2 ripple = q + .85 * swell.bg + .51 * chop.ra;
      vec4 wave = noise(ripple * vec2(1.24,1.63) - drift);
      vec4 cap = noise(ripple * vec2(2.57,4.24) + drift * 1.43);
      float nx = .79 * swell.r + .45 * chop.b + .36 * wave.a + .14 * cap.r;
      float ny = .68 * swell.b + .69 * chop.g + .55 * wave.b + .34 * cap.g;
      float wrinkle = .63 * wave.r + .36 * cap.a + .29 * chop.a;
      float near = smoothstep(.0,.44,h);
      float far = exp(-h*23.);

      // Broken mirror. Each ripple moves the reflected disc across the water.
      float source = p.x + nx * (.049 + 1.05*h) + .125 * h * wrinkle;
      float path = source / (radius * (.85 + 1.7*h));
      float ray = exp(-path*path*1.7);
      float broad = exp(-abs(p.x) / (.14 + .36*h));
      float edge = ny + .105 * wrinkle - .27*near + .055 * bass;
      float crest = smoothstep(-.18, .26, edge);
      float specular = smoothstep(.065,.46, edge + .105*cap.b + .06 * high);
      float gleam = ray * specular * (.83 + .32 * high);
      float ember = ray * (.14 + .86*crest) * (1. - .54*near);
      vec3 c = vec3(.019,.018,.026) + vec3(.028,.009,.009) * (1. - near);
      c += vec3(.32,.055,.023) * (.63 + .37 * broad) * crest * (1. - .7*near);
      c += vec3(.53,.1,.019) * broad * (.2 + .8*crest) * (1. - .65*near);
      c += vec3(.73,.175,.015) * ember;
      c += vec3(.79,.69,.285) * gleam;
      c += vec3(.34,.115,.054) * far * (.42 + .58*broad);
      c += vec3(.16,.05,.017) * broad * exp(-h*6.);
      return c;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / size;
      float aspect = size.x/size.y;
      float radius = min(.137, aspect * .232) * (1. + .029 * bass);
      float height = radius + .043;
      vec2 p = (uv - vec2(.5,.44)) * vec2(aspect,1.);
      float line = .0009 * noise(vec2(p.x * 85.,time*.21)).g;
      vec3 c = p.y > line ? sky(p, radius, height) : sea(p,radius);
      vec2 corners = (uv-.5) * vec2(1.15,1.35);
      c *= 1. - .61 * dot(corners,corners);
      c += .019 * vec3(.85,.68,.47);
      vec2 frame = floor(time * 18.) * vec2(71.,113.);
      vec4 grain = noise(gl_FragCoord.xy + mod(frame,256.));
      c += (.047 * grain.r + .025 * grain.g) * (.59 + .62 * c.r);
      gl_FragColor = vec4(c, 1.);
    }
  `;

  function renderer(gl) {
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    const point = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);

    const bytes = new Uint8Array(256 * 256 * 4);
    let seed = 683;
    for (let i = 0; i < bytes.length; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      bytes[i] = seed & 255;
    }
    const film = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, film);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    const [size, time, bass, high] = ['size', 'time', 'bass', 'high'].map(k => gl.getUniformLocation(program, k));
    return {
      paint(w, h, t, e, b) {
        gl.viewport(0, 0, w, h);
        gl.uniform2f(size, w, h);
        gl.uniform1f(time, t);
        gl.uniform1f(bass, e);
        gl.uniform1f(high, b);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      release() {
        gl.deleteTexture(film);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      }
    };
  }

  // Render the same horizon on the CPU at a lower sample rate without WebGL.
  function fallback(ctx) {
    const layer = document.createElement('canvas');
    const surface = layer.getContext('2d');
    const hash = Float32Array.from({length: 65536}, () => Math.random() - .5);
    const sat = n => Math.min(1, Math.max(0, n));
    function noise(x, y) {
      const i = Math.floor(x), j = Math.floor(y);
      const a = (j & 255) << 8, b = ((j+1) & 255) << 8;
      const l = i & 255, r = (i+1) & 255;
      x -= i; y -= j;
      return (hash[a+l] * (1-x) + hash[a+r] * x) * (1-y)
           + (hash[b+l] * (1-x) + hash[b+r] * x) * y;
    }
    const film = document.createElement('canvas');
    film.width = film.height = 256;
    const grain = film.getContext('2d'), dots = grain.createImageData(256,256);
    for (let i = 0; i < hash.length; i++) {
      const n = hash[i];
      dots.data.fill(n<0 ? 0 : 255,i*4,i*4+3);
      dots.data[i*4+3] = Math.abs(n)*24;
    }
    grain.putImageData(dots,0,0);
    const texture = ctx.createPattern(film, 'repeat');
    let water, lastFrame, lastWidth, lastHeight;
    function paint(w, h, t, e, b) {
      const scale = Math.min(1, 540/w, 550/h);
      const cols = Math.max(1, Math.round(w*scale)), rows = Math.max(1, Math.round(h*scale*.44));
      if (!water || layer.width !== cols || layer.height !== rows) {
        layer.width = cols;
        layer.height = rows;
        water = surface.createImageData(cols, rows);
      } else if (lastWidth === w && lastHeight === h && Math.abs(t-lastFrame) < .032) return;
      lastWidth = w;
      lastHeight = h;
      lastFrame = t;
      const r = Math.min(.137*h,.232*w) * (1 + .029*e);
      const x = w*.5, horizon = Math.round(h*.56), y = horizon - r - h*.043;
      const glow = ctx.createRadialGradient(x,y,r*.5,x,y,r*4.8);
      glow.addColorStop(0, '#ffa142');
      glow.addColorStop(.115, '#ff8232');
      glow.addColorStop(.20, '#eb3913');
      glow.addColorStop(.49, '#551108');
      glow.addColorStop(1, '#120c0e');
      ctx.fillStyle = glow;
      ctx.fillRect(0,0,w,horizon);
      const haze = ctx.createLinearGradient(0,y-r,0,horizon);
      haze.addColorStop(0,'rgba(255,76,3,0)');
      haze.addColorStop(.73,'rgba(255,76,3,.11)');
      haze.addColorStop(1,'rgba(255,76,3,.48)');
      ctx.fillStyle = haze;
      ctx.fillRect(0,0,w,horizon);
      const sun = ctx.createLinearGradient(0,y-r,0,y+r);
      sun.addColorStop(0,'#ffe2ab');
      sun.addColorStop(.42,'#ffc878');
      sun.addColorStop(1,'#ff6221');
      ctx.fillStyle = sun;
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = '#1d0b0b';
      ctx.beginPath(); ctx.moveTo(0,horizon);
      for (let i = 0; i <= w; i+=2) {
        const z = (i-x)/h;
        const ridge = (Math.abs(z)-.32)*.146 + noise(6*z,0)*.09 + noise(32*z,1)*.026 + noise(154*z,2)*.008;
        ctx.lineTo(i,horizon-Math.max(0,ridge)*h);
      }
      ctx.lineTo(w,horizon); ctx.fill();

      const rgba = water.data;
      for (let j = 0, i = 0; j < rows; j++) {
        const d = j/rows, depth = 1/(.092+.44*d), z = depth*11.5;
        const light = Math.exp(-d*9), phase = t*.42;
        for (let col = 0; col < cols; col++, i+=4) {
          const px = (col/cols - .5) * w/h, q = px*depth*8.5;
          const swell = noise(q*.2-phase*.28,z*.39-phase*.63);
          const crest = noise(q*.55+swell,z+.83*phase);
          const curl = noise(q*1.43+.76*crest,z*2.14-phase+swell);
          const n = noise(q*3.44 + crest,z*4.7+phase*1.73);
          const edge = .69*swell + .69*crest + .55*curl + .34*n - .27*d + .055*e;
          const offset = (px + (.12*d+.03)*swell + (.26*d+.055)*curl + d*.11*n) / (r/h*(.85+.75*d));
          const ray = Math.exp(-offset*offset*1.75);
          const shine = sat((edge-.062+.062*b)*2.75)*ray;
          const warm = sat((edge+.17)*2.4)*(1-.7*d);
          const trail = Math.exp(-Math.abs(px)/(.14+.16*d));
          const red = 8+warm*(74+81*trail)+ray*(22+185*warm)+75*light+trail*25*(1-d);
          rgba[i] = red+shine*192;
          rgba[i+1] = 4+red*.18+shine*169;
          rgba[i+2] = 6+red*.041+shine*63;
          rgba[i+3] = 255;
        }
      }
      surface.putImageData(water,0,0);
      ctx.drawImage(layer,0,horizon,w,h-horizon);
      ctx.fillStyle = texture;
      ctx.fillRect(0,0,w,h);
    }
    return {paint, release() { water = null; }};
  }

  window.createSunset = canvas => {
    let gl;
    try {
      gl = canvas.getContext('webgl', {alpha: false, antialias: false, depth: false, stencil: false});
    } catch { /* Browser graphics restrictions. */ }
    let scene = gl ? renderer(gl) : fallback(canvas.getContext('2d'));
    let lost = false;
    function onLost(event) { event.preventDefault(); lost = true; }
    function onRestored() { scene = renderer(gl); lost = false; }
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return {
      draw(time = 0, energy = 0, treble = 0) {
        if (lost || !scene) return;
        const width = canvas.clientWidth, height = canvas.clientHeight;
        if (!width || !height) return;
        const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((gl ? 1550000 : 480000)/(width*height)));
        const w = Math.round(width*scale), h = Math.round(height*scale);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        scene.paint(w, h, time, energy, treble);
      },
      destroy() {
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
        if (!lost && scene) scene.release();
        scene = null;
      }
    };
  };
})();
