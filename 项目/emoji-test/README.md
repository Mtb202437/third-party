# Emoji Test 扩展

## 概述

Emoji Test 是一个为 SillyTavern 设计的表情管理扩展，提供 AI 驱动的角色表情分类和显示功能。该扩展可以根据角色消息自动分析情感并显示相应的表情图片。

## 功能特性

### 核心功能
- **AI 表情分类**：支持多种分类器 API（Local、Extras、Main API、WebLLM）
- **表情图片管理**：上传、删除、预览表情图片
- **多角色模式**：支持子角色表情管理
- **自由显示模式**：可拖拽、可调整大小的悬浮表情窗口
- **多种显示风格**：经典、透明、简约、深色、霓虹、玻璃等风格
- **预设导入/导出功能**：导入/导出当前角色的预设配置
- **打开角色卡文件夹**：一键打开角色卡所在文件夹

### 支持的表情标签
- `admiration`, `amusement`, `anger`, `annoyance`, `approval`, `caring`, `confusion`, `curiosity`
- `desire`, `disappointment`, `disapproval`, `disgust`, `embarrassment`, `excitement`, `fear`
- `gratitude`, `grief`, `joy`, `love`, `nervousness`, `optimism`, `pride`, `realization`
- `relief`, `remorse`, `sadness`, `surprise`, `neutral`

### 中文表情标签显示
所有表情标签在前端显示时均已翻译为中文，包括：
- 钦佩、愉悦、愤怒、烦恼、赞同、关心、困惑、好奇
- 渴望、失望、不赞同、厌恶、尴尬、兴奋、恐惧
- 感激、悲伤、喜悦、爱、紧张、乐观、骄傲、领悟
- 宽慰、懊悔、难过、惊讶、平静

## 技术架构

### 文件结构

```
emoji-test/
├── index.js          # 主逻辑文件（约 2700 行）
├── api.js            # 后端 API 参考实现
├── manifest.json     # 扩展配置文件
├── style.css         # 样式文件（约 330 行）
└── README.md        # 文档说明
```

### 核心模块

| 模块 | 功能 | 关键函数 |
|------|------|----------|
| **初始化模块** | 扩展启动和事件注册 | `init()`, `registerEventListeners()` |
| **表情分类模块** | AI 情感分析 | `getExpressionLabel()`, `classifyAndSetExpression()` |
| **图片管理模块** | 表情图片的上传/删除/加载 | `uploadImage()`, `deleteImage()`, `loadCharacterSprites()` |
| **UI 模块** | 设置面板和交互 | `loadSettingsPanel()`, `addExpressionImage()` |
| **自由模式模块** | 悬浮窗口管理 | `initializeFreeModeDrag()`, `updateFreeModePosition()` |
| **预设管理模块** | 预设的保存和加载 | `saveCurrentCharacterPreset()`, `loadPresetFromFile()` |

### 数据流

```
用户消息 → MESSAGE_RECEIVED 事件 → classifyAndSetExpression() 
    → getExpressionLabel() → AI 分类器
    → setExpression() → chooseSpriteForExpression()
    → setImage() → 更新 UI 显示
```

## 安装说明

### 手动安装

1. 将 `emoji-test` 文件夹复制到以下目录：
   ```
   public/scripts/extensions/third-party/
   ```

2. **安装后端 API**（必需，用于打开角色卡文件夹和预设导入/导出功能）：
   - 将 `api.js` 复制到 `src/endpoints/emoji-test.js`
   - 修改 `src/server-startup.js` 添加路由注册（详见下文）

3. 重启 SillyTavern，扩展会自动加载

### 扩展商店安装（推荐）

在 SillyTavern 扩展面板中搜索 "Emoji Test" 并安装。

## 后端 API 安装

### 1. 创建路由文件

创建 `src/endpoints/emoji-test.js`，内容如下：

