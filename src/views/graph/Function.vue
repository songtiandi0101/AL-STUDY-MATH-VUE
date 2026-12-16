<template>
  <div class="graph-page">
    <el-card class="chart-card" :body-style="{ padding: '0' }">
      <!-- 顶部轻量工具条 -->
      <div class="toolbar">
        <div class="function-list">
          <!-- 1. 函数列表 -->
          <div v-for="(item, index) in functionsList" :key="item.id" class="function-item">
            <div class="color-dot" :style="{ backgroundColor: item.color }"></div>

            <!-- 前缀选择 -->
            <div class="prefix-selector">
              <el-select v-model="item.format" size="small" style="width: 75px" @change="draw">
                <el-option label="y =" value="y" />
                <el-option label="f(... ) =" value="fx" />
              </el-select>
            </div>

            <!-- 如果是 f(...) 模式，显示括号内的自变量编辑框 -->
            <div v-if="item.format === 'fx'" class="fx-arg-wrapper">
              <span class="bracket-text">f(</span>
              <el-input
                v-model="item.innerX"
                size="small"
                placeholder="x+1"
                style="width: 55px"
                @keyup.enter="draw"
              />
              <span class="bracket-text">)</span>
            </div>

            <!-- 函数主体表达式 -->
            <el-input
              v-model="item.expr"
              placeholder="如 x^2, sin(x)"
              style="width: 130px"
              size="small"
              @keyup.enter="draw"
            />

            <div class="domain-inputs">
              <span class="domain-bracket" @click="toggleBracket(item, 'left')">
                {{ item.leftOpen ? '(' : '[' }}
              </span>
              <el-input-number v-model="item.xMin" :controls="false" style="width: 42px" size="small" />
              <span class="domain-label">,</span>
              <el-input-number v-model="item.xMax" :controls="false" style="width: 42px" size="small" />
              <span class="domain-bracket" @click="toggleBracket(item, 'right')">
                {{ item.rightOpen ? ')' : ']' }}
              </span>
            </div>

            <!-- 点/线切换 -->
            <el-switch
              v-model="item.isIntegerOnly"
              size="small"
              inline-prompt
              active-text="点"
              inactive-text="线"
              style="--el-switch-on-color: #409eff; --el-switch-off-color: #c0c4cc;"
              @change="draw"
            />

            <el-icon class="delete-icon" @click="removeFunction(index)">
              <Close />
            </el-icon>
          </div>

          <!-- 2. 自定义点列表 -->
          <div v-for="(pt, index) in customPoints" :key="pt.id" class="function-item point-item">
            <div class="color-dot" style="background-color: #ff9800;"></div>
            <el-input v-model="pt.name" placeholder="名称" style="width: 60px" size="small" @input="draw" />
            <span style="color: #909399; font-size: 12px; margin: 0 2px;">(</span>
            <el-input-number v-model="pt.x" :controls="false" style="width: 46px" size="small" @change="draw" />
            <span style="color: #909399; font-size: 12px; margin: 0 2px;">,</span>
            <el-input-number v-model="pt.y" :controls="false" style="width: 46px" size="small" @change="draw" />
            <span style="color: #909399; font-size: 12px; margin: 0 2px;">)</span>
            <el-switch
              v-model="pt.isConnected"
              size="small"
              inline-prompt
              active-text="连"
              inactive-text="单"
              style="--el-switch-on-color: #409eff; --el-switch-off-color: #c0c4cc;"
              @change="draw"
            />

            <el-icon class="delete-icon" @click="removeCustomPoint(index)">
              <Close />
            </el-icon>
          </div>
        </div>

        <div class="toolbar-actions">
          <!-- 新增：画布宽高输入 -->
          <div class="canvas-size-set">
            <span>画布宽度</span>
            <el-input-number v-model="canvasWidth" :min="200" :max="2000" size="small" style="width:80px" @change="draw"/>
            <span style="margin-left:8px">画布高度</span>
            <el-input-number v-model="canvasHeight" :min="200" :max="2000" size="small" style="width:80px" @change="draw"/>
          </div>
          <!-- ========== 新增：显示网格复选框 ========== -->
          <el-checkbox v-model="showGrid" size="small" @change="draw">显示网格</el-checkbox>
          <el-button type="primary" size="small" plain @click="openPointDialog">添加自定义点</el-button>
          <el-button type="success" size="small" plain @click="addFunction" :icon="Plus">添加函数</el-button>
          <el-button
            :type="showAllLabels ? 'warning' : 'default'"
            size="small"
            plain
            @click="toggleAllLabels"
          >
            {{ showAllLabels ? '隐藏点坐标' : '显示所有点坐标' }}
          </el-button>
          <el-button type="primary" size="small" @click="draw">绘制</el-button>
          <el-button size="small" plain @click="resetZoom">重置</el-button>
        </div>
      </div>

      <!-- 画布区域 -->
      <div ref="wrapRef" class="canvas-wrap">
        <canvas ref="chartRef"></canvas>
        <div class="floating-tools">
          <button class="tool-btn" @click="zoomIn" title="放大">＋</button>
          <button class="tool-btn" @click="zoomOut" title="缩小">－</button>
          <button class="tool-btn" @click="resetZoom" title="重置">⌂</button>
        </div>
      </div>
    </el-card>

    <!-- 弹窗：添加自定义点 -->
    <el-dialog v-model="pointDialogVisible" title="添加自定义点" width="400px">
      <el-form label-width="80px">
        <el-form-item label="点名称">
          <el-input v-model="newPoint.name" placeholder="如 A, B, 点1" />
        </el-form-item>
        <el-form-item label="X 坐标">
          <el-input-number v-model="newPoint.x" :controls="false" style="width: 100%" />
        </el-form-item>
        <el-form-item label="Y 坐标">
          <el-input-number v-model="newPoint.y" :controls="false" style="width: 100%" />
        </el-form-item>
        <el-form-item label="连线">
          <el-switch v-model="newPoint.isConnected" active-text="与下一点连线" />
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="pointDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="confirmAddPoint">确定添加</el-button>
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { compile, parse } from 'mathjs'
import { Chart, registerables } from 'chart.js'
import zoomPlugin from 'chartjs-plugin-zoom'
import ChartDataLabels from 'chartjs-plugin-datalabels'
import { ElMessage } from 'element-plus'
import { Plus, Close } from '@element-plus/icons-vue'
import katex from 'katex'
import 'katex/dist/katex.min.css'

