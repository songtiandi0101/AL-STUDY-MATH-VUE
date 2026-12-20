<template>
  <div class="question-container">
    <el-card>
      <!-- 查询区域 -->
      <el-form :model="queryForm" inline>
        <el-form-item label="题干">
          <el-input v-model="queryForm.content" placeholder="请输入题干关键字" clearable />
        </el-form-item>
        <el-form-item label="题型">
          <el-select v-model="queryForm.questionType" placeholder="全部" clearable style="width:120px">
            <el-option v-for="t in questionTypeOptions" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="年级">
          <el-input v-model="queryForm.grade" placeholder="如 七年级" clearable style="width:130px" />
        </el-form-item>
        <el-form-item label="难度">
          <el-select v-model="queryForm.difficulty" placeholder="全部" clearable style="width:100px">
            <el-option v-for="i in 5" :key="i" :label="`${i} 星`" :value="i" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="queryForm.isPublished" placeholder="全部" clearable style="width:100px">
            <el-option label="草稿" :value="0" />
            <el-option label="已发布" :value="1" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadQuestionList">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>

      <div style="margin:15px 0;">
        <el-button type="primary" @click="openAddDialog">新增题目</el-button>
        <el-button type="danger" :disabled="selectedIds.length === 0" @click="openBatchDeleteConfirm">
          批量删除
        </el-button>
      </div>

      <!-- ========== 单列卡片列表区域 ========== -->
      <div class="single-col-wrap">
        <div
          v-for="row in tableData"
          :key="row.id"
          class="question-card"
          :class="{ 'card-active': selectedIds.includes(row.id) }"
          @click="toggleSelect(row)"
        >
          <!-- 卡片头部：标签、年级、难度 -->
          <div class="card-head">
            <el-tag size="small">{{ formatQuestionType(row.questionType) }}</el-tag>
            <span class="card-grade">{{ row.grade || '-' }}</span>
            <el-rate :model-value="row.difficulty || 0" disabled size="small" />
          </div>

          <!-- 题干内容（带 KaTeX 渲染） -->
          <div class="card-content" v-html="renderMath(row.content)"></div>
          
          <!-- 题干附图（如果有图） -->
          <div v-if="row.hasImage === 1 && row.imagePath" style="margin: 10px 0;">
            <el-image 
              style="max-width: 300px; max-height: 200px; border-radius: 4px;" 
              :src="row.imagePath" 
              :preview-src-list="[row.imagePath]"
              fit="contain"
            />
          </div>

          <!-- 选项展示（单选/多选） -->
          <div 
            v-if="(row.questionType === 1 || row.questionType === 2) && row.options" 
            class="card-options"
          >
            <div v-for="(opt, idx) in getOptionList(row.options)" :key="idx" class="option-item">
              <span class="option-label">{{ opt.optionLabel }}.</span>
              <span class="option-content" v-html="renderMath(opt.optionContent)"></span>
              <el-tag v-if="opt.isCorrect === 1" type="success" size="small" style="margin-left: 10px;">正确答案</el-tag>
            </div>
          </div>

          <!-- 卡片底部：来源、发布状态、操作按钮 -->
          <div class="card-foot">
            <div>
              <span>来源：{{ row.source || '-' }}</span>
              <span v-if="row.knowledgePoints" style="margin-left: 12px;">
                | 知识点：{{ row.knowledgePoints }}
              </span>
            </div>
            <div style="display: flex; align-items: center; gap: 20px;">
              <el-switch
                :model-value="row.isPublished"
                :active-value="1"
                :inactive-value="0"
                active-text="发布"
                inactive-text="草稿"
                size="small"
                @change.stop="(val) => handlePublishChange(row, val)"
              />
              <div class="card-op">
                <el-button size="small" type="success" plain @click.stop="openAnalysisDialog(row)">新建解题</el-button>
                <el-button size="small" type="primary" @click.stop="openEditDialog(row)">编辑</el-button>
                <el-button size="small" type="danger" @click.stop="openSingleDeleteConfirm(row)">删除</el-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 分页 -->
      <el-pagination
        style="margin-top:16px;text-align:right"
        v-model:current-page="queryForm.pageNum"
        v-model:page-size="queryForm.pageSize"
        :total="total"
        :page-sizes="[5, 10, 20, 50]"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="loadQuestionList"
        @current-change="loadQuestionList"
      />
    </el-card>

    <!-- 新增/编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="formData.id ? '编辑题目' : '新增题目'"
      width="820px"
      top="5vh"
      destroy-on-close
    >
      <el-form ref="formRef" :model="formData" :rules="formRules" label-width="90px">
        <el-form-item label="题型" prop="questionType">
          <el-radio-group v-model="formData.questionType" @change="handleTypeChange">
            <el-radio v-for="t in questionTypeOptions" :key="t.value" :value="t.value">
              {{ t.label }}
            </el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="年级" prop="grade">
          <el-input v-model="formData.grade" placeholder="如 七年级、高一" />
        </el-form-item>

        <el-form-item label="难度" prop="difficulty">
          <el-rate v-model="formData.difficulty" />
        </el-form-item>

        <el-form-item label="是否有图">
          <el-radio-group v-model="formData.hasImage">
            <el-radio :value="0">无图</el-radio>
            <el-radio :value="1">有图</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="题干" prop="content">
          <div style="width:100%">
            <el-input
              v-model="formData.content"
              type="textarea"
              :rows="4"
              placeholder="支持 Markdown / LaTeX，如 **加粗**、行内公式 $x^2+1$、块级公式 $$...$$"
            />
            <div v-if="formData.content" class="math-preview-box">
              <div class="preview-label">题干预览（Markdown + KaTeX）：</div>
              <div class="preview-content md-body" v-html="renderMath(formData.content)"></div>
            </div>
          </div>
        </el-form-item>

        <el-form-item v-if="formData.hasImage === 1" label="题图链接">
          <el-input v-model="formData.imagePath" placeholder="输入图片 URL 或 OSS 地址" />
        </el-form-item>

        <!-- 选项编辑：单选、多选 -->
        <el-form-item v-if="showOptions" label="选项">
          <div style="width:100%">
            <div v-for="(opt, idx) in formData.options" :key="idx" class="option-row">
              <el-input v-model="opt.optionLabel" placeholder="标签" style="width:70px" />
              <el-input
                v-model="opt.optionContent"
                placeholder="选项内容（支持 LaTeX）"
                style="flex:1;margin:0 8px"
              />
              <el-checkbox
                v-if="formData.questionType === 2"
                :model-value="opt.isCorrect === 1"
                @change="(val) => (opt.isCorrect = val ? 1 : 0)"
              >
                正确
              </el-checkbox>
              <el-radio
                v-else
                :model-value="correctIndex"
                :value="idx"
                @change="() => setSingleCorrect(idx)"
              >
                正确
              </el-radio>
              <el-button type="danger" link @click="removeOption(idx)">删除</el-button>
            </div>
            <el-button type="primary" plain size="small" @click="addOption">添加选项</el-button>
          </div>
        </el-form-item>

        <el-form-item label="答案" prop="answer">
          <div style="width:100%">
            <el-input
              v-model="formData.answer"
              type="textarea"
              :rows="2"
              placeholder="标准答案（支持 Markdown + LaTeX）"
            />
            <div v-if="(formData.answer || '').trim()" class="math-preview-box">
              <div class="preview-label">答案预览（Markdown + KaTeX）：</div>
              <div class="preview-content md-body" v-html="renderMath(formData.answer)"></div>
            </div>
          </div>
        </el-form-item>

        <el-form-item label="解析">
          <div style="width:100%">
            <el-input
              v-model="formData.analysis"
              type="textarea"
              :rows="3"
              placeholder="答案解析步骤（支持 Markdown + LaTeX）"
            />
            <div v-if="(formData.analysis || '').trim()" class="math-preview-box">
              <div class="preview-label">解析预览（Markdown + KaTeX，一个句号一行）：</div>
              <div class="preview-content md-body analysis-lines" v-html="renderAnalysis(formData.analysis)"></div>
            </div>
          </div>
        </el-form-item>

        <el-form-item label="来源">
          <el-input v-model="formData.source" placeholder="题目来源" />
        </el-form-item>

        <!-- 【知识点】保持原有树选择，绑定 kpIds -->
        <el-form-item label="知识点">
          <el-tree-select
            v-model="formData.kpIds"
            :data="kpTree"
            :props="{ label: 'name', children: 'children' }"
            node-key="id"
            multiple
            check-strictly
            show-checkbox
            :render-after-expand="false"
            placeholder="请选择知识点"
            style="width:100%"
          />
        </el-form-item>

        <el-form-item label="发布状态">
          <el-radio-group v-model="formData.isPublished">
            <el-radio :value="0">草稿</el-radio>
            <el-radio :value="1">已发布</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitForm">确定</el-button>
      </template>
    </el-dialog>

    <!-- 删除确认弹窗 -->
    <el-dialog v-model="delConfirmVisible" title="删除确认" width="420px" center>
      <p>{{ delConfirmText }}</p>
      <template #footer>
        <el-button @click="delConfirmVisible = false">取消</el-button>
        <el-button type="danger" @click="doDelAction">删除</el-button>
      </template>
    </el-dialog>

    <!-- 解题管理弹窗：同一道题可有多条完整解析记录（答案 + 解析 + 思路），每条独立编辑保存 -->
    <el-dialog
      v-model="analysisDialogVisible"
      :title="analysisQuestionId ? `解题思路 - 题目 #${analysisQuestionId}` : '解题思路'"
      width="860px"
      top="5vh"
      destroy-on-close
    >
      <div v-loading="analysisLoading" class="analysis-dialog-body">
        <div ref="analysisFormRef" class="analysis-form-box">
          <div class="analysis-form-title">{{ editingAnalysisId ? '编辑解题思路' : '新建解题' }}</div>
          <el-form label-width="90px" label-position="left">
            <el-form-item label="答案" required>
              <el-input
                v-model="analysisForm.answer"
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 8 }"
                placeholder="请输入完整答案（支持 LaTeX）"
              />
            </el-form-item>
            <el-form-item label="解析">
              <el-input
                v-model="analysisForm.analysis"
                type="textarea"
                :autosize="{ minRows: 3, maxRows: 12 }"
                placeholder="请输入完整解析步骤（支持 LaTeX）"
              />
            </el-form-item>
            <el-form-item label="解题思路">
              <div style="width: 100%;">
                <div v-for="(hint, hintIdx) in analysisForm.hints" :key="hintIdx" class="analysis-hint-row">
                  <span class="analysis-hint-index">思路 {{ hintIdx + 1 }}：</span>
                  <el-input
                    v-model="analysisForm.hints[hintIdx]"
                    type="textarea"
                    :autosize="{ minRows: 1, maxRows: 4 }"
                    placeholder="输入分步提示（支持 LaTeX）"
                  />
                  <el-button type="danger" link size="small" @click="removeAnalysisHint(hintIdx)">删除</el-button>
                </div>
                <el-button type="primary" plain size="small" @click="addAnalysisHint">添加思路步骤</el-button>
              </div>
            </el-form-item>
          </el-form>
          <div class="analysis-form-actions">
            <el-button type="primary" :loading="analysisSaving" @click="saveAnalysis">
              {{ editingAnalysisId ? '保存修改' : '新建解题' }}
            </el-button>
            <el-button v-if="editingAnalysisId" :disabled="analysisSaving" @click="cancelEditAnalysis">取消编辑</el-button>
          </div>
        </div>

        <div class="analysis-list-title">已有解题思路（{{ analysisList.length }}）</div>
        <div v-if="analysisList.length === 0" class="analysis-empty">该题目暂无解题思路。</div>
        <div v-else class="analysis-list">
          <div
            v-for="(item, idx) in analysisList"
            :key="item.id"
            class="analysis-item"
            :class="{ 'analysis-item-editing': editingAnalysisId === item.id }"
          >
            <div class="analysis-item-head">
              <span class="analysis-item-title">解题思路 {{ idx + 1 }}</span>
              <div class="analysis-item-actions">
                <el-button
                  type="primary"
                  link
                  size="small"
                  :disabled="analysisSaving"
                  @click="startEditAnalysis(item)"
                >编辑</el-button>
                <el-button
                  type="danger"
                  link
                  size="small"
                  :disabled="analysisSaving"
                  @click="deleteAnalysisItem(item)"
                >删除</el-button>
              </div>
            </div>

            <div class="analysis-preview-row">
              <span class="analysis-preview-label">答案：</span>
              <div class="analysis-preview-content" v-html="renderMath(item.answer || '（未填写）')"></div>
            </div>
            <div class="analysis-preview-row">
              <span class="analysis-preview-label">解析：</span>
              <div class="analysis-preview-content" v-html="renderMath(item.analysis || '（未填写）')"></div>
            </div>
            <div class="analysis-preview-row" v-if="item.hintList.length">
              <span class="analysis-preview-label">思路步骤：</span>
              <div class="analysis-preview-content">{{ item.hintList.length }} 条</div>
            </div>
          </div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { renderMarkdownWithMath, renderAnalysisLines } from '@/utils/mathMarkdown'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getQuestionListApi,
  addQuestionApi,
  getQuestionByIdApi,
  updateQuestionApi,
  deleteQuestionApi,
  deleteBatchQuestionsApi,
  updatePublishStatusApi,
  getQuestionAnalysisListApi,
  addQuestionAnalysisApi,
  updateQuestionAnalysisApi,
  deleteQuestionAnalysisApi
} from '@/api/questions/question'
import { getKnowledgePointTreeApi } from '@/api/questions/knowledgePoint'