```javascript
import express from 'express';
import path from 'node:path';
import fs from 'node:fs/promises';
import { exec } from 'node:child_process';

const router = express.Router();

// 打开角色文件夹
router.post('/open-folder', async (req, res) => {
    try {
        const { name } = req.query;

        if (!name) {
            return res.status(400).json({ success: false, message: '缺少角色名称参数' });
        }

        const userDirs = req.user?.directories || {
            characters: path.join(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '../../data/default-user/characters'),
        };

        const characterFolder = path.join(userDirs.characters, name);

        let command;
        if (process.platform === 'win32') {
            command = `start "" "${characterFolder}"`;
        } else if (process.platform === 'darwin') {
            command = `open "${characterFolder}"`;
        } else {
            command = `xdg-open "${characterFolder}"`;
        }

        exec(command, (error) => {
            if (error) {
                console.error('EmojiTest API: Failed to open folder:', error);
                return res.status(500).json({ success: false, message: '无法打开文件夹' });
            }
            res.json({ success: true, message: '文件夹已打开', path: characterFolder });
        });
    } catch (error) {
        console.error('EmojiTest API: Error:', error);
        res.status(500).json({ success: false, message: '服务器内部错误' });
    }
});

// 读取预设文件
router.get('/preset', async (req, res) => {
    try {
        const { name } = req.query;

        if (!name) {
            return res.status(400).json({ success: false, message: '缺少角色名称参数' });
        }

        const userDirs = req.user?.directories || {
            characters: path.join(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '../../data/default-user/characters'),
        };

        const characterFolder = path.join(userDirs.characters, name);
        const presetFile1 = path.join(characterFolder, 'emoji-test-preset.json');
        const presetFolder = path.join(characterFolder, '.emoji-test-preset');
        const presetFile2 = path.join(presetFolder, 'emoji-test-preset.json');

        console.log('EmojiTest API: Looking for preset at', presetFile1, 'or', presetFile2);

        let foundFile = null;
        try {
            // 先尝试直接在根目录找
            await fs.access(presetFile1);
            foundFile = presetFile1;
        } catch (err) {
            try {
                // 再尝试在子文件夹找
                await fs.access(presetFile2);
                foundFile = presetFile2;
            } catch (err2) {
                // 两个都没找到
                console.log('EmojiTest API: Preset file not found at either location');
                return res.status(404).json({ success: false, message: '预设文件不存在' });
            }
        }

        try {
            const data = await fs.readFile(foundFile, 'utf-8');
            const preset = JSON.parse(data);
            console.log('EmojiTest API: Preset loaded successfully from', foundFile);
            res.json({ success: true, preset: preset });
        } catch (readError) {
            console.log('EmojiTest API: Error reading preset file:', readError.message);
            res.status(500).json({ success: false, message: '读取预设文件失败' });
        }
    } catch (error) {
        console.error('EmojiTest API: Error reading preset:', error);
        res.status(500).json({ success: false, message: '读取预设失败' });
    }
});

// 保存预设文件
router.post('/preset', async (req, res) => {
    try {
        const { name } = req.query;
        const { preset } = req.body;

        if (!name) {
            return res.status(400).json({ success: false, message: '缺少角色名称参数' });
        }

        if (!preset) {
            return res.status(400).json({ success: false, message: '缺少预设数据' });
        }

        const userDirs = req.user?.directories || {
            characters: path.join(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), '../../data/default-user/characters'),
        };

        const characterFolder = path.join(userDirs.characters, name);
        const presetFile = path.join(characterFolder, 'emoji-test-preset.json');

        console.log('EmojiTest API: Saving preset to', presetFile);

        // 确保角色文件夹存在
        try {
            await fs.access(characterFolder);
        } catch {
            await fs.mkdir(characterFolder, { recursive: true });
        }

        // 保存预设文件到根目录
        await fs.writeFile(presetFile, JSON.stringify(preset, null, 2), 'utf-8');
        console.log('EmojiTest API: Preset saved successfully');

        res.json({ success: true, message: '预设已保存' });
    } catch (error) {
        console.error('EmojiTest API: Error saving preset:', error);
        res.status(500).json({ success: false, message: '保存预设失败' });
    }
});

export { router };
```

### 2. 修改 server-startup.js

在 `src/server-startup.js` 中添加以下内容：

