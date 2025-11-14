var gl, canvas, matrixStack = [];
var buf, indexBuf, cubeNormalBuf, spBuf, spIndexBuf, spNormalBuf;
var spVerts = [], spIndicies = [], spNormals = [];
var aPositionLocation,
  aNormalLocation,
  uPMatrixLocation,
  uMMatrixLocation,
  uVMatrixLocation,
  normalMatrixLocation;
var degree1 = 0.0, degree0 = 0.0, degree2 = 0.0, degree3 = 0.0, degree4 = 0.0, degree5 = 0.0;
var prevMouseX = 0.0, prevMouseY = 0.0, scene = 0;
var vMatrix = mat4.create(), mMatrix = mat4.create(), pMatrix = mat4.create();
var uNormalMatrix = mat3.create();
var lightPosition = [5, 4, 4],
  ambientColor = [1, 1, 1],
  diffuseColor = [1.0, 1.0, 1.0],
  specularColor = [1.0, 1.0, 1.0];
var eyePos = [0.0, 0.0, 2.0],
  COI = [0.0, 0.0, 0.0],
  viewUp = [0.0, 1.0, 0.0];
var shaderProgram,
  flatShaderProgram,
  perVertShaderProgram,
  perFragShaderProgram,
  programInfoMap = new Map();

// Shaders Code
const flatVertexShaderCode = `#version 300 es
in vec3 aPosition; in vec3 aNormal;
uniform mat4 uMMatrix; uniform mat4 uPMatrix; uniform mat4 uVMatrix;
out mat4 viewMatrix; out vec3 vPosEyeSpace;
void main(){
  mat4 projectionModelView = uPMatrix * uVMatrix * uMMatrix;
  gl_Position = projectionModelView * vec4(aPosition, 1.0);
  viewMatrix = uVMatrix;
  vPosEyeSpace = (uVMatrix * uMMatrix * vec4(aPosition, 1.0)).xyz;
}`;

const flatFragShaderCode = `#version 300 es
precision mediump float;
in vec3 vPosEyeSpace; uniform vec3 uLightPosition,uAmbientColor,uDiffuseColor,uSpecularColor;
in mat4 viewMatrix; out vec4 fragColor;
void main(){
  vec3 normal = normalize(cross(dFdx(vPosEyeSpace), dFdy(vPosEyeSpace)));
  vec3 lightVector = normalize(uLightPosition - vPosEyeSpace);
  vec3 reflectionVector = normalize(-reflect(lightVector, normal));
  vec3 viewVector = normalize(-vPosEyeSpace);
  float ambient = 0.15;
  float diffuse = max(dot(lightVector, normal), 0.0);
  float specular = pow(max(dot(reflectionVector, viewVector), 0.0), 32.0);
  vec3 light_color = uAmbientColor * ambient + uDiffuseColor * diffuse + uSpecularColor * specular;
  fragColor = vec4(light_color, 1.0);
}`;

const perVertVertexShaderCode = `#version 300 es
in vec3 aPosition; in vec3 aNormal;
uniform mat4 uMMatrix; uniform mat4 uPMatrix; uniform mat4 uVMatrix;
out vec3 fColor;
uniform vec3 uLightPosition,uAmbientColor,uDiffuseColor,uSpecularColor;
void main(){
  vec3 posEyeSpace = (uVMatrix * uMMatrix * vec4(aPosition, 1.0)).xyz;
  vec3 normalEyeSpace = normalize((transpose(inverse(mat3(uVMatrix * uMMatrix)))) * aNormal);
  vec3 L = normalize(uLightPosition - posEyeSpace);
  vec3 V = normalize(-posEyeSpace);
  float diffuse = max(dot(normalEyeSpace, L), 0.0);
  float specular = pow(max(dot(-reflect(L, normalEyeSpace), V), 0.0), 32.0);
  float ambient = 0.15;
  fColor = uAmbientColor * ambient + uDiffuseColor * diffuse + uSpecularColor * specular;
  gl_Position = uPMatrix * uVMatrix * uMMatrix * vec4(aPosition, 1.0);
}`;

const perVertFragShaderCode = `#version 300 es
precision mediump float; in vec3 fColor; out vec4 fragColor;
void main(){ fragColor = vec4(fColor, 1.0); }`;