// 渲染 LaTeX 的辅助函数（Markdown + LaTeX/KaTeX）
const renderMath = (text) => renderMarkdownWithMath(text)

// 解析预览：按句换行（一个句号一行）
const renderAnalysis = (text) => renderAnalysisLines(text)

/**
 * 解析后端返回的options json字符串为数组，容错
 */
const getOptionList = (str) => {
  if (!str) return []
  try {
    const parsed = JSON.parse(str)
    return parsed.map(opt => ({
      optionLabel: opt.optionLabel || opt.label || '',
      optionContent: opt.optionContent || opt.content || '',
      isCorrect: opt.isCorrect || 0,
      sortOrder: opt.sortOrder || 0
    }))
  } catch (e) {
    console.warn('options json解析失败', str)
    return []
  }
}

const questionTypeOptions = [
  { value: 1, label: '单选' },
  { value: 2, label: '多选' },
  { value: 3, label: '填空' },
  { value: 4, label: '解答' },
  { value: 5, label: '判断' }
]

const queryForm = reactive({
  content: '',
  questionType: null,
  grade: '',
  difficulty: null,
  isPublished: null,
  pageNum: 1,
  pageSize: 10
})

const tableData = ref([])
const total = ref(0)
const selectedIds = ref([])
const dialogVisible = ref(false)
const formRef = ref(null)
const kpTree = ref([])