**导入部分（添加在其他路由导入附近）：**
```javascript
import { router as emojiTestRouter } from './endpoints/emoji-test.js';
```

**路由注册部分（添加在其他路由注册附近）：**
```javascript
app.use('/api/emoji-test', emojiTestRouter);
```

### 3. 重启服务器

修改完成后，**必须重启 SillyTavern 服务器**才能使新 API 生效。

## 配置说明

### Manifest 配置

```json
{
    "display_name": "表情测试",
    "loading_order": 100,
    "requires": [],
    "optional": ["classify"],
    "js": "index.js",
    "css": "style.css",
    "author": "Test",
    "version": "1.0.2"
}
```

### 配置项说明

| 配置项 | 类型 | 说明 |
|--------|------|------|
| `display_name` | string | 扩展显示名称 |
| `loading_order` | number | 加载顺序（数值越大越晚加载） |
| `requires` | array | 必需的 Extras 模块 |
| `optional` | array | 可选的 Extras 模块（如 classify） |
| `js` | string | 主脚本文件路径 |
| `css` | string | 样式文件路径 |

## API 依赖

### 后端 API

| API 端点 | 方法 | 功能 |
|----------|------|------|
| `/api/sprites/get?name={name}` | GET | 获取角色表情列表 |
| `/api/sprites/upload` | POST | 上传表情图片 |
| `/api/sprites/delete` | POST | 删除表情图片 |
| `/api/emoji-test/open-folder?name={name}` | POST | 打开角色卡文件夹 |
| `/api/emoji-test/preset?name={name}` | GET | 读取预设文件 |
| `/api/emoji-test/preset?name={name}` | POST | 保存预设文件 |

### 分类器 API

| 类型 | API 端点 | 说明 |
|------|----------|------|
| Local | `/api/extra/classify` | 本地分类器 |
| Extras | `/api/classify` | Extras 分类器 |
| Main API | LLM 生成 | 使用主 API 进行分类 |
| WebLLM | WebLLM 扩展 | WebLLM 分类 |

## 使用方法

### 基础使用

1. **打开扩展设置**：点击扩展按钮，找到 "表情测试" 面板
2. **选择分类器**：在 "分类器 API" 下拉菜单中选择一个分类器
3. **上传表情**：点击表情项的上传按钮，上传对应标签的表情图片
4. **测试分类**：点击 "测试 AI 分类" 按钮验证分类效果

### 多角色模式

1. 启用 "启用多角色功能" 开关
2. 在子角色预设中添加子角色名称
3. 选择角色选择模式（API 返回/轮询/随机/默认第一个）

### 自由显示模式

1. 选择 "自由模式" 显示方式
2. 拖拽表情窗口到合适位置
3. 调整窗口大小
4. 选择显示风格（经典、透明、简约等）

### 预设管理

1. **导出预设**：点击 "导出预设" 按钮，下载当前角色的预设配置
2. **导入预设**：点击 "导入预设" 按钮，自动从当前角色卡文件夹中读取 emoji-test-preset.json 并导入
3. **打开角色卡文件夹**：点击 "打开角色卡文件夹" 按钮，在文件管理器中打开角色卡目录

## 代码规范

### 命名规范

- 变量/函数名：采用 camelCase 命名法
- 常量：采用 UPPER_SNAKE_CASE 命名法
- 模块名：采用 PascalCase 命名法

### 事件监听

扩展通过 `eventSource` 监听以下事件：

| 事件 | 处理函数 | 功能 |
|------|----------|------|
| `APP_READY` | `loadCharacterPreset()` | 应用就绪时加载预设 |
| `CHAT_CHANGED` | `loadCharacterPreset()` | 切换聊天时更新 |
| `MESSAGE_RECEIVED` | `classifyAndSetExpression()` | 收到消息时分类 |

### 错误处理

- 所有 API 调用都包含 try-catch 块
- 使用 `console.error()` 记录错误信息
- 使用 `toastr` 显示用户友好的错误提示

## 兼容性

### 依赖要求