const perFragVertexShaderCode = `#version 300 es
in vec3 aPosition; in vec3 aNormal;
uniform mat4 uMMatrix; uniform mat4 uPMatrix; uniform mat4 uVMatrix;
out vec3 vPosEyeSpace, normalEyeSpace, L, V;
uniform vec3 uLightPosition;
void main(){
  vPosEyeSpace = (uVMatrix * uMMatrix * vec4(aPosition, 1.0)).xyz;
  normalEyeSpace = normalize(mat3(uVMatrix * uMMatrix) * aNormal);
  L = normalize(uLightPosition - vPosEyeSpace);
  V = normalize(-vPosEyeSpace);
  gl_Position = uPMatrix * uVMatrix * uMMatrix * vec4(aPosition, 1.0);
}`;

const perFragFragShaderCode = `#version 300 es
precision mediump float; out vec4 fragColor;
in vec3 normalEyeSpace, L, V, vPosEyeSpace;
uniform vec3 uAmbientColor, uDiffuseColor, uSpecularColor;
void main(){
  vec3 normal = normalEyeSpace, lightVector = L, viewVector = V;
  vec3 reflectionVector = normalize(-reflect(lightVector, normal));
  float diffuse = max(dot(normal, lightVector), 0.0);
  float specular = pow(max(dot(reflectionVector, viewVector), 0.0), 32.0);
  float ambient = 0.15;
  vec3 fColor = uAmbientColor * ambient + uDiffuseColor * diffuse + uSpecularColor * specular;
  fragColor = vec4(fColor, 1.0);
}`;

// GL helpers
function vertexShaderSetup(src) {
  let s = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    alert(gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function fragmentShaderSetup(src) {
  let s = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    alert(gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function initShaders(vs, fs) {
  let p = gl.createProgram(),
    v = vertexShaderSetup(vs),
    f = fragmentShaderSetup(fs);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.log(gl.getShaderInfoLog(v));
    console.log(gl.getShaderInfoLog(f));
  }
  gl.useProgram(p);
  return p;
} 

function initGL(c) {
  gl = c.getContext("webgl2");
  if (gl) {
    gl.viewportWidth = c.width;
    gl.viewportHeight = c.height;
  } else alert("WebGL initialization failed");
}

function degToRad(d) {
  return (d * Math.PI) / 180;
}

function pushMatrix(stack, m) {
  let copy = mat4.create(m);
  stack.push(copy);
}

function popMatrix(stack) {
  if (stack.length > 0) return stack.pop();
  else console.log("stack has no matrix to pop!");
}

function setupViewProj() {
  mat4.identity(vMatrix);
  vMatrix = mat4.lookAt(eyePos, COI, viewUp, vMatrix);
  mat4.identity(pMatrix);
  mat4.perspective(50, 1.0, 0.1, 1000, pMatrix);
}

// Transformation Function
function applyTransforms(ops) {
  ops.forEach((op) => {
    if (op.rotate)
      mMatrix = mat4.rotate(mMatrix, op.rotate.angle, op.rotate.axis);
    if (op.scale) mMatrix = mat4.scale(mMatrix, op.scale);
    if (op.translate) mMatrix = mat4.translate(mMatrix, op.translate);
  });
}

function drawObj(drawFn, color, ops) {
  pushMatrix(matrixStack, mMatrix);
  applyTransforms(ops || []);
  diffuseColor = color;
  drawFn();
  mMatrix = popMatrix(matrixStack);
}

function initSphere(nslices, nstacks, radius) {
  var theta1, theta2;

  for (i = 0; i < nslices; i++) {
    spVerts.push(0);
    spVerts.push(-radius);
    spVerts.push(0);

    spNormals.push(0);
    spNormals.push(-1.0);
    spNormals.push(0);
  }

  for (j = 1; j < nstacks - 1; j++) {
    theta1 = (j * 2 * Math.PI) / nslices - Math.PI / 2;
    for (i = 0; i < nslices; i++) {
      theta2 = (i * 2 * Math.PI) / nslices;
      spVerts.push(radius * Math.cos(theta1) * Math.cos(theta2));
      spVerts.push(radius * Math.sin(theta1));
      spVerts.push(radius * Math.cos(theta1) * Math.sin(theta2));

      spNormals.push(Math.cos(theta1) * Math.cos(theta2));
      spNormals.push(Math.sin(theta1));
      spNormals.push(Math.cos(theta1) * Math.sin(theta2));
    }
  }

  for (i = 0; i < nslices; i++) {
    spVerts.push(0);
    spVerts.push(radius);
    spVerts.push(0);

    spNormals.push(0);
    spNormals.push(1.0);
    spNormals.push(0);
  }

  // setup the connectivity and indices
  for (j = 0; j < nstacks - 1; j++)
    for (i = 0; i <= nslices; i++) {
      var mi = i % nslices;
      var mi2 = (i + 1) % nslices;
      var idx = (j + 1) * nslices + mi;
      var idx2 = j * nslices + mi;
      var idx3 = j * nslices + mi2;
      var idx4 = (j + 1) * nslices + mi;
      var idx5 = j * nslices + mi2;
      var idx6 = (j + 1) * nslices + mi2;

      spIndicies.push(idx);
      spIndicies.push(idx2);
      spIndicies.push(idx3);
      spIndicies.push(idx4);
      spIndicies.push(idx5);
      spIndicies.push(idx6);
    }
}

function initSphereBuffer() {
  var nslices = 30; // use even number
  var nstacks = nslices / 2 + 1;
  var radius = 0.5;
  initSphere(nslices, nstacks, radius);

  spBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, spBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spVerts), gl.STATIC_DRAW);
  spBuf.itemSize = 3;
  spBuf.numItems = nslices * nstacks;

  spNormalBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, spNormalBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spNormals), gl.STATIC_DRAW);
  spNormalBuf.itemSize = 3;
  spNormalBuf.numItems = nslices * nstacks;

  spIndexBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, spIndexBuf);
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint32Array(spIndicies),
    gl.STATIC_DRAW
  );
  spIndexBuf.itemsize = 1;
  spIndexBuf.numItems = (nstacks - 1) * 6 * (nslices + 1);
}

