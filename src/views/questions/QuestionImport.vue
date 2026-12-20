<template>
  <div class="question-import-container">
    <el-card class="chart-card">
      <template #header>
        <div class="card-header">
          <span>智能习题 AI 识别导入（KaTeX auto-render）</span>
        </div>
      </template>

      <!-- 阶段 1：上传区域 -->
      <div class="upload-wrapper" v-if="questionList.length === 0">
        <el-upload action="#" :show-file-list="false" :before-upload="beforeUpload" :http-request="handleUpload">
          <el-button type="primary" size="large" :icon="Upload" class="import-btn" :loading="isRecognizing">
            导入图片并识别
          </el-button>
        </el-upload>
        <div class="tips">支持 jpg、png，大小不超过 10MB，一张图片可包含多道习题</div>
      </div>

      <!-- 阶段 2：识别结果（多题） -->
      <div class="result-wrapper" v-else>
        <div class="question-tabs">
          <el-tabs v-model="activeIndex" type="card" closable @tab-remove="removeQuestion">
            <el-tab-pane
              v-for="(q, idx) in questionList"
              :key="q._uid"
              :name="String(idx)"
              :label="tabLabel(q, idx)"
            />
          </el-tabs>
          <el-button type="primary" plain size="small" @click="addQuestion">+ 添加题目</el-button>
        </div>

        <template v-if="currentQuestion">
          <el-form :model="currentQuestion" label-width="100px">
            <!-- 题干文字与 KaTeX 预览 -->
            <el-form-item label="题干内容" required>
              <div style="width: 100%;">
                <el-input
                  v-model="currentQuestion.content"
                  type="textarea"
                  :rows="4"
                  placeholder="识别出的题干（带LaTeX，$行内公式$）"
                />
                <!-- 预览区 -->
                <div class="math-preview-box" v-if="currentQuestion.content">
                  <div class="preview-label">KaTeX 预览（含选项、思路、答案及解析）：</div>
                  <div class="preview-content" :ref="el => setKatexRef(el, activeIndex)"></div>
                </div>
              </div>
            </el-form-item>

            <!-- 原图（仅前端预览，不入库） -->
            <el-form-item label="题干附图" v-if="currentQuestion.hasImage && currentQuestion.imageBase64">
              <div style="display: flex; flex-direction: column;">
                <el-image
                  style="width: 320px; border-radius: 8px; border: 1px solid #ebeef5;"
                  :src="currentQuestion.imageBase64"
                  :preview-src-list="[currentQuestion.imageBase64]"
                  fit="contain"
                />
                <div class="tips" style="margin-top: 8px; color: #909399;">* 点击可放大查看原图（图片仅预览，不入库）</div>
              </div>
            </el-form-item>

            <!-- 选项编辑（单选/多选） -->
            <el-form-item v-if="showOptionsOf(currentQuestion)" label="选项">
              <div style="width:100%">
                <div
                  v-for="(opt, optIdx) in currentQuestion.options"
                  :key="optIdx"
                  class="option-row"
                >
                  <el-input v-model="opt.optionLabel" placeholder="标签" style="width:70px" />
                  <el-input v-model="opt.optionContent" placeholder="选项内容（支持 LaTeX）" style="flex:1;margin:0 8px" />

                  <el-radio
                    v-if="currentQuestion.questionType === 1"
                    :model-value="opt.isCorrect === 1"
                    @change="() => setSingleCorrect(currentQuestion, optIdx)"
                  >正确</el-radio>
                  <el-checkbox
                    v-else-if="currentQuestion.questionType === 2"
                    :model-value="opt.isCorrect === 1"
                    @change="(val) => (opt.isCorrect = val ? 1 : 0)"
                  >正确</el-checkbox>

                  <el-button type="danger" link @click="removeOption(currentQuestion, optIdx)">删除</el-button>
                </div>
                <el-button type="primary" plain size="small" @click="addOption(currentQuestion)">添加选项</el-button>
              </div>
            </el-form-item>

            <!-- 分步解题思路编辑 -->
            <el-form-item label="解题思路">
              <div style="width: 100%;">
                <div
                  v-for="(hint, hintIdx) in currentQuestion.hints"
                  :key="hintIdx"
                  class="hint-row"
                >
                  <span class="hint-index">第 {{ hintIdx + 1 }} 步：</span>
                  <el-input
                    v-model="currentQuestion.hints[hintIdx]"
                    type="textarea"
                    :autosize="{ minRows: 1, maxRows: 4 }"
                    placeholder="输入分步提示（支持 LaTeX）"
                  />
                  <el-button type="danger" link @click="removeHint(currentQuestion, hintIdx)">删除</el-button>
                </div>
                <el-button type="primary" plain size="small" @click="addHint(currentQuestion)">添加思路步骤</el-button>
              </div>
            </el-form-item>

            <!-- 答案编辑 -->
            <el-form-item label="答案" required>
              <el-input
                v-model="currentQuestion.answer"
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 5 }"
                placeholder="请输入答案（支持 LaTeX，如 $x=1$）"
              />
            </el-form-item>

            <!-- 解析编辑 -->
            <el-form-item label="解析">
              <el-input
                v-model="currentQuestion.analysis"
                type="textarea"
                :autosize="{ minRows: 3, maxRows: 8 }"
                placeholder="请输入详细解析（支持 LaTeX）"
              />
            </el-form-item>

            <!-- 题目信息 -->
            <el-row>
              <el-col :span="12">
                <el-form-item label="题目类型">
                  <el-select v-model="currentQuestion.questionType" placeholder="请选择">
                    <el-option v-for="t in questionTypeOptions" :key="t.value" :label="t.label" :value="t.value" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="年级">
                  <el-input v-model="currentQuestion.grade" placeholder="如 高一" />
                </el-form-item>
              </el-col>
            </el-row>

            <el-row>
              <el-col :span="12">
                <el-form-item label="难度">
                  <el-rate v-model="currentQuestion.difficulty" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="来源">
                  <el-input v-model="currentQuestion.source" placeholder="AI 智能导入" />
                </el-form-item>
              </el-col>
            </el-row>

            <el-form-item style="margin-top: 20px;">
              <el-button
                type="primary"
                @click="submitAllToDatabase"
                :loading="isSubmitting"
                size="large"
              >确认全部入库（共 {{ questionList.length }} 题）</el-button>
              <el-button @click="resetForm" size="large">重新上传</el-button>
            </el-form-item>
          </el-form>
        </template>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, watch, computed, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { Upload } from '@element-plus/icons-vue'
