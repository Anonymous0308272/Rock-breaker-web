// Simple 3D Rock Breaker prototype using Three.js
let scene, camera, renderer, rock, raycaster, mouse;
let coinCount = 0;
let power = 1;
let upgradeCost = 10;
const rockMaxHP = 20;
let rockHP = rockMaxHP;

init();
animate();

function init(){
  const container = document.getElementById('game-container');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x20232a);

  camera = new THREE.PerspectiveCamera(45, window.innerWidth/window.innerHeight, 0.1, 1000);
  camera.position.set(0, 2, 6);

  renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  // Lights
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
  hemi.position.set(0, 10, 0);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.6);
  dir.position.set(5,10,7);
  scene.add(dir);

  // Ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20,20), new THREE.MeshStandardMaterial({color:0x111111}));
  ground.rotation.x = -Math.PI/2;
  ground.position.y = -1.2;
  scene.add(ground);

  // Rock (sphere with rough material)
  const geom = new THREE.SphereGeometry(1.6, 64, 64);
  const mat = new THREE.MeshStandardMaterial({color:0x6b6b6b, metalness:0.1, roughness:0.9});
  rock = new THREE.Mesh(geom, mat);
  rock.name = "rock";
  scene.add(rock);

  // subtle crack overlay using emissive map simulation via vertex colors (simple)
  rock.geometry.computeBoundingSphere();

  // Camera controls (simple orbit)
  window.addEventListener('resize', onWindowResize);
  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();

  renderer.domElement.addEventListener('pointerdown', onPointerDown);

  // UI
  document.getElementById('coin-count').innerText = coinCount;
  document.getElementById('upgrade-cost').innerText = upgradeCost;
  document.getElementById('upgrade-btn').addEventListener('click', onUpgrade);

  showMessage('Tap the rock to break it!');
}

function onWindowResize(){
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function onPointerDown(event){
  // calculate pointer position in normalized device coordinates (-1 to +1)
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = - ((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects([rock], true);
  if(intersects.length > 0){
    hitRock();
  } else {
    // optional: small camera move
    gsapCameraBounce();
  }
}

function hitRock(){
  // Play hit feedback
  shakeCamera();
  playHitFlash();
  rockHP -= power;
  if(rockHP <= 0){
    onRockBreak();
  } else {
    showMessage('Rock HP: ' + rockHP + '/' + rockMaxHP);
    // small scale punch
    gsapScalePunch(rock, 1.08, 80);
  }
}

function onRockBreak(){
  // reward and reset rock (new zone/rock logic could go here)
  const reward = 5 + Math.floor(Math.random()*6);
  coinCount += reward;
  document.getElementById('coin-count').innerText = coinCount;
  showMessage('Rock broken! +'+reward+' coins');
  // visual pop
  gsapScalePunch(rock, 1.6, 250).then(()=> {
    // reset HP and randomize color / size
    rockHP = rockMaxHP + Math.floor(Math.random()*10);
    rock.scale.set(1,1,1);
    rock.material.color.setHex(0x4d4d4d + Math.floor(Math.random()*0x333333));
    // optionally make rock a bit bigger/harder
    rock.scale.setScalar(1 + Math.random()*0.6);
  });
}

function onUpgrade(){
  if(coinCount >= upgradeCost){
    coinCount -= upgradeCost;
    power += 1;
    upgradeCost = Math.floor(upgradeCost * 1.8);
    document.getElementById('coin-count').innerText = coinCount;
    document.getElementById('upgrade-cost').innerText = upgradeCost;
    showMessage('Power upgraded! Power=' + power);
  } else {
    showMessage('Not enough coins for upgrade.');
  }
}

function showMessage(txt){
  const el = document.getElementById('message');
  el.innerText = txt;
  el.style.opacity = '1';
  setTimeout(()=> el.style.opacity = '0', 2500);
}

// Small helpers: camera shake and scale punch (no external libraries)
function shakeCamera(){
  const orig = camera.position.clone();
  const duration = 120; // ms
  const start = performance.now();
  function step(now){
    const t = (now-start)/duration;
    if(t<1){
      const strength = (1-t)*0.15;
      camera.position.x = orig.x + (Math.random()*2-1)*strength;
      camera.position.y = orig.y + (Math.random()*2-1)*strength;
      requestAnimationFrame(step);
    } else {
      camera.position.copy(orig);
    }
  }
  requestAnimationFrame(step);
}

function gsapScalePunch(obj, scaleMultiplier, timeMs){
  return new Promise(resolve=>{
    const start = performance.now();
    const orig = obj.scale.clone();
    function step(now){
      const t = (now-start)/timeMs;
      if(t<1){
        const s = 1 + Math.sin(t*Math.PI)* (scaleMultiplier - 1);
        obj.scale.set(orig.x*s, orig.y*s, orig.z*s);
        requestAnimationFrame(step);
      } else {
        obj.scale.copy(orig);
        resolve();
      }
    }
    requestAnimationFrame(step);
  });
}

function gsapCameraBounce(){
  const orig = camera.position.clone();
  const duration = 220;
  const start = performance.now();
  function step(now){
    const t = (now-start)/duration;
    if(t<1){
      camera.position.y = orig.y + Math.sin(t*Math.PI)*0.25;
      requestAnimationFrame(step);
    } else {
      camera.position.copy(orig);
    }
  }
  requestAnimationFrame(step);
}

function playHitFlash(){
  // quick emissive pulse
  const mat = rock.material;
  const orig = mat.emissiveIntensity || 0;
  const start = performance.now();
  const dur = 140;
  function step(now){
    const t = (now-start)/dur;
    if(t<1){
      mat.emissive = new THREE.Color(0x222222);
      mat.emissiveIntensity = (1 - Math.abs(2*t-1)) * 0.8;
      requestAnimationFrame(step);
    } else {
      mat.emissiveIntensity = orig;
    }
  }
  requestAnimationFrame(step);
}

function animate(){
  requestAnimationFrame(animate);
  rock.rotation.y += 0.002;
  renderer.render(scene, camera);
}