Chart.register(...registerables, zoomPlugin, ChartDataLabels)

const chartRef = ref(null)
const wrapRef = ref(null)
let chartInstance = null
const showAllLabels = ref(true)
// ========== 新增网格开关，默认勾选（和截图一致） ==========
const showGrid = ref(true)

// 新增画布宽高，默认 690，和你截图一致
const canvasWidth = ref(690)
const canvasHeight = ref(690)

const colorPool = ['#409eff', '#f56c6c', '#67c23a', '#e6a23c', '#9c27b0', '#ff9800', '#00bcd4']
let colorIndex = 1

const functionsList = ref([
  {
    id: Date.now(),
    format: 'y',        // 'y' 或 'fx'
    innerX: 'x',        // 仅在 format==='fx' 时生效，记录 f() 里的内容
    expr: 'x^(1/2)',    // 函数主体部分
    color: colorPool[0],
    xMin: -12, xMax: 12,
    leftOpen: false, rightOpen: false,
    isIntegerOnly: false
  }
])

const customPoints = ref([])
const pointDialogVisible = ref(false)
const newPoint = ref({ name: '', x: 0, y: 0, isConnected: false });

const openPointDialog = () => {
  newPoint.value = { name: '', x: 0, y: 0, isConnected: customPoints.value.length > 0 }
  pointDialogVisible.value = true
}

