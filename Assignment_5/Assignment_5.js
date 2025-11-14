// Assignment 5 - Ray Tracing 
var gl;
var canvas;

var aPositionLocation;
var aLightLocation;
var aMode;
var aBounce;
var spBuf;

var light = [0.0, 4.0, 4.0];
var bounce = 1;
var mode = 1;

const vertexShaderCode = `#version 300 es
in vec3 aPosition;
void main() {
    gl_Position = vec4(aPosition, 1.0);
}`;

const fragShaderCode = `#version 300 es
precision mediump float;

uniform vec3 uLightPosition;
uniform int uMode;
uniform int uBounce;

out vec4 fragColor;

struct Sphere {
    vec3 position;
    float radius;
    vec3 color;
    float shininess;
};

float intersectSphere(vec3 rayOrigin, vec3 rayDirection, Sphere sphere) {
    vec3 oc = rayOrigin - sphere.position;
    float a = dot(rayDirection, rayDirection);
    float b = 2.0 * dot(oc, rayDirection);
    float c = dot(oc, oc) - sphere.radius * sphere.radius;
    float discriminant = b * b - 4.0 * a * c;
    if (discriminant < 0.0) {
        return -1.0;
    } else {
        float t1 = (-b - sqrt(discriminant)) / (2.0 * a);
        float t2 = (-b + sqrt(discriminant)) / (2.0 * a);
        if (t1 > 0.0) return t1;
        if (t2 > 0.0) return t2;
        return -1.0;
    }
}

vec3 phongShader(vec3 normal, vec3 lightDir, vec3 viewDir, vec3 color, float shininess) {
    float ambientStrength = 0.18;
    float specularStrength = 1.0;
    vec3 ambient = ambientStrength * color;
    float diff = max(dot(normal, lightDir), 0.0);
    vec3 diffuse = diff * color;
    vec3 reflectDir = reflect(-lightDir, normal);
    float spec = pow(max(dot(viewDir, reflectDir), 0.0), shininess);
    vec3 specular = specularStrength * spec * vec3(1.0);
    return ambient + diffuse + specular;
}

bool CheckPointInShadow(vec3 point, vec3 lightDir, Sphere spheres[7], int currentSphere) {
    for (int i = 0; i < 7; i++) {
        if (i == currentSphere) continue;
        float t = intersectSphere(point + 0.001 * lightDir, lightDir, spheres[i]);
        if (t > 0.0 && t < 1000.0) {
            return true;
        }
    }
    return false;
}

void main() {
    vec2 uv = gl_FragCoord.xy / vec2(600.0, 600.0);
    vec3 cameraPos = vec3(0.0, 0.0, 3.0); 
    vec3 cameraDir = normalize(vec3(uv * 2.0 - 1.0, -1.0));

    Sphere spheres[7];
    float scalef = 3.0;
    int numSpheres = 7; 
    float sphereRadius = scalef * 0.30;
    float startRadius = scalef * 0.65;
    float startAngle = -2.0944;
    float deltaAngle = 0.87;
    float deltaRadius = 0.0;
    float deltaZ = -0.3; 

    vec3 currentPos = vec3(startRadius * cos(startAngle), startRadius * sin(startAngle), 0.0);

    float shininessVals[7];
    shininessVals[0] = 10.0;
    shininessVals[1] = 20.0;
    shininessVals[2] = 40.0;
    shininessVals[3] = 50.0;
    shininessVals[4] = 60.0;
    shininessVals[5] = 70.0;
    shininessVals[6] = 100.0;

    for (int i = 0; i < numSpheres; i++) {
        vec3 color;
        if (i == 0)      color = vec3(.098, 1, 0.36);
        else if (i == 1) color = vec3(0.035, 0.961, 0.608);
        else if (i == 2) color = vec3(0.027, 0.929, 0.871);
        else if (i == 3) color = vec3(0.0, 0.54, 0.90);
        else if (i == 4) color = vec3(0.004, 0.34, 0.99);
        else if (i == 5) color = vec3(0.35, 0.18, 0.7);
        else             color = vec3(0.55, 0.16, 0.55);
        spheres[i] = Sphere(currentPos, sphereRadius, color, shininessVals[i]);
        if (i < numSpheres - 1) {
            float currentAngle = atan(currentPos.y, currentPos.x);
            float currentRadius = length(currentPos.xy);
            float newAngle = currentAngle + deltaAngle;
            float newRadius = currentRadius + deltaRadius;
            float newZ = currentPos.z + deltaZ;
            currentPos = vec3(newRadius * cos(newAngle), newRadius * sin(newAngle), newZ);
        }
    }

    vec3 reflectedColor = vec3(0.0);
    vec3 rayDir = cameraDir;
    vec3 rayOrigin = cameraPos;

    for (int bounce = 0; bounce <= uBounce; bounce++) {
        float closestT = 1e6;
        int closestSphereIndex = -1;
        for (int i = 0; i < 7; i++) {
            float t = intersectSphere(rayOrigin, rayDir, spheres[i]);
            if (t > 0.0 && t < closestT) {
                closestT = t;
                closestSphereIndex = i;
            }
        }
        if (closestSphereIndex == -1) {
            break;
        }
        vec3 intersectionPoint = rayOrigin + closestT * rayDir;
        vec3 normal = normalize(intersectionPoint - spheres[closestSphereIndex].position);
        vec3 lightDir = normalize(uLightPosition - intersectionPoint);
        vec3 viewDir = normalize(cameraPos - intersectionPoint);
        vec3 reflectionDir = reflect(rayDir, normal);

        // PHONG ONLY
        if (uMode == 1) {
            reflectedColor = phongShader(normal, lightDir, viewDir, spheres[closestSphereIndex].color, spheres[closestSphereIndex].shininess);
            break;
        }
        // PHONG + REFLECTION
        else if (uMode == 2) {
            reflectedColor += phongShader(normal, lightDir, viewDir, spheres[closestSphereIndex].color, spheres[closestSphereIndex].shininess);
            rayOrigin = intersectionPoint + 0.001 * normal;
            rayDir = reflectionDir;
            continue;
        }
        // PHONG + SHADOW
        else if (uMode == 3) {
            if (CheckPointInShadow(intersectionPoint, lightDir, spheres, closestSphereIndex)) {
                reflectedColor = 0.08 * spheres[closestSphereIndex].color; 
            } else {
                reflectedColor = phongShader(normal, lightDir, viewDir, spheres[closestSphereIndex].color, spheres[closestSphereIndex].shininess);
            }
            break;
        }
        // PHONG + SHADOW + REFLECTION
        else if (uMode == 4) {
            if (bounce == 0 && CheckPointInShadow(intersectionPoint, lightDir, spheres, closestSphereIndex)) {
                reflectedColor += 0.08 * spheres[closestSphereIndex].color;
                break;
            }
            reflectedColor += phongShader(normal, lightDir, viewDir, spheres[closestSphereIndex].color, spheres[closestSphereIndex].shininess);
            rayOrigin = intersectionPoint + 0.001 * normal;
            rayDir = reflectionDir;
        }
    }
    fragColor = vec4(reflectedColor, 1.0);
}`;

