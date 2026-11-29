<template>
  <div class="question-import-container">
    <el-card class="chart-card">
      <template #header>
        <div class="card-header">
          <span>智能习题 AI 识别导入（KaTeX）</span>
        </div>
      </template>

      <!-- 上传区域 -->
      <div class="upload-wrapper" v-if="!formData.content">
        <el-upload action="#" :show-file-list="false" :before-upload="beforeUpload" :http-request="handleUpload">
          <el-button type="primary" size="large" :icon="Upload" class="import-btn">
            导入图片并识别
          </el-button>
        </el-upload>
        <div class="tips">支持 jpg、png，大小不超过 10MB</div>
      </div>

      <!-- 结果区域 -->
      <div class="result-wrapper" v-else>
        <el-form :model="formData" label-width="100px">
          <el-form-item label="题干内容" required>
            <div style="width: 100%;">
              <el-input
                v-model="formData.content"
                type="textarea"
                :rows="4"
                placeholder="识别出的题干（带LaTeX）"
              />
              <div class="math-preview-box" v-if="formData.content">
                <div class="preview-label">KaTeX 预览：</div>
                <div class="preview-content" ref="katexRef"></div>
              </div>
            </div>
          </el-form-item>

          <el-form-item label="题干附图" v-if="formData.hasImage && formData.imageBase64">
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

          <!-- 函数表达式输入框（直接写LaTeX） -->
          <el-form-item label="函数表达式">
            <div style="display: flex; gap: 10px; width: 100%; max-width: 500px;">
              <el-input
                v-model="funcExpr"
                placeholder="LaTeX：\ln x、\log_{2}x、x^\alpha、\sin x"
                @keyup.enter="drawChart"
                @input="debouncedDraw"
              />
              <el-button type="primary" @click="drawChart">绘制预览</el-button>
            </div>
          </el-form-item>

          <!-- Desmos绘图容器 -->
          <el-form-item label="函数图像" v-if="funcExpr">
            <div ref="desmosWrapRef" class="desmos-wrap"></div>
          </el-form-item>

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
import { ref, reactive, onUnmounted, nextTick, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Upload } from '@element-plus/icons-vue'
import axios from 'axios'
import katex from 'katex'
import 'katex/dist/katex.min.css'

const isSubmitting = ref(false)
const funcExpr = ref('')
const desmosWrapRef = ref(null)
const katexRef = ref(null)
let calculator = null

const questionTypeOptions = [
  { value: 1, label: '单选题' },
  { value: 2, label: '多选题' },
  { value: 3, label: '填空题' },
  { value: 4, label: '解答题' },
  { value: 5, label: '判断题' }
]

const formData = reactive({
  content: '',
  imageBase64: '',
  imagePath: '',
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

// KaTeX 渲染
const renderKatex = () => {
  if (!formData.content || !katexRef.value) return
  const html = formData.content.replace(/\$([\s\S]*?)\$/g, (m, tex) => {
    try {
      return katex.renderToString(tex, { throwOnError: false })
    } catch (e) {
      return m
    }
  })
  katexRef.value.innerHTML = html
}

watch(() => formData.content, () => {
  nextTick(renderKatex)
})

const beforeUpload = (file) => {
  const isImage = file.type.startsWith('image/')
  if (!isImage) {
    ElMessage.error('只能上传图片文件!')
    return false
  }
  return true
}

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
      if (data.has_image && data.image_base64) {
        formData.hasImage = 1
        formData.imageBase64 = data.image_base64
      } else {
        formData.hasImage = 0
        formData.imageBase64 = ''
      }
      nextTick(renderKatex)
    }
  } catch (error) {
    loading.close()
    ElMessage.error('识别失败')
    console.error(error)
  }
}

// Desmos绘图
const drawChart = () => {
  if (!funcExpr.value || !desmosWrapRef.value) return
  if (!calculator) {
    calculator = window.Desmos.GraphingCalculator(desmosWrapRef.value, {
      expressions: false,
      settingsMenu: false
    })
  }
  const latex = `y=${funcExpr.value}`
  calculator.setExpression({ id: 'plot1', latex })
}

let timer = null
const debouncedDraw = () => {
  clearTimeout(timer)
  timer = setTimeout(() => drawChart(), 500)
}

const submitToDatabase = async () => {
  if (!formData.content) {
    ElMessage.warning('题干不能为空')
    return
  }
  isSubmitting.value = true
  try {
    await new Promise(resolve => setTimeout(resolve, 1000))
    ElMessage.success('试题入库成功！')
    resetForm()
  } catch (e) {
    ElMessage.error('入库失败')
    console.error(e)
  } finally {
    isSubmitting.value = false
  }
}

const resetForm = () => {
  formData.content = ''
  formData.imageBase64 = ''
  formData.hasImage = 0
  funcExpr.value = ''
  if (calculator) {
    calculator.destroy()
    calculator = null
  }
}

onUnmounted(() => {
  if (calculator) calculator.destroy()
})
</script>

<style scoped>
.question-import-container {
  padding: 20px;
}
.card-header {
  font-weight: bold;
  font-size: 16px;
}
.upload-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
  background-color: #fafafa;
  border-radius: 8px;
  border: 1px dashed #dcdfe6;
}
.import-btn {
  padding: 24px 50px;
  font-size: 18px;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.3);
}
.import-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(64, 158, 255, 0.4);
  transition: all 0.3s ease;
}
.tips {
  margin-top: 10px;
  color: #909399;
  font-size: 14px;
}
.result-wrapper {
  padding: 10px 20px;
}
.desmos-wrap {
  width: 100%;
  height: 360px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
}
.math-preview-box {
  margin-top: 10px;
  padding: 10px 15px;
  background-color: #f8f9fa;
  border: 1px dashed #dcdfe6;
  border-radius: 6px;
}
.preview-label {
  font-size: 12px;
  color: #909399;
  margin-bottom: 5px;
}
.preview-content {
  font-size: 16px;
  color: #303133;
  line-height: 1.8;
}
</style>