const formData = reactive({
  id: null,
  questionType: 1,
  grade: '',
  difficulty: 3,
  hasImage: 0,
  imagePath: '',
  content: '',
  answer: '',
  analysis: '',
  source: '',
  isPublished: 0,
  options: [],
  kpIds: [],
  knowledgePoints: '' // 【新增】逗号分隔的知识点名称
})

const formRules = reactive({
  questionType: [{ required: true, message: '请选择题型', trigger: 'change' }],
  grade: [{ required: true, message: '请输入年级', trigger: 'blur' }],
  content: [{ required: true, message: '请输入题干', trigger: 'blur' }],
  answer: [{ required: true, message: '请输入标准答案', trigger: 'blur' }]
})

const delConfirmVisible = ref(false)
let delType = ref('single') 
let currentDelRow = ref(null)
const delConfirmText = ref('确定要删除该题目吗？删除后不可恢复！')

// ==================== 解题思路管理（同一题多条完整解析记录） ====================
const analysisDialogVisible = ref(false)
const analysisLoading = ref(false)
const analysisSaving = ref(false)
const analysisQuestionId = ref(null)
const analysisList = ref([])
const editingAnalysisId = ref(null)
const analysisFormRef = ref(null)
const analysisForm = reactive({
  answer: '',
  analysis: '',
  hints: ['']
})

