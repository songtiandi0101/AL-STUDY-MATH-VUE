<template>
  <div class="solid-page">
    <!-- 左侧栏 -->
    <aside class="side-left">
      <el-segmented v-model="tab" :options="[{label:'平面图形',value:'plane'},{label:'立体图形',value:'solid'}]" class="tab-seg" block />

      <template v-if="tab === 'solid'">
        <el-card shadow="never" class="panel">
          <div class="shape-grid">
            <div
              v-for="s in SHAPE_LIST" :key="s.key"
              class="shape-item" :class="{active: shapeKey === s.key}"
              @click="pickShape(s.key)"
            >
              <span class="shape-icon" v-html="s.icon"></span>
              <span class="shape-name">{{ s.name }}</span>
            </div>
          </div>
        </el-card>

        <el-card shadow="never" class="panel">
          <div class="panel-title">尺寸(单位:cm)</div>
          <div v-for="cfg in paramConfigs" :key="cfg.k" class="param-row">
            <div class="param-head">
              <span>{{ cfg.label }}</span>
              <b>{{ fmt(params[cfg.k]) }}</b>
            </div>
            <el-slider v-model="params[cfg.k]" :min="cfg.min" :max="cfg.max" :step="cfg.step" />
          </div>
        </el-card>

        <el-card shadow="never" class="panel">
          <div class="panel-title">显示</div>
          <el-checkbox v-model="showVertex">顶点字母</el-checkbox>
          <el-checkbox v-model="showDim">尺寸标注</el-checkbox>
          <el-checkbox v-model="showGrid">参考网格</el-checkbox>
          <el-checkbox v-model="showAngleDeg" disabled>内角度数</el-checkbox>
          <el-checkbox v-model="showAxes">坐标轴</el-checkbox>
          <el-checkbox v-model="showMarks">方位记号</el-checkbox>
        </el-card>

        <el-card shadow="never" class="panel">
          <div class="panel-title">视角记号</div>
          <div class="btn-row">
            <el-button size="small" type="warning" plain @click="saveView">记下这个角度</el-button>
            <el-button size="small" plain @click="restoreView">回到记号角度</el-button>
          </div>
        </el-card>
      </template>

      <template v-else>
        <el-card shadow="never" class="panel">
          <div class="panel-title">选择平面图形</div>
          <el-radio-group v-model="planeKey">
            <el-radio-button value="square">正方形</el-radio-button>
            <el-radio-button value="rect">长方形</el-radio-button>
            <el-radio-button value="circle">圆</el-radio-button>
            <el-radio-button value="tri">三角形</el-radio-button>
          </el-radio-group>
        </el-card>
        <el-card shadow="never" class="panel">
          <div class="panel-title">尺寸(单位:cm)</div>
          <div v-for="cfg in planeParamConfigs" :key="cfg.k" class="param-row">
            <div class="param-head">
              <span>{{ cfg.label }}</span>
              <b>{{ fmt(params[cfg.k]) }}</b>
            </div>
            <el-slider v-model="params[cfg.k]" :min="cfg.min" :max="cfg.max" :step="cfg.step" />
          </div>
        </el-card>
      </template>
    </aside>

    <!-- 中间区域 -->
    <main class="center">
      <div v-if="tab === 'solid'" class="toolbar">
        <span class="tb-label">画法</span>
        <el-segmented v-model="drawMode" :options="[{label:'实体图',value:'solid'},{label:'透视图',value:'persp'},{label:'半透明',value:'trans'}]" />
        <span class="tb-label">视角</span>
        <div class="view-btns">
          <button v-for="v in VIEW_LIST" :key="v.key" class="view-btn" :class="{active: viewKey === v.key}" @click="applyView(v)">{{ v.name }}</button>
        </div>
      </div>

      <div ref="wrapRef" class="canvas-wrap">
        <div class="angle-badge">方位 {{ azDeg }}° &nbsp;·&nbsp; 俯仰 {{ elevDeg }}°</div>
        <canvas ref="canvasRef"
          @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"
          @wheel.prevent="onWheel" @dblclick="resetView"></canvas>
        <div class="hint">按住拖动可旋转 · 滚轮缩放 · 双击复位</div>
      </div>
    </main>

    <!-- 右侧栏 -->
    <aside class="side-right">
      <template v-if="tab === 'solid'">
        <el-card shadow="never" class="panel">
          <div class="panel-title">展开图</div>
          <el-checkbox v-model="unfoldOn">把它拆开展平</el-checkbox>
        </el-card>

        <el-card shadow="never" class="panel">
          <div class="panel-title">截面</div>
          <el-checkbox v-model="sectionOn">用平面剖开</el-checkbox>
        </el-card>

        <el-card shadow="never" class="panel info-card">
          <div class="info-name">{{ info.name }}</div>
          <div class="info-desc">{{ info.desc }}</div>
          <div class="info-rows">
            <div v-for="(r, i) in info.rows" :key="i" class="info-row">
              <span class="ir-label">{{ r.label }}</span>
              <span class="ir-formula">{{ r.formula }}</span>
              <span class="ir-value">{{ r.value }}</span>
            </div>
          </div>
          <div v-if="info.euler" class="euler-box">
            欧拉公式验证:顶点数 <b>{{ info.euler.v }}</b> − 棱数 <b>{{ info.euler.e }}</b> + 面数 <b>{{ info.euler.f }}</b> = <b>{{ info.euler.v - info.euler.e + info.euler.f }}</b>&nbsp;&nbsp;(所有简单多面体都等于 2)
          </div>
        </el-card>

        <el-card shadow="never" class="panel">
          <div class="panel-title">课堂</div>
          <el-checkbox v-model="bold">投影模式(线条加粗、字放大)</el-checkbox>
        </el-card>

        <el-button class="save-btn" @click="saveImage">保存为图片</el-button>
      </template>

      <template v-else>
        <el-card shadow="never" class="panel info-card">
          <div class="info-name">{{ planeInfo.name }}</div>
          <div class="info-rows">
            <div v-for="(r, i) in planeInfo.rows" :key="i" class="info-row">
              <span class="ir-label">{{ r.label }}</span>
              <span class="ir-formula">{{ r.formula }}</span>
              <span class="ir-value">{{ r.value }}</span>
            </div>
          </div>
        </el-card>
      </template>
    </aside>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'

