<template>
  <div class="question-import-container">
    <el-card class="chart-card">
      <template #header>
        <div class="card-header">
          <span>智能习题 AI 识别导入</span>
        </div>
      </template>

      <!-- 阶段 1：上传区域 -->
      <div class="upload-wrapper" v-if="!formData.content">
        <el-upload action="#" :show-file-list="false" :before-upload="beforeUpload" :http-request="handleUpload">
          <el-button type="primary" size="large" :icon="Upload" class="import-btn">
            导入图片并识别
          </el-button>
        </el-upload>
        <div class="tips">支持 jpg、png，大小不超过 10MB</div>
      </div>

      <!-- 阶段 2：识别结果 -->
      <div class="result-wrapper" v-else>
        <el-form :model="formData" label-width="100px">
          
          <!-- 题干文字 -->
          <el-form-item label="题干内容" required>
            <el-input v-model="formData.content" type="textarea" :rows="3" placeholder="识别出的题干文字" />
          </el-form-item>

          <!-- 原图（题干图片）展示 -->
          <el-form-item label="题干原图" v-if="formData.hasImage && formData.imageBase64">
            <div style="display: flex; flex-direction: column;">
              <el-image 
                style="width: 320px; border-radius: 8px; border: 1px solid #ebeef5;" 
                :src="formData.imageBase64" 
                :preview-src-list="[formData.imageBase64]"
                fit="contain"
              />
              <div class="tips" style="margin-top: 8px; color: #909399;">* 点击可放大查看原图</div>
            </div>
          </el-form-item>

          <!-- 函数表达式输入框 -->
          <el-form-item label="函数表达式">
            <div style="display: flex; gap: 10px; width: 100%; max-width: 500px;">
              <el-input 
                v-model="funcExpr" 
                placeholder="如：x^2, x^(1/2)" 
                @keyup.enter="drawChart"
                @input="debouncedDraw"
              />
              <el-button type="primary" @click="drawChart">绘制预览</el-button>
            </div>
          </el-form-item>

          <!-- Chart.js 动态图像展示区 -->
          <el-form-item label="函数图像" v-if="funcExpr">
            <div ref="wrapRef" class="canvas-wrap">
              <canvas ref="chartRef"></canvas>
            </div>
          </el-form-item>

          <!-- 其他信息 -->
          <el-row>
            <el-col :span="12">
              <el-form-item label="题目类型">
                <el-select v-model="formData.questionType" placeholder="请选择">
                  <el-option v-for="t in questionTypeOptions" :key="t.value" :label="t.label" :value="t.value" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="年级">
                <el-input v-model="formData.grade" placeholder="如 高一" />
              </el-form-item>
            </el-col>
          </el-row>

          <el-row>
            <el-col :span="12">
              <el-form-item label="难度">
                <el-rate v-model="formData.difficulty" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="来源">
                <el-input v-model="formData.source" placeholder="AI 智能导入" />
              </el-form-item>
            </el-col>
          </el-row>

          <el-form-item style="margin-top: 20px;">
            <el-button type="primary" @click="submitToDatabase" :loading="isSubmitting" size="large">确认入库</el-button>
            <el-button @click="resetForm" size="large">重新上传</el-button>
          </el-form-item>
        </el-form>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { Upload } from '@element-plus/icons-vue'
import axios from 'axios'
import { compile } from 'mathjs'
import { Chart, registerables } from 'chart.js'
// 【关键修复】引入真实的入库 API
import { addQuestionApi } from '@/api/questions/question'

Chart.register(...registerables)

const isSubmitting = ref(false)
const funcExpr = ref('')
const chartRef = ref(null)
const wrapRef = ref(null)
let chartInstance = null

const questionTypeOptions = [
  { value: 1, label: '单选题' }, { value: 2, label: '多选题' }, { value: 3, label: '填空题' },
  { value: 4, label: '解答题' }, { value: 5, label: '判断题' }
]

const formData = reactive({
  content: '', 
  imageBase64: '', // 前端展示的原图 Base64
  imagePath: '',   // 最终入库后的 OSS URL 或 Base64
  hasImage: 0, 
  questionType: 3, 
  difficulty: 3,
  grade: '', 
  source: 'AI 智能导入', 
  answer: '', 
  analysis: '', 
  isPublished: 0, 
  options: [], 
  kpIds: []
})

const beforeUpload = (file) => {
  const isImage = file.type.startsWith('image/')
  if (!isImage) { ElMessage.error('只能上传图片文件!'); return false }
  return true
}