const confirmAddPoint = () => {
  customPoints.value.push({
    id: Date.now(),
    name: newPoint.value.name || `点${customPoints.value.length + 1}`,
    x: newPoint.value.x,
    y: newPoint.value.y,
    isConnected: newPoint.value.isConnected
  })
  pointDialogVisible.value = false
  draw()
}

const removeCustomPoint = (index) => {
  customPoints.value.splice(index, 1)
  draw()
}

const toggleAllLabels = () => {
  showAllLabels.value = !showAllLabels.value
  draw()
}

const toggleBracket = (item, side) => {
  if (side === 'left') item.leftOpen = !item.leftOpen
  else item.rightOpen = !item.rightOpen
  draw()
}

const addFunction = () => {
  if (functionsList.value.length + customPoints.value.length >= 8) {
    ElMessage.warning('最多同时绘制 8 个图形/点')
    return
  }
  functionsList.value.push({
    id: Date.now(),
    format: 'y',
    innerX: 'x',
    expr: 'x^2',
    color: colorPool[colorIndex % colorPool.length],
    xMin: -12, xMax: 12, leftOpen: false, rightOpen: false,
    isIntegerOnly: false
  })
  colorIndex++
}

const removeFunction = (index) => {
  functionsList.value.splice(index, 1)
  draw()
}

const resetZoom = () => {
  if (chartInstance) chartInstance.resetZoom()
}

const zoomIn = () => {
  if (!chartInstance) return
  chartInstance.zoom(1.2)
}

const zoomOut = () => {
  if (!chartInstance) return
  chartInstance.zoom(0.8)
}

const getIntegerTicks = () => {
  const arr = []
  for (let i = -12; i <= 12; i++) arr.push(i)
  return arr
}

// 辅助：将自变量替换为具体值（用于计算），例如把 sin(x) 中的 x 替换为 (x+3)
const substituteVariable = (exprStr, varName, replacement) => {
  // 使用正则做简单的全局替换，并在替换的值外加括号防止优先级问题
  const regex = new RegExp(`\\b${varName}\\b`, 'g')
  return exprStr.replace(regex, `(${replacement})`)
}

// 将用户配置转为 LaTeX 显示串
const toLatex = (item) => {
  let latexExpr = item.expr
    .replace(/\*\*/g, ' \\cdot ')
    .replace(/^\((.+?)\/(.+?)\)/g, '^{\\frac{$1}{$2}}')
    .replace(/^(\d+)\/(\d+)/g, '^{\\frac{$1}{$2}}')
    .replace(/^([0-9a-zA-Z.]+)/g, '^{$1}')

  if (item.format === 'fx') {
    return `f(${item.innerX || 'x'}) = ${latexExpr}`
  }
  return `y = ${latexExpr}`
}

const getLegendImage = (item) => {
  try {
    const latexStr = toLatex(item)
    const svgStr = katex.renderToString(latexStr, { throwOnError: false, output: 'svg' })
    const base64 = btoa(unescape(encodeURIComponent(svgStr)))
    return `data:image/svg+xml;base64,${base64}`
  } catch (e) {
    return null
  }
}

const formatTextExpr = (item) => {
  const cleanExpr = item.expr
    .replace(/^\((.+?)\/(.+?)\)/g, '¹ᐟ²')
    .replace(/^.5/g, '⁰·⁵')
    .replace(/^2/g, '²')
    .replace(/^3/g, '³')

  if (item.format === 'fx') {
    return `f(${item.innerX || 'x'}) = ${cleanExpr}`
  }
  return `y = ${cleanExpr}`
}

