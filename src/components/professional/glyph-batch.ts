// One texture lookup per glyph, with a Canvas fallback for devices without WebGL.
export function glyphBatch(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false });
  if (!gl) {
    const ctx = canvas.getContext("2d")!;
    return {
      begin(w: number, h: number, scale: number) {
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
      },
      put(
        x: number,
        y: number,
        size: number,
        char: string,
        r: number,
        g: number,
        b: number,
        a: number,
        wash = 0,
      ) {
        ctx.fillStyle = "rgb(" + r + "," + g + "," + b + ")";
        if (char === " ") {
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.ellipse(x, y, size * 0.5, size * 0.25, -0.12, 0, Math.PI * 2);
          ctx.fill();
          return;
        }
        ctx.font = "bold " + size + "px monospace";
        if (wash) {
          ctx.globalAlpha = a * wash;
          ctx.beginPath();
          ctx.arc(x, y, size * 0.32, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = a;
        ctx.fillText(char, x, y);
      },
      end() {},
      dispose() {},
    };
  }
  const atlas = document.createElement("canvas");
  atlas.width = 512;
  atlas.height = 192;
  const pen = atlas.getContext("2d")!;
  pen.font = "bold 26px monospace";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "white";
  for (let i = 0; i < 96; i++)
    pen.fillText(String.fromCharCode(i + 32), 16 + 32 * (i % 16), 17 + 32 * Math.floor(i / 16));

  // Use the empty space in the glyph atlas for a soft, windblown grain.
  pen.beginPath();
  pen.ellipse(16, 16, 13, 6, -0.12, 0, Math.PI * 2);
  pen.fill();
  const program = gl.createProgram()!;
  function shader(type: number, src: string) {
    const s = gl!.createShader(type)!;
    gl!.shaderSource(s, src);
    gl!.compileShader(s);
    gl!.attachShader(program, s);
    gl!.deleteShader(s);
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
 in vec4 cell; in vec4 ink; in float wash; out float base; uniform vec3 view;
 out vec4 tint; out vec2 origin;
 void main(){
 gl_Position=vec4(cell.xy/view.xy*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 gl_PointSize=cell.z*view.z*1.23;
 origin=vec2(mod(cell.w,16.),floor(cell.w/16.));
 base=wash; tint=vec4(ink.rgb/255.,ink.a);
 }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision highp float;
 in float base; in vec4 tint; in vec2 origin; uniform sampler2D sheet; out vec4 color;
 void main(){
 float a=texture(sheet,(origin+gl_PointCoord)/vec2(16.,6.)).a*tint.a;
 a += base * (1. - smoothstep(.08, .5, length(gl_PointCoord - .5))) * (tint.a-a);
 color=vec4(tint.rgb*a,a);
 }`,
  );
  gl.linkProgram(program);
  gl.useProgram(program);
  const view = gl.getUniformLocation(program, "view");
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [i, name] of ["cell", "ink", "wash"].entries()) {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, i === 2 ? 1 : 4, gl.FLOAT, false, 36, i * 16);
  }
  const data = new Float32Array(80000 * 9);
  let offset = 0;
  return {
    begin(w: number, h: number, scale: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(view, w, h, scale);
      offset = 0;
    },
    put(
      x: number,
      y: number,
      size: number,
      char: string,
      r: number,
      g: number,
      b: number,
      a: number,
      wash = 0,
    ) {
      if (offset >= data.length) return;
      data[offset++] = x;
      data[offset++] = y;
      data[offset++] = size;
      data[offset++] = char.charCodeAt(0) - 32;
      data[offset++] = r;
      data[offset++] = g;
      data[offset++] = b;
      data[offset++] = a;
      data[offset++] = wash;
    },
    end() {
      if (offset) {
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, offset), gl.STREAM_DRAW);
        gl.drawArrays(gl.POINTS, 0, offset / 9);
      }
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