// Cube generation function with normals
function initCubeBuffer() {
  var vertices = [
    // Front face
    -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
    // Back face
    -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5,
    // Top face
    -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
    // Bottom face
    -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, -0.5, -0.5, 0.5,
    // Right face
    0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5,
    // Left face
    -0.5, -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5,
  ];
  buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  buf.itemSize = 3;
  buf.numItems = vertices.length / 3;

  var normals = [
    // Front face
    0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0,
    // Back face
    0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0,
    // Top face
    0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0,
    // Bottom face
    0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0,
    // Right face
    1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0,
    // Left face
    -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0,
  ];
  cubeNormalBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeNormalBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
  cubeNormalBuf.itemSize = 3;
  cubeNormalBuf.numItems = normals.length / 3;


  var indices = [
    0,
    1,
    2,
    0,
    2,
    3, // Front face
    4,
    5,
    6,
    4,
    6,
    7, // Back face
    8,
    9,
    10,
    8,
    10,
    11, // Top face
    12,
    13,
    14,
    12,
    14,
    15, // Bottom face
    16,
    17,
    18,
    16,
    18,
    19, // Right face
    20,
    21,
    22,
    20,
    22,
    23, // Left face
  ];
  indexBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuf);
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint16Array(indices),
    gl.STATIC_DRAW
  );
  indexBuf.itemSize = 1;
  indexBuf.numItems = indices.length;
}

// Draw Sphere Function
function drawSphere() {
  gl.bindBuffer(gl.ARRAY_BUFFER, spBuf);
  gl.vertexAttribPointer(
    aPositionLocation,
    spBuf.itemSize,
    gl.FLOAT,
    false,
    0,
    0
  );
  gl.bindBuffer(gl.ARRAY_BUFFER, spNormalBuf);
  gl.vertexAttribPointer(
    aNormalLocation,
    spNormalBuf.itemSize,
    gl.FLOAT,
    false,
    0,
    0
  );
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, spIndexBuf);
  gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);
  gl.uniformMatrix4fv(uVMatrixLocation, false, vMatrix);
  gl.uniformMatrix4fv(uPMatrixLocation, false, pMatrix);
  gl.uniform3fv(uLightPositionLocation, lightPosition);
  gl.uniform3fv(uAmbientColorLocation, ambientColor);
  gl.uniform3fv(uDiffuseColorLocation, diffuseColor);
  gl.uniform3fv(uSpecularColorLocation, specularColor);
  gl.drawElements(gl.TRIANGLES, spIndexBuf.numItems, gl.UNSIGNED_INT, 0);
}

