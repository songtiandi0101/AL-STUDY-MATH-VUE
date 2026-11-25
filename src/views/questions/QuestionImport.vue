<template>
  <div class="question-import-container">
    <el-card>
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
        <div class="tips">支持 jpg、png，大小不超过 10MB，将自动提取题干并生成高清函数图像</div>
      </div>

      <!-- 阶段 2：AI 识别结果回显与补全 -->
      <div class="result-wrapper" v-else>
        <el-form :model="formData" label-width="100px">
          <el-form-item label="题干内容" required>
            <el-input v-model="formData.content" type="textarea" :rows="4" placeholder="AI 识别的题干，可修改" />
          </el-form-item>

          <!-- AI 生成的函数图像展示 -->
          <el-form-item label="生成图像" v-if="formData.imagePath">
            <div style="display: flex; flex-direction: column;">
              <el-image 
                style="width: 250px; height: 250px; border-radius: 8px; border: 1px solid #ebeef5;" 
                :src="formData.imagePath" 
                :preview-src-list="[formData.imagePath]"
              />
              <div class="tips" style="margin-top: 8px;">已自动生成高清图像并上传至 OSS</div>
            </div>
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

          <!-- 选项：如果是选择题，可以直接在这里让用户手填选项 -->
          <el-form-item v-if="showOptions" label="选项">
            <div style="width:100%">
              <div v-for="(opt, idx) in formData.options" :key="idx" class="option-row">
                <el-input v-model="opt.optionLabel" placeholder="标签" style="width:70px" />
                <el-input v-model="opt.optionContent" placeholder="选项内容" style="flex:1;margin:0 8px" />
                <el-button type="danger" link @click="formData.options.splice(idx, 1)">删除</el-button>
              </div>
              <el-button type="primary" plain size="small" @click="addOption">添加选项</el-button>
            </div>
          </el-form-item>

          <el-form-item style="margin-top: 20px;">
            <el-button type="primary" @click="submitToDatabase" :loading="isSubmitting">确认入库</el-button>
            <el-button @click="resetForm">重新上传</el-button>
          </el-form-item>
        </el-form>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Upload } from '@element-plus/icons-vue'
import axios from 'axios'
// 【重要】引入你系统里已封装好的新增题目接口
import { addQuestionApi } from '@/api/questions/question'

const isSubmitting = ref(false)

const questionTypeOptions = [
  { value: 1, label: '单选题' },
  { value: 2, label: '多选题' },
  { value: 3, label: '填空题' },
  { value: 4, label: '解答题' },
  { value: 5, label: '判断题' }
]

// 这里的结构完全对应你后端 Question 表的实体类
const formData = reactive({
  content: '',
  imagePath: '', // OSS返回的图片地址
  hasImage: 0,   // 0 无图 1 有图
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

// 判断是否需要显示选项框
const showOptions = computed(() => formData.questionType === 1 || formData.questionType === 2)

const beforeUpload = (file) => {
  const isImage = file.type.startsWith('image/')
  const isLt10M = file.size / 1024 / 1024 < 10
  if (!isImage) { ElMessage.error('只能上传图片文件!'); return false }
  if (!isLt10M) { ElMessage.error('图片大小不能超过 10MB!'); return false }
  return true
}

// 1. 上传图片到 FastAPI 并获取 AI 分析结果
const handleUpload = async ({ file }) => {
  const uploadData = new FormData()
  uploadData.append('file', file)
  const loading = ElMessage({ message: 'AI 正在提取题目与生成图像...', type: 'info', duration: 0 })
  
  try {
    const res = await axios.post('http://127.0.0.1:8000/upload_image', uploadData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    loading.close()
    
    if (res.data.code === 200) {
      ElMessage.success('识别成功！')
      const data = res.data.data
      
      // 将 AI 识别的数据回填到表单
      formData.content = data.question
      formData.imagePath = data.draw_img_url || ''
      formData.hasImage = data.draw_img_url ? 1 : 0
      
      // 如果题干里有 A, B, C, D 这种字眼，也可以考虑自动切换题型并尝试解析选项，这里留给用户手动调整
      if (data.question.includes('A.') || data.question.includes('A、')) {
        formData.questionType = 1
        initDefaultOptions()
      }
    }
  } catch (error) {
    loading.close()
    ElMessage.error('识别失败，请检查后端 FastAPI 服务')
    console.error(error)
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

// 2. 确认入库（直接调用你现有的后端新增接口）
const submitToDatabase = async () => {
  if (!formData.content) {
    ElMessage.warning('题干不能为空')
    return
  }

  isSubmitting.value = true
  try {
    // 组装最终发给后端的 payload，字段名与你现有 Vue 文件保持一致
    const payload = {
      ...formData,
      // 非选择题清空选项
      options: showOptions.value ? formData.options : []
    }

    // 直接调用你现有的新增接口
    const res = await addQuestionApi(payload)

    if (res === 'success') {
      ElMessage.success({ message: '试题入库成功！', offset: 20 })
      resetForm()
    } else {
      ElMessage.error({ message: res || '入库失败', offset: 20 })
    }
  } catch (error) {
    ElMessage.error('网络请求失败，请重试')
  } finally {
    isSubmitting.value = false
  }
}

const resetForm = () => {
  formData.content = ''
  formData.imagePath = ''
  formData.hasImage = 0
  formData.questionType = 3
  formData.options = []
  formData.difficulty = 3
  formData.grade = ''
  formData.answer = ''
  formData.analysis = ''
}
</script>

<style scoped>
.question-import-container { padding: 20px; }
.card-header { font-weight: bold; font-size: 16px; }
.upload-wrapper { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 0; background-color: #fafafa; border-radius: 8px; border: 1px dashed #dcdfe6; }
.import-btn { padding: 24px 50px; font-size: 18px; border-radius: 8px; box-shadow: 0 4px 12px rgba(64, 158, 255, 0.3); }
.import-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(64, 158, 255, 0.4); transition: all 0.3s ease; }
.tips { margin-top: 20px; color: #909399; font-size: 14px; }
.result-wrapper { padding: 10px 20px; }
.option-row { display: flex; align-items: center; margin-bottom: 8px; }
</style>