function vertexShaderSetup(vertexShaderCode) {
    shader = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(shader, vertexShaderCode);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        alert(gl.getShaderInfoLog(shader));
        return null;
    }
    return shader;
}

function fragmentShaderSetup(fragShaderCode) {
    shader = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(shader, fragShaderCode);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        alert(gl.getShaderInfoLog(shader));
        return null;
    }
    return shader;
}

function initShaders() {
    shaderProgram = gl.createProgram();
    var vertexShader = vertexShaderSetup(vertexShaderCode);
    var fragmentShader = fragmentShaderSetup(fragShaderCode);
    gl.attachShader(shaderProgram, vertexShader);
    gl.attachShader(shaderProgram, fragmentShader);
    gl.linkProgram(shaderProgram);
    if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
        console.log(gl.getShaderInfoLog(vertexShader));
        console.log(gl.getShaderInfoLog(fragmentShader));
    }
    gl.useProgram(shaderProgram);
    return shaderProgram;
}

function initGL(canvas) {
    try {
        gl = canvas.getContext("webgl2");
        gl.viewportWidth = canvas.width;
        gl.viewportHeight = canvas.height;
    } catch (e) {}
    if (!gl) {
        alert("WebGL initialization failed");
    }
}

function initQuadBuffer() {
    spBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, spBuf);
    var vertices = [
        -1.0, -1.0,
         1.0, -1.0,
        -1.0,  1.0,
         1.0,  1.0
    ];
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
}

function drawQuad() {
    gl.bindBuffer(gl.ARRAY_BUFFER, spBuf);
    gl.vertexAttribPointer(aPositionLocation, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(aLightLocation, light);
    gl.uniform1i(aBounce, bounce);
    gl.uniform1i(aMode, mode);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function drawScene() {
    gl.viewport(0, 0, gl.viewportWidth, gl.viewportHeight);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawQuad();
}

function webGLStart() {
    canvas = document.getElementById("ray_tracing");
    initGL(canvas);
    shaderProgram = initShaders();
    aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");
    aLightLocation = gl.getUniformLocation(shaderProgram, "uLightPosition");
    aMode = gl.getUniformLocation(shaderProgram, "uMode");
    aBounce = gl.getUniformLocation(shaderProgram, "uBounce");
    gl.enableVertexAttribArray(aPositionLocation);
    initQuadBuffer();
    drawScene();
}


function showPhong() {
    mode = 1; bounce = 0; drawScene();
}
function showPhongReflection() {
    mode = 2; bounce = 1; drawScene();
}
function showPhongShadow() {
    mode = 3; bounce = 0; drawScene();
}
function showPhongShadowReflection() {
    mode = 4; bounce = 1; drawScene();
}

function moveLightX(value) {
    document.getElementById('light_x').innerHTML = value;
    light[0] = value;
    drawScene();
}
function moveLightY(value) {
    document.getElementById('light_y').innerHTML = value;
    light[1] = value;
    drawScene();
}
function moveLightZ(value) {
    document.getElementById('light_z').innerHTML = value;
    light[2] = value;
    drawScene();
}