// Draw Cube Function
function drawCube() {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.vertexAttribPointer(
    aPositionLocation,
    buf.itemSize,
    gl.FLOAT,
    false,
    0,
    0
  );
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeNormalBuf);
  gl.vertexAttribPointer(
    aNormalLocation,
    cubeNormalBuf.itemSize,
    gl.FLOAT,
    false,
    0,
    0
  );
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuf);
  gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);
  gl.uniformMatrix4fv(uVMatrixLocation, false, vMatrix);
  gl.uniformMatrix4fv(uPMatrixLocation, false, pMatrix);
  gl.uniform3fv(uLightPositionLocation, lightPosition);
  gl.uniform3fv(uAmbientColorLocation, ambientColor);
  gl.uniform3fv(uDiffuseColorLocation, diffuseColor);
  gl.uniform3fv(uSpecularColorLocation, specularColor);
  gl.drawElements(gl.TRIANGLES, indexBuf.numItems, gl.UNSIGNED_SHORT, 0);
}

// Program Info
function setProgramLocations(program) {
  let info = programInfoMap.get(program);
  if (!info) {
    info = {
      aPositionLocation: gl.getAttribLocation(program, "aPosition"),
      aNormalLocation: gl.getAttribLocation(program, "aNormal"),
      uMMatrixLocation: gl.getUniformLocation(program, "uMMatrix"),
      uVMatrixLocation: gl.getUniformLocation(program, "uVMatrix"),
      uPMatrixLocation: gl.getUniformLocation(program, "uPMatrix"),
      uLightPositionLocation: gl.getUniformLocation(program, "uLightPosition"),
      uAmbientColorLocation: gl.getUniformLocation(program, "uAmbientColor"),
      uDiffuseColorLocation: gl.getUniformLocation(program, "uDiffuseColor"),
      uSpecularColorLocation: gl.getUniformLocation(program, "uSpecularColor"),
    };
    programInfoMap.set(program, info);
  }
  aPositionLocation = info.aPositionLocation;
  aNormalLocation = info.aNormalLocation;
  uMMatrixLocation = info.uMMatrixLocation;
  uVMatrixLocation = info.uVMatrixLocation;
  uPMatrixLocation = info.uPMatrixLocation;
  uLightPositionLocation = info.uLightPositionLocation;
  uAmbientColorLocation = info.uAmbientColorLocation;
  uDiffuseColorLocation = info.uDiffuseColorLocation;
  uSpecularColorLocation = info.uSpecularColorLocation;
}

// Viewport Creation
function renderViewport(program, x, clearRGBA, drawFn) {
  shaderProgram = program;
  gl.useProgram(shaderProgram);
  gl.viewport(x, 0, 400, 400);
  gl.scissor(x, 0, 400, 400);
  gl.clearColor(clearRGBA[0], clearRGBA[1], clearRGBA[2], clearRGBA[3]);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  setProgramLocations(program);
  gl.enableVertexAttribArray(aPositionLocation);
  gl.enableVertexAttribArray(aNormalLocation);
  gl.enable(gl.DEPTH_TEST);
  drawFn();
}

// Per-Face Shading
function drawScenePerFace() {
  setupViewProj();
  mat4.identity(mMatrix);
  mat4.identity(uNormalMatrix);
  applyTransforms([
    { rotate: { angle: degToRad(degree0), axis: [0, 1, 0] } },
    { rotate: { angle: degToRad(degree1), axis: [1, 0, 0] } },
    { rotate: { angle: 0.5, axis: [0, 1, 0] } },
    { rotate: { angle: 0.2, axis: [1, 0, 0] } },
    { rotate: { angle: 0.1, axis: [0, 0, 1] } },
    { scale: [1.1, 1.1, 1.1] },
    { translate: [0, -0.1, 0] },
  ]);
  drawObj(
    drawSphere,
    [0, 0.35, 0.6],
    [{ translate: [0, 0.5, 0] }, { scale: [0.5, 0.5, 0.5] }]
  );
  drawObj(
    drawCube,
    [0.68, 0.68, 0.49],
    [{ translate: [0, -0.125, 0] }, { scale: [0.45, 0.76, 0.5] }]
  );
}