import axios from 'axios'
import { aiImportQuestionApi } from '@/api/questions/question'

// KaTeX 本地引入
import 'katex/dist/katex.min.css'
import renderMathInElement from 'katex/contrib/auto-render'

const isSubmitting = ref(false)
const isRecognizing = ref(false)
const activeIndex = ref('0')
// 每个题目对应的预览 DOM 引用
const katexRefMap = new Map()

let uidSeed = 0
const nextUid = () => ++uidSeed

const questionTypeOptions = [
  { value: 1, label: '单选题' },
  { value: 2, label: '多选题' },
  { value: 3, label: '填空题' },
  { value: 4, label: '解答题' },
  { value: 5, label: '判断题' }
]

const createEmptyQuestion = () => reactive({
  _uid: nextUid(),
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

// 题目列表（多题）
const questionList = ref([])

const activeIdx = computed(() => Number(activeIndex.value) || 0)
const currentQuestion = computed(() => questionList.value[activeIdx.value] || null)

const showOptionsOf = (q) => q.questionType === 1 || q.questionType === 2

const tabLabel = (q, idx) => {
  const text = (q.content || '').replace(/\s+/g, ' ').trim()
  const short = text.length > 10 ? text.slice(0, 10) + '…' : text
  return `第 ${idx + 1} 题${short ? '：' + short : ''}`
}

// 清洗 \( \) 和 \[ \]
const cleanDelimiters = (text) => {
  if (!text) return ''
  return text
    .replace(/\\\((.*?)\\\)/g, '$$$1$$')
    .replace(/\\\[(.*?)\\\]/g, '$$$$$$1$$$$')
}

const setKatexRef = (el, idx) => {
  if (el) katexRefMap.set(String(idx), el)
  else katexRefMap.set(String(idx), null)
}

// 渲染指定题目的 KaTeX 预览
const renderKatexFor = async (q, idx) => {
  const el = katexRefMap.get(String(idx))
  if (!el) return

  let fullText = cleanDelimiters(q.content || '')

  if (showOptionsOf(q) && q.options.length > 0) {
    fullText += '\n\n'
    q.options.forEach(opt => {
      const optContent = cleanDelimiters(opt.optionContent || '')
      fullText += `${opt.optionLabel}. ${optContent}    `
    })
  }

  if (q.hints.length > 0) {
    fullText += '\n\n【解题思路】\n'
    q.hints.forEach((hint, i) => {
      const hintText = cleanDelimiters(hint || '')
      fullText += `${i + 1}. ${hintText}\n`
    })
  }

  if (q.answer) {
    fullText += `\n\n【答案】\n${cleanDelimiters(q.answer)}\n`
  }

  if (q.analysis) {
    fullText += `\n\n【解析】\n${cleanDelimiters(q.analysis)}\n`
  }

  if (!fullText.trim()) {
    el.innerHTML = ''
    return
  }

  el.innerHTML = fullText.replace(/\n/g, '<br/>')

  renderMathInElement(el, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\(', right: '\\)', display: false },
      { left: '\\[', right: '\\]', display: true }
    ],
    throwOnError: false
  })
}

