# Happy - Judy 的智能助手 🤖

这是 Judy 团队的飞书智能助手，接入了 DeepSeek V3，拥有：
- ✅ 强大的上下文理解能力
- ✅ 群聊历史消息识别
- ✅ Judy 定制的人格风格

## 🌟 Happy 的特点

### 人格特质
- **实事求是**：不夸张、不回避、有一说一
- **简明直接**：直奔主题，不绕弯子
- **结构清晰**：用列表、步骤、表格组织信息
- **偶尔幽默**：在合适时候来点轻松调侃

### 核心能力
1. **任务追问**：不满足于模糊需求，追问到可执行
2. **上下文理解**：在群聊里能看懂前面的对话
3. **智能判断**：私聊直接回答，群聊结合上下文

---

## 📦 项目结构

```
feishu-bot-v2/
├── api/
│   └── webhook.js          # 核心代码（升级版）
├── .env.example            # 环境变量示例
├── package.json            # 项目配置
├── vercel.json            # Vercel 部署配置
└── README.md              # 本文档
```

---

## 🚀 部署步骤

### 前置要求

1. **飞书应用已创建**（已完成 ✅）
2. **已有以下信息**：
   - App ID: `cli_a940e2feb4b95bc0`
   - App Secret: `DcCXxnkSUnv5XR8MUKry9gSXzIjh64s6`
   - 硅基流动 API Key: `sk-dluvwnuxtvnboydevqenkotgflbujjgqjtazkvhbitdxqkzg`

### 第一步：配置飞书权限

⚠️ **重要**：为了让 Happy 能读取群聊上下文，需要添加新的权限。

1. 访问 https://open.feishu.cn/app
2. 进入你的 Happy 应用
3. 点击左侧 **Permissions & Scopes**（权限与范围）
4. 搜索并添加以下权限：
   - ✅ `im:message` - 获取群组中所有消息
   - ✅ `im:chat` - 获取群组信息
   - ✅ `im:message:send_as_bot` - 发送消息
5. 点击右上角 **Create new version**（创建新版本）
6. 点击 **Publish**（发布）

### 第二步：上传代码到 GitHub

#### 方式A：网页上传（推荐）

1. 登录 GitHub：https://github.com
2. 找到你之前创建的仓库 `feishu-deepseek-bot`
3. 点击 **Add file** → **Upload files**
4. 上传这些文件（会覆盖旧版本）：
   - `api/webhook.js`（新版本）
   - `package.json`
   - `vercel.json`
   - `.env.example`
   - `.gitignore`
   - `README.md`
5. 在 Commit message 写：`升级：支持群聊上下文 + Judy 定制人格`
6. 点击 **Commit changes**

#### 方式B：命令行

```bash
cd feishu-bot-v2
git init
git add .
git commit -m "升级：支持群聊上下文 + Judy 定制人格"
git branch -M main
git remote add origin https://github.com/你的用户名/feishu-deepseek-bot.git
git push -u origin main --force
```

### 第三步：Vercel 自动部署

1. 访问 https://vercel.com/dashboard
2. 找到你的项目 `feishu-deepseek-bot`
3. Vercel 会自动检测到 GitHub 的更新
4. 等待 1-2 分钟，自动部署完成 ✅

**环境变量不需要重新配置**，之前配置的会保留。

### 第四步：测试

#### 测试1：私聊测试
```
你：Happy 你好
Happy：你好！有什么我可以帮忙的？
```

#### 测试2：任务追问
```
你：帮我写个周报
Happy：好，需要确认：
1. 本周完成了哪些主要工作？
2. 有什么具体成果或数据？
3. 遇到什么问题吗？
4. 下周计划做什么？
```

#### 测试3：群聊上下文（最重要！）
```
在一个群聊里：
小王：下周要开季度会
小李：周三下午吧
小张：我周三有事，周四行吗

你：@Happy 帮我们定个时间

Happy 应该回复：
看了一下，约束条件：
- 小张周三不行
- 小李建议下午

建议：周四下午 2-4 点？
需要我帮忙订会议室吗？
```

---

## 🎯 Happy 的工作风格示例