// Gouraud Shading (Per-Vertex)
function drawSceneGouraud() {
  setupViewProj();
  mat4.identity(mMatrix);
  applyTransforms([
    { rotate: { angle: degToRad(degree2), axis: [0, 1, 0] } },
    { rotate: { angle: degToRad(degree3), axis: [1, 0, 0] } },
    { rotate: { angle: 0.05, axis: [0, 1, 0] } },
    { scale: [0.95, 0.95, 0.95] },
  ]);
  drawObj(
    drawSphere,
    [0.73, 0.73, 0.73],
    [{ translate: [0, -0.45, 0.1] }, { scale: [0.7, 0.7, 0.7] }]
  );
  drawObj(
    drawCube,
    [0, 0.52, 0],
    [
      { translate: [-0.36, -0.05, 0.1] },
      { scale: [0.4, 0.4, 0.4] },
      { rotate: { angle: 0.5, axis: [1, 0, 0] } },
      { rotate: { angle: -0.45, axis: [0, 0, 1] } },
      { rotate: { angle: -0.5, axis: [0, 1, 0] } },
    ]
  );
  drawObj(
    drawSphere,
    [0.73, 0.73, 0.73],
    [{ translate: [-0.18, 0.24, 0.25] }, { scale: [0.4, 0.4, 0.4] }]
  );
  drawObj(
    drawCube,
    [0, 0.52, 0],
    [
      { translate: [0.095, 0.41, 0.3] },
      { scale: [0.25, 0.25, 0.25] },
      { rotate: { angle: 0.5, axis: [1, 0, 0] } },
      { rotate: { angle: 0.5, axis: [0, 0, 1] } },
      { rotate: { angle: 0.2, axis: [0, 1, 0] } },
    ]
  );
  drawObj(
    drawSphere,
    [0.73, 0.73, 0.73],
    [{ translate: [-0.02, 0.6, 0.4] }, { scale: [0.25, 0.25, 0.25] }]
  );
}

// Phong Shading (Per-Fragment)
function drawScenePhong() {
  setupViewProj();
  mat4.identity(mMatrix);
  applyTransforms([
    { rotate: { angle: degToRad(degree4), axis: [0, 1, 0] } },
    { rotate: { angle: degToRad(degree5), axis: [1, 0, 0] } },
  ]);
  drawObj(
    drawSphere,
    [0, 0.69, 0.14],
    [{ translate: [0, -0.6, 0.1] }, { scale: [0.4, 0.4, 0.4] }]
  );
  drawObj(
    drawCube,
    [0.93, 0.04, 0.07],
    [
      { translate: [0.01, -0.38, 0.1] },
      { rotate: { angle: Math.PI / 4, axis: [1, 1, 1] } },
      { rotate: { angle: -0.6, axis: [0, 0, 1] } },
      { rotate: { angle: 0.1, axis: [0, 1, 0] } },
      { rotate: { angle: -0.1, axis: [1, 0, 0] } },
      { scale: [1.35, 0.03, 0.25] },
    ]
  );
  drawObj(
    drawSphere,
    [0.26, 0.27, 0.53],
    [{ translate: [-0.35, -0.21, 0.4] }, { scale: [0.3, 0.3, 0.3] }]
  );
  drawObj(
    drawSphere,
    [0.1, 0.32, 0.3],
    [{ translate: [0.35, -0.21, -0.2] }, { scale: [0.3, 0.3, 0.3] }]
  );
  drawObj(
    drawCube,
    [0.7, 0.6, 0.0],
    [
      { translate: [-0.35, -0.07, 0.45] },
      { rotate: { angle: (3 * Math.PI) / 4, axis: [1, 1, 1] } },
      { rotate: { angle: -1.45, axis: [0, 0, 1] } },
      { rotate: { angle: 0.6, axis: [0, 1, 0] } },
      { rotate: { angle: 0.1, axis: [1, 0, 0] } },
      { scale: [0.6, 0.03, 0.3] },
    ]
  );
  drawObj(
    drawCube,
    [0.18, 0.62, 0],
    [
      { translate: [0.35, -0.07, -0.2] },
      { rotate: { angle: (3 * Math.PI) / 4, axis: [1, 1, 1] } },
      { rotate: { angle: -1.45, axis: [0, 0, 1] } },
      { rotate: { angle: 0.6, axis: [0, 1, 0] } },
      { rotate: { angle: 0.1, axis: [1, 0, 0] } },
      { scale: [0.6, 0.03, 0.3] },
    ]
  );
  drawObj(
    drawSphere,
    [0.69, 0, 0.69],
    [{ translate: [-0.35, 0.1, 0.4] }, { scale: [0.3, 0.3, 0.3] }]
  );
  drawObj(
    drawSphere,
    [0.65, 0.47, 0.12],
    [{ translate: [0.35, 0.1, -0.2] }, { scale: [0.3, 0.3, 0.3] }]
  );
  drawObj(
    drawCube,
    [0.93, 0.04, 0.07],
    [
      { translate: [0.01, 0.265, 0.1] },
      { rotate: { angle: Math.PI / 4, axis: [1, 1, 1] } },
      { rotate: { angle: -0.6, axis: [0, 0, 1] } },
      { rotate: { angle: 0.12, axis: [0, 1, 0] } },
      { rotate: { angle: -0.25, axis: [1, 0, 0] } },
      { scale: [1.35, 0.03, 0.25] },
    ]
  );
  drawObj(
    drawSphere,
    [0.54, 0.54, 0.67],
    [{ translate: [0, 0.48, 0.1] }, { scale: [0.4, 0.4, 0.4] }]
  );
}

