<template>
  <el-card class="chart-card">
    <div class="form-row">
      <div class="ctrl-group">
        <el-radio-group v-model="viewMode" @change="switchView">
          <el-radio-button value="free">三维自由</el-radio-button>
          <el-radio-button value="front">正面</el-radio-button>
          <el-radio-button value="top">俯视</el-radio-button>
          <el-radio-button value="left">左视</el-radio-button>
        </el-radio-group>
      </div>

      <div class="ctrl-group">
        <el-select v-model="geoType" @change="rebuildGeo" style="width:130px">
          <el-option label="正方体" value="box"></el-option>
          <el-option label="正四面体" value="tetra"></el-option>
          <el-option label="四棱锥" value="pyramid"></el-option>
          <el-option label="长方体" value="rect"></el-option>
        </el-select>
      </div>

      <div class="ctrl-group">
        <el-button @click="addAuxLine" type="info">添加辅助线</el-button>
        <el-button @click="clearAuxLines" type="danger">清空辅助线</el-button>
      </div>

      <div class="ctrl-group">
        <el-switch v-model="clipEnable" @change="updateClip" active-text="切面"></el-switch>
        <el-slider v-model="clipPos" :min="-3" :max="3" step="0.1" style="width:120px" @change="updateClip"/>
      </div>

      <div class="ctrl-group">
        <el-color-picker v-model="paintColor" size="small"></el-color-picker>
        <el-button @click="paintFace" type="success">点击面涂色</el-button>
      </div>

      <div class="ctrl-group">
        <el-button @click="resetCamera" type="warning">重置视角</el-button>
        <el-switch v-model="wireframe" @change="setWireframe" active-text="线框"></el-switch>
      </div>
    </div>

    <div ref="wrapRef" class="canvas-wrap">
      <canvas ref="canvasRef"></canvas>
    </div>

    <el-alert v-if="tipText" style="margin-top:12px;" :title="tipText" type="info" />
  </el-card>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { ElMessage } from 'element-plus'

const canvasRef = ref(null)
const wrapRef = ref(null)
let renderer, scene, camera, controls
let meshGeo = null
let faceMaterials = []
const auxLines = []
let clipPlane = new THREE.Plane(new THREE.Vector3(1,0,0), 0)
let clipHelper = null

const viewMode = ref('free')
const geoType = ref('box')
const clipEnable = ref(false)
const clipPos = ref(0)
const wireframe = ref(false)
const paintColor = ref('#ff4d4f')
const tipText = ref('提示：切换视图、打开切面、点击面涂色、添加辅助线')

// 初始化场景
function initScene() {
  const canvas = canvasRef.value
  const w = wrapRef.value.clientWidth
  const h = wrapRef.value.clientHeight
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0xf8fafc)

  camera = new THREE.OrthographicCamera(-6,6,6,-6,0.1,100)
  camera.position.set(4,4,4)
  camera.lookAt(0,0,0)

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setSize(w, h)
  renderer.localClippingEnabled = true

  // 灯光
  const amb = new THREE.AmbientLight(0xffffff,0.6)
  const dir = new THREE.DirectionalLight(0xffffff,0.8)
  dir.position.set(5,8,5)
  scene.add(amb, dir)

  // 坐标轴网格
  const grid = new THREE.GridHelper(12,12,0x333333,0xdcdcdc)
  scene.add(grid)
  const axes = new THREE.AxesHelper(6)
  scene.add(axes)

  controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  rebuildGeo()
  animate()
}

// 重建几何体（带独立面材质，支持单独上色）
function rebuildGeo(){
  if(meshGeo) scene.remove(meshGeo)
  faceMaterials = []
  let geo
  switch(geoType.value){
    case 'box': geo = new THREE.BoxGeometry(4,4,4); break
    case 'tetra': geo = new THREE.TetrahedronGeometry(3); break
    case 'pyramid': geo = new THREE.ConeGeometry(3,4,4); break
    case 'rect': geo = new THREE.BoxGeometry(5,3,4); break
  }
  // 每个面独立材质
  const count = geo.attributes.position.count /3
  for(let i=0;i<count;i++){
    faceMaterials.push(new THREE.MeshStandardMaterial({
      color:0x409eff, roughness:0.7, metalness:0, side:THREE.DoubleSide
    }))
  }
  meshGeo = new THREE.Mesh(geo, faceMaterials)
  scene.add(meshGeo)
  updateClip()
}