function draw() {
  const chartXMin = -12, chartXMax = 12, chartYMin = -12, chartYMax = 12
  const datasets = []

  // 1. 处理函数
  functionsList.value.forEach((item) => {
    if (!item.expr.trim()) return

    try {
      const legendImg = getLegendImage(item)
      const displayLabel = formatTextExpr(item)

      const points = []
      let startX = Math.ceil(item.xMin);
      let endX = Math.floor(item.xMax);
      if (startX > endX) return

      let step
      if (item.isIntegerOnly) {
        step = 1
      } else {
        step = (item.xMax - item.xMin) / 500
        startX = item.xMin
        endX = item.xMax
      }

      // 如果有复合表达式，替换变量
      let evalExpr = item.expr
      if (item.format === 'fx' && item.innerX && item.innerX !== 'x') {
        // 把函数主体中的 x 替换为 (innerX)
        evalExpr = substituteVariable(item.expr, 'x', item.innerX)
      }

      const fn = compile(evalExpr)
      const openPoints = []
      const closedPoints = []

      for (let x = startX; x <= endX + (step / 2); x += step) {
        if (item.leftOpen && x === startX) continue
        if (item.rightOpen && x >= endX) continue

        let y;
        try {
          y = fn.evaluate({ x });
        } catch (e) {
          y = NaN;
        }

        let cleanY = Math.abs(y) < 1e-8 ? 0 : y

        if (isFinite(cleanY) && !isNaN(cleanY)) {
          points.push({ x: x, y: cleanY })
        }
      }

      try {
        if (item.leftOpen) {
          const yL = fn.evaluate({ x: startX })
          if (isFinite(yL) && !isNaN(yL)) openPoints.push({ x: startX, y: Math.abs(yL) < 1e-8 ? 0 : yL })
        } else {
          const yL = fn.evaluate({ x: startX })
          if (isFinite(yL) && !isNaN(yL)) closedPoints.push({ x: startX, y: Math.abs(yL) < 1e-8 ? 0 : yL })
        }
        if (item.rightOpen) {
          const yR = fn.evaluate({ x: endX })
          if (isFinite(yR) && !isNaN(yR)) openPoints.push({ x: endX, y: Math.abs(yR) < 1e-8 ? 0 : yR })
        } else {
          const yR = fn.evaluate({ x: endX })
          if (isFinite(yR) && !isNaN(yR)) closedPoints.push({ x: endX, y: Math.abs(yR) < 1e-8 ? 0 : yR })
        }
      } catch (e) {}

      datasets.push({
        label: displayLabel,
        data: points,
        borderColor: item.color,
        backgroundColor: item.color,
        borderWidth: 2,
        pointRadius: item.isIntegerOnly ? 4 : 0,
        pointHoverRadius: 6,
        showLine: !item.isIntegerOnly,
        fill: false,
        legendImage: legendImg
      })

      if (closedPoints.length > 0 && !item.isIntegerOnly) {
        datasets.push({
          label: `${displayLabel} 端点`,
          data: closedPoints,
          backgroundColor: item.color,
          borderColor: item.color,
          borderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          fill: false,
          showLine: false
        })
      }

      if (openPoints.length > 0 && !item.isIntegerOnly) {
        datasets.push({
          label: `${displayLabel} 端点`,
          data: openPoints,
          backgroundColor: '#ffffff',
          borderColor: item.color,
          borderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          fill: false,
          showLine: false
        })
      }
    } catch (err) {
      console.error(err)
    }
  })

  // 2. 处理自定义点
  if (customPoints.value.length > 0) {
    const standalonePoints = customPoints.value
      .filter(p => !p.isConnected)
      .map(p => ({ x: p.x, y: p.y, name: p.name }))

    if (standalonePoints.length > 0) {
      datasets.push({
        label: '独立点',
        data: standalonePoints,
        backgroundColor: '#ff9800',
        borderColor: '#fff',
        borderWidth: 1.5,
        pointRadius: 5,
        pointHoverRadius: 7,
        showLine: false,
        datalabels: {
          display: showAllLabels.value,
          align: 'top',
          offset: 6,
          color: '#ff9800',
          font: { weight: 'bold', size: 12 },
          formatter: (val, ctx) => {
            const item = ctx.dataset.data[ctx.dataIndex];
            return item.name ? `${item.name}(${item.x},${item.y})` : `(${item.x},${item.y})`
          }
        }
      })
    }

    const connectedPoints = customPoints.value
      .filter(p => p.isConnected)
      .map(p => ({ x: p.x, y: p.y, name: p.name }))

    if (connectedPoints.length > 0) {
      datasets.push({
        label: '自定义连线',
        data: connectedPoints,
        backgroundColor: '#ff9800',
        borderColor: '#ff9800',
        borderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
        showLine: true,
        tension: 0,
        datalabels: {
          display: showAllLabels.value,
          align: 'top',
          offset: 6,
          color: '#e67c00',
          font: { weight: 'bold', size: 12 },
          formatter: (val, ctx) => {
            const item = ctx.dataset.data[ctx.dataIndex];
            return item.name ? `${item.name}(${item.x},${item.y})` : `(${item.x},${item.y})`
          }
        }
      })
    }
  }

  const ctx = chartRef.value.getContext('2d');
  if (chartInstance) chartInstance.destroy()

  // ========= 这里改成直接使用输入的宽高 =========
  chartRef.value.width = canvasWidth.value
  chartRef.value.height = canvasHeight.value
  chartRef.value.style.width = canvasWidth.value + 'px'
  chartRef.value.style.height = canvasHeight.value + 'px'

  chartInstance = new Chart(ctx, {
    type: 'scatter',
    data: { datasets: datasets },
    options: {
      responsive: false,
      maintainAspectRatio: false,
      layout: { padding: { top: 40, right: 40, bottom: 20, left: 20 } },
      interaction: {
        mode: 'nearest',
        axis: 'xy',
        intersect: true
      },
      scales: {
        x: {
          type: 'linear', min: chartXMin, max: chartXMax,
          title: { display: true, text: 'x', font: { size: 14 }, color: '#666' },
          ticks: { values: getIntegerTicks(), stepSize: 1, color: '#666', font: { size: 11 }, padding: 4 },
          grid: {
            // ========= 网格开关逻辑：十字坐标轴永久显示，其余网格由showGrid控制 =========
            display: true,
            color: (context) => {
              if (context.tick.value === 0) return '#333333'
              return showGrid.value ? '#e5e7eb' : 'transparent'
            },
            lineWidth: (context) => context.tick.value === 0 ? 1.8 : 0.8,
            drawTicks: false
          },
          border: { display: false }
        },
        y: {
          type: 'linear', min: chartYMin, max: chartYMax,
          title: { display: true, text: 'y', font: { size: 14 }, color: '#666' },
          ticks: { values: getIntegerTicks(), stepSize: 1, color: '#666', font: { size: 11 }, padding: 4 },
          grid: {
            display: true,
            color: (context) => {
              if (context.tick.value === 0) return '#333333'
              return showGrid.value ? '#e5e7eb' : 'transparent'
            },
            lineWidth: (context) => context.tick.value === 0 ? 1.8 : 0.8,
            drawTicks: false
          },
          border: { display: false }
        }
      },
      plugins: {
        datalabels: { display: false },
        legend: {
          display: true,
          position: 'top',
          align: 'end',
          labels: {
            boxWidth: 0,
            boxHeight: 0,
            padding: 12,
            filter: (item) => !item.text.includes('端点'),
            generateLabels: (chart) => {
              const original = Chart.defaults.plugins.legend.labels.generateLabels(chart);
              original.forEach(label => {
                const dataset = chart.data.datasets[label.datasetIndex];
                if (dataset.legendImage) {
                  label.pointStyle = dataset.legendImage;
                }
              });
              return original;
            }
          }
        },
        tooltip: {
          enabled: true,
          mode: 'nearest',
          intersect: true,
          backgroundColor: 'rgba(0, 0, 0, 0.78)',
          titleFont: { size: 16, weight: 'bold' },
          bodyFont: { size: 15 },
          padding: 12,
          caretSize: 8,
          displayColors: false,
          filter: (item) => !item.dataset.label.includes('端点'),
          callbacks: {
            title: (context) => {
              return `x = ${context[0].parsed.x.toFixed(2)}`;
            },
            label: (context) => {
              const item = context.raw;
              if (item.name !== undefined) {
                return `${item.name}: (${item.x}, ${item.y})`
              }
              return `${context.dataset.label}: ${context.parsed.y.toFixed(2)}`
            }
          }
        },
        zoom: {
          pan: { enabled: true, mode: 'xy' },
          zoom: { wheel: { enabled: true, speed: 0.1 }, pinch: { enabled: true }, mode: 'xy' }
        }
      }
    }
  });
}

