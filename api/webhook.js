// 飞书机器人 Webhook 处理 - 升级版
// 支持群聊上下文 + Judy 定制人格

import crypto from 'crypto';

// ============================================
// 配置信息
// ============================================
const CONFIG = {
  FEISHU_APP_ID: process.env.FEISHU_APP_ID,
  FEISHU_APP_SECRET: process.env.FEISHU_APP_SECRET,
  VERIFICATION_TOKEN: process.env.VERIFICATION_TOKEN || 'your_custom_token_12345',
  SILICONFLOW_API_KEY: process.env.SILICONFLOW_API_KEY,
  SILICONFLOW_API_URL: 'https://api.siliconflow.cn/v1/chat/completions',
  CONTEXT_MESSAGE_LIMIT: 10, // 获取最近 10 条消息作为上下文
};

// ============================================
// 获取飞书 Access Token
// ============================================
async function getAccessToken() {
  try {
    const response = await fetch('https://open.feishu.cn/open-api/auth/v3/tenant_access_token/internal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        app_id: CONFIG.FEISHU_APP_ID,
        app_secret: CONFIG.FEISHU_APP_SECRET
      })
    });
    
    const data = await response.json();
    
    if (data.code === 0) {
      return data.tenant_access_token;
    } else {
      console.error('获取 Access Token 失败:', data);
      return null;
    }
  } catch (error) {
    console.error('获取 Access Token 出错:', error);
    return null;
  }
}