// 切换三视图
function switchView(){
  const dist = 8
  switch(viewMode.value){
    case 'free': camera.position.set(4,4,4); break
    case 'front': camera.position.set(0,0,dist); break
    case 'top': camera.position.set(0,dist,0); break
    case 'left': camera.position.set(-dist,0,0); break
  }
  camera.lookAt(0,0,0)
  controls.update()
}

// 剖切平面
function updateClip(){
  clipPlane.constant = -clipPos.value
  if(clipHelper) scene.remove(clipHelper)
  if(clipEnable.value){
    clipHelper = new THREE.PlaneHelper(clipPlane,7,0xf56c6c)
    scene.add(clipHelper)
    meshGeo.material.forEach(m=>m.clippingPlanes=[clipPlane])
  }else{
    meshGeo.material.forEach(m=>m.clippingPlanes=null)
  }
}

// 线框开关
function setWireframe(){
  meshGeo.material.forEach(m=>m.wireframe = wireframe.value)
}

// 点击面涂色
function paintFace(){
  tipText.value = '🔴 点击几何体任意面进行涂色'
  const raycaster = new THREE.Raycaster()
  canvasRef.value.onclick = (e)=>{
    const rect = canvasRef.value.getBoundingClientRect()
    const x = ((e.clientX - rect.left)/rect.width)*2 -1
    const y = -((e.clientY - rect.top)/rect.height)*2 +1
    raycaster.setFromCamera(new THREE.Vector2(x,y), camera)
    const hit = raycaster.intersectObject(meshGeo)
    if(hit.length>0){
      const faceIdx = hit[0].face.materialIndex
      faceMaterials[faceIdx].color.set(paintColor.value)
      ElMessage.success('面已上色')
    }
    canvasRef.value.onclick = null
    tipText.value = '提示：切换视图、打开切面、点击面涂色、添加辅助线'
  }
}

// 添加辅助线（简单两点线段，你后面可以改成坐标输入）
function addAuxLine(){
  const pts = [new THREE.Vector3(-2,-2,-2), new THREE.Vector3(2,2,2)]
  const lineGeo = new THREE.BufferGeometry().setFromPoints(pts)
  const mat = new THREE.LineBasicMaterial({color:0x222222, linewidth:2})
  const line = new THREE.Line(lineGeo, mat)
  scene.add(line)
  auxLines.push(line)
  ElMessage.success('添加一条辅助线，可自行修改坐标逻辑')
}
function clearAuxLines(){
  auxLines.forEach(l=>scene.remove(l))
  auxLines.length = 0
}

function resetCamera(){
  viewMode.value = 'free'
  camera.position.set(4,4,4)
  camera.lookAt(0,0,0)
  controls.update()
}

function animate(){
  requestAnimationFrame(animate)
  controls.update()
  renderer.render(scene, camera)
}

// resize
const onResize = ()=>{
  const w = wrapRef.value.clientWidth
  const h = wrapRef.value.clientHeight
  renderer.setSize(w,h)
  camera.left = -w/20
  camera.right = w/20
  camera.top = h/20
  camera.bottom = -h/20
  camera.updateProjectionMatrix()
}

onMounted(()=>{
  setTimeout(initScene, 50)
  window.addEventListener('resize', onResize)
})
onUnmounted(()=>{
  window.removeEventListener('resize', onResize)
  renderer?.dispose()
})
</script>

<style scoped>
.chart-card {
  height: calc(100vh - 120px);
  display: flex;
  flex-direction: column;
}
:deep(.el-card__body) {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.form-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  flex-shrink: 0;
  padding-bottom: 10px;
}
.ctrl-group{
  display:flex;
  align-items:center;
  gap:6px;
}
.canvas-wrap {
  flex: 1;
  width: 100%;
  position: relative;
}
canvas {
  width: 100%;
  height:100%;
}
</style>