// 仅重渲染当前题
const renderCurrentKatex = () => {
  const q = currentQuestion.value
  if (!q) return
  renderKatexFor(q, activeIdx.value)
}

// 监听当前题字段或切换题目时重渲染
watch(
  () => {
    const q = currentQuestion.value
    if (!q) return null
    return [
      activeIdx.value,
      q.content,
      q.questionType,
      JSON.stringify(q.options),
      JSON.stringify(q.hints),
      q.answer,
      q.analysis
    ]
  },
  () => nextTick(renderCurrentKatex)
)

// 切换 tab 时重渲染
watch(activeIndex, () => nextTick(renderCurrentKatex))

const beforeUpload = (file) => {
  const isImage = file.type.startsWith('image/')
  if (!isImage) {
    ElMessage.error('只能上传图片文件!')
    return false
  }
  const isLt10M = file.size / 1024 / 1024 < 10
  if (!isLt10M) {
    ElMessage.error('图片大小不能超过 10MB!')
    return false
  }
  return true
}

// 把后端返回的单题数据转成前端题目对象
const mapRecognizedQuestion = (data) => {
  const q = createEmptyQuestion()
  q.content = data.question || data.content || ''
  q.questionType = data.question_type || data.questionType || 3
  q.answer = data.answer || ''
  q.analysis = data.analysis || ''
  q.hints = Array.isArray(data.hints) ? [...data.hints] : []

  if (Array.isArray(data.options) && data.options.length > 0) {
    q.options = data.options.map((opt, i) => ({
      optionLabel: opt.label ?? opt.optionLabel ?? String.fromCharCode(65 + i),
      optionContent: opt.content ?? opt.optionContent ?? '',
      isCorrect: opt.isCorrect ?? 0,
      sortOrder: i + 1
    }))
  } else {
    q.options = []
  }

  if (data.has_image && data.image_base64) {
    q.hasImage = 1
    q.imageBase64 = data.image_base64
  }
  return q
}

// 兼容：data 为单对象 / 数组 / { questions: [...] }
const extractQuestions = (data) => {
  if (!data) return []
  if (Array.isArray(data)) return data
  if (Array.isArray(data.questions)) return data.questions
  if (Array.isArray(data.data)) return data.data
  if (data.question || data.content) return [data]
  return []
}

// 上传识别
const handleUpload = async ({ file }) => {
  const uploadData = new FormData()
  uploadData.append('file', file)
  isRecognizing.value = true
  const loading = ElMessage({ message: 'AI 正在识别...', type: 'info', duration: 0 })

  try {
    const res = await axios.post('http://127.0.0.1:8000/recognize_only', uploadData)
    loading.close()

    if (res.data.code === 200) {
      const list = extractQuestions(res.data.data)
      if (list.length === 0) {
        ElMessage.warning('未识别到题目')
        return
      }
      questionList.value = list.map(mapRecognizedQuestion)
      activeIndex.value = '0'
      ElMessage.success(`识别成功，共 ${questionList.value.length} 道题！`)
      nextTick(() => renderKatexFor(questionList.value[0], 0))
    } else {
      ElMessage.error(res.data.message || '识别失败')
    }
  } catch (error) {
    loading.close()
    ElMessage.error('识别失败，请检查后端服务')
    console.error(error)
  } finally {
    isRecognizing.value = false
  }
}