// 后端 hints 是 JSON 字符串数组，这里做容错解析
const parseHints = (hints) => {
  let list = hints
  if (typeof hints === 'string') {
    if (!hints.trim()) return []
    try {
      list = JSON.parse(hints)
    } catch (e) {
      console.warn('hints json解析失败', hints)
      return []
    }
  }
  if (!Array.isArray(list)) return []
  return list
    .map(item => (typeof item === 'string' ? item : ''))
    .filter(item => item.trim() !== '')
}

const resetAnalysisForm = () => {
  editingAnalysisId.value = null
  analysisForm.answer = ''
  analysisForm.analysis = ''
  analysisForm.hints = ['']
}

const loadAnalysisList = async () => {
  if (!analysisQuestionId.value) return
  analysisLoading.value = true
  try {
    const res = await getQuestionAnalysisListApi(analysisQuestionId.value)
    analysisList.value = (Array.isArray(res) ? res : []).map(item => ({
      ...item,
      hintList: parseHints(item.hints)
    }))
  } catch (err) {
    ElMessage.error({ message: '获取解题思路失败，请重试', offset: 20 })
    console.error('获取解题思路失败', err)
  } finally {
    analysisLoading.value = false
  }
}

const openAnalysisDialog = async (row) => {
  analysisQuestionId.value = row.id
  analysisList.value = []
  resetAnalysisForm()
  analysisDialogVisible.value = true
  await loadAnalysisList()
}