| 依赖 | 版本 | 说明 |
|------|------|------|
| SillyTavern | >= 1.12.x |  主程序版本 |
| Extras (可选) | >= 1.0.x |  用于 classify 模块 |
| WebLLM (可选) | >= 1.0.x |  WebLLM 分类支持 |

### 浏览器兼容

- Chrome >= 90
- Firefox >= 88
- Safari >= 14
- Edge >= 90

## 开发说明

### 开发环境

1. 克隆仓库到本地
2. 安装依赖（如果需要构建）
3. 使用本地服务器测试

### 调试方法

打开浏览器开发者工具（F12），在 Console 中查看日志：
- 搜索 "EmojiTest:" 前缀的日志
- 使用 `console.log` 输出调试信息

### 扩展开发指南

如需修改或扩展功能，主要关注以下部分：

1. **添加新表情标签**： 修改 `DEFAULT_EXPRESSIONS` 数组
2. **添加新显示风格**： 在 `FREE_MODE_STYLES` 对象中添加新风格
3. **添加新分类器**： 在 `EXPRESSION_API` 常量和 `getExpressionLabel()` 函数中添加
4. **添加新事件监听**： 在 `registerEventListeners()` 函数中添加
5. **添加新预设字段**： 修改 `DEFAULT_CHARACTER_PRESET` 对象

## 许可证

MIT License

## 版本历史

| 版本 | 日期 | 更新内容 |
|------|------|----------|
| 1.0.2 | 2026-05-08 |  1.0.2 |  添加预设导入/导出、打开角色卡文件夹功能，中文标签显示，修复预设存储问题 |
| 1.0.1 | 2024-XX-XX | 修复初始化问题，添加立即执行函数 |
| 1.0.0 | 2024-XX-XX | 初始版本 |

## 贡献指南

欢迎提交 Issue 和 Pull Request！

### 代码风格

- 使用 4 空格缩进
- 每行代码不超过 120 字符
- 使用 ES6+ 语法
- 添加必要的注释说明

### 测试要求

修改代码后请确保：
1. 扩展能正常加载
2. 现有功能不被破坏
3.  控制台无错误输出

## 修改记录

### 1.0.2 版本修改内容

#### 前端修改（index.js）

1. **多角色提示词逻辑调整**（第 75 行）
   - 修改提示词逻辑：先选择主角，再进行情感分类

2. **表情标签中文显示**（第 41-74 行）
   - 添加 `EXPRESSION_TRANSLATIONS` 翻译表
   - 添加 `translateExpression()` 翻译函数
   - 修改 `renderExpressionListItem()`、`populateFallbackExpressionPicker()`、`updateExpressionDisplay()` 等函数

3. **预设导出功能**（第 929-957 行）
   - 添加 `exportCurrentCharacterPreset()` 函数
   - 在设置面板添加导出按钮

4. **预设导入功能**（第 959-1002 行）
   - 添加 `importCurrentCharacterPreset()` 函数
   - 在设置面板添加导入按钮
   - 自动从当前角色卡文件夹读取预设文件
   - 验证预设数据格式并合并默认值

5. **打开角色卡文件夹功能**（第 1004-1043 行）
   - 添加 `openCharacterFolder()` 函数
   - 在设置面板添加打开文件夹按钮

6. **预设文件存储机制**（第 843-927 行）
   - 修改 `saveCurrentCharacterPreset()` 使用深拷贝
   - 添加 `savePresetToFile()` 保存到角色卡文件夹
   - 添加 `loadPresetFromFile()` 从文件夹加载预设

7. **占位符拦截**（第 1059-1065 行）
   - 在 `getSpritesList()` 中过滤 `.placeholder` 和 `.emoji-test-preset`

#### 后端修改

1. **创建 `src/endpoints/emoji-test.js`（新建文件）
   - 实现 `/api/emoji-test/open-folder` API 端点
   - 实现 `/api/emoji-test/preset` GET 端点
   - 实现 `/api/emoji-test/preset` POST 端点

2. **修改 `src/server-startup.js`
   - 添加路由导入
   - 添加路由注册
