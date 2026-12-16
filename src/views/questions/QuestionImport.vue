<template>
  <div class="question-import-container">
    <el-card class="chart-card">
      <template #header>
        <div class="card-header">
          <span>智能习题 AI 识别导入（KaTeX auto-render）</span>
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

          <!-- 题干文字与 KaTeX 预览 -->
          <el-form-item label="题干内容" required>
            <div style="width: 100%;">
              <el-input
                v-model="formData.content"
                type="textarea"
                :rows="4"
                placeholder="识别出的题干（带LaTeX，$行内公式$）"
                @input="renderKatex"
              />
              <!-- 预览区 -->
              <div class="math-preview-box" v-if="formData.content">
                <div class="preview-label">KaTeX 预览（含选项、思路、答案及解析）：</div>
                <div class="preview-content" ref="katexRef"></div>
              </div>
            </div>
          </el-form-item>

          <!-- 原图（仅前端预览，不入库） -->
          <el-form-item label="题干附图" v-if="formData.hasImage && formData.imageBase64">
            <div style="display: flex; flex-direction: column;">
              <el-image
                style="width: 320px; border-radius: 8px; border: 1px solid #ebeef5;"
                :src="formData.imageBase64"
                :preview-src-list="[formData.imageBase64]"
                fit="contain"
              />
              <div class="tips" style="margin-top: 8px; color: #909399;">* 点击可放大查看原图（图片仅预览，不入库）</div>
            </div>
          </el-form-item>

          <!-- 选项编辑（单选/多选） -->
          <el-form-item v-if="showOptions" label="选项">
            <div style="width:100%">
              <div v-for="(opt, idx) in formData.options" :key="idx" class="option-row">
                <el-input v-model="opt.optionLabel" placeholder="标签" style="width:70px" @input="renderKatex" />
                <el-input v-model="opt.optionContent" placeholder="选项内容（支持 LaTeX）" style="flex:1;margin:0 8px" @input="renderKatex" />

                <el-radio
                  v-if="formData.questionType === 1"
                  :model-value="opt.isCorrect === 1"
                  @change="() => setSingleCorrect(idx)"
                >正确</el-radio>
                <el-checkbox
                  v-else-if="formData.questionType === 2"
                  :model-value="opt.isCorrect === 1"
                  @change="(val) => (opt.isCorrect = val ? 1 : 0)"
                >正确</el-checkbox>

                <el-button type="danger" link @click="removeOption(idx)">删除</el-button>
              </div>
              <el-button type="primary" plain size="small" @click="addOption">添加选项</el-button>
            </div>
          </el-form-item>

          <!-- 分步解题思路编辑 -->
          <el-form-item label="解题思路">
            <div style="width: 100%;">
              <div v-for="(hint, idx) in formData.hints" :key="idx" class="hint-row">
                <span class="hint-index">第 {{ idx + 1 }} 步：</span>
                <el-input
                  v-model="formData.hints[idx]"
                  type="textarea"
                  :autosize="{ minRows: 1, maxRows: 4 }"
                  placeholder="输入分步提示（支持 LaTeX）"
                  @input="renderKatex"
                />
                <el-button type="danger" link @click="removeHint(idx)">删除</el-button>
              </div>
              <el-button type="primary" plain size="small" @click="addHint">添加思路步骤</el-button>
            </div>
          </el-form-item>

          <!-- 【新增】答案编辑 -->
          <el-form-item label="答案" required>
            <el-input
              v-model="formData.answer"
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 5 }"
              placeholder="请输入答案（支持 LaTeX，如 $x=1$）"
              @input="renderKatex"
            />
          </el-form-item>

          <!-- 【新增】解析编辑 -->
          <el-form-item label="解析">
            <el-input
              v-model="formData.analysis"
              type="textarea"
              :autosize="{ minRows: 3, maxRows: 8 }"
              placeholder="请输入详细解析（支持 LaTeX）"
              @input="renderKatex"
            />
          </el-form-item>

          <!-- 题目信息 -->
          <el-row>
            <el-col :span="12">
              <el-form-item label="题目类型">
                <el-select v-model="formData.questionType" placeholder="请选择" @change="renderKatex">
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
import { ref, reactive, watch, computed, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { Upload } from '@element-plus/icons-vue'
import axios from 'axios'
// 引入新的 AI 导入 API (请确保你的 api 文件里有定义)
import { aiImportQuestionApi } from '@/api/questions/question'

// KaTeX 本地引入
import 'katex/dist/katex.min.css'
import renderMathInElement from 'katex/contrib/auto-render'

const isSubmitting = ref(false)
const katexRef = ref(null)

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
  hasImage: 0,
  questionType: 3,
  difficulty: 3,
  grade: '',
  source: 'AI 智能导入',
  answer: '',
  analysis: '',
  isPublished: 0,
  options: [],
  kpIds: [],
  hints: []
})

const showOptions = computed(() => formData.questionType === 1 || formData.questionType === 2)

// 清洗 \( \) 和 \[ \]
const cleanDelimiters = (text) => {
  if (!text) return ''
  return text
    .replace(/\\\((.*?)\\\)/g, '$$$1$$')
    .replace(/\\\[(.*?)\\\]/g, '$$$$$$1$$$$')
}