const startEditAnalysis = (item) => {
  editingAnalysisId.value = item.id
  analysisForm.answer = item.answer || ''
  analysisForm.analysis = item.analysis || ''
  analysisForm.hints = item.hintList.length ? [...item.hintList] : ['']
  nextTick(() => analysisFormRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

const cancelEditAnalysis = () => {
  resetAnalysisForm()
}

const addAnalysisHint = () => {
  analysisForm.hints.push('')
}

const removeAnalysisHint = (idx) => {
  analysisForm.hints.splice(idx, 1)
  if (analysisForm.hints.length === 0) {
    analysisForm.hints.push('')
  }
}

const saveAnalysis = async () => {
  const answer = (analysisForm.answer || '').trim()
  if (!answer) {
    ElMessage.warning({ message: '请输入答案', offset: 20 })
    return
  }
  const hints = analysisForm.hints.map(h => (h || '').trim()).filter(Boolean)
  const payload = {
    questionId: analysisQuestionId.value,
    answer,
    analysis: (analysisForm.analysis || '').trim(),
    hints: JSON.stringify(hints)
  }
  if (editingAnalysisId.value) payload.id = editingAnalysisId.value

  analysisSaving.value = true
  try {
    const res = editingAnalysisId.value
      ? await updateQuestionAnalysisApi(payload)
      : await addQuestionAnalysisApi(payload)
    if (res === 'success') {
      ElMessage.success({ message: editingAnalysisId.value ? '解题思路已保存' : '新建解题成功', offset: 20 })
      resetAnalysisForm()
      await loadAnalysisList()
    } else {
      ElMessage.error({ message: res || '保存解题思路失败', offset: 20 })
    }
  } catch (err) {
    ElMessage.error({ message: '保存解题思路失败，请重试', offset: 20 })
  } finally {
    analysisSaving.value = false
  }
}

const deleteAnalysisItem = async (item) => {
  try {
    await ElMessageBox.confirm('确定删除这条解题思路吗？删除后不可恢复。', '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
  } catch (e) {
    return
  }
  analysisSaving.value = true
  try {
    const res = await deleteQuestionAnalysisApi(item.id)
    if (res === 'success') {
      ElMessage.success({ message: '解题思路已删除', offset: 20 })
      if (editingAnalysisId.value === item.id) resetAnalysisForm()
      await loadAnalysisList()
    } else {
      ElMessage.error({ message: res || '删除解题思路失败', offset: 20 })
    }
  } catch (err) {
    ElMessage.error({ message: '删除解题思路失败，请重试', offset: 20 })
  } finally {
    analysisSaving.value = false
  }
}

const showOptions = computed(() => formData.questionType === 1 || formData.questionType === 2)
const correctIndex = computed(() => formData.options.findIndex((o) => o.isCorrect === 1))

const formatQuestionType = (type) => {
  const t = questionTypeOptions.find((i) => i.value === type)
  return t ? t.label : '-'
}

const loadQuestionList = async () => {
  const res = await getQuestionListApi(queryForm)
  tableData.value = res.records || []
  total.value = res.total || 0
}

const loadKpTree = async () => {
  try {
    const res = await getKnowledgePointTreeApi()
    kpTree.value = res || []
  } catch (err) {
    console.error('加载知识点树失败', err)
  }
}

// 【新增】递归把树拍平，方便 id ↔ name 映射
const flattenKpTree = (nodes, map = {}) => {
  if (!Array.isArray(nodes)) return map
  nodes.forEach(n => {
    map[n.id] = n.name
    if (n.children && n.children.length) flattenKpTree(n.children, map)
  })
  return map
}

// 【新增】根据选中的 kpIds 获取对应知识点名称并用逗号拼接
const getSelectedKpNames = () => {
  const idNameMap = flattenKpTree(kpTree.value)
  return (formData.kpIds || [])
    .map(id => idNameMap[id])
    .filter(Boolean)
    .join(',')
}

// 【新增】根据逗号分隔的知识点名称回填 kpIds
const fillKpIdsByNameStr = (nameStr) => {
  if (!nameStr) return []
  const names = nameStr.split(',').map(s => s.trim()).filter(Boolean)
  const nameIdMap = {}
  const walk = (nodes) => {
    (nodes || []).forEach(n => {
      if (n.name) nameIdMap[n.name] = n.id
      if (n.children) walk(n.children)
    })
  }
  walk(kpTree.value)
  return names.map(n => nameIdMap[n]).filter(v => v !== undefined)
}

const resetQuery = () => {
  queryForm.content = ''
  queryForm.questionType = null
  queryForm.grade = ''
  queryForm.difficulty = null
  queryForm.isPublished = null
  queryForm.pageNum = 1
  loadQuestionList()
}

const toggleSelect = (row) => {
  const idx = selectedIds.value.indexOf(row.id)
  if (idx > -1) {
    selectedIds.value.splice(idx, 1)
  } else {
    selectedIds.value.push(row.id)
  }
}

const initDefaultOptions = () => {
  formData.options = ['A', 'B', 'C', 'D'].map((l, i) => ({
    optionLabel: l,
    optionContent: '',
    isCorrect: 0,
    sortOrder: i + 1
  }))
}

const addOption = () => {
  const nextLabel = String.fromCharCode(65 + formData.options.length)
  formData.options.push({
    optionLabel: nextLabel,
    optionContent: '',
    isCorrect: 0,
    sortOrder: formData.options.length + 1
  })
}

const removeOption = (idx) => {
  formData.options.splice(idx, 1)
}

const setSingleCorrect = (idx) => {
  formData.options.forEach((o, i) => {
    o.isCorrect = i === idx ? 1 : 0
  })
}

const handleTypeChange = () => {
  if (showOptions.value && formData.options.length === 0) {
    initDefaultOptions()
  }
  if (!showOptions.value) {
    formData.options = []
  }
}

const resetForm = () => {
  formData.id = null
  formData.questionType = 1
  formData.grade = ''
  formData.difficulty = 3
  formData.hasImage = 0
  formData.imagePath = ''
  formData.content = ''
  formData.answer = ''
  formData.analysis = ''
  formData.source = ''
  formData.isPublished = 0
  formData.options = []
  formData.kpIds = []
  formData.knowledgePoints = ''
}

const openAddDialog = () => {
  resetForm()
  initDefaultOptions()
  dialogVisible.value = true
  formRef.value?.clearValidate()
}

const openEditDialog = async (row) => {
  resetForm()
  dialogVisible.value = true
  const res = await getQuestionByIdApi(row.id)
  Object.assign(formData, res)

  // 详情接口把答案、解析放在 questionAnalysis 里，需要回填到表单字段
  const questionAnalysis = res?.questionAnalysis && typeof res.questionAnalysis === 'object'
    ? res.questionAnalysis
    : {}
  formData.answer = questionAnalysis.answer ?? res?.answer ?? ''
  formData.analysis = questionAnalysis.analysis ?? res?.analysis ?? ''

  // 去掉详情接口附带的关联对象、分页和时间字段，避免提交时带回旧数据
  delete formData.questionAnalysis
  delete formData.questionAnalysisList
  delete formData.createTime
  delete formData.updateTime
  delete formData.pageNum
  delete formData.pageSize
  delete formData.start

  formData.options = getOptionList(res.options)

  // 【修改】知识点回显：优先按后端返回的 knowledgePoints 字符串反查 kpIds；
  // 如果后端没有返回字符串，再看原有数组字段
  if (res.knowledgePoints && typeof res.knowledgePoints === 'string') {
    formData.knowledgePoints = res.knowledgePoints
    formData.kpIds = fillKpIdsByNameStr(res.knowledgePoints)
  } else if (formData.knowledgePoints && Array.isArray(formData.knowledgePoints)) {
    formData.kpIds = formData.knowledgePoints.map(item => Number(item.id))
  } else if (!formData.kpIds) {
    formData.kpIds = []
  }
  formRef.value?.clearValidate()
}

const submitForm = () => {
  formRef.value.validate((valid) => {
    if (!valid) return
    doSubmit()
  })
}

const doSubmit = async () => {
  try {
    const payload = { ...formData }
    payload.kpIds = formData.kpIds.map(Number)
    // 【新增】提交时把选中的知识点名称拼成逗号字符串传给后端
    payload.knowledgePoints = getSelectedKpNames()

    if (!showOptions.value) {
      payload.options = null
    } else {
      payload.options = JSON.stringify(formData.options)
    }

    let res
    if (formData.id) {
      res = await updateQuestionApi(payload)
      if (res === 'success') {
        ElMessage.success({ message: '修改成功', offset: 20 })
        dialogVisible.value = false
        loadQuestionList()
      } else {
        ElMessage.error({ message: res, offset: 20 })
      }
    } else {
      res = await addQuestionApi(payload)
      if (res === 'success') {
        ElMessage.success({ message: '新增成功', offset: 20 })
        dialogVisible.value = false
        loadQuestionList()
      } else {
        ElMessage.error({ message: res, offset: 20 })
      }
    }
  } catch (err) {
    ElMessage.error({ message: '操作失败，请重试', offset: 20 })
  }
}

const openSingleDeleteConfirm = (row) => {
  delType.value = 'single'
  currentDelRow.value = row
  delConfirmText.value = '确定要删除该题目吗？删除后不可恢复！'
  delConfirmVisible.value = true
}

const openBatchDeleteConfirm = () => {
  delType.value = 'batch'
  delConfirmText.value = `确定要删除选中的 ${selectedIds.value.length} 道题目吗？`
  delConfirmVisible.value = true
}

const doDelAction = async () => {
  delConfirmVisible.value = false
  try {
    if (delType.value === 'single') {
      await deleteQuestionApi(currentDelRow.value.id)
      ElMessage.success({ message: '删除成功', offset: 20 })
    } else {
      const res = await deleteBatchQuestionsApi(selectedIds.value)
      if (res === 'success') {
        ElMessage.success({ message: '批量删除成功', offset: 20 })
      } else {
        ElMessage.error({ message: res, offset: 20 })
        return
      }
    }
    loadQuestionList()
  } catch (err) {
    ElMessage.error({ message: '删除失败，请重试', offset: 20 })
  }
}

const handlePublishChange = async (row, val) => {
  try {
    const res = await updatePublishStatusApi(row.id, val)
    if (res === 'success') {
      row.isPublished = val
      ElMessage.success({ message: val === 1 ? '已发布' : '已下架为草稿', offset: 20 })
    } else {
      ElMessage.error({ message: res, offset: 20 })
      loadQuestionList()
    }
  } catch (err) {
    ElMessage.error({ message: '状态修改失败', offset: 20 })
  }
}

onMounted(() => {
  loadQuestionList()
  loadKpTree()
})
</script>

<style scoped>
/* 原有样式保持不变 */
.question-container { padding: 20px; }
.option-row { display: flex; align-items: center; margin-bottom: 8px; }
.single-col-wrap { display: flex; flex-direction: column; gap: 15px; }
.question-card { border: 1px solid #dcdfe6; border-radius: 8px; padding: 16px; cursor: pointer; transition: 0.2s; background-color: #fff; }
.question-card:hover { border-color: #409eff; box-shadow: 0 2px 12px rgba(64, 158, 255, 0.1); }
.card-active { background-color: #f0f7ff; border-color: #409eff; }
.card-head { display: flex; gap: 10px; align-items: center; margin-bottom: 10px; }
.card-grade { font-size: 13px; color: #666; }
.card-content { font-size: 15px; color: #333; line-height: 1.6; margin-bottom: 12px; }
.card-content :deep(.katex) { font-size: 1.1em; }
.card-content :deep(.katex-display) { margin: 0; display: inline-block; }
.card-options { background-color: #fafafa; padding: 12px; border-radius: 6px; margin-bottom: 12px; border: 1px solid #ebeef5; }
.option-item { display: flex; align-items: center; margin-bottom: 8px; font-size: 14px; color: #303133; }
.option-item:last-child { margin-bottom: 0; }
.option-label { font-weight: bold; margin-right: 8px; color: #409eff; }
.option-content { flex: 1; }
.option-content :deep(.katex) { font-size: 1.05em; }
.card-foot { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #888; margin-top: 10px; padding-top: 10px; border-top: 1px dashed #ebeef5; }
.card-op { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.analysis-dialog-body { max-height: 72vh; overflow-y: auto; padding-right: 4px; }
.analysis-form-box { border: 1px solid #ebeef5; border-radius: 8px; padding: 14px 16px 4px; background-color: #fafcff; }
.analysis-form-title { font-size: 15px; font-weight: 600; color: #303133; margin-bottom: 12px; }
.analysis-form-actions { display: flex; justify-content: flex-end; gap: 8px; padding-bottom: 10px; }
.analysis-list-title { font-size: 14px; font-weight: 600; color: #303133; margin: 18px 0 10px; }
.analysis-list { display: flex; flex-direction: column; gap: 12px; }
.analysis-item { border: 1px solid #ebeef5; border-radius: 8px; padding: 12px 14px; background-color: #fafafa; }
.analysis-item-editing { border-color: #409eff; background-color: #f0f7ff; }
.analysis-item-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.analysis-item-title { font-weight: 600; font-size: 14px; color: #303133; }
.analysis-item-actions { display: flex; align-items: center; gap: 4px; }
.analysis-preview-row { display: flex; gap: 4px; font-size: 14px; line-height: 1.8; color: #303133; }
.analysis-preview-label { flex: none; color: #606266; font-weight: 600; white-space: nowrap; }
.analysis-preview-content { flex: 1; min-width: 0; word-break: break-word; }
.analysis-preview-content :deep(.katex) { font-size: 1.05em; }
.analysis-preview-content :deep(p) { margin: 0 0 4px; }
.analysis-preview-content :deep(ul),
.analysis-preview-content :deep(ol) { margin: 2px 0 4px; padding-left: 20px; }
.analysis-preview-content :deep(.katex-display) { margin: 6px 0; overflow-x: auto; overflow-y: hidden; }

.analysis-empty { color: #909399; font-size: 14px; text-align: center; padding: 18px 0 6px; }
.analysis-hint-row { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 8px; }
.analysis-hint-index { line-height: 32px; color: #606266; white-space: nowrap; font-size: 13px; }

/* ==================== 题干/答案/解析 KaTeX 预览（编辑弹窗） ==================== */
.math-preview-box {
  margin-top: 8px;
  padding: 10px 14px;
  background-color: #f8f9fa;
  border: 1px dashed #dcdfe6;
  border-radius: 6px;
  max-height: 300px;
  overflow-y: auto;
}
.preview-label { font-size: 12px; color: #909399; margin-bottom: 5px; }
.preview-content { font-size: 15px; color: #303133; line-height: 1.8; word-break: break-word; }
.preview-content :deep(p) { margin: 0 0 8px; }
.preview-content :deep(p:last-child) { margin-bottom: 0; }
.analysis-lines :deep(p) { margin: 0 0 6px; padding-left: 12px; border-left: 3px solid #e4e7ed; }
.analysis-lines :deep(p:last-child) { margin-bottom: 0; }
.preview-content :deep(ul),
.preview-content :deep(ol) { margin: 4px 0 8px; padding-left: 22px; }
.preview-content :deep(h1),
.preview-content :deep(h2),
.preview-content :deep(h3),
.preview-content :deep(h4) { margin: 10px 0 6px; font-weight: 600; }
.preview-content :deep(h1) { font-size: 20px; }
.preview-content :deep(h2) { font-size: 18px; }
.preview-content :deep(h3) { font-size: 16px; }
.preview-content :deep(pre) { margin: 8px 0; padding: 10px 12px; background: #f4f4f5; border-radius: 4px; overflow-x: auto; }
.preview-content :deep(code) { padding: 1px 4px; background: #f4f4f5; border-radius: 3px; font-family: Consolas, Menlo, monospace; font-size: 0.9em; }
.preview-content :deep(pre code) { padding: 0; background: transparent; }
.preview-content :deep(blockquote) { margin: 8px 0; padding: 2px 12px; color: #606266; border-left: 4px solid #dcdfe6; }
.preview-content :deep(table) { border-collapse: collapse; margin: 8px 0; }
.preview-content :deep(th),
.preview-content :deep(td) { border: 1px solid #dcdfe6; padding: 4px 10px; }
.preview-content :deep(hr) { border: none; border-top: 1px solid #ebeef5; margin: 12px 0; }
.preview-content :deep(.katex-display) { margin: 10px 0; overflow-x: auto; overflow-y: hidden; }
</style>
