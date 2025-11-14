// Shadow Mapping
var gl, canvas;
var programRender, programShadow;
var frameBuffer, depthTexture;
var matrixStack = [];
var zAngle = 0.0;
var yAngle = 0.0;
var prevMouseX = 0;
var prevMouseY = 0;

var animate = true;
var degree = 0.0;
var lightX = -1.0;
var lightPosition = [lightX, 1, 4];
var shadowMapSize = 1024;


var lightSlider, animateCheckbox;

// Camera and Light Matrices
var vMatrix = mat4.create();
var mMatrix = mat4.create();
var pMatrix = mat4.create();
var lightViewMatrix = mat4.create();
var lightProjMatrix = mat4.create();
var biasMatrix = mat4.create();

// Buffers and models
var objData, objBuffers;
var sphereBuffers, planeBuffers;

// Shadow map bias matrix
mat4.set([
  0.5, 0.0, 0.0, 0.0,
  0.0, 0.5, 0.0, 0.0,
  0.0, 0.0, 0.5, 0.0,
  0.5, 0.5, 0.5, 1.0
], biasMatrix);


// Shader Codes
const shadowVertexShaderCode = `#version 300 es
precision highp float;
in vec3 aPosition;
uniform mat4 uMMatrix, uVMatrix, uPMatrix;
void main() {
  gl_Position = uPMatrix * uVMatrix * uMMatrix * vec4(aPosition,1.0);
}`;

const shadowFragmentShaderCode = `#version 300 es
precision highp float;
void main() {
}`;

const VertexShaderCode = `#version 300 es
precision highp float;
in vec3 aPosition, aNormal;
uniform mat4 uMMatrix, uVMatrix, uPMatrix, uLightMatrix;
out vec4 vPosWorld, vShadowCoord;
out vec3 vNormal, vPos;
void main() {
  mat4 mv = uVMatrix * uMMatrix;
  mat4 mvp = uPMatrix * mv;
  gl_Position = mvp * vec4(aPosition,1.0);

  vPosWorld = uMMatrix * vec4(aPosition,1.0);
  vNormal = mat3(transpose(inverse(uMMatrix))) * aNormal;
  vPos = (uVMatrix * uMMatrix * vec4(aPosition,1.0)).xyz;
  vShadowCoord = uLightMatrix * uMMatrix * vec4(aPosition, 1.0);
}`;

const FragmentShaderCode = `#version 300 es
precision highp float;

in vec4 vPosWorld, vShadowCoord;
in vec3 vNormal, vPos;
uniform vec4 uColor;
uniform vec3 uLightPos;
uniform sampler2D uShadowMap;
uniform vec3 uEyePos;  
out vec4 fragColor;

float shadowAmount(vec4 shadowCoord) {
  vec3 sc = shadowCoord.xyz / shadowCoord.w;
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0) return 1.0;
  float mapDepth = texture(uShadowMap, sc.xy).r;
  float sceneDepth = sc.z;
  float bias = 0.007;
  if ((sceneDepth - bias) > mapDepth) return 0.0;
  return 1.0;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uLightPos - vPosWorld.xyz);
  vec3 V = normalize(-vPos);
  vec3 R = reflect(-L, N);

  // Lighting terms
  float ambientStrength = 0.45;
  float diffuseStrength = 0.9;
  float specularStrength = 0.7;
  float shininess = 10.0;

  float diff = max(dot(N, L), 0.0);
  float spec = 0.0;
  if(diff > 0.0)
    spec = pow(max(dot(R, V), 0.0), shininess);

  float shadow = shadowAmount(vShadowCoord);

  vec3 color = 
      uColor.rgb * (ambientStrength + shadow * diffuseStrength * diff)
    + shadow * specularStrength * spec * vec3(1.0); 
  fragColor = vec4(color, uColor.a);
}`;


// Shader Compilation
function createProgram(vsrc, fsrc) {
  function load(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { alert(gl.getShaderInfoLog(s)); }
    return s;
  }
  var vshader = load(gl.VERTEX_SHADER, vsrc);
  var fshader = load(gl.FRAGMENT_SHADER, fsrc);
  var prog = gl.createProgram();
  gl.attachShader(prog, vshader);
  gl.attachShader(prog, fshader);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { alert("Link err"); }
  return prog;
}