// 渲染函数：支持 $...$ 行内公式，且兼容 \(...\)
const renderKatex = async () => {
  if (!katexRef.value) return

  let fullText = cleanDelimiters(formData.content || '')

  if (showOptions.value && formData.options.length > 0) {
    fullText += '\n\n'
    formData.options.forEach(opt => {
      let optContent = cleanDelimiters(opt.optionContent || '')
      fullText += `${opt.optionLabel}. ${optContent}    `
    })
  }

  if (formData.hints.length > 0) {
    fullText += '\n\n【解题思路】\n'
    formData.hints.forEach((hint, idx) => {
      let hintText = cleanDelimiters(hint || '')
      fullText += `${idx + 1}. ${hintText}\n`
    })
  }

  // 【新增】拼接答案
  if (formData.answer) {
    fullText += `\n\n【答案】\n${cleanDelimiters(formData.answer)}\n`
  }

  // 【新增】拼接解析
  if (formData.analysis) {
    fullText += `\n\n【解析】\n${cleanDelimiters(formData.analysis)}\n`
  }

  if (!fullText.trim()) {
    katexRef.value.innerHTML = ''
    return
  }

  katexRef.value.innerHTML = fullText.replace(/\n/g, '<br/>')

  renderMathInElement(katexRef.value, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\(', right: '\\)', display: false },
      { left: '\\[', right: '\\]', display: true }
    ],
    throwOnError: false
  })
}

// 【修改】监听答案与解析
watch(
  () => [
    formData.content,
    formData.questionType,
    formData.options,
    formData.hints,
    formData.answer,
    formData.analysis
  ],
  () => nextTick(renderKatex),
  { deep: true }
)

const beforeUpload = (file) => {
  const isImage = file.type.startsWith('image/')
  if (!isImage) {
    ElMessage.error('只能上传图片文件!')
    return false
  }
  return true
}

// 上传识别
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
      formData.questionType = data.question_type || 3
      formData.answer = data.answer || ''
      formData.analysis = data.analysis || ''

      if (data.hints && Array.isArray(data.hints)) {
        formData.hints = data.hints
      } else {
        formData.hints = []
      }

      if (data.options && data.options.length > 0) {
        formData.options = data.options.map((opt, i) => ({
          optionLabel: opt.label,
          optionContent: opt.content,
          isCorrect: 0,
          sortOrder: i + 1
        }))
      } else {
        formData.options = []
      }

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
    ElMessage.error('识别失败，请检查后端服务')
    console.error(error)
  }
}

// 选项逻辑
const setSingleCorrect = (idx) => {
  formData.options.forEach((o, i) => { o.isCorrect = i === idx ? 1 : 0 })
}
const addOption = () => {
  const nextLabel = String.fromCharCode(65 + formData.options.length)
  formData.options.push({ optionLabel: nextLabel, optionContent: '', isCorrect: 0, sortOrder: formData.options.length + 1 })
  nextTick(renderKatex)
}
const removeOption = (idx) => {
  formData.options.splice(idx, 1)
  nextTick(renderKatex)
}

// 解题思路逻辑
const addHint = () => {
  formData.hints.push('')
  nextTick(renderKatex)
}
const removeHint = (idx) => {
  formData.hints.splice(idx, 1)
  nextTick(renderKatex)
}

// 入库
const submitToDatabase = async () => {
  if (!formData.content) {
    ElMessage.warning('题干不能为空')
    return
  }
  isSubmitting.value = true
  try {
    // 严格按照后端 QuestionImportDTO 的字段组装 payload
    const payload = {
      questionType: formData.questionType,
      grade: formData.grade,
      difficulty: formData.difficulty,
      content: formData.content,
      source: formData.source,
      isPublished: formData.isPublished,
      options: showOptions.value ? formData.options : [],
      answer: formData.answer || '',
      analysis: formData.analysis || '',
      hints: formData.hints.filter(h => h && h.trim() !== '')
    }

    const res = await aiImportQuestionApi(payload)

    if (res === 'success') {
      ElMessage.success('试题入库成功！')
      resetForm()
    } else {
      ElMessage.error(res || '入库失败')
    }
  } catch (e) {
    ElMessage.error('网络请求失败')
  } finally {
    isSubmitting.value = false
  }
}

const resetForm = () => {
  formData.content = ''
  formData.imageBase64 = ''
  formData.hasImage = 0
  formData.options = []
  formData.questionType = 3
  formData.hints = []
  formData.answer = ''
  formData.analysis = ''
  if (katexRef.value) katexRef.value.innerHTML = ''
}
</script>

<style scoped>
.question-import-container { padding: 20px; }
.card-header { font-weight: bold; font-size: 16px; }
.upload-wrapper { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 0; background-color: #fafafa; border-radius: 8px; border: 1px dashed #dcdfe6; }
.import-btn { padding: 24px 50px; font-size: 18px; border-radius: 8px; box-shadow: 0 4px 12px rgba(64, 158, 255, 0.3); }
.import-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(64, 158, 255, 0.4); transition: all 0.3s ease; }
.tips { margin-top: 10px; color: #909399; font-size: 14px; }
.result-wrapper { padding: 10px 20px; }
.math-preview-box { margin-top: 10px; padding: 10px 15px; background-color: #f8f9fa; border: 1px dashed #dcdfe6; border-radius: 6px; }
.preview-label { font-size: 12px; color: #909399; margin-bottom: 5px; }
.preview-content { font-size: 16px; color: #303133; line-height: 1.8; }
.option-row { display: flex; align-items: center; margin-bottom: 8px; }
.hint-row { display: flex; align-items: flex-start; margin-bottom: 10px; gap: 10px; }
.hint-index { line-height: 32px; font-weight: bold; color: #606266; white-space: nowrap; }
</style>