// 1. 上传并获取 AI 识别结果
const handleUpload = async ({ file }) => {
  const uploadData = new FormData()
  uploadData.append('file', file)
  const loading = ElMessage({ message: 'AI 正在识别...', type: 'info', duration: 0 })
  
  try {
    const res = await axios.post('http://127.0.0.1:8000/recognize_only', uploadData)
    loading.close()
    
    if (res.data.code === 200) {
      ElMessage.success('识别成功！')
      const data = res.data.data
      
      formData.content = data.question
      funcExpr.value = data.func_expr !== 'NONE' ? data.func_expr : ''
      
      // 正确接收后端返回的 Base64 并展示
      if (data.has_image && data.image_base64) {
        formData.hasImage = 1
        formData.imageBase64 = data.image_base64
      } else {
        formData.hasImage = 0
        formData.imageBase64 = ''
      }

      // 如果有函数，自动绘制
      if (funcExpr.value) {
        nextTick(() => { drawChart() })
      }
    }
  } catch (error) {
    loading.close()
    ElMessage.error('识别失败')
    console.error(error)
  }
}

// ---------------- Chart.js 渲染逻辑 ----------------
const drawChart = () => {
  if (!funcExpr.value || !chartRef.value) return
  
  try {
    const safeExpr = funcExpr.value.replace(/\*\*/g, '^')
    const fn = compile(safeExpr)
    const points = []
    
    for (let x = -12; x <= 12; x += 0.1) {
      const y = fn.evaluate({ x })
      let cleanY = Math.abs(y) < 1e-8 ? 0 : y
      if (isFinite(cleanY) && !isNaN(cleanY)) {
        points.push({ x: x, y: cleanY })
      }
    }

    if (chartInstance) chartInstance.destroy()

    const wrapW = wrapRef.value.clientWidth
    const wrapH = wrapRef.value.clientHeight
    const size = Math.min(wrapW, wrapH) - 20 
    if (size > 0) {
      chartRef.value.width = size
      chartRef.value.height = size
      chartRef.value.style.width = size + 'px'
      chartRef.value.style.height = size + 'px'
    }

    chartInstance = new Chart(chartRef.value.getContext('2d'), {
      type: 'scatter',
      data: {
        datasets: [{
          label: `y = ${funcExpr.value}`,
          data: points,
          borderColor: '#409eff',
          borderWidth: 2,
          pointRadius: 0,
          showLine: true,
          fill: false
        }]
      },
      options: {
        responsive: false,
        maintainAspectRatio: false,
        scales: {
          x: {
            type: 'linear', min: -12, max: 12,
            grid: { color: (ctx) => ctx.tick.value === 0 ? '#333' : '#e5e7eb' }
          },
          y: {
            min: -12, max: 12,
            grid: { color: (ctx) => ctx.tick.value === 0 ? '#333' : '#e5e7eb' }
          }
        }
      }
    })
  } catch (err) {
    console.warn('绘图失败：', err)
  }
}

let timer = null
const debouncedDraw = () => {
  clearTimeout(timer)
  timer = setTimeout(() => { drawChart() }, 500)
}
// ------------------------------------------------

// 2. 确认入库
const submitToDatabase = async () => {
  if (!formData.content) { ElMessage.warning('题干不能为空'); return }

  isSubmitting.value = true
  try {
    const payload = {
      ...formData,
      // 如果有图，这里传 Base64 字符串（或你们后端的真实 OSS 地址）
      imagePath: formData.hasImage ? formData.imageBase64 : '', 
    }
    delete payload.imageBase64

    // 如果是非选择题，清空选项
    if (formData.questionType !== 1 && formData.questionType !== 2) {
      payload.options = []
    }

    // 【核心修复】直接调用你现有的 addQuestionApi 接口
    const res = await addQuestionApi(payload)
    
    // addQuestionApi 返回的如果是 "success" 字符串，说明成功
    if (res === 'success') {
      ElMessage.success('试题入库成功！')
      resetForm()
    } else {
      ElMessage.error(res || '入库失败')
    }
  } catch (error) {
    ElMessage.error('网络请求失败，请检查接口')
    console.error(error)
  } finally {
    isSubmitting.value = false
  }
}

const resetForm = () => {
  formData.content = ''
  formData.imageBase64 = ''
  formData.imagePath = ''
  formData.hasImage = 0
  funcExpr.value = ''
  if (chartInstance) { chartInstance.destroy(); chartInstance = null }
}

onMounted(() => {
  window.addEventListener('resize', drawChart)
})
onUnmounted(() => {
  window.removeEventListener('resize', drawChart)
  if (chartInstance) chartInstance.destroy()
})
</script>

<style scoped>
.question-import-container { padding: 20px; }
.card-header { font-weight: bold; font-size: 16px; }
.upload-wrapper { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 0; background-color: #fafafa; border-radius: 8px; border: 1px dashed #dcdfe6; }
.import-btn { padding: 24px 50px; font-size: 18px; border-radius: 8px; box-shadow: 0 4px 12px rgba(64, 158, 255, 0.3); }
.import-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(64, 158, 255, 0.4); transition: all 0.3s ease; }
.tips { margin-top: 10px; color: #909399; font-size: 14px; }
.result-wrapper { padding: 10px 20px; }

.canvas-wrap {
  width: 100%;
  min-height: 350px;
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: 10px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 10px;
  background-color: #fff;
}
</style>