// Shadow Map 
function shadowSetup() {
  // 1. Compile shadow and render shaders
  programShadow = createProgram(shadowVertexShaderCode, shadowFragmentShaderCode);
  programRender = createProgram(VertexShaderCode, FragmentShaderCode);

  // 2. Create depth texture & framebuffer for shadow map
  depthTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, depthTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, shadowMapSize, shadowMapSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  frameBuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTexture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.enable(gl.DEPTH_TEST);
}

// FBOs
function createObjBuffers(data) {
  // For teapot.json or similar, expects vertexPositions, vertexNormals, indices
  var position = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, position);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.vertexPositions), gl.STATIC_DRAW);

  var normal = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normal);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.vertexNormals), gl.STATIC_DRAW);

  var indices = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.indices), gl.STATIC_DRAW);

  return {
    position: position, 
    normal: normal, 
    indexBuffer: indices,
    indexCount: data.indices.length
  };
}

function bindObjBuffers(prog, buf) {
 var posLoc = gl.getAttribLocation(prog, "aPosition");
 var norLoc = gl.getAttribLocation(prog, "aNormal");

 gl.bindBuffer(gl.ARRAY_BUFFER, buf.position);
 gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
 gl.enableVertexAttribArray(posLoc);

 if (norLoc !== -1) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf.normal);
   gl.vertexAttribPointer(norLoc, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(norLoc);
 }

 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.indexBuffer);
}

function setUniforms(prog, vMat, pMat, mMat, color, extras={}) {
  var uM = gl.getUniformLocation(prog, "uMMatrix");
  var uV = gl.getUniformLocation(prog, "uVMatrix");
  var uP = gl.getUniformLocation(prog, "uPMatrix");
  var uC = gl.getUniformLocation(prog, "uColor");
  if (uM) gl.uniformMatrix4fv(uM, false, mMat);
  if (uV) gl.uniformMatrix4fv(uV, false, vMat);
  if (uP) gl.uniformMatrix4fv(uP, false, pMat);
  if (uC) gl.uniform4fv(uC, color);

  if (extras && prog === programRender) {
    var uLightM = gl.getUniformLocation(prog, "uLightMatrix");
    var uLightPos = gl.getUniformLocation(prog, "uLightPos");
    gl.uniformMatrix4fv(uLightM, false, extras.lightMatrix);
    gl.uniform3fv(uLightPos, extras.lightPosition);

    var uShadow = gl.getUniformLocation(prog, "uShadowMap");
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, extras.shadowTexture);
    gl.uniform1i(uShadow, 1);
  }
}

function createSphereBuffers(latitudeBands, longitudeBands, radius) {
  var positions = [], normals = [], indices = [];
  for (let lat=0; lat<=latitudeBands; ++lat) {
    let theta = lat * Math.PI / latitudeBands;
    let sinT = Math.sin(theta), cosT = Math.cos(theta);
    for (let lon=0; lon<=longitudeBands; ++lon) {
      let phi = lon * 2 * Math.PI / longitudeBands;
      let sinP = Math.sin(phi), cosP = Math.cos(phi);
      let x = cosP*sinT, y = cosT, z = sinP*sinT;
      positions.push(radius*x, radius*y, radius*z);
      normals.push(x, y, z);
    }
  }
  for (let lat=0; lat<latitudeBands; ++lat) {
    for (let lon=0; lon<longitudeBands; ++lon) {
      let first = lat * (longitudeBands+1) + lon;
      let second = first + longitudeBands + 1;
      indices.push(first, second, first+1, second, second+1, first+1);
    }
  }
  var pos = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  var nor = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, nor); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
  var idx = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  return { position: pos, normal: nor, indexBuffer: idx, indexCount: indices.length };
}

function createPlaneBuffers(width, depth) {
  var hw = width/2, hd = depth/2;
  var positions = [
    -hw, 0, -hd,   hw, 0, -hd,  hw, 0, hd,   -hw, 0, hd
  ];
  var normals   = [
    0,1,0,  0,1,0,  0,1,0,  0,1,0
  ];
  var indices   = [0,1,2, 0,2,3];

  var pos = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  var nor = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, nor); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
  var idx = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  return { position: pos, normal: nor, indexBuffer: idx, indexCount: indices.length };
}

