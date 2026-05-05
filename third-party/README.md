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

### 支持的表情标签
- `admiration`, `amusement`, `anger`, `annoyance`, `approval`, `caring`, `confusion`, `curiosity`
- `desire`, `disappointment`, `disapproval`, `disgust`, `embarrassment`, `excitement`, `fear`
- `gratitude`, `grief`, `joy`, `love`, `nervousness`, `optimism`, `pride`, `realization`
- `relief`, `remorse`, `sadness`, `surprise`, `neutral`

## 技术架构

### 文件结构

```
third-party/
├── emoji-test/
│   ├── index.js          # 主逻辑文件
│   ├── manifest.json     # 扩展配置文件
│   └── style.css         # 样式文件
├── .gitkeep
└── README.md
```

### 核心模块

| 模块 | 功能 | 关键函数 |
|------|------|----------|
| **初始化模块** | 扩展启动和事件注册 | `init()`, `registerEventListeners()` |
| **表情分类模块** | AI 情感分析 | `getExpressionLabel()`, `classifyAndSetExpression()` |
| **图片管理模块** | 表情图片的上传/删除/加载 | `uploadImage()`, `deleteImage()`, `loadCharacterSprites()` |
| **UI 模块** | 设置面板和交互 | `loadSettingsPanel()`, `addExpressionImage()` |
| **自由模式模块** | 悬浮窗口管理 | `initializeFreeModeDrag()`, `updateFreeModePosition()` |

### 数据流

```
用户消息 → MESSAGE_RECEIVED 事件 → classifyAndSetExpression()
    → getExpressionLabel() → AI 分类器
    → setExpression() → chooseSpriteForExpression()
    → setImage() → 更新 UI 显示
```

## 安装说明

### 手动安装

1. 将 `third-party` 文件夹（包含 `emoji-test` 子目录）复制到以下目录：
   ```
   public/scripts/extensions/
   ```

2. 重启 SillyTavern，扩展会自动加载

### 扩展商店安装（推荐）

在 SillyTavern 扩展面板中搜索 "Emoji Test" 并安装。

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
    "version": "1.0.1",
    "homePage": "",
    "hooks": {
        "activate": "init"
    }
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
| SillyTavern | >= 1.12.x | 主程序版本 |
| Extras (可选) | >= 1.0.x | 用于 classify 模块 |
| WebLLM (可选) | >= 1.0.x | WebLLM 分类支持 |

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

1. **添加新表情标签**：修改 `DEFAULT_EXPRESSIONS` 数组
2. **添加新显示风格**：在 `FREE_MODE_STYLES` 对象中添加新风格
3. **添加新分类器**：在 `EXPRESSION_API` 常量和 `getExpressionLabel()` 函数中添加
4. **添加新事件监听**：在 `registerEventListeners()` 函数中添加

## 许可证

MIT License

## 版本历史

| 版本 | 日期 | 更新内容 |
|------|------|----------|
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
3. 控制台无错误输出