// Main drawing Scene Function
function drawScene() {
  gl.enable(gl.SCISSOR_TEST);
  const views = [
    {
      program: flatShaderProgram,
      x: 0,
      clear: [0.85, 0.85, 0.95, 1.0],
      draw: drawScenePerFace,
    },
    {
      program: perVertShaderProgram,
      x: 400,
      clear: [0.95, 0.85, 0.85, 1.0],
      draw: drawSceneGouraud,
    },
    {
      program: perFragShaderProgram,
      x: 800,
      clear: [0.85, 0.95, 0.85, 1.0],
      draw: drawScenePhong,
    },
  ];
  views.forEach((v) => renderViewport(v.program, v.x, v.clear, v.draw));
}

function onMouseDown(event) {
  document.addEventListener("mousemove", onMouseMove, false);
  document.addEventListener("mouseup", onMouseUp, false);
  document.addEventListener("mouseout", onMouseOut, false);
  if (
    event.layerX <= canvas.width &&
    event.layerX >= 0 &&
    event.layerY <= canvas.height &&
    event.layerY >= 0
  ) {
    prevMouseX = event.clientX;
    prevMouseY = canvas.height - event.clientY;
    var yLim = prevMouseY <= 300 && prevMouseY >= -100;
    if (prevMouseX >= 50 && prevMouseX <= 450 && yLim) scene = 1;
    else if (prevMouseX >= 450 && prevMouseX <= 850 && yLim) scene = 2;
    else if (prevMouseX >= 850 && prevMouseX <= 1250 && yLim) scene = 3;
  }
}

function onMouseMove(event) {
  var mouseX = event.clientX,
    diffX1 = mouseX - prevMouseX;
  prevMouseX = mouseX;
  var mouseY = canvas.height - event.clientY,
    diffY2 = mouseY - prevMouseY;
  prevMouseY = mouseY;
  var yLim = mouseY <= 300 && mouseY >= -100;
  if (mouseX >= 50 && mouseX <= 450 && yLim && scene == 1) {
    degree0 += diffX1 / 5;
    degree1 -= diffY2 / 5;
  } else if (mouseX >= 450 && mouseX <= 850 && yLim && scene == 2) {
    degree2 += diffX1 / 5;
    degree3 -= diffY2 / 5;
  } else if (mouseX >= 850 && mouseX <= 1250 && yLim && scene == 3) {
    degree4 += diffX1 / 5;
    degree5 -= diffY2 / 5;
  }
  drawScene();
}

function detachMouse() {
  document.removeEventListener("mousemove", onMouseMove, false);
  document.removeEventListener("mouseup", onMouseUp, false);
  document.removeEventListener("mouseout", onMouseOut, false);
}

function onMouseUp(e) {
  detachMouse();
}

function onMouseOut(e) {
  detachMouse();
}

// Start Function
function webGLStart() {
  canvas = document.getElementById("assn2");
  document.addEventListener("mousedown", onMouseDown, false);

  const lightSlider = document.getElementById("light-slider");
  let lightX = parseFloat(lightSlider.value);
  lightSlider.addEventListener("input", (event) => {
    lightX = parseFloat(event.target.value);
    lightPosition = [lightX, 3.0, 4.0];
    drawScene();
  });

  const cameraSlider = document.getElementById("camera-slider");
  let cameraZ = parseFloat(cameraSlider.value);
  cameraSlider.addEventListener("input", (event) => {
    cameraZ = parseFloat(event.target.value);
    eyePos = [0.0, 0.0, cameraZ];
    drawScene();
  });

  initGL(canvas);
  flatShaderProgram = initShaders(flatVertexShaderCode, flatFragShaderCode);
  perVertShaderProgram = initShaders(
    perVertVertexShaderCode,
    perVertFragShaderCode
  );
  perFragShaderProgram = initShaders(
    perFragVertexShaderCode,
    perFragFragShaderCode
  );

  initSphereBuffer();
  initCubeBuffer();
  drawScene();
}