// Rendering Algorithm
function renderFrame() {
  if (animate) { degree += 0.5; }
  var radius = 5;
  var eye = [
    radius * Math.cos(degree * Math.PI / 180),
    2,
    radius * Math.sin(degree * Math.PI / 180)
  ];
  mat4.lookAt(eye, [0, 0.38, 0.1], [0, 1, 0], vMatrix);
  mat4.perspective(Math.PI/0.1, canvas.width / canvas.height, 0.1, 25, pMatrix);
  lightPosition = [lightX, 5, 3];
  mat4.lookAt(lightPosition, [0, 0.38, 0], [0, 1, 0], lightViewMatrix);
  mat4.ortho(-3, 3, -3, 3, 1, 12, lightProjMatrix); 

  // Pass 1: Render from light (shadow map)
  gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
  gl.viewport(0, 0, shadowMapSize, shadowMapSize);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(programShadow);

  // draw scene with shadow shader (just depth)
  drawScene(programShadow, lightViewMatrix, lightProjMatrix);

  // Pass 2: Render from camera 
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0.08, 0.09, 0.1, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(programRender);

  // draw scene with shadows
  drawScene(programRender, vMatrix, pMatrix, {
    lightMatrix: mat4.multiply(biasMatrix, mat4.multiply(lightProjMatrix, lightViewMatrix, mat4.create()), mat4.create()),
    lightPosition: lightPosition,
    shadowTexture: depthTexture
  });

  requestAnimationFrame(renderFrame);
}

function pushMatrix(stack, m) {
    var copy = mat4.create(m);
    stack.push(copy);
}

function popMatrix(stack) {
    if (stack.length > 0) return stack.pop();
    else console.log("stack has no matrix to pop!");
}

// Object Primitives 
function drawTeapot(prog, vMat, pMat, mMat, color, extras) {
  setUniforms(prog, vMat, pMat, mMat, color, extras);
  bindObjBuffers(prog, objBuffers);
  gl.drawElements(gl.TRIANGLES, objBuffers.indexCount, gl.UNSIGNED_SHORT, 0);
}

function drawSphere(prog, vMat, pMat, mMat, color, extras) {
  setUniforms(prog, vMat, pMat, mMat, color, extras);
  bindObjBuffers(prog, sphereBuffers);
  gl.drawElements(gl.TRIANGLES, sphereBuffers.indexCount, gl.UNSIGNED_SHORT, 0);
}

function drawPlane(prog, vMat, pMat, mMat, color, extras) {
  setUniforms(prog, vMat, pMat, mMat, color, extras);
  bindObjBuffers(prog, planeBuffers);
  gl.drawElements(gl.TRIANGLES, planeBuffers.indexCount, gl.UNSIGNED_SHORT, 0);
}

// Main DrawScene Function
function drawScene(prog, vMat, pMat, extras={}) {
  // Table (plane)
  pushMatrix(matrixStack, mMatrix);
  mat4.identity(mMatrix);
  mat4.translate(mMatrix, [0, 0.0, -0.35], mMatrix);
  drawPlane(prog, vMat, pMat, mMatrix, [0.75,0.75,0.75,1], extras);
  mMatrix = popMatrix(matrixStack);

  // Teapot
  pushMatrix(matrixStack, mMatrix);
  mat4.identity(mMatrix);
  mat4.translate(mMatrix, [-0.8, 0.55, -0.5]);
  mat4.scale(mMatrix, [0.07, 0.07, 0.07]);
  drawTeapot(prog, vMat, pMat, mMatrix, [0.1, 0.75, 0.2,1], extras);
  mMatrix = popMatrix(matrixStack);

  // Sphere
  pushMatrix(matrixStack, mMatrix);
  mat4.identity(mMatrix);
  mat4.translate(mMatrix, [1, 0.4, 0.35]);
  drawSphere(prog, vMat, pMat, mMatrix, [66/255,148/255,220/255,1], extras);
  mMatrix = popMatrix(matrixStack);
}

function WebGLStart() {
  canvas = document.getElementById('reflection');
  gl = canvas.getContext('webgl2');
  if (!gl) { alert("WebGL2 needed!"); return; }

  lightSlider = document.getElementById('lightSlider');
  animateCheckbox = document.getElementById('animateCheckbox');
  lightSlider.oninput = () => { lightX = parseFloat(2*lightSlider.value); };
  animateCheckbox.onchange = () => { animate = animateCheckbox.checked; };

  var xhr = new XMLHttpRequest();
  xhr.open('GET', 'texture_and_other_files/teapot.json');
  xhr.onload = function() {
    objData = JSON.parse(xhr.responseText);
    objBuffers = createObjBuffers(objData);
    sphereBuffers = createSphereBuffers(32, 32, 0.38);
    planeBuffers = createPlaneBuffers(3.8, 2.8); // table top
    shadowSetup();
    requestAnimationFrame(renderFrame);
  };
  xhr.send();
}