onMounted(() => {
  setTimeout(() => { draw() }, 50)
  window.addEventListener('resize', draw)
})

onUnmounted(() => {
  window.removeEventListener('resize', draw)
  if (chartInstance) chartInstance.destroy()
})
</script>

<style scoped>
.graph-page {
  height: calc(100vh - 120px);
  background: #f5f7fa;
  padding: 12px;
  box-sizing: border-box;
}

.chart-card {
  height: 100%;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  box-shadow: none;
  background: #fff;
  overflow: hidden;
}

:deep(.el-card__body) {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 0 !important;
}

.toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  border-bottom: 1px solid #edf0f5;
  background: #fff;
  flex-wrap: wrap;
}

.function-list {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex: 1;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.canvas-size-set {
  display:flex;
  align-items:center;
  font-size:13px;
  color:#606266;
}

.function-item {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #f7f9fc;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid #e6eaf0;
  height: 34px;
}

.point-item {
  background: #fffaf0;
  border-color: #fce3c0;
}

.color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

/* 复合函数拼接块 */
.fx-arg-wrapper {
  display: flex;
  align-items: center;
  font-size: 14px;
  color: #303133;
  background: #fff;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  height: 28px;
  padding: 0 4px;
}
.bracket-text {
  margin: 0 2px;
  font-family: monospace;
}
:deep(.fx-arg-wrapper .el-input__wrapper) {
  box-shadow: none !important;
  padding: 0;
  background: transparent;
}
:deep(.fx-arg-wrapper .el-input__inner) {
  text-align: center;
  padding: 0;
}

.domain-inputs {
  display: flex;
  align-items: center;
  background: #fff;
  border-radius: 4px;
  border: 1px solid #dcdfe6;
  padding: 0 6px;
  height: 28px;
}

.domain-bracket {
  font-size: 14px;
  font-weight: bold;
  color: #409eff;
  cursor: pointer;
  margin: 0 3px;
  user-select: none;
}

.domain-bracket:hover {
  color: #66b1ff;
}

.domain-label {
  font-size: 13px;
  color: #606266;
  margin: 0 1px;
}

:deep(.domain-inputs .el-input__wrapper) {
  box-shadow: none !important;
  background: transparent;
  padding: 0;
}
:deep(.domain-inputs .el-input__inner) {
  text-align: center;
}

:deep(.el-switch__core) {
  min-width: 38px;
}

.delete-icon {
  cursor: pointer;
  font-size: 14px;
  color: #a8abb2;
  transition: color 0.2s;
  margin-left: 4px;
}
.delete-icon:hover {
  color: #f56c6c;
}

.canvas-wrap {
  flex: 1;
  width: 100%;
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  background: #ffffff;
  min-height: 0;
  overflow: hidden;
}

canvas {
  display: block;
  background: #ffffff;
}

.floating-tools {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: transparent;
  z-index: 10;
}

.tool-btn {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: 1px solid #e0e4ea;
  background: #fff;
  color: #333;
  font-size: 16px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  transition: background 0.15s, border-color 0.15s;
}

.tool-btn:hover {
  background: #f3f6fb;
  border-color: #c8d0dc;
}
</style>