// 新增一道空白题
const addQuestion = () => {
  const q = createEmptyQuestion()
  questionList.value.push(q)
  activeIndex.value = String(questionList.value.length - 1)
  nextTick(renderCurrentKatex)
}

// 删除某道题
const removeQuestion = (name) => {
  const idx = Number(name)
  questionList.value.splice(idx, 1)
  katexRefMap.delete(name)
  if (questionList.value.length === 0) {
    activeIndex.value = '0'
    return
  }
  const nextIdx = Math.min(idx, questionList.value.length - 1)
  activeIndex.value = String(nextIdx)
  nextTick(renderCurrentKatex)
}

// 选项逻辑
const setSingleCorrect = (q, idx) => {
  q.options.forEach((o, i) => { o.isCorrect = i === idx ? 1 : 0 })
}
const addOption = (q) => {
  const nextLabel = String.fromCharCode(65 + q.options.length)
  q.options.push({ optionLabel: nextLabel, optionContent: '', isCorrect: 0, sortOrder: q.options.length + 1 })
  nextTick(renderCurrentKatex)
}
const removeOption = (q, idx) => {
  q.options.splice(idx, 1)
  nextTick(renderCurrentKatex)
}

// 解题思路逻辑
const addHint = (q) => {
  q.hints.push('')
  nextTick(renderCurrentKatex)
}
const removeHint = (q, idx) => {
  q.hints.splice(idx, 1)
  nextTick(renderCurrentKatex)
}

// 组装单题 payload（严格按后端 QuestionImportDTO）
const buildPayload = (q) => ({
  questionType: q.questionType,
  grade: q.grade,
  difficulty: q.difficulty,
  content: q.content,
  source: q.source,
  isPublished: q.isPublished,
  options: showOptionsOf(q) ? q.options : [],
  answer: q.answer || '',
  analysis: q.analysis || '',
  hints: q.hints.filter(h => h && h.trim() !== '')
})

// 逐题入库：每道题单独调用接口
const submitAllToDatabase = async () => {
  if (questionList.value.length === 0) {
    ElMessage.warning('暂无题目')
    return
  }
  const invalidIdx = questionList.value.findIndex(q => !q.content || !q.content.trim())
  if (invalidIdx !== -1) {
    activeIndex.value = String(invalidIdx)
    ElMessage.warning(`第 ${invalidIdx + 1} 题的题干不能为空`)
    return
  }

  isSubmitting.value = true

  let successCount = 0
  const failed = []

  try {
    for (let i = 0; i < questionList.value.length; i++) {
      const q = questionList.value[i]
      try {
        const res = await aiImportQuestionApi(buildPayload(q))
        if (res === 'success') {
          successCount++
        } else {
          failed.push(`第 ${i + 1} 题：${res || '入库失败'}`)
        }
      } catch (e) {
        failed.push(`第 ${i + 1} 题：网络请求失败`)
      }
    }

    if (failed.length === 0) {
      ElMessage.success(`全部 ${successCount} 道题入库成功！`)
      resetForm()
    } else if (successCount > 0) {
      ElMessage.warning(`成功 ${successCount} 题，失败 ${failed.length} 题：${failed.join('；')}`)
      resetForm()
    } else {
      ElMessage.error(`入库失败：${failed.join('；')}`)
    }
  } finally {
    isSubmitting.value = false
  }
}

const resetForm = () => {
  questionList.value = []
  activeIndex.value = '0'
  katexRefMap.clear()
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
.question-tabs { display: flex; align-items: flex-end; gap: 12px; margin-bottom: 16px; }
.question-tabs :deep(.el-tabs) { flex: 1; }
.question-tabs :deep(.el-tabs__header) { margin-bottom: 0; }
.math-preview-box { margin-top: 10px; padding: 10px 15px; background-color: #f8f9fa; border: 1px dashed #dcdfe6; border-radius: 6px; }
.preview-label { font-size: 12px; color: #909399; margin-bottom: 5px; }
.preview-content { font-size: 16px; color: #303133; line-height: 1.8; }
.option-row { display: flex; align-items: center; margin-bottom: 8px; }
.hint-row { display: flex; align-items: flex-start; margin-bottom: 10px; gap: 10px; }
.hint-index { line-height: 32px; font-weight: bold; color: #606266; white-space: nowrap; }
</style>