/* ---------------- 常量与图标 ---------------- */
const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`
const SHAPE_LIST = [
  { key: 'cube', name: '正方体', icon: ic('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>') },
  { key: 'rect', name: '长方体', icon: ic('<path d="M12 4l8 3.5v8L12 20l-8-3.5v-8L12 4z"/><path d="M12 11.5l8-4M12 11.5V20M12 11.5L4 7.5"/>') },
  { key: 'sphere', name: '球体', icon: ic('<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="8.5" ry="3.5"/>') },
  { key: 'cylinder', name: '圆柱', icon: ic('<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6"/>') },
  { key: 'cone', name: '圆锥', icon: ic('<path d="M12 3L4.5 17M12 3l7.5 14"/><ellipse cx="12" cy="17.5" rx="7.5" ry="2.8"/>') },
  { key: 'tetra', name: '三棱锥', icon: ic('<path d="M12 3L3.5 19h17L12 3z"/><path d="M12 3l3 12M7 19l8-4"/>') },
  { key: 'pyramid', name: '四棱锥', icon: ic('<path d="M12 3L4 16l8 4 8-4-8-13z"/><path d="M4 16l8-3 8 3M12 13v7"/>') },
  { key: 'prism3', name: '三棱柱', icon: ic('<path d="M6 5l6 3.5v7L6 19l-3-2V7l3-2z"/><path d="M12 8.5L18 5l3 2v7l-3 2-6-3.5"/><path d="M6 5l6-2 9 4"/>') },
  { key: 'octa', name: '正八面体', icon: ic('<path d="M12 2.5L4 12l8 9.5L20 12l-8-9.5z"/><path d="M4 12h16M12 2.5v19"/>') },
  { key: 'stack', name: '方块堆叠', icon: ic('<rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/><rect x="8.5" y="4.5" width="7" height="7"/>') },
]
const VIEW_LIST = [
  { key: 'front', name: '正视', az: 0, elev: 0 },
  { key: 'top', name: '俯视', az: 0, elev: 89 },
  { key: 'side', name: '侧视', az: 90, elev: 0 },
  { key: 'oblique', name: '斜视', az: 36, elev: 21 },
]

/* ---------------- 状态 ---------------- */
const tab = ref('solid')
const shapeKey = ref('cube')
const drawMode = ref('trans')
const viewKey = ref('oblique')
const params = reactive({ a: 4, b: 4, c: 4, r: 2, h: 4 })
const showVertex = ref(true)
const showDim = ref(true)
const showGrid = ref(false)
const showAngleDeg = ref(false)
const showAxes = ref(true)
const showMarks = ref(true)
const bold = ref(false)
const unfoldOn = ref(false)
const sectionOn = ref(false)
const planeKey = ref('square')
const az = ref(36)
const elev = ref(21)
const zoom = ref(1)
const azDeg = computed(() => Math.round(((az.value % 360) + 360) % 360))
const elevDeg = computed(() => Math.round(elev.value))

const canvasRef = ref(null)
const wrapRef = ref(null)
let savedView = null
let ro = null

const fmt = (n) => Number(Number(n).toFixed(2))
const f2 = (n) => Number(n).toFixed(2)

const PARAM_MAP = {
  cube: ['a'], rect: ['a', 'b', 'c'], sphere: ['r'], cylinder: ['r', 'h'],
  cone: ['r', 'h'], tetra: ['a'], pyramid: ['a', 'h'], prism3: ['a', 'h'],
  octa: ['a'], stack: ['a'],
}
const PARAM_LABEL = { a: '棱长 a', b: '宽 b', c: '高 c', r: '半径 r', h: '高 h' }
const paramConfigs = computed(() =>
  (PARAM_MAP[shapeKey.value] || []).map((k) => ({
    k, label: PARAM_LABEL[k],
    min: k === 'r' ? 0.5 : 1, max: k === 'r' ? 5 : 8, step: 0.5,
  }))
)
const planeParamConfigs = computed(() => {
  const list = planeKey.value === 'rect' ? ['a', 'b'] : ['a']
  return list.map((k) => ({ k, label: k === 'a' ? '边长 a' : '宽 b', min: 1, max: 8, step: 0.5 }))
})

/* ---------------- 几何构建 ---------------- */
const D2 = Math.SQRT1_2, SQ3 = Math.sqrt(3)

function boxMesh(a, b, c, opts = {}) {
  const A = [-a / 2, -c / 2, b / 2], B = [a / 2, -c / 2, b / 2]
  const C = [a / 2, -c / 2, -b / 2], D = [-a / 2, -c / 2, -b / 2]
  const A1 = [-a / 2, c / 2, b / 2], B1 = [a / 2, c / 2, b / 2]
  const C1 = [a / 2, c / 2, -b / 2], D1 = [-a / 2, c / 2, -b / 2]
  const verts = [A, B, C, D, A1, B1, C1, D1]
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
  const m = {
    verts, faces, autoFlip: true,
    vlabels: ['A', 'B', 'C', 'D', 'A₁', 'B₁', 'C₁', 'D₁'].map((t, i) => ({ i, text: t })),
    dims: [
      { a: 0, b: 1, text: 'a=' + fmt(a) },
      { a: 1, b: 2, text: 'b=' + fmt(b) },
      { a: 1, b: 5, text: 'c=' + fmt(c) },
    ],
    section: [[-a / 2, -c / 2, b / 2], [a / 2, -c / 2, -b / 2], [a / 2, c / 2, -b / 2], [-a / 2, c / 2, b / 2]],
  }
  Object.assign(m, opts)
  return m
}

function sphereMesh(r) {
  const nLon = 28, nLat = 14
  const verts = [], faces = []
  for (let j = 0; j <= nLat; j++) {
    const phi = -Math.PI / 2 + (Math.PI * j) / nLat
    const y = r * Math.sin(phi), rad = r * Math.cos(phi)
    for (let i = 0; i < nLon; i++) {
      const t = (2 * Math.PI * i) / nLon
      verts.push([rad * Math.cos(t), y, rad * Math.sin(t)])
    }
  }
  const top = verts.length; verts.push([0, r, 0])
  const bot = verts.length; verts.push([0, -r, 0])
  const idx = (j, i) => j * nLon + (i % nLon)
  for (let i = 0; i < nLon; i++) faces.push([top, idx(0, i), idx(0, i + 1)])
  for (let j = 0; j < nLat - 1; j++)
    for (let i = 0; i < nLon; i++) faces.push([idx(j, i), idx(j + 1, i), idx(j + 1, i + 1), idx(j, i + 1)])
  for (let i = 0; i < nLon; i++) faces.push([bot, idx(nLat - 1, i), idx(nLat - 1, i + 1)])
  return { verts, faces, autoFlip: true, vlabels: [], dims: [] }
}

function cylinderMesh(r, h) {
  const n = 36, verts = [], faces = []
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n
    verts.push([r * Math.cos(t), h / 2, r * Math.sin(t)])
  }
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n
    verts.push([r * Math.cos(t), -h / 2, r * Math.sin(t)])
  }
  const cTop = verts.length; verts.push([0, h / 2, 0])
  const cBot = verts.length; verts.push([0, -h / 2, 0])
  for (let i = 0; i < n; i++) faces.push([i, n + i, n + ((i + 1) % n), (i + 1) % n])
  const topRing = [], botRing = []
  for (let i = 0; i < n; i++) { topRing.push(i); botRing.push(n + i) }
  faces.push([cTop, ...topRing])
  faces.push([cBot, ...botRing.slice().reverse()])
  return { verts, faces, autoFlip: true, vlabels: [], dims: [] }
}

function coneMesh(r, h) {
  const n = 36, verts = [], faces = []
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n
    verts.push([r * Math.cos(t), -h / 2, r * Math.sin(t)])
  }
  const apex = verts.length; verts.push([0, h / 2, 0])
  for (let i = 0; i < n; i++) faces.push([i, (i + 1) % n, apex])
  faces.push([...verts.keys()].slice(0, n).reverse())
  return { verts, faces, autoFlip: true, vlabels: [], dims: [] }
}

function tetraMesh(a) {
  const R = a / SQ3, h = a * Math.sqrt(2 / 3)
  const y0 = -h / 4
  const verts = []
  for (let i = 0; i < 3; i++) {
    const t = Math.PI / 2 + (2 * Math.PI * i) / 3
    verts.push([R * Math.cos(t), y0, R * Math.sin(t)])
  }
  verts.push([0, y0 + h, 0])
  return {
    verts, faces: [[0, 1, 2], [0, 1, 3], [1, 2, 3], [2, 0, 3]], autoFlip: true,
    vlabels: ['A', 'B', 'C', 'D'].map((t, i) => ({ i, text: t })), dims: [],
  }
}

function pyramidMesh(a, h) {
  const y0 = -h / 2
  const verts = [
    [-a / 2, y0, a / 2], [a / 2, y0, a / 2], [a / 2, y0, -a / 2], [-a / 2, y0, -a / 2],
    [0, h / 2, 0],
  ]
  return {
    verts, faces: [[0, 1, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], autoFlip: true,
    vlabels: ['A', 'B', 'C', 'D', 'P'].map((t, i) => ({ i, text: t })), dims: [],
  }
}

function prism3Mesh(a, h) {
  const R = a / SQ3
  const verts = []
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 3; i++) {
      const t = Math.PI / 2 + (2 * Math.PI * i) / 3
      verts.push([R * Math.cos(t), k === 0 ? -h / 2 : h / 2, R * Math.sin(t)])
    }
  }
  return {
    verts,
    faces: [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]],
    autoFlip: true,
    vlabels: ['A', 'B', 'C', 'A₁', 'B₁', 'C₁'].map((t, i) => ({ i, text: t })),
    dims: [],
  }
}

function octaMesh(a) {
  const s = a / SQ3 * Math.sqrt(1.5)
  const verts = [[s, 0, 0], [-s, 0, 0], [0, s, 0], [0, -s, 0], [0, 0, s], [0, 0, -s]]
  return {
    verts,
    faces: [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]],
    autoFlip: true, vlabels: [], dims: [],
  }
}

function stackMesh(a) {
  // 手动绕向的外露面,去掉相邻立方体之间的公共面
  const s = a
  const centers = [[-s / 2, -s / 2, 0], [s / 2, -s / 2, 0], [-s / 2, s / 2, 0]]
  const verts = [], faces = [], faceKeys = []
  const FACE_IDX = [
    [0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7],
  ]
  centers.forEach((c) => {
    const base = verts.length
    const p = [
      [-s / 2, -s / 2, s / 2], [s / 2, -s / 2, s / 2], [s / 2, -s / 2, -s / 2], [-s / 2, -s / 2, -s / 2],
      [-s / 2, s / 2, s / 2], [s / 2, s / 2, s / 2], [s / 2, s / 2, -s / 2], [-s / 2, s / 2, -s / 2],
    ].map((v) => [v[0] + c[0], v[1] + c[1], v[2] + c[2]])
    verts.push(...p)
    FACE_IDX.forEach((f) => {
      const ids = f.map((i) => base + i)
      const key = ids.map((i) => verts[i].map((x) => x.toFixed(3)).join(',')).sort().join('|')
      if (!faceKeys.includes(key)) { faces.push(ids); faceKeys.push(key) }
      else {
        // 已存在公共面,跳过(保留先加入的)
      }
    })
  })
  return { verts, faces, autoFlip: false, vlabels: [], dims: [] }
}

/* ---------------- 展开图 ---------------- */
function buildNet(key, p) {
  const { a, b, c, r, h } = p
  if (key === 'cube' || key === 'rect') {
    return [
      [[0, 0], [a, 0], [a, c], [0, c]],
      [[0, c], [a, c], [a, c + b], [0, c + b]],
      [[0, c + b], [a, c + b], [a, c + b + c], [0, c + b + c]],
      [[0, c + b + c], [a, c + b + c], [a, c + b + c + b], [0, c + b + c + b]],
      [[-b, 0], [0, 0], [0, c], [-b, c]],
      [[a, 0], [a + b, 0], [a + b, c], [a, c]],
    ]
  }
  if (key === 'pyramid') {
    const ls = Math.sqrt(h * h + a * a / 4)
    const sq = [[-a / 2, -a / 2], [a / 2, -a / 2], [a / 2, a / 2], [-a / 2, a / 2]]
    return [
      sq,
      [[-a / 2, -a / 2], [a / 2, -a / 2], [0, -a / 2 - ls]],
      [[a / 2, -a / 2], [a / 2, a / 2], [a / 2 + ls, 0]],
      [[a / 2, a / 2], [-a / 2, a / 2], [0, a / 2 + ls]],
      [[-a / 2, a / 2], [-a / 2, -a / 2], [-a / 2 - ls, 0]],
    ]
  }
  if (key === 'prism3') {
    const ta = (SQ3 / 2) * a
    return [
      [[0, 0], [a, 0], [a, h], [0, h]],
      [[a, 0], [2 * a, 0], [2 * a, h], [a, h]],
      [[2 * a, 0], [3 * a, 0], [3 * a, h], [2 * a, h]],
      [[0, 0], [a, 0], [a / 2, -ta]],
      [[0, h], [a, h], [a / 2, h + ta]],
    ]
  }
  if (key === 'tetra') {
    const P0 = [-a / 2, 0], P1 = [a / 2, 0], P2 = [0, (SQ3 / 2) * a]
    const centroid = [(P0[0] + P1[0] + P2[0]) / 3, (P0[1] + P1[1] + P2[1]) / 3]
    const outward = (u, v) => {
      const mx = (u[0] + v[0]) / 2, my = (u[1] + v[1]) / 2
      let dx = mx - centroid[0], dy = my - centroid[1]
      const L = Math.hypot(dx, dy)
      dx /= L; dy /= L
      return [mx + dx * (SQ3 / 2) * a, my + dy * (SQ3 / 2) * a]
    }
    return [
      [P0, P1, P2],
      [P0, P1, outward(P0, P1)],
      [P1, P2, outward(P1, P2)],
      [P2, P0, outward(P2, P0)],
    ]
  }
  return null
}

/* ---------------- 信息面板 ---------------- */
const info = computed(() => {
  const { a, b, c, r, h } = params
  const PI = Math.PI
  switch (shapeKey.value) {
    case 'cube': return {
      name: '正方体', desc: '6 个面都是正方形,12 条棱一样长,8 个顶点。',
      rows: [
        { label: '体积 V', formula: 'a³', value: f2(a ** 3) + ' cm³' },
        { label: '表面积 S', formula: '6a²', value: f2(6 * a * a) + ' cm²' },
        { label: '棱长总和', formula: '12a', value: f2(12 * a) + ' cm' },
        { label: '体对角线', formula: '√3·a', value: f2(SQ3 * a) + ' cm' },
      ],
      euler: { v: 8, e: 12, f: 6 },
    }
    case 'rect': return {
      name: '长方体', desc: '6 个面都是长方形,12 条棱分 3 组,8 个顶点。',
      rows: [
        { label: '体积 V', formula: 'a·b·c', value: f2(a * b * c) + ' cm³' },
        { label: '表面积 S', formula: '2(ab+bc+ca)', value: f2(2 * (a * b + b * c + c * a)) + ' cm²' },
        { label: '棱长总和', formula: '4(a+b+c)', value: f2(4 * (a + b + c)) + ' cm' },
        { label: '体对角线', formula: '√(a²+b²+c²)', value: f2(Math.sqrt(a * a + b * b + c * c)) + ' cm' },
      ],
      euler: { v: 8, e: 12, f: 6 },
    }
    case 'sphere': return {
      name: '球体', desc: '空间中到定点距离等于定长的点的集合。',
      rows: [
        { label: '体积 V', formula: '4/3·πr³', value: f2((4 / 3) * PI * r ** 3) + ' cm³' },
        { label: '表面积 S', formula: '4πr²', value: f2(4 * PI * r * r) + ' cm²' },
      ], euler: null,
    }
    case 'cylinder': return {
      name: '圆柱', desc: '由矩形绕一边旋转一周形成的旋转体。',
      rows: [
        { label: '体积 V', formula: 'πr²h', value: f2(PI * r * r * h) + ' cm³' },
        { label: '表面积 S', formula: '2πr²+2πrh', value: f2(2 * PI * r * r + 2 * PI * r * h) + ' cm²' },
      ], euler: null,
    }
    case 'cone': {
      const l = Math.sqrt(r * r + h * h)
      return {
        name: '圆锥', desc: '由直角三角形绕直角边旋转一周形成的旋转体。',
        rows: [
          { label: '体积 V', formula: '⅓·πr²h', value: f2((PI * r * r * h) / 3) + ' cm³' },
          { label: '表面积 S', formula: 'πr²+πrl', value: f2(PI * r * r + PI * r * l) + ' cm²' },
          { label: '母线 l', formula: '√(r²+h²)', value: f2(l) + ' cm' },
        ], euler: null,
      }
    }
    case 'tetra': return {
      name: '三棱锥', desc: '4 个面都是三角形,6 条棱,4 个顶点。',
      rows: [
        { label: '体积 V', formula: '√2/12·a³', value: f2((Math.SQRT2 / 12) * a ** 3) + ' cm³' },
        { label: '表面积 S', formula: '√3·a²', value: f2(SQ3 * a * a) + ' cm²' },
        { label: '棱长总和', formula: '6a', value: f2(6 * a) + ' cm' },
      ],
      euler: { v: 4, e: 6, f: 4 },
    }
    case 'pyramid': {
      const l = Math.sqrt(h * h + a * a / 4)
      return {
        name: '四棱锥', desc: '底面是正方形,4 条侧棱交于顶点 P。',
        rows: [
          { label: '体积 V', formula: '⅓·a²·h', value: f2((a * a * h) / 3) + ' cm³' },
          { label: '表面积 S', formula: 'a²+2al', value: f2(a * a + 2 * a * l) + ' cm²' },
          { label: '斜高 l', formula: '√(h²+a²/4)', value: f2(l) + ' cm' },
        ],
        euler: { v: 5, e: 8, f: 5 },
      }
    }
    case 'prism3': return {
      name: '三棱柱', desc: '上下两个三角形底面,3 个矩形侧面。',
      rows: [
        { label: '体积 V', formula: '√3/4·a²·h', value: f2((SQ3 / 4) * a * a * h) + ' cm³' },
        { label: '表面积 S', formula: '√3/2·a²+3ah', value: f2((SQ3 / 2) * a * a + 3 * a * h) + ' cm²' },
        { label: '棱长总和', formula: '9a(等棱时)', value: f2(9 * a) + ' cm' },
      ],
      euler: { v: 6, e: 9, f: 5 },
    }
    case 'octa': return {
      name: '正八面体', desc: '8 个面都是等边三角形,12 条棱,6 个顶点。',
      rows: [
        { label: '体积 V', formula: '√2/3·a³', value: f2((Math.SQRT2 / 3) * a ** 3) + ' cm³' },
        { label: '表面积 S', formula: '2√3·a²', value: f2(2 * SQ3 * a * a) + ' cm²' },
        { label: '棱长总和', formula: '12a', value: f2(12 * a) + ' cm' },
      ],
      euler: { v: 6, e: 12, f: 8 },
    }
    case 'stack': return {
      name: '方块堆叠', desc: '由 3 个相同小正方体堆叠而成的组合体。',
      rows: [
        { label: '体积 V', formula: '3a³', value: f2(3 * a ** 3) + ' cm³' },
        { label: '表面积 S', formula: '14a²', value: f2(14 * a * a) + ' cm²' },
      ], euler: null,
    }
  }
})

const planeInfo = computed(() => {
  const { a, b } = params
  const PI = Math.PI
  switch (planeKey.value) {
    case 'square': return {
      name: '正方形',
      rows: [
        { label: '周长 C', formula: '4a', value: f2(4 * a) + ' cm' },
        { label: '面积 S', formula: 'a²', value: f2(a * a) + ' cm²' },
      ],
    }
    case 'rect': return {
      name: '长方形',
      rows: [
        { label: '周长 C', formula: '2(a+b)', value: f2(2 * (a + b)) + ' cm' },
        { label: '面积 S', formula: 'a·b', value: f2(a * b) + ' cm²' },
      ],
    }
    case 'circle': return {
      name: '圆',
      rows: [
        { label: '周长 C', formula: '2πa', value: f2(2 * PI * a) + ' cm' },
        { label: '面积 S', formula: 'πa²', value: f2(PI * a * a) + ' cm²' },
      ],
    }
    case 'tri': return {
      name: '等边三角形',
      rows: [
        { label: '周长 C', formula: '3a', value: f2(3 * a) + ' cm' },
        { label: '面积 S', formula: '√3/4·a²', value: f2((SQ3 / 4) * a * a) + ' cm²' },
      ],
    }
  }
})

/* ---------------- 交互 ---------------- */
function pickShape(k) {
  shapeKey.value = k
  unfoldOn.value = false
  sectionOn.value = false
}
function applyView(v) {
  viewKey.value = v.key
  az.value = v.az
  elev.value = v.elev
}
function resetView() { applyView(VIEW_LIST[3]) ; zoom.value = 1 }
function saveView() {
  savedView = { az: az.value, elev: elev.value }
  ElMessage.success('已记下当前角度')
}
function restoreView() {
  if (!savedView) { ElMessage.info('还没有记下的角度'); return }
  az.value = savedView.az
  elev.value = savedView.elev
  viewKey.value = ''
}
function saveImage() {
  const url = canvasRef.value.toDataURL('image/png')
  const link = document.createElement('a')
  link.href = url
  link.download = '图形.png'
  link.click()
}

/* 拖动 / 缩放 */
let dragging = false, lastX = 0, lastY = 0
function onDown(e) {
  dragging = true; lastX = e.clientX; lastY = e.clientY
  canvasRef.value.setPointerCapture(e.pointerId)
}
function onMove(e) {
  if (!dragging) return
  az.value -= (e.clientX - lastX) * 0.5
  elev.value = Math.max(-89, Math.min(89, elev.value + (e.clientY - lastY) * 0.5))
  lastX = e.clientX; lastY = e.clientY
  viewKey.value = ''
}
function onUp() { dragging = false }
function onWheel(e) {
  zoom.value = Math.max(0.35, Math.min(3, zoom.value * Math.exp(-e.deltaY * 0.001)))
}

/* ---------------- 绘制 ---------------- */
function buildMesh() {
  const { a, b, c, r, h } = params
  switch (shapeKey.value) {
    case 'cube': return boxMesh(a, a, a)
    case 'rect': return boxMesh(a, b, c)
    case 'sphere': return sphereMesh(r)
    case 'cylinder': return cylinderMesh(r, h)
    case 'cone': return coneMesh(r, h)
    case 'tetra': return tetraMesh(a)
    case 'pyramid': return pyramidMesh(a, h)
    case 'prism3': return prism3Mesh(a, h)
    case 'octa': return octaMesh(a)
    case 'stack': return stackMesh(a)
  }
}

function rot(p) {
  const ca = Math.cos((az.value * Math.PI) / 180), sa = Math.sin((az.value * Math.PI) / 180)
  const ce = Math.cos((elev.value * Math.PI) / 180), se = Math.sin((elev.value * Math.PI) / 180)
  const x1 = p[0] * ca + p[2] * sa
  const z1 = -p[0] * sa + p[2] * ca
  const y2 = p[1] * ce - z1 * se
  const z2 = p[1] * se + z1 * ce
  return [x1, y2, z2]
}
function cross(u, v) {
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
}
function sub(u, v) { return [u[0] - v[0], u[1] - v[1], u[2] - v[2]] }
function dot(u, v) { return u[0] * v[0] + u[1] * v[1] + u[2] * v[2] }

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const dpr = window.devicePixelRatio || 1
  const w = canvas.width / dpr, h = canvas.height / dpr
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)

  if (tab.value === 'plane') { drawPlane(ctx, w, h); return }
  if (unfoldOn.value) { drawNet(ctx, w, h); drawAxesWidget(ctx, w, h); return }

  const mesh = buildMesh()
  if (mesh.autoFlip) {
    mesh.faces = mesh.faces.map((f) => {
      const p0 = mesh.verts[f[0]], p1 = mesh.verts[f[1]], p2 = mesh.verts[f[2]]
      const n = cross(sub(p1, p0), sub(p2, p0))
      const cx = f.reduce((s, i) => s + mesh.verts[i][0], 0) / f.length
      const cy = f.reduce((s, i) => s + mesh.verts[i][1], 0) / f.length
      const cz = f.reduce((s, i) => s + mesh.verts[i][2], 0) / f.length
      return dot(n, [cx, cy, cz]) < 0 ? f.slice().reverse() : f
    })
  }

  const maxR = Math.max(...mesh.verts.map((v) => Math.hypot(v[0], v[1], v[2]))) || 1
  const scale = (Math.min(w, h) * 0.36 * zoom.value) / maxR
  const cx0 = w / 2, cy0 = h / 2
  const P = mesh.verts.map((v) => rot(v))
  const S = P.map((v) => [cx0 + v[0] * scale, cy0 - v[1] * scale, v[2]])

  // 面信息:深度、法线、朝向
  const LW = bold.value ? 3 : 1.6
  const FS = bold.value ? 1.35 : 1
  const faceInfos = mesh.faces.map((f, fi) => {
    const p0 = P[f[0]], p1 = P[f[1]], p2 = P[f[2]]
    let n = cross(sub(p1, p0), sub(p2, p0))
    const L = Math.hypot(n[0], n[1], n[2]) || 1
    n = [n[0] / L, n[1] / L, n[2] / L]
    const depth = f.reduce((s, i) => s + P[i][2], 0) / f.length
    return { f, n, depth, front: n[2] > 0 }
  })

  // 棱 → 面 映射(判断隐藏棱)
  const edgeMap = new Map()
  mesh.faces.forEach((f, fi) => {
    for (let i = 0; i < f.length; i++) {
      const u = f[i], v = f[(i + 1) % f.length]
      const key = u < v ? u + '_' + v : v + '_' + u
      if (!edgeMap.has(key)) edgeMap.set(key, [])
      edgeMap.get(key).push(fi)
    }
  })

  // 参考网格
  if (showGrid.value) {
    const G = Math.ceil(maxR) + 1, step = 1
    ctx.strokeStyle = 'rgba(100,116,139,0.18)'
    ctx.lineWidth = 1
    const yBase = -maxR
    for (let t = -G; t <= G; t += step) {
      const a1 = rot([t, yBase, -G]), a2 = rot([t, yBase, G])
      const b1 = rot([-G, yBase, t]), b2 = rot([G, yBase, t])
      ctx.beginPath()
      ctx.moveTo(cx0 + a1[0] * scale, cy0 - a1[1] * scale)
      ctx.lineTo(cx0 + a2[0] * scale, cy0 - a2[1] * scale)
      ctx.moveTo(cx0 + b1[0] * scale, cy0 - b1[1] * scale)
      ctx.lineTo(cx0 + b2[0] * scale, cy0 - b2[1] * scale)
      ctx.stroke()
    }
  }

  // 隐藏棱(虚线)
  if (drawMode.value !== 'solid') {
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = 'rgba(100,116,139,0.55)'
    ctx.lineWidth = LW * 0.8
    edgeMap.forEach((fis, key) => {
      if (fis.every((fi) => !faceInfos[fi].front)) {
        const [u, v] = key.split('_').map(Number)
        ctx.beginPath()
        ctx.moveTo(S[u][0], S[u][1])
        ctx.lineTo(S[v][0], S[v][1])
        ctx.stroke()
      }
    })
    ctx.setLineDash([])
  }

  // 面(画家算法)
  const order = faceInfos
    .map((x, i) => ({ ...x, i }))
    .filter((x) => drawMode.value === 'solid' ? x.front : true)
    .sort((x, y) => x.depth - y.depth)
  const light = [-0.4, 0.7, 0.6]
  const LL = Math.hypot(...light)
  order.forEach((x) => {
    const lum = 0.55 + 0.45 * Math.max(0, dot(x.n, [light[0] / LL, light[1] / LL, light[2] / LL]))
    ctx.beginPath()
    x.f.forEach((vi, i) => (i === 0 ? ctx.moveTo(S[vi][0], S[vi][1]) : ctx.lineTo(S[vi][0], S[vi][1])))
    ctx.closePath()
    if (drawMode.value === 'solid') {
      ctx.fillStyle = `hsla(217, 65%, ${Math.round(lum * 62)}%, 1)`
      ctx.fill()
    } else if (drawMode.value === 'trans') {
      ctx.fillStyle = `hsla(217, 70%, ${Math.round(lum * 65)}%, 0.45)`
      ctx.fill()
    } else {
      ctx.fillStyle = x.front ? `hsla(217, 70%, ${Math.round(lum * 70)}%, 0.14)` : 'rgba(0,0,0,0)'
      ctx.fill()
    }
    ctx.strokeStyle = drawMode.value === 'persp' ? (x.front ? 'rgba(30,58,138,0.85)' : 'rgba(0,0,0,0)') : 'rgba(30,58,138,0.9)'
    ctx.lineWidth = LW
    ctx.stroke()
  })

  // 截面
  if (sectionOn.value && mesh.section) {
    ctx.beginPath()
    mesh.section.forEach((p, i) => {
      const q = rot(p)
      const sx = cx0 + q[0] * scale, sy = cy0 - q[1] * scale
      i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)
    })
    ctx.closePath()
    ctx.fillStyle = 'rgba(239,68,68,0.35)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(220,38,38,0.9)'
    ctx.lineWidth = LW
    ctx.stroke()
  }

  // 顶点字母
  if (showVertex.value && mesh.vlabels.length) {
    ctx.font = `${Math.round(14 * FS)}px "Segoe UI", sans-serif`
    ctx.fillStyle = '#1e293b'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    mesh.vlabels.forEach(({ i, text }) => {
      const sx = S[i][0], sy = S[i][1]
      let dx = sx - cx0, dy = sy - cy0
      const L = Math.hypot(dx, dy) || 1
      dx /= L; dy /= L
      ctx.fillText(text, sx + dx * 16, sy + dy * 16)
    })
  }

  // 尺寸标注
  if (showDim.value && mesh.dims.length) {
    ctx.font = `bold ${Math.round(12 * FS)}px "Segoe UI", sans-serif`
    ctx.fillStyle = '#2563eb'
    ctx.textAlign = 'center'
    mesh.dims.forEach((d) => {
      const mx = (S[d.a][0] + S[d.b][0]) / 2
      const my = (S[d.a][1] + S[d.b][1]) / 2
      let dx = mx - cx0, dy = my - cy0
      const L = Math.hypot(dx, dy) || 1
      ctx.fillText(d.text, mx + (dx / L) * 20, my + (dy / L) * 20)
    })
  }

  // 方位记号
  if (showMarks.value) {
    const marks = [
      { p: [0, maxR * 0.98, 0], text: '上', color: '#16a34a' },
      { p: [0, 0, maxR * 0.98], text: '前', color: '#dc2626' },
    ]
    marks.forEach((m) => {
      const q = rot(m.p)
      const sx = cx0 + q[0] * scale, sy = cy0 - q[1] * scale
      ctx.beginPath()
      ctx.arc(sx, sy, 5 * FS, 0, Math.PI * 2)
      ctx.fillStyle = m.color
      ctx.fill()
      ctx.font = `bold ${Math.round(11 * FS)}px "Segoe UI", sans-serif`
      ctx.fillStyle = m.color
      ctx.textAlign = 'center'
      ctx.fillText(m.text, sx, sy - 10 * FS)
    })
  }

  drawAxesWidget(ctx, w, h)
}

function drawAxesWidget(ctx, w, h) {
  if (!showAxes.value) return
  const ox = 46, oy = h - 46, L = 30
  const axes = [
    { v: [1, 0, 0], color: '#dc2626', label: 'x' },
    { v: [0, 1, 0], color: '#16a34a', label: 'y' },
    { v: [0, 0, 1], color: '#2563eb', label: 'z' },
  ]
  ctx.lineWidth = 2
  ctx.font = 'bold 12px "Segoe UI", sans-serif'
  axes.forEach((ax) => {
    const r = rot(ax.v)
    const ex = ox + r[0] * L, ey = oy - r[1] * L
    ctx.strokeStyle = ax.color
    ctx.fillStyle = ax.color
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    ctx.lineTo(ex, ey)
    ctx.stroke()
    // 箭头
    const ang = Math.atan2(ey - oy, ex - ox)
    ctx.beginPath()
    ctx.moveTo(ex, ey)
    ctx.lineTo(ex - 7 * Math.cos(ang - 0.4), ey - 7 * Math.sin(ang - 0.4))
    ctx.lineTo(ex - 7 * Math.cos(ang + 0.4), ey - 7 * Math.sin(ang + 0.4))
    ctx.closePath()
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.fillText(ax.label, ex + 8 * Math.cos(ang), ey + 8 * Math.sin(ang))
  })
}

function drawNet(ctx, w, h) {
  const net = buildNet(shapeKey.value, params)
  if (!net) {
    ctx.fillStyle = '#64748b'
    ctx.font = '15px "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('该图形暂不支持展开图', w / 2, h / 2)
    return
  }
  const pts = net.flat()
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs)
  const minY = Math.min(...ys), maxY = Math.max(...ys)
  const pad = 50
  const s = Math.min((w - pad * 2) / (maxX - minX || 1), (h - pad * 2) / (maxY - minY || 1))
  const ox = w / 2 - ((minX + maxX) / 2) * s
  const oy = h / 2 + ((minY + maxY) / 2) * s
  const FS = bold.value ? 1.35 : 1
  net.forEach((poly) => {
    ctx.beginPath()
    poly.forEach((p, i) => {
      const sx = ox + p[0] * s, sy = oy - p[1] * s
      i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)
    })
    ctx.closePath()
    ctx.fillStyle = 'hsla(217, 75%, 82%, 0.9)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(30,58,138,0.9)'
    ctx.lineWidth = bold.value ? 3 : 1.8
    ctx.stroke()
  })
  // 标注棱长
  ctx.font = `bold ${Math.round(12 * FS)}px "Segoe UI", sans-serif`
  ctx.fillStyle = '#2563eb'
  ctx.textAlign = 'center'
  const { a } = params
  ctx.fillText('a=' + fmt(a), w / 2, h - 20)
}

function drawPlane(ctx, w, h) {
  const { a, b } = params
  const s = Math.min(w, h) * 0.5 / Math.max(a, b || a, 1)
  const cx0 = w / 2, cy0 = h / 2
  ctx.fillStyle = 'hsla(217, 75%, 85%, 0.9)'
  ctx.strokeStyle = 'rgba(30,58,138,0.9)'
  ctx.lineWidth = bold.value ? 3 : 2
  ctx.beginPath()
  switch (planeKey.value) {
    case 'square':
      ctx.rect(cx0 - (a * s) / 2, cy0 - (a * s) / 2, a * s, a * s)
      break
    case 'rect':
      ctx.rect(cx0 - (a * s) / 2, cy0 - (b * s) / 2, a * s, b * s)
      break
    case 'circle':
      ctx.arc(cx0, cy0, (a * s) / 1, 0, Math.PI * 2)
      break
    case 'tri': {
      const R = (a * s) / SQ3
      for (let i = 0; i < 3; i++) {
        const t = -Math.PI / 2 + (2 * Math.PI * i) / 3
        const x = cx0 + R * Math.cos(t), y = cy0 + R * Math.sin(t)
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
      }
      ctx.closePath()
      break
    }
  }
  ctx.fill()
  ctx.stroke()
  const FS = bold.value ? 1.35 : 1
  ctx.font = `bold ${Math.round(13 * FS)}px "Segoe UI", sans-serif`
  ctx.fillStyle = '#2563eb'
  ctx.textAlign = 'center'
  if (planeKey.value === 'circle') {
    ctx.fillText('r=' + fmt(a), cx0 + 14, cy0 - 8)
  } else {
    ctx.fillText('a=' + fmt(a), cx0, cy0 + (planeKey.value === 'rect' ? (b * s) / 2 + 18 : (a * s) / 2 + 18))
    if (planeKey.value === 'rect') ctx.fillText('b=' + fmt(b), cx0 + (a * s) / 2 + 20, cy0)
  }
}

/* ---------------- 生命周期 ---------------- */
function resize() {
  const canvas = canvasRef.value, wrap = wrapRef.value
  if (!canvas || !wrap) return
  const dpr = window.devicePixelRatio || 1
  canvas.width = wrap.clientWidth * dpr
  canvas.height = wrap.clientHeight * dpr
  canvas.style.width = wrap.clientWidth + 'px'
  canvas.style.height = wrap.clientHeight + 'px'
  draw()
}

watch(
  () => [tab.value, shapeKey.value, drawMode.value, showVertex.value, showDim.value, showGrid.value,
    showAxes.value, showMarks.value, bold.value, unfoldOn.value, sectionOn.value,
    az.value, elev.value, zoom.value, planeKey.value,
    params.a, params.b, params.c, params.r, params.h],
  draw
)

watch(unfoldOn, (v) => {
  if (v && !buildNet(shapeKey.value, params)) {
    ElMessage.info('该图形暂不支持展开图')
    unfoldOn.value = false
  }
})
watch(sectionOn, (v) => {
  if (v && shapeKey.value !== 'cube' && shapeKey.value !== 'rect') {
    ElMessage.info('该图形暂不支持截面演示')
    sectionOn.value = false
  }
})

onMounted(() => {
  resize()
  ro = new ResizeObserver(resize)
  ro.observe(wrapRef.value)
})
onUnmounted(() => ro && ro.disconnect())
</script>

<style scoped>
.solid-page {
  display: flex;
  gap: 12px;
  padding: 12px;
  height: calc(100vh - 84px);
  box-sizing: border-box;
  background: #f1f5f9;
}
.side-left {
  width: 250px;
  flex-shrink: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.side-right {
  width: 290px;
  flex-shrink: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.center {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tab-seg {
  background: #fff;
  border-radius: 10px;
  padding: 4px;
}
.panel {
  border-radius: 12px;
  border: none;
}
.panel :deep(.el-card__body) {
  padding: 14px;
}
.panel-title {
  font-weight: 700;
  font-size: 14px;
  color: #0f172a;
  margin-bottom: 10px;
}
.shape-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.shape-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 4px;
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  cursor: pointer;
  color: #475569;
  transition: all 0.15s;
}
.shape-item:hover {
  border-color: #93c5fd;
}
.shape-item.active {
  border-color: #3b82f6;
  background: #eff6ff;
  color: #2563eb;
}
.shape-icon {
  width: 30px;
  height: 30px;
}
.shape-icon :deep(svg) {
  width: 100%;
  height: 100%;
}
.shape-name {
  font-size: 12px;
}
.param-row {
  margin-bottom: 4px;
}
.param-head {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: #334155;
}
.param-head b {
  color: #0f172a;
}
.btn-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 14px;
  background: #fff;
  border-radius: 12px;
  padding: 8px 14px;
  flex-wrap: wrap;
}
.tb-label {
  font-size: 13px;
  color: #64748b;
}
.view-btns {
  display: flex;
  gap: 6px;
}
.view-btn {
  border: none;
  background: transparent;
  color: #2563eb;
  font-size: 14px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 8px;
  cursor: pointer;
}
.view-btn:hover {
  background: #eff6ff;
}
.view-btn.active {
  background: #2563eb;
  color: #fff;
}
.canvas-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
}
.canvas-wrap canvas {
  display: block;
  cursor: default;
  touch-action: none;
}
.angle-badge {
  position: absolute;
  top: 12px;
  right: 16px;
  z-index: 2;
  background: rgba(241, 245, 249, 0.9);
  border-radius: 8px;
  padding: 4px 12px;
  font-size: 13px;
  color: #475569;
  pointer-events: none;
}
.hint {
  position: absolute;
  left: 16px;
  bottom: 10px;
  z-index: 2;
  font-size: 12px;
  color: #94a3b8;
  pointer-events: none;
}
.info-card .info-name {
  font-size: 18px;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 6px;
}
.info-desc {
  font-size: 13px;
  color: #64748b;
  margin-bottom: 12px;
  line-height: 1.5;
}
.info-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.info-row {
  display: grid;
  grid-template-columns: 66px 1fr auto;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.ir-label {
  color: #475569;
}
.ir-formula {
  color: #7c3aed;
  font-weight: 600;
  text-align: center;
}
.ir-value {
  font-weight: 800;
  color: #0f172a;
  white-space: nowrap;
}
.euler-box {
  margin-top: 14px;
  background: #eff6ff;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12.5px;
  color: #334155;
  line-height: 1.7;
}
.euler-box b {
  color: #2563eb;
}
.save-btn {
  width: 100%;
  border-radius: 10px;
}
</style>