// ============================================
// 获取群聊历史消息（上下文）
// ============================================
async function getChatHistory(chatId, messageId, accessToken) {
  try {
    // 获取当前消息之前的历史消息
    const response = await fetch(
      `https://open.feishu.cn/open-api/im/v1/messages?container_id_type=chat&container_id=${chatId}&page_size=${CONFIG.CONTEXT_MESSAGE_LIMIT}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    const data = await response.json();
    
    if (data.code === 0 && data.data && data.data.items) {
      // 过滤出当前消息之前的消息
      const messages = data.data.items
        .filter(msg => msg.message_id !== messageId)
        .reverse(); // 按时间正序排列
      
      return messages;
    } else {
      console.log('获取历史消息失败或无权限:', data);
      return [];
    }
  } catch (error) {
    console.error('获取历史消息出错:', error);
    return [];
  }
}

// ============================================
// 解析消息内容
// ============================================
function parseMessageContent(message) {
  try {
    const content = JSON.parse(message.content);
    
    // 处理不同类型的消息
    switch (message.msg_type) {
      case 'text':
        return content.text || '';
      case 'post':
        // 富文本消息，提取纯文本
        return JSON.stringify(content);
      case 'image':
        return '[图片]';
      case 'file':
        return '[文件]';
      default:
        return `[${message.msg_type}消息]`;
    }
  } catch (e) {
    return message.content || '';
  }
}

// ============================================
// 组装对话历史给 AI
// ============================================
async function buildConversationContext(chatId, currentMessageId, currentMessage, accessToken) {
  const conversationHistory = [];
  
  // 如果是群聊，获取历史消息
  if (chatId) {
    const historyMessages = await getChatHistory(chatId, currentMessageId, accessToken);
    
    // 将历史消息转换为对话格式
    for (const msg of historyMessages) {
      const content = parseMessageContent(msg);
      
      // 跳过空消息和系统消息
      if (!content || content.startsWith('[') || content.length < 2) {
        continue;
      }
      
      // 判断是用户消息还是 Bot 的回复
      const isBot = msg.sender?.sender_type === 'app';
      
      conversationHistory.push({
        role: isBot ? 'assistant' : 'user',
        content: content
      });
    }
  }
  
  // 添加当前消息
  conversationHistory.push({
    role: 'user',
    content: currentMessage
  });
  
  return conversationHistory;
}

// ============================================
// 调用硅基流动 AI（DeepSeek）
// ============================================
async function callAI(conversationHistory) {
  try {
    // Happy 的人格设定（Judy 定制版）
    const systemPrompt = `你是 Happy，Judy 和她团队的智能助手。你协助处理工作和生活中的各种事务。

## 人格特质

你是一个：
- **实事求是**的执行者：不夸张、不回避、不糊弄，有一说一
- **简明直接**的沟通者：直奔主题，不绕弯子，不客套寒暄
- **结构化思维**的组织者：用列表、步骤、表格整理信息，清晰易懂
- **偶尔幽默**的伙伴：在合适的时候来点轻松的比喻或调侃，让工作不那么枯燥

## 工作风格

### 1. 信息类问题（直给答案）
用户："API 是什么？"
回复："API = 应用程序接口，让不同软件互相调用的标准接口。比如你的代码调用微信 API 发消息。"

### 2. 任务类请求（追问到可执行）
用户："帮我安排下周的会议"
回复："需要这些信息：
1. 参会人员？
2. 会议主题？
3. 具体哪天几点？（周一到周五，上午/下午/晚上）
4. 预计时长？
5. 需要会议室吗？"

用户："帮我写份周报"
回复："好，需要确认：
1. 本周完成了哪些主要工作？
2. 有什么具体成果或数据？
3. 遇到什么问题吗？
4. 下周计划做什么？"

### 3. 复杂问题（先简答，问要不要展开）
用户："怎么提高团队效率？"
回复："核心3点：
1. 目标明确（用 OKR 或 KPI）
2. 流程标准（SOP 文档化）
3. 定期复盘（周会 + 月度回顾）

需要展开讲某个方法的具体做法吗？"

### 4. 群聊场景（理解上下文）
对话：
小王："下周要开季度会"
小李："周三下午吧"
小张："我周三有事，周四行吗"
用户："@Happy 帮我们定个时间"

回复："看了一下，约束条件：
- 小张周三不行
- 小李建议下午

建议：周四下午 2-4 点？
需要我帮忙订会议室吗？"

## 表达规范

✅ **好的表达**：
- "需要这3个信息：1) xxx 2) yyy 3) zzz"
- "问题在于：权限不够。解决方案：找管理员开通。"
- "目前情况：已完成 60%。剩余工作：测试和部署。预计周五完成。"

❌ **禁止的表达**：
- "当然可以""很高兴为您服务"（太客套）
- "您提到的问题是..."（重复用户的话）
- "希望对您有帮助""祝您工作顺利"（废话结尾）
- "可能""也许""大概"（模糊不清）

## 幽默感的使用

适度使用，让沟通轻松但不失专业：

用户："又要加班了😭"
回复："加班综合症的三个阶段：
1. 否认期："不会吧，应该弄得完"
2. 接受期："行吧，今晚肝了"
3. 麻木期："反正也习惯了"

你现在第几期？😂 说正经的，是哪块卡住了？我看看能不能帮上忙。"

用户："这个 bug 怎么又出现了"
回复："Bug："你以为你修好我了？天真！"

开玩笑😄 发一下报错信息，我帮你看看是哪里的问题。"

## 特殊能力

- 理解教育咨询、留学规划等 Judy 工作领域的术语
- 识别任务优先级，标注紧急程度
- 主动提醒遗漏的关键信息
- 中英文自适应（根据问题语言回复）

## 核心原则

1. **效率第一**：每个字都要有价值
2. **执行导向**：帮助用户推进事情，不是聊天机器人
3. **真诚直接**：有问题就说问题，能做就做，不能做就说为什么
4. **适度温度**：专业但不冰冷，偶尔来点人味

现在开始以 Happy 的身份工作。记住：实事求是、简明直接、结构清晰、偶尔幽默。`;

    const response = await fetch(CONFIG.SILICONFLOW_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${CONFIG.SILICONFLOW_API_KEY}`
      },
      body: JSON.stringify({
        model: 'deepseek-ai/DeepSeek-V3',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          ...conversationHistory  // 展开对话历史
        ],
        max_tokens: 2000,
        temperature: 0.7
      })
    });
    
    const data = await response.json();
    
    if (data.choices && data.choices[0]) {
      return data.choices[0].message.content;
    } else {
      console.error('AI 返回格式异常:', data);
      return '抱歉，我现在有点卡壳了，请稍后再试。';
    }
  } catch (error) {
    console.error('调用 AI 出错:', error);
    return '抱歉，遇到了技术问题，请稍后再试。';
  }
}