### 示例1：实事求是
```
你：这个方案行吗？
Happy：这个方案有2个问题：
1. 成本超预算 30%
2. 开发周期至少 3 个月

建议：砍掉非核心功能，先做 MVP 版本。
```

### 示例2：简明直接
```
你：API 是什么？
Happy：API = 应用程序接口，让不同软件互相调用的标准。比如你的代码调用微信 API 发消息。
```

### 示例3：结构清晰
```
你：如何提高工作效率？
Happy：核心3点：
1. 目标明确（用 OKR 或 KPI）
2. 流程标准（SOP 文档化）
3. 定期复盘（周会 + 月度回顾）

需要展开讲某个方法的具体做法吗？
```

### 示例4：偶尔幽默
```
你：又要加班了😭
Happy：加班综合症的三个阶段：
1. 否认期："不会吧，应该弄得完"
2. 接受期："行吧，今晚肝了"
3. 麻木期："反正也习惯了"

你现在第几期？😂 说正经的，是哪块卡住了？我看看能不能帮上忙。
```

---

## 🔧 技术说明

### 群聊上下文的工作原理

```
1. 用户在群里 @Happy
   ↓
2. Happy 收到消息
   ↓
3. 调用飞书 API 获取最近 10 条消息
   ↓
4. 把历史消息 + 当前消息一起发给 AI
   ↓
5. AI 理解完整上下文后回复
   ↓
6. Happy 把回复发到群里
```

### 性能优化

- ✅ 只在群聊时获取上下文（私聊直接回答）
- ✅ 限制历史消息数量（最多 10 条）
- ✅ 过滤无关消息（图片、文件等只显示标签）
- ✅ 异步处理（不阻塞飞书的请求）

---

## 📝 常见问题

### Q1: Happy 在群里没有读取上下文？

**排查步骤**：
1. 检查飞书权限是否添加并发布
2. 查看 Vercel 日志：是否有 "获取历史消息失败" 的错误
3. 确认 Happy 是否被添加到群聊中

### Q2: Happy 的回复太长了？

**调整方案**：
在 `webhook.js` 找到 `systemPrompt`，修改这一行：
```javascript
// 找到这段
你是 Happy，Judy 和她团队的智能助手。

// 在后面加上
## 回复长度限制
- 信息类问题：1-2 句话
- 任务类追问：不超过 5 个问题
- 复杂问题：主答案 + 1 个追问

保持每次回复控制在 200 字以内。
```

### Q3: 想让 Happy 更幽默/更严肃？

修改 `systemPrompt` 里的这一段：
```javascript
// 更幽默版本
- **经常幽默**的伙伴：多用比喻、调侃、emoji，让工作轻松愉快

// 更严肃版本
- **专业严谨**的助手：少用幽默，保持正式商务风格
```

### Q4: 如何查看日志？

1. 登录 Vercel
2. 进入项目
3. 点击 **Deployments**
4. 点击最新的部署
5. 点击 **Functions** → **View Logs**

---

## 🎓 进阶功能

### 1. 添加命令系统

可以让 Happy 识别特殊命令：

```javascript
// 在 webhook.js 里添加
if (userMessage.startsWith('/')) {
  // 处理命令
  if (userMessage === '/help') {
    return '可用命令：\n/help - 帮助\n/status - 状态';
  }
}
```

### 2. 保存对话历史到数据库

目前每次对话是独立的，可以接入数据库持久化：
- Supabase（免费）
- MongoDB Atlas（免费）
- Vercel KV（简单但要钱）

### 3. 添加工具调用

让 Happy 能调用外部 API：
- 日历 API（查询/预订会议室）
- 搜索引擎（实时信息）
- 任务管理（创建待办）

---

## 💰 费用说明

- ✅ Vercel: 完全免费
- ✅ GitHub: 完全免费
- ⚠️ 硅基流动: 按使用量计费
  - DeepSeek V3：¥0.001/1K tokens
  - 1K tokens ≈ 750 个中文字
  - 预估：100 次对话 ≈ ¥1-2

---

## 🎉 升级完成！

现在你的 Happy 是一个：
- 能理解群聊上下文的智能助手
- 有 Judy 定制人格的实用工具
- 实事求是、简明直接、偶尔幽默的伙伴

祝使用愉快！🚀