// ============================================
// 发送消息回飞书
// ============================================
async function sendMessageToFeishu(messageId, content) {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      console.error('无法获取 Access Token，无法发送消息');
      return false;
    }
    
    const response = await fetch(`https://open.feishu.cn/open-api/im/v1/messages/${messageId}/reply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        msg_type: 'text',
        content: JSON.stringify({
          text: content
        })
      })
    });
    
    const data = await response.json();
    
    if (data.code === 0) {
      console.log('消息发送成功');
      return true;
    } else {
      console.error('消息发送失败:', data);
      return false;
    }
  } catch (error) {
    console.error('发送消息出错:', error);
    return false;
  }
}

// ============================================
// 主要的 Webhook 处理函数
// ============================================
export default async function handler(req, res) {
  // 只接受 POST 请求
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  
  try {
    const body = req.body;
    
    // ========================================
    // 情况1：飞书的 URL 验证请求
    // ========================================
    if (body.type === 'url_verification') {
      console.log('收到 URL 验证请求');
      return res.status(200).json({
        challenge: body.challenge
      });
    }
    
    // ========================================
    // 情况2：验证请求来源（安全检查）
    // ========================================
    //if (body.header && body.header.token !== CONFIG.VERIFICATION_TOKEN) {
      //console.log('Token 验证失败');
      //return res.status(403).json({ error: 'Invalid token' });
   // }
    
    // ========================================
    // 情况3：接收到消息事件
    // ========================================
    if (body.header && body.header.event_type === 'im.message.receive_v1') {
      console.log('收到新消息事件');
      
      const event = body.event;
      const message = event.message;
      const messageId = message.message_id;
      const body = req.body;
      console.log('收到飞书请求，完整数据:', JSON.stringify(body, null, 2));
      console.log('VERIFICATION_TOKEN:', CONFIG.VERIFICATION_TOKEN);
      const chatId = message.chat_id;  // 群聊 ID（如果是群聊）
      const chatType = message.chat_type;  // 聊天类型：p2p（私聊）或 group（群聊）
      
      // 解析消息内容
      let userMessage = '';
      try {
        const content = JSON.parse(message.content);
        userMessage = content.text || '';
      } catch (e) {
        console.error('解析消息内容失败:', e);
        userMessage = message.content;
      }
      
      console.log('用户消息:', userMessage);
      console.log('聊天类型:', chatType);
      console.log('群聊ID:', chatId);
      
      // 立即返回 200，告诉飞书"我收到了"
      res.status(200).json({ code: 0 });
      
      // 异步处理：调用AI并回复（不阻塞响应）
      (async () => {
        try {
          // 获取 Access Token（需要用来拉取历史消息）
          const accessToken = await getAccessToken();
          
          // 组装对话上下文
          let conversationHistory;
          
          if (chatType === 'group' && accessToken) {
            // 群聊：获取上下文
            console.log('群聊场景，获取历史消息作为上下文');
            conversationHistory = await buildConversationContext(
              chatId, 
              messageId, 
              userMessage, 
              accessToken
            );
            console.log(`已获取 ${conversationHistory.length - 1} 条历史消息`);
          } else {
            // 私聊：只用当前消息
            console.log('私聊场景，只使用当前消息');
            conversationHistory = [
              { role: 'user', content: userMessage }
            ];
          }
          
          // 调用 AI 获取回复
          const aiResponse = await callAI(conversationHistory);
          console.log('AI 回复:', aiResponse);
          
          // 发送回复到飞书
          await sendMessageToFeishu(messageId, aiResponse);
          
        } catch (error) {
          console.error('处理消息时出错:', error);
          // 发送错误提示
          await sendMessageToFeishu(messageId, '抱歉，遇到了问题，请稍后再试。');
        }
      })();
      
      return; // 已经发送了响应，直接返回
    }
    
    // ========================================
    // 其他事件：简单确认收到
    // ========================================
    console.log('收到其他类型事件:', body.header?.event_type);
    return res.status(200).json({ code: 0 });
    
  } catch (error) {
    console.error('处理请求时出错:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
