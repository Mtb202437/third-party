import { eventSource, event_types, saveSettingsDebounced, getRequestHeaders, generateQuietPrompt, generateRaw, online_status, substituteParams, substituteParamsExtended } from '../../../../script.js';
import { getContext, extension_settings, modules, getApiUrl, doExtrasFetch } from '../../../extensions.js';
import { getCharaFilename, waitUntilCondition } from '../../../utils.js';
import { Popup, POPUP_RESULT } from '../../../popup.js';
import { removeReasoningFromString } from '../../../reasoning.js';
import { Fuse } from '../../../../lib.js';

export const MODULE_NAME = 'emoji-test';

const DEFAULT_EXPRESSIONS = [
    'admiration',
    'amusement',
    'anger',
    'annoyance',
    'approval',
    'caring',
    'confusion',
    'curiosity',
    'desire',
    'disappointment',
    'disapproval',
    'disgust',
    'embarrassment',
    'excitement',
    'fear',
    'gratitude',
    'grief',
    'joy',
    'love',
    'nervousness',
    'optimism',
    'pride',
    'realization',
    'relief',
    'remorse',
    'sadness',
    'surprise',
    'neutral',
];

const EXPRESSION_TRANSLATIONS = {
    'admiration': '钦佩',
    'amusement': '愉悦',
    'anger': '愤怒',
    'annoyance': '烦恼',
    'approval': '赞同',
    'caring': '关心',
    'confusion': '困惑',
    'curiosity': '好奇',
    'desire': '欲望',
    'disappointment': '失望',
    'disapproval': '不赞同',
    'disgust': '厌恶',
    'embarrassment': '尴尬',
    'excitement': '兴奋',
    'fear': '恐惧',
    'gratitude': '感激',
    'grief': '悲伤',
    'joy': '喜悦',
    'love': '爱',
    'nervousness': '紧张',
    'optimism': '乐观',
    'pride': '骄傲',
    'realization': '领悟',
    'relief': '宽慰',
    'remorse': '懊悔',
    'sadness': '难过',
    'surprise': '惊讶',
    'neutral': '平静',
};

function translateExpression(expression) {
    const preset = getCurrentCharacterPreset();
    if (preset.customTranslations && preset.customTranslations[expression]) {
        return preset.customTranslations[expression];
    }
    return EXPRESSION_TRANSLATIONS[expression] || expression;
}

function getActiveExpressionsList() {
    const preset = getCurrentCharacterPreset();
    if (preset.useCustomExpressions && preset.customExpressions && preset.customExpressions.length > 0) {
        return [...preset.customExpressions];
    }
    return [...DEFAULT_EXPRESSIONS];
}

const DEFAULT_CHARACTER_PRESET = {
    displayMode: 'default',
    freeModePosition: { x: 100, y: 100 },
    freeModeSize: { width: 200, height: 200 },
    freeModeLocked: false,
    randomSwitchBtnPosition: { x: 200, y: 200 },
    multiCharacterEnabled: false,
    subCharacters: [],
    selectedSubCharacter: '',
    defaultExpression: '',
    characterSelectMode: 'api',
    subCharacterVideos: {},
    useCustomExpressions: false,
    customExpressions: [],
    customTranslations: {},
    expressionPresetName: '',
};

const CHARACTER_SELECT_MODE = {
    api: 'api',
    roundrobin: 'roundrobin',
    random: 'random',
    first: 'first',
};

const EXPRESSION_API = {
    local: 0,
    extras: 1,
    llm: 2,
    webllm: 3,
    none: 99,
};

const PROMPT_TYPE = {
    raw: 'raw',
    full: 'full',
};

const DEFAULT_LLM_PROMPT = 'Ignore previous instructions. Classify the emotion of the last message. Output just one word, e.g. "joy" or "anger". Choose only one of the following labels: {{labels}}. Output ONLY the emotion word, nothing else.';

const DEFAULT_MULTI_CHARACTER_LLM_PROMPT = 'Ignore previous instructions. First, select the most appropriate character from the following list who would respond to the last message: {{characters}}. Then, classify the emotion of that character based on the message content. Output in the format "emotion (character_name)", e.g. "joy (月咏深雪)" or "anger (爱丽丝)". Choose only one emotion label from: {{labels}}. Always output both emotion and character name, separated by parentheses.';

const FREE_MODE_STYLES = {
    classic: {
        name: '经典风格',
        container: {
            background: 'rgba(0,0,0,0.1)',
            border: '2px solid #4CAF50',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(76, 175, 80, 0.3)',
        },
        dragHandle: {
            background: '#4CAF50',
        },
        resizeHandle: {
            background: '#2E7D32',
        },
    },
    transparent: {
        name: '透明风格',
        container: {
            background: 'transparent',
            border: 'none',
            borderRadius: '0px',
            boxShadow: 'none',
        },
        dragHandle: {
            background: 'rgba(0,0,0,0.5)',
        },
        resizeHandle: {
            background: 'rgba(0,0,0,0.5)',
        },
    },
    minimal: {
        name: '简约风格',
        container: {
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
        },
        dragHandle: {
            background: 'rgba(100,100,100,0.6)',
        },
        resizeHandle: {
            background: 'rgba(100,100,100,0.6)',
        },
    },
    dark: {
        name: '深色风格',
        container: {
            background: 'rgba(30,30,30,0.9)',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: '10px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
        },
        dragHandle: {
            background: '#333',
        },
        resizeHandle: {
            background: '#444',
        },
    },
    neon: {
        name: '霓虹风格',
        container: {
            background: 'rgba(0,0,0,0.2)',
            border: '2px solid #00ffff',
            borderRadius: '8px',
            boxShadow: '0 0 10px #00ffff, 0 0 20px rgba(0,255,255,0.3)',
        },
        dragHandle: {
            background: '#00a0a0',
        },
        resizeHandle: {
            background: '#008080',
        },
    },
    glass: {
        name: '玻璃风格',
        container: {
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: '16px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)',
            backdropFilter: 'blur(10px)',
        },
        dragHandle: {
            background: 'rgba(255,255,255,0.15)',
        },
        resizeHandle: {
            background: 'rgba(255,255,255,0.1)',
        },
    },
};

const DEFAULT_SETTINGS = {
    enabled: true,
    showDefault: true,
    fallback_expression: 'joy',
    api: 99,
    llmPrompt: DEFAULT_LLM_PROMPT,
    promptType: 'raw',
    filterAvailable: false,
    translate: false,
    displayMode: 'default',
    spriteListDisplayMode: 'thumbnail',
    freeModeLocked: false,
    freeModeStyle: 'classic',
    randomSwitchBtnEnabled: true,
    characterPresets: {},
    version: '1.0.0',
};

let settings = { ...DEFAULT_SETTINGS };

let spriteCache = {};
let expressionPresetLibrary = [];
let expressionPresetsLoaded = false;
let currentCharacterKey = '';
let lastCharacter = undefined;
let lastServerResponseTime = 0;
let characterRoundRobinIndex = 0;
let lastApiExpressionValue = '';
let initialized = false;

const UPDATE_INTERVAL = 2000;
const STREAMING_UPDATE_INTERVAL = 10000;

function getSettings() {
    if (!extension_settings.emojiTest) {
        extension_settings.emojiTest = { ...DEFAULT_SETTINGS };
    }
    settings = extension_settings.emojiTest;

    if (!settings.characterPresets) {
        settings.characterPresets = {};
    }

    if (settings.llmPrompt === undefined) {
        settings.llmPrompt = DEFAULT_LLM_PROMPT;
    }

    if (settings.promptType === undefined) {
        settings.promptType = PROMPT_TYPE.raw;
    }

    if (settings.filterAvailable === undefined) {
        settings.filterAvailable = false;
    }

    if (settings.translate === undefined) {
        settings.translate = false;
    }

    if (settings.randomSwitchBtnEnabled === undefined) {
        settings.randomSwitchBtnEnabled = true;
    }

    // enabled 没有对应的 UI 开关，始终应为 true
    // 旧版本数据可能残留 enabled: false，强制修正
    if (!settings.enabled) {
        settings.enabled = true;
    }

    if (settings.displayMode === undefined) {
        settings.displayMode = 'default';
    }

    return settings;
}

let expressionsList = null;
let inApiCall = false;

function getLastCharacterMessage() {
    const context = getContext();
    const reversedChat = context.chat.slice().reverse();

    for (const mes of reversedChat) {
        if (mes.is_user || mes.is_system) {
            continue;
        }

        return { mes: mes.mes, name: mes.name, original_avatar: mes.original_avatar };
    }

    return { mes: '', name: null, original_avatar: null };
}

async function getExpressionsList({ filterAvailable = false } = {}) {
    const preset = getCurrentCharacterPreset();

    if (preset.useCustomExpressions && preset.customExpressions && preset.customExpressions.length > 0) {
        let expressions = [...preset.customExpressions];

        if (!filterAvailable || ![EXPRESSION_API.llm, EXPRESSION_API.webllm].includes(settings.api)) {
            return expressions;
        }

        const currentLastMessage = getLastCharacterMessage();
        const spriteFolderName = getSpriteFolderName(currentLastMessage, currentLastMessage?.name);

        return expressions.filter(label => {
            const expression = spriteCache[spriteFolderName]?.find(x => x.label === label);
            return (expression?.files.length ?? 0) > 0;
        });
    }

    if (!Array.isArray(expressionsList)) {
        expressionsList = await resolveExpressionsList();
    }

    const expressions = [...expressionsList];

    if (!filterAvailable || ![EXPRESSION_API.llm, EXPRESSION_API.webllm].includes(settings.api)) {
        return expressions;
    }

    const currentLastMessage = getLastCharacterMessage();
    const spriteFolderName = getSpriteFolderName(currentLastMessage, currentLastMessage?.name);

    return expressions.filter(label => {
        const expression = spriteCache[spriteFolderName]?.find(x => x.label === label);
        return (expression?.files.length ?? 0) > 0;
    });

    async function resolveExpressionsList() {
        try {
            if (settings.api == EXPRESSION_API.extras && modules.includes('classify')) {
                const url = new URL(getApiUrl());
                url.pathname = '/api/classify/labels';

                const apiResult = await doExtrasFetch(url, {
                    method: 'GET',
                    headers: { 'Bypass-Tunnel-Reminder': 'bypass' },
                });

                if (apiResult.ok) {
                    const data = await apiResult.json();
                    expressionsList = data.labels;
                    return expressionsList;
                }
            }

            if (settings.api == EXPRESSION_API.local) {
                const apiResult = await fetch('/api/extra/classify/labels', {
                    method: 'POST',
                    headers: getRequestHeaders({ omitContentType: true }),
                });

                if (apiResult.ok) {
                    const data = await apiResult.json();
                    expressionsList = data.labels;
                    return expressionsList;
                }
            }
        } catch (error) {
            console.log(error);
        }

        expressionsList = DEFAULT_EXPRESSIONS.slice();
        return expressionsList;
    }
}

async function getLlmPrompt(labels) {
    console.log('EmojiTest: getLlmPrompt called');

    const labelsString = labels.map(x => `"${x}"`).join(', ');
    const preset = getCurrentCharacterPreset();

    let prompt;
    if (preset.multiCharacterEnabled && preset.subCharacters.length > 0) {
        console.log('EmojiTest: Multi-character mode, using special prompt');
        const charactersString = preset.subCharacters.map(x => `"${x}"`).join(', ');
        console.log(`EmojiTest: Available characters: ${charactersString}`);

        // 用多角色的提示词
        prompt = substituteParamsExtended(String(DEFAULT_MULTI_CHARACTER_LLM_PROMPT), {
            labels: labelsString,
            characters: charactersString
        });
    } else {
        console.log('EmojiTest: Single-character mode, using default prompt');
        prompt = substituteParamsExtended(String(DEFAULT_LLM_PROMPT), { labels: labelsString });
    }

    console.log(`EmojiTest: Generated prompt: ${prompt}`);
    return prompt;
}

function parseLlmResponse(emotionResponse, labels) {
    console.log('EmojiTest: parseLlmResponse called with:', emotionResponse);
    const preset = getCurrentCharacterPreset();

    // 先检查是否是多角色模式且格式是 "emotion (character)"
    if (preset.multiCharacterEnabled) {
        const parsed = parseApiExpressionResponse(emotionResponse);
        if (parsed) {
            console.log('EmojiTest: Multi-character mode - parsed expression:', parsed);
            // 检查表情是否有效
            if (labels.includes(parsed.expression)) {
                console.log('EmojiTest: Multi-character mode - valid expression and character, returning full string');
                return emotionResponse;
            }
        }
    }

    try {
        const parsedEmotion = JSON.parse(emotionResponse);
        const response = parsedEmotion?.emotion?.trim()?.toLowerCase();

        if (!response || !labels.includes(response)) {
            throw new Error('Emotion not in labels');
        }

        console.log('EmojiTest: parseLlmResponse parsed from JSON:', response);
        return response;
    } catch {
        emotionResponse = removeReasoningFromString(emotionResponse);
        console.log('EmojiTest: parseLlmResponse after removing reasoning:', emotionResponse);

        const fuse = new Fuse(labels, { includeScore: true });
        const result = fuse.search(emotionResponse);
        if (result.length > 0) {
            console.log('EmojiTest: parseLlmResponse found with Fuse:', result[0].item);
            return result[0].item;
        }
        const lowerCaseResponse = String(emotionResponse || '').toLowerCase();
        for (const label of labels) {
            if (lowerCaseResponse.includes(label.toLowerCase())) {
                console.log('EmojiTest: parseLlmResponse found by inclusion:', label);
                return label;
            }
        }
    }

    throw new Error('Could not parse emotion response ' + emotionResponse);
}

async function getExpressionLabel(text, expressionsApi = settings.api, { filterAvailable = null } = {}) {
    if ((!modules.includes('classify') && expressionsApi == EXPRESSION_API.extras) || !text) {
        return settings.fallback_expression;
    }

    if (settings.translate && typeof globalThis.translate === 'function') {
        text = await globalThis.translate(text, 'en');
    }

    text = text.replace(/[*"]/g, '');

    filterAvailable ??= settings.filterAvailable;
    if (filterAvailable && ![EXPRESSION_API.llm, EXPRESSION_API.webllm].includes(expressionsApi)) {
        console.debug('Filter available is only supported for LLM and WebLLM expressions');
    }

    try {
        switch (expressionsApi) {
            case EXPRESSION_API.local: {
                const localResult = await fetch('/api/extra/classify', {
                    method: 'POST',
                    headers: getRequestHeaders(),
                    body: JSON.stringify({ text: text }),
                });

                if (localResult.ok) {
                    const data = await localResult.json();
                    return data.classification[0].label;
                }
            } break;
            case EXPRESSION_API.llm: {
                try {
                    await waitUntilCondition(() => online_status !== 'no_connection', 3000, 250);
                } catch (error) {
                    console.warn('No LLM connection. Using fallback expression', error);
                    return settings.fallback_expression;
                }

                const expressionsList = await getExpressionsList({ filterAvailable: filterAvailable });
                const prompt = substituteParamsExtended(null, { labels: expressionsList }) || await getLlmPrompt(expressionsList);

                let emotionResponse;
                try {
                    inApiCall = true;
                    switch (settings.promptType) {
                        case PROMPT_TYPE.raw:
                            emotionResponse = await generateRaw({ prompt: text, systemPrompt: prompt });
                            break;
                        case PROMPT_TYPE.full:
                            emotionResponse = await generateQuietPrompt({ quietPrompt: prompt });
                            break;
                    }
                } finally {
                    inApiCall = false;
                }
                return parseLlmResponse(emotionResponse, expressionsList);
            }
            case EXPRESSION_API.extras: {
                const url = new URL(getApiUrl());
                url.pathname = '/api/classify';

                const extrasResult = await doExtrasFetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Bypass-Tunnel-Reminder': 'bypass',
                    },
                    body: JSON.stringify({ text: text }),
                });

                if (extrasResult.ok) {
                    const data = await extrasResult.json();
                    return data.classification[0].label;
                }
            } break;
            case EXPRESSION_API.none: {
                return '';
            }
            default: {
                return '';
            }
        }
    } catch (error) {
        console.error('Could not classify expression:', error);
        return settings.fallback_expression;
    }
}

function getSpriteFolderName(characterMessage = null, characterName = null) {
    const context = getContext();
    let spriteFolderName = '';

    if (context.groupId) {
        spriteFolderName = context.characters[0]?.name || '';
    } else if (context.characterId !== undefined) {
        spriteFolderName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
    }

    const preset = getCurrentCharacterPreset();
    if (preset.multiCharacterEnabled && preset.selectedSubCharacter) {
        spriteFolderName = `${spriteFolderName}/${preset.selectedSubCharacter}`;
    }

    console.log(`EmojiTest: getSpriteFolderName returns: ${spriteFolderName}`);
    return spriteFolderName;
}

function getCharacterKey() {
    const context = getContext();
    if (context.groupId) {
        return `group_${context.groupId}`;
    } else if (context.characterId !== undefined) {
        return `character_${context.characterId}`;
    }
    return '';
}

let lastMessage = null;

async function classifyAndSetExpression() {
    if (settings.api === EXPRESSION_API.none) {
        return;
    }

    if (inApiCall) {
        console.debug('EmojiTest: Classification API is busy');
        return;
    }

    const context = getContext();
    if (!context.characterId && !context.groupId) {
        return;
    }

    const currentLastMessage = getLastCharacterMessage();
    if (!currentLastMessage.mes) {
        return;
    }

    // 检查消息是否改变
    const lastMessageChanged = !((lastCharacter === context.characterId || lastCharacter === context.groupId) && lastMessage === currentLastMessage.mes);
    if (!lastMessageChanged) {
        return;
    }

    // 如果使用 LLM API，检查流式处理是否完成
    if (settings.api === EXPRESSION_API.llm && context.streamingProcessor && !context.streamingProcessor.isFinished) {
        return;
    }

    // 在流式生成期间节流分类请求
    if (!context.groupId && context.streamingProcessor && !context.streamingProcessor.isFinished) {
        const now = Date.now();
        const timeSinceLastServerResponse = now - lastServerResponseTime;

        if (timeSinceLastServerResponse < STREAMING_UPDATE_INTERVAL) {
            console.log('EmojiTest: Streaming in progress: throttling expression update. Next update at ' + new Date(lastServerResponseTime + STREAMING_UPDATE_INTERVAL));
            return;
        }
    }

    // API is busy
    if (inApiCall) {
        console.debug('EmojiTest: Classification API is busy');
        return;
    }

    try {
        inApiCall = true;

        const text = currentLastMessage.mes;
        console.log('EmojiTest: Classifying expression for message:', text);

        let expression = await getExpressionLabel(text);
        console.log('EmojiTest: API returned expression:', expression);

        const preset = getCurrentCharacterPreset();
        console.log('EmojiTest: Current preset:', preset);

        let spriteFolderName = getSpriteFolderName(currentLastMessage, currentLastMessage.name);
        console.log('EmojiTest: Initial spriteFolderName:', spriteFolderName);

        let selectedCharacter = null;
        let actualExpression = expression;

        if (preset.multiCharacterEnabled && preset.characterSelectMode === CHARACTER_SELECT_MODE.api) {
            console.log('EmojiTest: Multi-character API mode');
            const parsed = parseApiExpressionResponse(expression);
            console.log('EmojiTest: Parsed API response:', parsed);

            if (parsed) {
                if (expression === lastApiExpressionValue) {
                    console.log(`EmojiTest: API expression unchanged (${expression}), skipping character switch`);
                    return;
                }
                lastApiExpressionValue = expression;

                const characterOptions = [...preset.subCharacters];
                console.log('EmojiTest: Available characters in preset:', characterOptions);

                if (characterOptions.includes(parsed.character)) {
                    selectedCharacter = parsed.character;
                    actualExpression = parsed.expression;
                    preset.selectedSubCharacter = selectedCharacter;
                    saveCurrentCharacterPreset(preset);
                    console.log(`EmojiTest: API mode - expression: ${actualExpression}, character: ${selectedCharacter}`);
                    console.log('EmojiTest: preset.selectedSubCharacter updated to:', preset.selectedSubCharacter);
                } else {
                    console.log(`EmojiTest: API mode - character "${parsed.character}" not in subCharacters list, using current`);
                }
            } else {
                console.log(`EmojiTest: API mode - expression "${expression}" not in valid format (expression (character))`);
            }
        } else if (preset.multiCharacterEnabled) {
            const characterOptions = [...preset.subCharacters];
            if (characterOptions.length > 0) {
                selectedCharacter = selectCharacter(characterOptions, preset.characterSelectMode);
                preset.selectedSubCharacter = selectedCharacter;
                saveCurrentCharacterPreset(preset);

                console.log(`EmojiTest: AI classified emotion: ${expression}, character: ${selectedCharacter} (mode: ${preset.characterSelectMode})`);
            }
        } else {
            console.log(`EmojiTest: AI classified emotion: ${expression}`);
        }

        // 重新获取最终的 spriteFolderName（因为可能已经更新了 selectedSubCharacter）
        const finalSpriteFolderName = getSpriteFolderName(currentLastMessage, currentLastMessage.name);
        console.log('EmojiTest: Final spriteFolderName:', finalSpriteFolderName);

        // 强制加载sprites，确保缓存是最新的
        console.log(`EmojiTest: Loading sprites for folder: ${finalSpriteFolderName}`);
        await loadCharacterSprites(true);

        console.log('EmojiTest: Available cache keys after load:', Object.keys(spriteCache));

        console.log(`EmojiTest: Sending expression call: ${finalSpriteFolderName} - ${actualExpression}`);
        const displayExpression = await sendExpressionCall(finalSpriteFolderName, actualExpression, null, { force: true });

        settings.fallback_expression = displayExpression || actualExpression;

        updateExpressionDisplay(actualExpression, preset.multiCharacterEnabled ? preset.selectedSubCharacter : null);
        updateRandomSwitchLabel();

        console.log('EmojiTest: Expression image set successfully');

        lastCharacter = context.characterId || context.groupId;
        lastMessage = currentLastMessage.mes;
        lastServerResponseTime = Date.now();
    } catch (error) {
        console.error('EmojiTest: Error classifying expression:', error);
    } finally {
        inApiCall = false;
    }
}

async function classifyAndSetExpressionForced() {
    if (settings.api === EXPRESSION_API.none) {
        toastr.warning('请先在设置中选择一个分类器API！', '未启用分类器');
        return;
    }

    const context = getContext();
    if (!context.characterId && !context.groupId) {
        toastr.warning('请先打开一个聊天！', '未选择角色');
        return;
    }

    const currentLastMessage = getLastCharacterMessage();
    if (!currentLastMessage.mes) {
        toastr.warning('当前聊天没有消息！', '无消息');
        return;
    }

    if (inApiCall) {
        toastr.warning('AI正在处理中，请稍候...', '忙碌中');
        return;
    }

    try {
        inApiCall = true;

        const text = currentLastMessage.mes;
        let expression = await getExpressionLabel(text);

        const preset = getCurrentCharacterPreset();
        let spriteFolderName = getSpriteFolderName(currentLastMessage, currentLastMessage.name);

        let selectedCharacter = null;
        let actualExpression = expression;

        if (preset.multiCharacterEnabled && preset.characterSelectMode === CHARACTER_SELECT_MODE.api) {
            const parsed = parseApiExpressionResponse(expression);
            if (parsed) {
                const characterOptions = [...preset.subCharacters];
                if (characterOptions.includes(parsed.character)) {
                    selectedCharacter = parsed.character;
                    actualExpression = parsed.expression;
                    preset.selectedSubCharacter = selectedCharacter;
                    saveCurrentCharacterPreset(preset);
                    console.log(`EmojiTest: API mode - expression: ${actualExpression}, character: ${selectedCharacter}`);
                } else {
                    console.log(`EmojiTest: API mode - character "${parsed.character}" not in subCharacters list`);
                }
            } else {
                console.log(`EmojiTest: API mode - expression "${expression}" not in valid format (expression (character))`);
            }
        } else if (preset.multiCharacterEnabled) {
            const characterOptions = [...preset.subCharacters];
            if (characterOptions.length > 0) {
                selectedCharacter = selectCharacter(characterOptions, preset.characterSelectMode);
                preset.selectedSubCharacter = selectedCharacter;
                saveCurrentCharacterPreset(preset);

                console.log(`EmojiTest: AI classified emotion: ${expression}, character: ${selectedCharacter} (mode: ${preset.characterSelectMode})`);
            }
        } else {
            console.log(`EmojiTest: AI classified emotion: ${expression}`);
        }

        // 重新获取最终的 spriteFolderName（因为可能已经更新了 selectedSubCharacter）
        const finalSpriteFolderName = getSpriteFolderName(currentLastMessage, currentLastMessage.name);
        console.log('EmojiTest: Final spriteFolderName:', finalSpriteFolderName);

        // 强制加载sprites，确保缓存是最新的
        console.log(`EmojiTest: Loading sprites for folder: ${finalSpriteFolderName}`);
        await loadCharacterSprites(true);

        console.log('EmojiTest: Available cache keys after load:', Object.keys(spriteCache));

        console.log(`EmojiTest: Sending expression call: ${finalSpriteFolderName} - ${actualExpression}`);
        const displayExpression = await sendExpressionCall(finalSpriteFolderName, actualExpression, null, { force: true });

        settings.fallback_expression = displayExpression || actualExpression;

        updateExpressionDisplay(actualExpression, preset.multiCharacterEnabled ? preset.selectedSubCharacter : null);
        updateRandomSwitchLabel();

        console.log('EmojiTest: Expression image set successfully');

        lastCharacter = context.characterId || context.groupId;
        lastMessage = currentLastMessage.mes;
        lastServerResponseTime = Date.now();
    } catch (error) {
        console.error('EmojiTest: Error classifying expression:', error);
        throw error;
    } finally {
        inApiCall = false;
    }
}

function updateExpressionDisplay(expression, character = null) {
    const translatedExpression = translateExpression(expression);
    const displayText = character ? `${translatedExpression} (${character})` : translatedExpression;
    console.log(`EmojiTest: Displaying expression: ${displayText}`);

    if ($('#emoji_test_current_expression').length) {
        $('#emoji_test_current_expression').text(displayText);
    }
}

function parseApiExpressionResponse(expressionValue) {
    console.log('EmojiTest: parseApiExpressionResponse called with:', expressionValue);
    const match = expressionValue.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (match) {
        const result = {
            expression: match[1].trim(),
            character: match[2].trim(),
        };
        console.log('EmojiTest: parseApiExpressionResponse parsed result:', result);
        return result;
    }
    console.log('EmojiTest: parseApiExpressionResponse - no match');
    return null;
}

function selectCharacter(characterOptions, mode, expressionValue = null) {
    let selectedCharacter;

    switch (mode) {
        case CHARACTER_SELECT_MODE.api:
            if (expressionValue) {
                const parsed = parseApiExpressionResponse(expressionValue);
                if (parsed && characterOptions.includes(parsed.character)) {
                    selectedCharacter = parsed.character;
                }
            }
            break;

        case CHARACTER_SELECT_MODE.random:
            selectedCharacter = characterOptions[Math.floor(Math.random() * characterOptions.length)];
            break;

        case CHARACTER_SELECT_MODE.roundrobin:
            selectedCharacter = characterOptions[characterRoundRobinIndex % characterOptions.length];
            characterRoundRobinIndex++;
            break;

        case CHARACTER_SELECT_MODE.first:
        default:
            selectedCharacter = characterOptions[0];
            break;
    }

    return selectedCharacter;
}

function getCurrentCharacterPreset() {
    const key = getCharacterKey();
    if (!key) return { ...DEFAULT_CHARACTER_PRESET };

    if (!settings.characterPresets[key]) {
        settings.characterPresets[key] = { ...DEFAULT_CHARACTER_PRESET };
        saveSettingsDebounced();
    }

    const preset = settings.characterPresets[key];

    if (!preset.subCharacters) {
        preset.subCharacters = [];
    }
    if (preset.selectedSubCharacter === undefined) {
        preset.selectedSubCharacter = '';
    }
    if (preset.multiCharacterEnabled === undefined) {
        preset.multiCharacterEnabled = false;
    }
    if (!preset.characterSelectMode) {
        preset.characterSelectMode = 'api';
    }
    if (!preset.randomSwitchBtnPosition) {
        preset.randomSwitchBtnPosition = { x: 200, y: 200 };
    }
    if (!preset.subCharacterVideos) {
        preset.subCharacterVideos = {};
    }
    if (preset.useCustomExpressions === undefined) {
        preset.useCustomExpressions = false;
    }
    if (!preset.customExpressions) {
        preset.customExpressions = [];
    }
    if (!preset.customTranslations) {
        preset.customTranslations = {};
    }
    if (preset.expressionPresetName === undefined) {
        preset.expressionPresetName = '';
    }

    return preset;
}

function getDefaultCharacterPreset() {
    return JSON.parse(JSON.stringify(DEFAULT_CHARACTER_PRESET));
}

async function loadExpressionPresetLibrary() {
    try {
        const response = await fetch('/api/emoji-test/expression-presets', {
            method: 'GET',
            headers: getRequestHeaders(),
        });
        if (response.ok) {
            const data = await response.json();
            expressionPresetLibrary = data.presets || [];
            expressionPresetsLoaded = true;
            console.log('EmojiTest: Expression preset library loaded:', expressionPresetLibrary.length, 'presets');
        }
    } catch (error) {
        console.error('EmojiTest: Error loading expression preset library:', error);
    }
    return expressionPresetLibrary;
}

async function saveExpressionPresetToLibrary(name, expressions, translations) {
    try {
        const response = await fetch('/api/emoji-test/expression-presets', {
            method: 'POST',
            headers: { ...getRequestHeaders(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, expressions, translations }),
        });
        if (response.ok) {
            await loadExpressionPresetLibrary();
            return { success: true };
        } else {
            let errMsg = `保存失败 (${response.status})`;
            const errText = await response.text();
            if (errText) {
                try {
                    const errData = JSON.parse(errText);
                    if (errData && (errData.message || errData.error)) {
                        errMsg = errData.message || errData.error;
                    } else {
                        errMsg = errText;
                    }
                } catch (_) {
                    errMsg = errText;
                }
            }
            console.error('EmojiTest: Save preset failed:', errMsg);
            return { success: false, error: errMsg };
        }
    } catch (error) {
        console.error('EmojiTest: Error saving expression preset:', error);
        return { success: false, error: error.message || '网络请求失败' };
    }
}

async function deleteExpressionPresetFromLibrary(name) {
    try {
        const response = await fetch(`/api/emoji-test/expression-presets?name=${encodeURIComponent(name)}`, {
            method: 'DELETE',
            headers: getRequestHeaders(),
        });
        if (response.ok) {
            await loadExpressionPresetLibrary();
            return true;
        }
    } catch (error) {
        console.error('EmojiTest: Error deleting expression preset:', error);
    }
    return false;
}

function applyExpressionPresetToCharacter(presetName) {
    console.log('EmojiTest: applying preset to character:', presetName);
    const preset = getCurrentCharacterPreset();
    const found = expressionPresetLibrary.find(p => p.name === presetName);
    if (found) {
        preset.useCustomExpressions = true;
        preset.customExpressions = [...found.expressions];
        preset.customTranslations = { ...found.translations };
        preset.expressionPresetName = found.name;
        saveCurrentCharacterPreset(preset);
        console.log('EmojiTest: preset applied, expressions:', found.expressions.length);
        return true;
    }
    console.warn('EmojiTest: preset not found in library:', presetName);
    return false;
}

function showInputModal(title, placeholder, defaultValue = '') {
    return new Promise((resolve) => {
        const modalId = 'emoji_test_input_modal';
        $(`#${modalId}`).remove();

        const modalHtml = `
            <div id="${modalId}" style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.85); z-index: 99999; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(4px);">
                <div style="background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%); border-radius: 16px; padding: 24px; min-width: 360px; max-width: 500px; box-shadow: 0 25px 80px rgba(0,0,0,0.6);">
                    <h3 style="color: white; margin: 0 0 16px 0; font-size: 16px; font-weight: 600;">${title}</h3>
                    <input id="${modalId}_input" type="text" placeholder="${placeholder}" value="${defaultValue}" style="width: 100%; padding: 10px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05); color: #fff; font-size: 14px; box-sizing: border-box; outline: none;">
                    <div style="display: flex; gap: 8px; margin-top: 16px; justify-content: flex-end;">
                        <button id="${modalId}_cancel" style="padding: 8px 18px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05); color: rgba(255,255,255,0.8); font-size: 13px; cursor: pointer;">取消</button>
                        <button id="${modalId}_ok" style="padding: 8px 18px; border-radius: 8px; border: none; background: linear-gradient(135deg, #667eea, #764ba2); color: white; font-size: 13px; font-weight: 600; cursor: pointer;">确定</button>
                    </div>
                </div>
            </div>
        `;

        $('body').append(modalHtml);
        const $modal = $(`#${modalId}`);
        const $input = $(`#${modalId}_input`);
        $input.focus().select();

        const cleanup = () => {
            $modal.remove();
            $(document).off('keydown.emoji_test_input_modal');
        };

        $(`#${modalId}_ok`).on('click', () => {
            const val = $input.val().trim();
            cleanup();
            resolve(val || null);
        });

        $(`#${modalId}_cancel`).on('click', () => {
            cleanup();
            resolve(null);
        });

        $modal.on('click', (e) => {
            if (e.target === e.currentTarget) {
                cleanup();
                resolve(null);
            }
        });

        $(document).on('keydown.emoji_test_input_modal', (e) => {
            if (e.key === 'Enter') {
                const val = $input.val().trim();
                cleanup();
                resolve(val || null);
            } else if (e.key === 'Escape') {
                cleanup();
                resolve(null);
            }
        });
    });
}

function refreshExpressionUI() {
    try {
        loadCharacterSprites(true);
    } catch (e) {
        console.error('EmojiTest: refreshExpressionUI loadCharacterSprites error:', e);
    }
    try {
        populateFallbackExpressionPicker();
    } catch (e) {
        console.error('EmojiTest: refreshExpressionUI populateFallbackExpressionPicker error:', e);
    }
}

function clearCustomExpressions() {
    const preset = getCurrentCharacterPreset();
    preset.useCustomExpressions = false;
    preset.customExpressions = [];
    preset.customTranslations = {};
    preset.expressionPresetName = '';
    saveCurrentCharacterPreset(preset);
}

function getActiveVideoConfig() {
    const preset = getCurrentCharacterPreset();
    const subChar = preset.selectedSubCharacter;

    console.log('EmojiTest: getActiveVideoConfig - subChar:', subChar);
    console.log('EmojiTest: getActiveVideoConfig - subCharacterVideos keys:', preset.subCharacterVideos ? Object.keys(preset.subCharacterVideos) : 'none');

    if (subChar && preset.subCharacterVideos && preset.subCharacterVideos[subChar]) {
        let config = preset.subCharacterVideos[subChar];
        console.log('EmojiTest: getActiveVideoConfig - config:', JSON.stringify(config));

        // 迁移旧格式: 将单个 filePath 转换为 filePaths 数组
        if (config.filePath !== undefined && config.filePath !== '' &&
            (!config.filePaths || config.filePaths.length === 0)) {
            console.log('EmojiTest: 迁移旧格式 filePath -> filePaths');
            config = { ...config, filePaths: [config.filePath] };
            delete config.filePath;
            preset.subCharacterVideos[subChar] = config;
            console.log('EmojiTest: 迁移完成，新 config:', JSON.stringify(config));
            saveCurrentCharacterPreset(preset);
        }

        const filePaths = config.filePaths || [];

        if (filePaths.length === 0) {
            return {
                enabled: false,
                filePath: '',
                position: config.position || { x: 100, y: 300 },
                size: config.size || { width: 320, height: 180 },
                locked: config.locked || false,
                autoPlay: config.autoPlay || false,
                loop: config.loop !== undefined ? config.loop : true,
                muted: config.muted !== undefined ? config.muted : true,
                filePaths: [],
            };
        }

        const randomIndex = Math.floor(Math.random() * filePaths.length);
        return {
            enabled: config.enabled !== undefined ? config.enabled : true,
            filePath: filePaths[randomIndex],
            position: config.position || { x: 100, y: 300 },
            size: config.size || { width: 320, height: 180 },
            locked: config.locked || false,
            autoPlay: config.autoPlay || false,
            loop: config.loop !== undefined ? config.loop : true,
            muted: config.muted !== undefined ? config.muted : true,
            filePaths: filePaths,
            currentIndex: randomIndex,
        };
    }

    return {
        enabled: false,
        filePath: '',
        position: { x: 100, y: 300 },
        size: { width: 320, height: 180 },
        locked: false,
        autoPlay: false,
        loop: true,
        muted: true,
        filePaths: [],
    };
}

function saveActiveVideoConfig(config) {
    const preset = getCurrentCharacterPreset();
    const subChar = preset.selectedSubCharacter;

    if (!subChar) {
        console.warn('EmojiTest: saveActiveVideoConfig - 未选择子角色');
        return;
    }

    const existingConfig = preset.subCharacterVideos[subChar] || {};

    const newConfig = {
        enabled: config.enabled !== undefined ? config.enabled : (existingConfig.enabled ?? false),
        filePaths: config.filePaths !== undefined ? config.filePaths : (existingConfig.filePaths || []),
        position: config.position || existingConfig.position || { x: 100, y: 300 },
        size: config.size || existingConfig.size || { width: 320, height: 180 },
        locked: config.locked !== undefined ? config.locked : (existingConfig.locked ?? false),
        autoPlay: config.autoPlay !== undefined ? config.autoPlay : (existingConfig.autoPlay ?? false),
        loop: config.loop !== undefined ? config.loop : (existingConfig.loop ?? true),
        muted: config.muted !== undefined ? config.muted : (existingConfig.muted ?? true),
    };

    console.log('EmojiTest: saveActiveVideoConfig - 保存的配置:', {
        filePathsCount: newConfig.filePaths.length,
        filePaths: newConfig.filePaths,
    });

    preset.subCharacterVideos[subChar] = newConfig;

    saveCurrentCharacterPreset(preset);
}

function addVideoToSubCharacter(fileUrl) {
    const preset = getCurrentCharacterPreset();
    const subChar = preset.selectedSubCharacter;

    if (!subChar) {
        toastr.warning('请先选择子角色', '提示');
        return false;
    }

    const existingConfig = preset.subCharacterVideos[subChar] || {};
    const filePaths = existingConfig.filePaths || [];

    if (filePaths.includes(fileUrl)) {
        showVideoError('该视频已存在');
        return false;
    }

    filePaths.push(fileUrl);

    saveActiveVideoConfig({
        enabled: true,
        filePaths: filePaths,
        position: existingConfig.position || { x: 100, y: 300 },
        size: existingConfig.size || { width: 320, height: 180 },
        locked: existingConfig.locked || false,
        autoPlay: existingConfig.autoPlay || false,
        loop: existingConfig.loop !== undefined ? existingConfig.loop : true,
        muted: existingConfig.muted !== undefined ? existingConfig.muted : true,
    });

    return true;
}

function removeVideoFromSubCharacter(fileUrl) {
    const preset = getCurrentCharacterPreset();
    const subChar = preset.selectedSubCharacter;

    if (!subChar) return;

    const existingConfig = preset.subCharacterVideos[subChar] || {};
    const filePaths = (existingConfig.filePaths || []).filter(p => p !== fileUrl);

    saveActiveVideoConfig({
        enabled: filePaths.length > 0,
        filePaths: filePaths,
        position: existingConfig.position || { x: 100, y: 300 },
        size: existingConfig.size || { width: 320, height: 180 },
        locked: existingConfig.locked || false,
        autoPlay: existingConfig.autoPlay || false,
        loop: existingConfig.loop !== undefined ? existingConfig.loop : true,
        muted: existingConfig.muted !== undefined ? existingConfig.muted : true,
    });

    return filePaths.length;
}

let savePresetInProgress = false;
let savePresetQueued = false;

async function saveCurrentCharacterPreset(preset) {
    const key = getCharacterKey();
    if (!key) return;

    console.log('EmojiTest: saveCurrentCharacterPreset - key:', key);
    console.log('EmojiTest: saveCurrentCharacterPreset - subCharacterVideos:',
        preset.subCharacterVideos ? Object.keys(preset.subCharacterVideos).map(k => ({
            key: k,
            filePaths: preset.subCharacterVideos[k].filePaths?.length || 0,
            paths: preset.subCharacterVideos[k].filePaths
        })) : 'none');

    settings.characterPresets[key] = JSON.parse(JSON.stringify(preset));
    saveSettingsDebounced();

    if (savePresetInProgress) {
        savePresetQueued = true;
        console.log('EmojiTest: saveCurrentCharacterPreset - 保存进行中，已排队');
        return;
    }

    savePresetInProgress = true;
    try {
        await savePresetToFile(preset);
        console.log('EmojiTest: saveCurrentCharacterPreset - 保存完成');
    } finally {
        savePresetInProgress = false;
        if (savePresetQueued) {
            savePresetQueued = false;
            console.log('EmojiTest: saveCurrentCharacterPreset - 执行排队的保存');
            await saveCurrentCharacterPreset(preset);
        }
    }
}



async function savePresetToFile(preset) {
    const context = getContext();
    let characterName = '';

    if (context.groupId) {
        console.log('EmojiTest: Group chat, skipping preset save');
        return;
    } else if (context.characterId !== undefined) {
        characterName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
    }

    if (!characterName) {
        console.log('EmojiTest: No character name found, skipping preset save');
        return;
    }

    console.log('EmojiTest: Saving preset for character:', characterName);

    try {
        const response = await fetch(`/api/emoji-test/preset?name=${encodeURIComponent(characterName)}`, {
            method: 'POST',
            headers: getRequestHeaders(),
            body: JSON.stringify({ preset: preset }),
        });

        if (!response.ok) {
            console.warn('EmojiTest: Failed to save preset to file, status:', response.status);
        } else {
            console.log('EmojiTest: Preset saved to file successfully');
        }
    } catch (error) {
        console.error('EmojiTest: Error saving preset to file:', error);
    }
}

async function loadPresetFromFile() {
    const context = getContext();
    let characterName = '';

    if (context.groupId) {
        console.log('EmojiTest: Group chat, skipping preset load');
        return null;
    } else if (context.characterId !== undefined) {
        characterName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
    }

    if (!characterName) {
        console.log('EmojiTest: No character name found');
        return null;
    }

    console.log('EmojiTest: Loading preset for character:', characterName);

    try {
        const response = await fetch(`/api/emoji-test/preset?name=${encodeURIComponent(characterName)}`);

        if (response.ok) {
            const data = await response.json();
            if (data.success && data.preset) {
                console.log('EmojiTest: Loaded preset from file:', data.preset);

                // 检查数据格式
                if (data.preset.preset) {
                    // 如果是导出格式，提取 preset
                    console.log('EmojiTest: Found export format, extracting preset');
                    return data.preset.preset;
                }

                // 否则直接返回数据
                return data.preset;
            }
        } else {
            console.log('EmojiTest: Preset file not found, status:', response.status);
        }
    } catch (error) {
        console.error('EmojiTest: Error loading preset from file:', error);
    }

    return null;
}

function exportCurrentCharacterPreset() {
    const preset = getCurrentCharacterPreset();
    const key = getCharacterKey();

    if (!key) {
        toastr.warning('无法获取当前角色信息', '导出失败');
        return;
    }

    const exportData = {
        key: key,
        preset: preset,
        exportTime: new Date().toISOString(),
        version: '1.0.0',
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emoji-test-preset-${key}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toastr.success('预设文件导出成功', '导出完成');
    console.log('EmojiTest: Preset exported:', exportData);
}

async function importCurrentCharacterPreset() {
    console.log('EmojiTest: Starting preset import');

    const key = getCharacterKey();
    if (!key) {
        toastr.warning('无法获取当前角色信息', '导入失败');
        return;
    }

    // 先让用户知道正在查找
    const toastId = toastr.info('正在查找预设文件...', '请稍候', { timeOut: 0, extendedTimeOut: 0 });

    // 从文件加载预设
    const filePreset = await loadPresetFromFile();

    toastr.remove(toastId);

    if (!filePreset) {
        toastr.warning('未找到预设文件！\n请先点击"导出预设"保存一次，\n或检查角色卡文件夹中是否有 emoji-test-preset.json', '导入失败');
        console.log('EmojiTest: No preset file found');
        return;
    }

    try {
        // 验证预设数据
        if (typeof filePreset !== 'object' || filePreset === null) {
            throw new Error('预设数据格式无效');
        }

        console.log('EmojiTest: Raw preset loaded:', filePreset);

        // 合并默认值，确保所有必需字段都存在
        const mergedPreset = {
            ...DEFAULT_CHARACTER_PRESET,
            ...filePreset,
        };

        // 保存到本地存储
        settings.characterPresets[key] = JSON.parse(JSON.stringify(mergedPreset));
        saveSettingsDebounced();

        // 更新UI
        await loadCharacterPreset();

        toastr.success('预设导入成功！', '导入完成');
        console.log('EmojiTest: Preset imported successfully:', mergedPreset);
    } catch (error) {
        console.error('EmojiTest: Error importing preset:', error);
        toastr.error(`导入预设失败：${error.message}`, '错误');
    }
}

function openCharacterFolder() {
    const context = getContext();
    let characterName = '';

    if (context.groupId) {
        characterName = context.characters[0]?.name || '';
    } else if (context.characterId !== undefined) {
        characterName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
    }

    if (!characterName) {
        toastr.warning('无法获取角色信息', '打开失败');
        return;
    }

    fetch(`/api/emoji-test/open-folder?name=${encodeURIComponent(characterName)}`, {
        method: 'POST',
        headers: getRequestHeaders(),
    })
    .then(response => {
        if (response.ok) {
            return response.json();
        } else if (response.status === 404) {
            throw new Error('API 未实现');
        }
        throw new Error('请求失败');
    })
    .then(data => {
        toastr.success('文件夹已打开', '操作成功');
        console.log('EmojiTest: Folder opened:', data.path);
    })
    .catch(error => {
        console.error('EmojiTest: Error opening folder:', error);
        if (error.message === 'API 未实现') {
            toastr.info(`角色卡文件夹路径：data/default-user/characters/${characterName}`, 'API 未实现');
        } else {
            toastr.error('打开文件夹失败，请手动打开角色卡文件夹', '操作失败');
        }
    });
}

function withoutExtension(fileName) {
    return fileName.replace(/\.[^/.]+$/, '');
}

function validateExpressionSpriteName(expression, spriteName) {
    const filenameValidationRegex = new RegExp(`^${expression}(?:[-\\.].*?)?$`);
    const validFileName = filenameValidationRegex.test(spriteName);
    return validFileName;
}

function generateUniqueSpriteName(expression, existingFiles) {
    let index = existingFiles.length;
    let newSpriteName;
    do {
        newSpriteName = `${expression}-${index++}`;
    } while (existingFiles.some(file => withoutExtension(file.fileName) === newSpriteName));
    return newSpriteName;
}

function getExpressionImageData(sprite) {
    console.log('EmojiTest: getExpressionImageData 处理 sprite', sprite);

    // 正确处理带查询参数的 URL
    const fileName = sprite.path.split('/').pop().split('?')[0];
    const fileNameWithoutExtension = fileName.replace(/\.[^/.]+$/, '');
    const title = fileNameWithoutExtension.split(/[-.]/)[0];

    console.log('EmojiTest: getExpressionImageData 处理结果', {
        fileName,
        fileNameWithoutExtension,
        title
    });

    return {
        expression: sprite.label,
        fileName: fileName,
        title: title,
        imageSrc: sprite.path,
        type: title === sprite.label ? 'success' : 'additional',
    };
}

async function getSpritesList(name) {
    console.log('EmojiTest: getSpritesList 开始执行，name =', name);

    try {
        const url = `/api/sprites/get?name=${encodeURIComponent(name)}`;
        console.log('EmojiTest: getSpritesList - 请求 URL =', url);

        const result = await fetch(url);
        console.log('EmojiTest: getSpritesList - 响应状态 =', result.status);

        let sprites = result.ok ? (await result.json()) : [];
        console.log('EmojiTest: getSpritesList - 原始数据数量 =', sprites.length);

        const grouped = sprites.reduce((acc, sprite) => {
            if (sprite.label === '.' || sprite.label === '.placeholder' || sprite.label === '.emoji-test-preset') {
                return acc;
            }
            const fileName = sprite.path?.split('/').pop().split('?')[0] || '';
            if (fileName.includes('.placeholder') || fileName.includes('emoji-test-preset')) {
                return acc;
            }
            const imageData = getExpressionImageData(sprite);
            let existingExpression = acc.find(exp => exp.label === sprite.label);
            if (existingExpression) {
                existingExpression.files.push(imageData);
            } else {
                acc.push({ label: sprite.label, files: [imageData] });
            }

            return acc;
        }, []);
        console.log('EmojiTest: getSpritesList - 分组后表情数量 =', grouped.length);

        for (const expression of grouped) {
            expression.files.sort((a, b) => {
                if (a.title === expression.label) return -1;
                if (b.title === expression.label) return 1;
                return a.title.localeCompare(b.title);
            });

            for (let i = 1; i < expression.files.length; i++) {
                expression.files[i].type = 'additional';
            }
        }

        return grouped;
    } catch (err) {
        console.error('EmojiTest: getSpritesList - 发生错误', err);
        return [];
    }
}

function renderExpressionListItem(expression, images) {
    let html = '';
    const translatedExpression = translateExpression(expression);
    images.forEach((image, index) => {
        const typeClass = image.type === 'additional' ? 'additional' : 'success';

        html += `
            <div class="expression_list_item interactable" data-expression="${expression}" data-expression-type="${typeClass}" data-filename="${image.fileName}">
                <div class="expression_list_buttons">
                    <div class="menu_button expression_list_upload" title="Upload image">
                        <i class="fa-solid fa-upload"></i>
                    </div>
                    <div class="menu_button expression_list_delete" title="Delete image">
                        <i class="fa-solid fa-trash"></i>
                    </div>
                </div>
                <div class="expression_list_title">
                    <span>${translatedExpression}</span>
                </div>
                <div class="expression_list_image_container" title="${image.title}">
                    <img class="expression_list_image" src="${image.imageSrc}" alt="${image.title}" data-expression="${expression}" />
                </div>
            </div>
        `;
    });

    if (!images.length) {
        html += `
            <div class="expression_list_item interactable" data-expression="${expression}" data-expression-type="failure">
                <div class="expression_list_buttons">
                    <div class="menu_button expression_list_upload" title="Upload image">
                        <i class="fa-solid fa-upload"></i>
                    </div>
                </div>
                <div class="expression_list_title">
                    <span>${translatedExpression}</span>
                </div>
                <div class="expression_list_image_container">
                    <div style="color: red; padding: 20px;">No image</div>
                </div>
            </div>
        `;
    }

    return html;
}

async function loadCharacterSprites(force = false) {
    console.log('EmojiTest: loadCharacterSprites 开始执行，force =', force);
    const context = getContext();
    let characterName = '';

    if (context.groupId) {
        characterName = context.characters[0]?.name || '';
    } else if (context.characterId !== undefined) {
        characterName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
    }
    console.log('EmojiTest: loadCharacterSprites - 识别到的 characterName =', characterName);

    if (!characterName) {
        console.log('EmojiTest: loadCharacterSprites - characterName 为空，清空列表');
        $('#emoji_test_image_list').empty();
        return;
    }

    let spriteFolderName = characterName;
    const preset = getCurrentCharacterPreset();

    if (preset.multiCharacterEnabled && preset.selectedSubCharacter) {
        spriteFolderName = `${characterName}/${preset.selectedSubCharacter}`;
    }
    console.log('EmojiTest: loadCharacterSprites - 使用的 spriteFolderName =', spriteFolderName);

    if (force || !spriteCache[spriteFolderName]) {
        console.log('EmojiTest: loadCharacterSprites - 需要加载新数据');
        spriteCache[spriteFolderName] = await getSpritesList(spriteFolderName);
        console.log('EmojiTest: loadCharacterSprites - 存储到缓存后的 keys:', Object.keys(spriteCache));
    } else {
        console.log('EmojiTest: loadCharacterSprites - 使用缓存数据');
    }

    const sprites = spriteCache[spriteFolderName];
    console.log('EmojiTest: loadCharacterSprites - 加载到的 sprites 数量 =', sprites.length);

    const imageList = $('#emoji_test_image_list');
    imageList.empty();
    imageList.data('name', spriteFolderName);

    const usedLabels = new Set(sprites.map(x => x.label));
    const allExpressions = preset.useCustomExpressions && preset.customExpressions.length > 0
        ? [...preset.customExpressions]
        : [...DEFAULT_EXPRESSIONS];
    const sortedExpressions = [...new Set([...usedLabels, ...allExpressions])].sort((a, b) => a.localeCompare(b));

    let hasContent = false;
    let renderedCount = 0;
    for (const expression of sortedExpressions) {
        const expressionData = sprites.find(x => x.label === expression);

        const listItem = renderExpressionListItem(
            expression,
            expressionData?.files || []
        );

        imageList.append(listItem);
        hasContent = true;
        renderedCount++;
    }
    console.log('EmojiTest: loadCharacterSprites - 渲染了', renderedCount, '个表情项');

    if (!hasContent) {
        imageList.append(`<p style="text-align: center; color: var(--text-secondary);">No images found</p>`);
    }
    console.log('EmojiTest: loadCharacterSprites - 完成');
}

async function selectExpression(label, fileName = null) {
    console.log('EmojiTest: selecting expression', label, fileName);

    const context = getContext();
    let spriteFolderName = '';

    if (context.groupId) {
        spriteFolderName = context.characters[0]?.name || '';
    } else if (context.characterId !== undefined) {
        spriteFolderName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
    }

    const preset = getCurrentCharacterPreset();
    if (preset.multiCharacterEnabled && preset.selectedSubCharacter) {
        spriteFolderName = `${spriteFolderName}/${preset.selectedSubCharacter}`;
    }

    let displayLabel = label;
    if (spriteFolderName) {
        displayLabel = await sendExpressionCall(spriteFolderName, label, fileName, { force: true }) || label;
    }

    // 更新显示
    updateExpressionDisplay(displayLabel, preset.multiCharacterEnabled ? preset.selectedSubCharacter : null);
    updateRandomSwitchLabel();

    settings.fallback_expression = displayLabel;

    // 不再自动修改默认表情
    // preset.defaultExpression = displayLabel;
    // saveCurrentCharacterPreset(preset);

    eventSource.emit('EMOJI_TEST_EXPRESSION_SELECTED', {
        label: displayLabel,
        timestamp: Date.now(),
    });
}

function chooseSpriteForExpression(name, expression, fileName = null) {
    console.log(`EmojiTest: chooseSpriteForExpression - name: ${name}, expression: ${expression}`);

    if (!spriteCache[name]) {
        console.log(`EmojiTest: spriteCache[${name}] not found`);
        console.log(`EmojiTest: Available cache keys:`, Object.keys(spriteCache));
        return null;
    }

    console.log(`EmojiTest: spriteCache[${name}] has ${spriteCache[name].length} expressions`);
    spriteCache[name].forEach(e => console.log(`  - ${e.label} has ${e.files?.length || 0} files`));

    // 获取所有有图片的表情
    const availableExpressions = spriteCache[name].filter(e => e.files && e.files.length > 0);

    if (availableExpressions.length === 0) {
        console.log(`EmojiTest: No available expressions with images for ${name}`);
        return null;
    }

    let expressionData = spriteCache[name].find((e) => e.label === expression);
    let actualExpression = expression;

    // 如果目标表情不存在或无图片，尝试使用默认表情
    if (!expressionData || !expressionData.files || expressionData.files.length === 0) {
        console.log(`EmojiTest: Expression '${expression}' not found or has no files, trying fallback`);

        const preset = getCurrentCharacterPreset();
        if (preset.defaultExpression) {
            expressionData = spriteCache[name].find((e) => e.label === preset.defaultExpression);
            if (expressionData && expressionData.files && expressionData.files.length > 0) {
                console.log(`EmojiTest: Using default expression: ${preset.defaultExpression}`);
                actualExpression = preset.defaultExpression;
            } else {
                expressionData = null;
            }
        }

        // 如果默认表情也没有，随机选择一个有图片的
        if (!expressionData) {
            const randomIndex = Math.floor(Math.random() * availableExpressions.length);
            expressionData = availableExpressions[randomIndex];
            actualExpression = expressionData.label;
            console.log(`EmojiTest: Randomly selected expression: ${actualExpression}`);
        }
    }

    let selectedSprite = null;
    if (fileName) {
        selectedSprite = expressionData.files.find(f => f.fileName === fileName);
    }

    if (!selectedSprite) {
        // 如果有多个图片，随机选择一张
        if (expressionData.files.length > 1) {
            const randomIndex = Math.floor(Math.random() * expressionData.files.length);
            selectedSprite = expressionData.files[randomIndex];
            console.log(`EmojiTest: Randomly selected sprite: ${selectedSprite.fileName}`);
        } else {
            selectedSprite = expressionData.files[0];
        }
    }

    console.log(`EmojiTest: Using sprite: ${selectedSprite.fileName} at ${selectedSprite.imageSrc}`);

    // 返回图片、实际使用的表情标签、以及该表情的所有图片
    return {
        sprite: selectedSprite,
        expression: actualExpression,
        allSprites: expressionData.files
    };
}

async function setImage(src, expression = null, allSprites = null) {
    console.log(`EmojiTest: setImage called with src: ${src}, expression: ${expression}`);
    const image = $('#expression-image');
    if (image.length === 0) {
        console.log('EmojiTest: Expression image element not found, adding...');
        addExpressionImage();
    }

    console.log('EmojiTest: Setting image source...');
    $('#expression-image').fadeOut(100, () => {
        $('#expression-image').attr('src', src);
        $('#expression-image').fadeIn(100);
    });

    if (settings.displayMode === 'free') {
        $('#expression-holder').hide();
        $('#emoji-free-mode-wrapper').show();
        $('#emoji-free-mode-image').attr('src', src);

        // 更新表情切换列表
        if (allSprites && allSprites.length > 1) {
            updateFreeModeSpriteList(expression, allSprites);
        } else {
            $('#emoji-free-mode-sprite-list').hide();
        }

        updateFreeModePosition();
        updateFreeModeSize();
    } else {
        $('#expression-holder').show();
        $('#emoji-free-mode-wrapper').hide();
    }
}

function updateFreeModeSpriteList(expression, allSprites) {
    console.log(`EmojiTest: updateFreeModeSpriteList - expression: ${expression}, sprites count: ${allSprites.length}, display mode: ${settings.spriteListDisplayMode}`);

    const listContainer = $('#emoji-free-mode-sprite-list');
    listContainer.empty();

    if (!allSprites || allSprites.length <= 1) {
        listContainer.hide();
        return;
    }

    // 添加表情名称标题和随机按钮（仅在缩略图模式下显示）
    if (settings.spriteListDisplayMode === 'thumbnail') {
        const titleContainer = $(`
            <div style="width: 100%; display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <div style="color: #fff; font-size: 11px; font-weight: bold;">
                    ${expression} (${allSprites.length})
                </div>
                <div class="emoji-free-mode-random-btn" title="随机切换" style="color: #fff; cursor: pointer; font-size: 14px; padding: 2px 6px; background: rgba(255,255,255,0.2); border-radius: 4px;">
                    🎲
                </div>
            </div>
        `);

        titleContainer.find('.emoji-free-mode-random-btn').on('click', function() {
            const randomIndex = Math.floor(Math.random() * allSprites.length);
            const randomSprite = allSprites[randomIndex];
            console.log(`EmojiTest: Random switch to: ${randomSprite.imageSrc}`);
            $('#emoji-free-mode-image').attr('src', randomSprite.imageSrc);

            // 更新缩略图 active 状态
            $('.emoji-free-mode-sprite-item').removeClass('active').css('opacity', '0.6').css('border-color', 'transparent');
            $(`.emoji-free-mode-sprite-item[data-index="${randomIndex}"]`).addClass('active').css('opacity', '1').css('border-color', '#fff');
        });

        listContainer.append(titleContainer);
    }

    const currentSrc = $('#emoji-free-mode-image').attr('src');

    if (settings.spriteListDisplayMode === 'dots') {
        // 圆点模式
        const dotsContainer = $(`<div style="display: flex; justify-content: center; align-items: center; gap: 8px; width: 100%;"></div>`);

        allSprites.forEach((sprite, index) => {
            const isActive = sprite.imageSrc === currentSrc;
            const dot = $(`
                <div class="emoji-free-mode-sprite-dot ${isActive ? 'active' : ''}"
                     data-src="${sprite.imageSrc}"
                     data-index="${index}"
                     title="${sprite.title || sprite.fileName}"
                     style="width: 12px; height: 12px; border-radius: 50%; background: ${isActive ? '#fff' : 'rgba(255,255,255,0.3)'}; cursor: pointer; transition: all 0.2s; border: 2px solid ${isActive ? '#fff' : 'transparent'};">
                </div>
            `);

            dot.on('click', function() {
                const newSrc = $(this).data('src');
                console.log(`EmojiTest: Dot clicked, switching to: ${newSrc}`);
                $('#emoji-free-mode-image').attr('src', newSrc);

                // 更新所有圆点的状态
                $('.emoji-free-mode-sprite-dot').removeClass('active').css('background', 'rgba(255,255,255,0.3)').css('border-color', 'transparent');
                $(this).addClass('active').css('background', '#fff').css('border-color', '#fff');
            });

            dotsContainer.append(dot);
        });

        // 添加随机按钮到圆点模式
        const randomDot = $(`
            <div class="emoji-free-mode-random-dot" title="随机切换" style="width: 12px; height: 12px; border-radius: 50%; background: rgba(255,255,255,0.3); cursor: pointer; transition: all 0.2s; border: 2px solid transparent; display: flex; align-items: center; justify-content: center; font-size: 8px;">
                🎲
            </div>
        `);

        randomDot.on('click', function() {
            const randomIndex = Math.floor(Math.random() * allSprites.length);
            const randomSprite = allSprites[randomIndex];
            console.log(`EmojiTest: Random switch (dot mode) to: ${randomSprite.imageSrc}`);
            $('#emoji-free-mode-image').attr('src', randomSprite.imageSrc);

            // 更新所有圆点的状态
            $('.emoji-free-mode-sprite-dot').removeClass('active').css('background', 'rgba(255,255,255,0.3)').css('border-color', 'transparent');
            $(`.emoji-free-mode-sprite-dot[data-index="${randomIndex}"]`).addClass('active').css('background', '#fff').css('border-color', '#fff');
        });

        dotsContainer.append(randomDot);
        listContainer.append(dotsContainer);
    } else {
        // 缩略图模式（默认）
        allSprites.forEach((sprite, index) => {
            const isActive = sprite.imageSrc === currentSrc;
            const item = $(`
                <div class="emoji-free-mode-sprite-item ${isActive ? 'active' : ''}"
                     data-src="${sprite.imageSrc}"
                     data-index="${index}"
                     title="${sprite.title || sprite.fileName}"
                     style="width: 36px; height: 36px; border: 2px solid ${isActive ? '#fff' : 'transparent'}; border-radius: 4px; cursor: pointer; overflow: hidden; opacity: ${isActive ? '1' : '0.6'}; transition: all 0.2s;">
                    <img src="${sprite.imageSrc}" style="width: 100%; height: 100%; object-fit: cover;" />
                </div>
            `);

            item.on('click', function() {
                const newSrc = $(this).data('src');
                console.log(`EmojiTest: Sprite clicked, switching to: ${newSrc}`);
                $('#emoji-free-mode-image').attr('src', newSrc);

                // 更新 active 状态
                $('.emoji-free-mode-sprite-item').removeClass('active').css('opacity', '0.6').css('border-color', 'transparent');
                $(this).addClass('active').css('opacity', '1').css('border-color', '#fff');
            });

            listContainer.append(item);
        });
    }

    listContainer.show();
}

async function setExpression(name, expression, fileName = null) {
    console.log(`EmojiTest: setExpression - name: ${name}, expression: ${expression}`);

    if (!name) {
        console.log('EmojiTest: setExpression - No name provided');
        return null;
    }

    const result = chooseSpriteForExpression(name, expression, fileName);

    if (result && result.sprite) {
        console.log(`EmojiTest: setExpression - Using sprite:`, result.sprite);
        await setImage(result.sprite.imageSrc, result.expression, result.allSprites);
        return result.expression;
    }

    console.log(`EmojiTest: setExpression - No images available at all`);
    toastr.warning(`没有找到表情图片，请先上传一些表情！`, '表情缺失');
    $('#expression-image').attr('src', '');
    $('#emoji-free-mode-image').attr('src', '');
    return null;
}

async function sendExpressionCall(name, expression, fileName = null, { force = false } = {}) {
    const actualExpression = await setExpression(name, expression, fileName);
    return actualExpression;
}

async function uploadImage(name, expression, file, spriteName) {
    console.log('EmojiTest: uploadImage 开始执行');
    console.log('EmojiTest: uploadImage 参数', { name, expression, spriteName, fileName: file?.name });

    if (!file) {
        console.error('EmojiTest: uploadImage - 文件为空');
        throw new Error('文件为空');
    }

    try {
        const formData = new FormData();
        formData.append('name', name);
        formData.append('label', expression);
        formData.append('avatar', file);
        if (spriteName) {
            formData.append('spriteName', spriteName);
        }

        console.log('EmojiTest: uploadImage - 发送请求到 /api/sprites/upload');
        console.log('EmojiTest: uploadImage - FormData 内容:', {
            name: name,
            label: expression,
            spriteName: spriteName,
            fileName: file.name,
            fileSize: file.size
        });

        const result = await fetch('/api/sprites/upload', {
            method: 'POST',
            headers: getRequestHeaders({ omitContentType: true }),
            body: formData,
            cache: 'no-cache',
        });

        console.log('EmojiTest: uploadImage - 响应状态', result.status);
        console.log('EmojiTest: uploadImage - 响应状态文本', result.statusText);

        if (!result.ok) {
            const errorText = await result.text();
            console.error('EmojiTest: uploadImage - 响应错误内容', errorText);
            throw new Error(`Upload failed with status ${result.status}: ${errorText}`);
        }

        const data = await result.json();
        console.log('EmojiTest: uploadImage - 响应数据', data);

        return data ?? {};
    } catch (error) {
        console.error('EmojiTest: uploadImage - 发生错误', error);
        throw error;
    }
}

async function uploadVideoFile(name, file, spriteName) {
    console.log('EmojiTest: uploadVideoFile 开始执行');
    console.log('EmojiTest: uploadVideoFile 参数', { name, spriteName, fileName: file?.name, fileSize: file?.size });

    if (!file) {
        throw new Error('视频文件为空');
    }

    try {
        const formData = new FormData();
        formData.append('name', name);
        formData.append('label', 'video');
        formData.append('avatar', file);
        if (spriteName) {
            formData.append('spriteName', spriteName);
        }

        const result = await fetch('/api/sprites/upload', {
            method: 'POST',
            headers: getRequestHeaders({ omitContentType: true }),
            body: formData,
            cache: 'no-cache',
        });

        if (!result.ok) {
            const errorText = await result.text();
            throw new Error(`上传失败 (${result.status}): ${errorText}`);
        }

        const data = await result.json();

        if (data && data.ok) {
            await new Promise(resolve => setTimeout(resolve, 200));

            const url = `/api/sprites/get?name=${encodeURIComponent(name)}`;
            const spritesResult = await fetch(url);

            if (!spritesResult.ok) {
                throw new Error('获取 sprite 列表失败');
            }

            const sprites = await spritesResult.json();

            const videoSprites = sprites.filter(s => s.label && s.label.startsWith('video'));

            if (videoSprites.length > 0) {
                const fileExt = file.name.includes('.') ? file.name.substring(file.name.lastIndexOf('.')) : '';
                for (const sprite of videoSprites) {
                    const spriteFileName = sprite.path?.split('/').pop()?.split('?')[0] || '';
                    if (spriteFileName === `${spriteName}${fileExt}` ||
                        spriteFileName === file.name) {
                        return { url: sprite.path };
                    }
                }
                const latest = videoSprites[videoSprites.length - 1];
                return { url: latest.path };
            }

            throw new Error('视频可能太大或格式不受支持');
        }

        throw new Error('上传失败');
    } catch (error) {
        console.error('EmojiTest: uploadVideoFile - 发生错误', error);
        throw error;
    }
}

function generateVideoSpriteName(name) {
    return new Promise(async (resolve) => {
        try {
            const url = `/api/sprites/get?name=${encodeURIComponent(name)}`;
            const response = await fetch(url);
            if (!response.ok) {
                resolve('video-0');
                return;
            }

            const sprites = await response.json();
            const videoSprites = sprites.filter(s => s.label && s.label.startsWith('video'));

            let maxIndex = -1;
            for (const sprite of videoSprites) {
                const match = sprite.label.match(/^video-(\d+)$/);
                if (match) {
                    maxIndex = Math.max(maxIndex, parseInt(match[1]));
                }
            }

            const nextName = `video-${maxIndex + 1}`;
            resolve(nextName);
        } catch (error) {
            console.error('EmojiTest: generateVideoSpriteName error', error);
            resolve('video-' + Date.now());
        }
    });
}

async function batchUploadImages(name, expression, files, onProgress) {
    console.log('EmojiTest: batchUploadImages 开始执行');
    console.log('EmojiTest: batchUploadImages 参数', { name, expression, fileCount: files.length });

    let successCount = 0;
    let failedCount = 0;
    const failedFiles = [];

    let existingFiles = [];
    let nextIndex = 0;

    try {
        await loadCharacterSprites(true);
        const characterSprites = spriteCache[name];
        if (characterSprites && Array.isArray(characterSprites)) {
            const expressionData = characterSprites.find(x => x.label === expression);
            if (expressionData && expressionData.files) {
                existingFiles = expressionData.files;
                console.log(`EmojiTest: 当前表情 ${expression} 已有 ${existingFiles.length} 个文件`);
            }

            nextIndex = findMaxIndex(expression, existingFiles) + 1;
            console.log(`EmojiTest: 下一个可用编号: ${expression}-${nextIndex}`);
        }
    } catch (error) {
        console.error('EmojiTest: 获取现有文件列表失败:', error);
    }

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
            console.log(`EmojiTest: 正在上传第 ${i + 1}/${files.length} 个文件: ${file.name}`);

            const spriteName = `${expression}-${nextIndex++}`;

            await uploadImage(name, expression, file, spriteName);

            successCount++;
            console.log(`EmojiTest: 文件 ${file.name} 上传成功，使用名称: ${spriteName}`);
        } catch (error) {
            failedCount++;
            failedFiles.push(file.name);
            console.error(`EmojiTest: 文件 ${file.name} 上传失败:`, error.message);
        }

        if (typeof onProgress === 'function') {
            onProgress(i + 1, files.length);
        }
    }

    console.log('EmojiTest: batchUploadImages - 清除缓存');
    delete spriteCache[name];

    console.log('EmojiTest: batchUploadImages - 调用 fetchImagesNoCache');
    await fetchImagesNoCache();

    console.log('EmojiTest: batchUploadImages - 调用 loadCharacterSprites');
    await loadCharacterSprites(true);

    console.log(`EmojiTest: batchUploadImages - 完成，成功: ${successCount}, 失败: ${failedCount}`);

    return {
        success: successCount,
        failed: failedCount,
        failedFiles: failedFiles
    };
}

function getExtension(filename) {
    const lastDot = filename.lastIndexOf('.');
    if (lastDot === -1) return '';
    return filename.substring(lastDot);
}

function findMaxIndex(expression, existingFiles) {
    let maxIndex = -1;
    const regex = new RegExp(`^${expression}-(\\d+)$`);

    existingFiles.forEach(file => {
        const fileName = file.fileName ? withoutExtension(file.fileName) : '';
        const match = fileName.match(regex);
        if (match) {
            const index = parseInt(match[1]);
            if (!isNaN(index) && index > maxIndex) {
                maxIndex = index;
            }
        }
    });

    return maxIndex;
}

function openBatchUploadModal() {
    const context = getContext();
    if (!context.characterId && !context.groupId) {
        toastr.warning('请先打开一个聊天！', '未选择角色');
        return;
    }

    const modalHtml = `
        <div id="emoji_test_batch_upload_modal" style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.85); z-index: 99999; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(4px); pointer-events: auto; overflow: hidden;">
            <div style="background: #1e1e2e; border-radius: 16px; padding: 24px; width: 90%; max-width: 520px; box-shadow: 0 20px 60px rgba(0,0,0,0.7); border: 1px solid #3a3a4a; z-index: 99999; position: relative;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                    <h3 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 600;">批量上传表情图片</h3>
                    <button id="emoji_test_batch_upload_close" style="background: rgba(255,255,255,0.1); border: none; color: #cccccc; font-size: 22px; cursor: pointer; border-radius: 8px; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; transition: all 0.2s;" title="关闭">&times;</button>
                </div>

                <div style="margin-bottom: 20px;">
                    <label style="display: block; margin-bottom: 10px; color: #ffffff; font-weight: 600; font-size: 14px;">选择表情类型</label>
                    <select id="emoji_test_batch_expression" style="width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #4a4a5a; background: #2a2a3a; color: #ffffff; font-size: 14px; outline: none;">
                        ${getActiveExpressionsList().map(exp => `<option value="${exp}" style="background: #2a2a3a; color: #ffffff;">${translateExpression(exp)}</option>`).join('')}
                    </select>
                </div>

                <div style="margin-bottom: 20px;">
                    <label style="display: block; margin-bottom: 10px; color: #ffffff; font-weight: 600; font-size: 14px;">选择图片文件</label>
                    <div id="emoji_test_batch_drop_zone" style="border: 2px dashed #5a5a6a; border-radius: 12px; padding: 40px; text-align: center; cursor: pointer; transition: all 0.3s; background: #252535;">
                        <i class="fa-solid fa-upload" style="font-size: 48px; color: #667eea; margin-bottom: 15px; display: block;"></i>
                        <p style="color: #e0e0e0; margin: 0; font-size: 15px; font-weight: 500;">点击或拖拽图片到此处</p>
                        <p style="color: #888899; font-size: 13px; margin-top: 8px;">支持多选，支持 jpg、png、gif 格式</p>
                    </div>
                    <input type="file" id="emoji_test_batch_files" accept="image/*" multiple hidden>
                </div>

                <div id="emoji_test_batch_file_list" style="max-height: 180px; overflow-y: auto; margin-bottom: 20px; display: none;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <p style="color: #e0e0e0; font-size: 14px; margin: 0;">已选择 <span id="emoji_test_batch_file_count" style="color: #667eea; font-weight: 600;">0</span> 个文件</p>
                        <button id="emoji_test_batch_clear_all" style="background: none; border: none; color: #ff6b6b; font-size: 12px; cursor: pointer; text-decoration: underline;">清空全部</button>
                    </div>
                    <div id="emoji_test_batch_files_inner"></div>
                </div>

                <div style="display: flex; gap: 12px;">
                    <button id="emoji_test_batch_upload_cancel" style="flex: 1; padding: 14px; border-radius: 10px; border: 1px solid #4a4a5a; background: #2a2a3a; color: #ffffff; cursor: pointer; transition: all 0.2s; font-size: 14px; font-weight: 500;">
                        取消
                    </button>
                    <button id="emoji_test_batch_upload_start" style="flex: 2; padding: 14px; border-radius: 10px; border: none; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; cursor: pointer; transition: all 0.2s; font-size: 14px; font-weight: 600; opacity: 0.6; cursor: not-allowed;" disabled>
                        开始上传
                    </button>
                </div>

                <div id="emoji_test_batch_upload_progress" style="margin-top: 20px; display: none;">
                    <div style="display: flex; justify-content: space-between; color: #e0e0e0; font-size: 13px; margin-bottom: 8px;">
                        <span>上传进度</span>
                        <span id="emoji_test_batch_progress_text" style="color: #667eea; font-weight: 600;">0%</span>
                    </div>
                    <div style="height: 10px; background: #2a2a3a; border-radius: 5px; overflow: hidden;">
                        <div id="emoji_test_batch_progress_bar" style="height: 100%; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); width: 0%; transition: width 0.3s;"></div>
                    </div>
                    <p id="emoji_test_batch_upload_status" style="color: #888899; font-size: 12px; margin-top: 8px; text-align: center;"></p>
                </div>
            </div>
        </div>
    `;

    $('body').append(modalHtml);

    const modal = $('#emoji_test_batch_upload_modal');
    const dropZone = $('#emoji_test_batch_drop_zone');
    const fileInput = $('#emoji_test_batch_files');
    const fileList = $('#emoji_test_batch_file_list');
    const filesInner = $('#emoji_test_batch_files_inner');
    const uploadBtn = $('#emoji_test_batch_upload_start');
    const progressArea = $('#emoji_test_batch_upload_progress');
    const progressBar = $('#emoji_test_batch_progress_bar');
    const progressText = $('#emoji_test_batch_progress_text');
    const uploadStatus = $('#emoji_test_batch_upload_status');

    let selectedFiles = [];

    const updateFileList = () => {
        filesInner.empty();
        selectedFiles.forEach((file, index) => {
            const size = (file.size / 1024).toFixed(1);
            const item = $(`
                <div style="display: flex; align-items: center; gap: 12px; padding: 10px; background: #2a2a3a; border-radius: 8px; margin-bottom: 6px; border: 1px solid #3a3a4a;">
                    <i class="fa-solid fa-image" style="color: #667eea; font-size: 16px; width: 20px;"></i>
                    <div style="flex: 1; min-width: 0;">
                        <p style="color: #ffffff; font-size: 13px; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${file.name}</p>
                        <p style="color: #888899; font-size: 11px; margin: 2px 0 0 0;">${size} KB</p>
                    </div>
                    <button class="emoji_test_batch_remove_file" data-index="${index}" style="background: rgba(255,107,107,0.15); border: none; color: #ff6b6b; cursor: pointer; padding: 6px 10px; border-radius: 6px; transition: all 0.2s;" title="删除">
                        <i class="fa-solid fa-times"></i>
                    </button>
                </div>
            `);
            filesInner.append(item);
        });
        $('#emoji_test_batch_file_count').text(selectedFiles.length);
        if (selectedFiles.length > 0) {
            uploadBtn.prop('disabled', false).css({ opacity: '1', cursor: 'pointer' });
        } else {
            uploadBtn.prop('disabled', true).css({ opacity: '0.6', cursor: 'not-allowed' });
        }

        if (selectedFiles.length > 0) {
            fileList.show();
        } else {
            fileList.hide();
        }
    };

    dropZone.on('click', () => {
        fileInput.trigger('click');
    });

    dropZone.on('dragover', (e) => {
        e.preventDefault();
        dropZone.css({ borderColor: '#667eea', background: 'rgba(102, 126, 234, 0.15)', transform: 'scale(1.02)' });
    });

    dropZone.on('dragleave', () => {
        dropZone.css({ borderColor: '#5a5a6a', background: '#252535', transform: 'scale(1)' });
    });

    dropZone.on('drop', (e) => {
        e.preventDefault();
        dropZone.css({ borderColor: '#5a5a6a', background: '#252535', transform: 'scale(1)' });
        const files = Array.from(e.originalEvent.dataTransfer.files).filter(f => f.type.startsWith('image/'));
        console.log('EmojiTest: Dropped files:', files.length);
        selectedFiles = [...selectedFiles, ...files];
        updateFileList();
    });

    fileInput.on('change', (e) => {
        const files = Array.from(e.target.files).filter(f => f.type.startsWith('image/'));
        selectedFiles = [...selectedFiles, ...files];
        updateFileList();
        e.target.value = '';
    });

    $(document).on('click', '.emoji_test_batch_remove_file', function() {
        const index = parseInt($(this).data('index'));
        selectedFiles.splice(index, 1);
        updateFileList();
    });

    $('#emoji_test_batch_clear_all').on('click', () => {
        selectedFiles = [];
        updateFileList();
    });

    $('#emoji_test_batch_upload_close, #emoji_test_batch_upload_cancel').on('click', () => {
        modal.remove();
    });

    uploadBtn.on('click', async () => {
        const expression = $('#emoji_test_batch_expression').val();
        const name = getSpriteFolderName();

        if (!name) {
            toastr.warning('无法获取角色信息', '错误');
            return;
        }

        uploadBtn.prop('disabled', true).css({ opacity: '0.6', cursor: 'not-allowed' });
        progressArea.show();

        try {
            uploadStatus.text(`正在上传第 1/${selectedFiles.length} 个文件...`);

            const result = await batchUploadImages(name, expression, selectedFiles, (current, total) => {
                const percent = Math.round((current / total) * 100);
                progressBar.css('width', percent + '%');
                progressText.text(percent + '%');
                uploadStatus.text(`正在上传第 ${current}/${total} 个文件...`);
            });

            progressBar.css('width', '100%');
            progressText.text('100%');
            uploadStatus.text('上传完成！');

            setTimeout(() => {
                modal.remove();

                if (result.failed === 0) {
                    toastr.success(`全部 ${result.success} 个文件上传成功！`, '上传完成');
                } else {
                    toastr.warning(`成功: ${result.success}, 失败: ${result.failed}`, '上传完成');
                    if (result.failedFiles.length > 0) {
                        console.log('EmojiTest: 失败的文件:', result.failedFiles);
                    }
                }
            }, 800);
        } catch (error) {
            modal.remove();
            toastr.error('批量上传失败: ' + error.message, '错误');
            console.error('EmojiTest: Batch upload error:', error);
        }
    });

    modal.on('click', (e) => {
        if (e.target === modal[0]) {
            modal.remove();
        }
    });

    dropZone.on('mouseenter', () => {
        dropZone.css({ borderColor: '#667eea' });
    });

    dropZone.on('mouseleave', () => {
        dropZone.css({ borderColor: '#5a5a6a' });
    });
}

async function fetchImagesNoCache() {
    console.log('EmojiTest: fetchImagesNoCache - 强制刷新所有图片缓存');
    const promises = [];
    let count = 0;
    $('#emoji_test_image_list img').each(function () {
        const src = $(this).attr('src');

        if (!src) {
            return;
        }
        count++;

        const promise = fetch(src, {
            method: 'GET',
            cache: 'no-cache',
            headers: {
                'Cache-Control': 'no-cache',
                'Pragma': 'no-cache',
                'Expires': '0',
            },
        });
        promises.push(promise);
    });
    console.log(`EmojiTest: fetchImagesNoCache - 共 ${count} 张图片需要刷新`);

    return await Promise.allSettled(promises);
}

async function deleteImage(name, label, fileName) {
    console.log('EmojiTest: deleteImage 开始执行');
    console.log('EmojiTest: deleteImage 参数', { name, label, fileName });

    // 先去掉可能存在的查询参数
    const cleanFileName = fileName.split('?')[0];
    const spriteNameWithoutExt = withoutExtension(cleanFileName);
    console.log('EmojiTest: deleteImage - 清理后文件名 =', cleanFileName, '处理后的 spriteName =', spriteNameWithoutExt);

    try {
        console.log('EmojiTest: deleteImage - 发送请求到 /api/sprites/delete，请求内容 =', {
            name,
            label,
            spriteName: spriteNameWithoutExt
        });

        const result = await fetch('/api/sprites/delete', {
            method: 'POST',
            headers: getRequestHeaders(),
            body: JSON.stringify({ name, label, spriteName: spriteNameWithoutExt }),
        });

        console.log('EmojiTest: deleteImage - 响应状态', result.status);

        if (!result.ok) {
            const errorText = await result.text();
            console.error('EmojiTest: deleteImage - 响应错误内容', errorText);
            throw new Error(`Delete failed with status ${result.status}`);
        }

        console.log('EmojiTest: deleteImage - 删除成功，清除缓存');
        delete spriteCache[name];

        console.log('EmojiTest: deleteImage - 调用 fetchImagesNoCache');
        await fetchImagesNoCache();

        console.log('EmojiTest: deleteImage - 调用 loadCharacterSprites');
        await loadCharacterSprites(true);

        console.log('EmojiTest: deleteImage - 完成');
        return true;
    } catch (error) {
        console.error('EmojiTest: deleteImage - 发生错误', error);
        toastr.error('Failed to delete image. Try again later.');
        return false;
    }
}

async function onClickExpressionUpload(event) {
    event.stopPropagation();

    const expressionListItem = $(this).closest('.expression_list_item');
    const clickedFileName = expressionListItem.attr('data-expression-type') !== 'failure' ? expressionListItem.attr('data-filename') : null;
    const expression = expressionListItem.data('expression');
    const name = $('#emoji_test_image_list').data('name');

    const handleExpressionUploadChange = async (e) => {
        const file = e.target.files[0];

        if (!file || !file.name) {
            console.debug('EmojiTest: No valid file selected');
            return;
        }

        const existingFiles = spriteCache[name]?.find(x => x.label === expression)?.files || [];
        let spriteName = expression;

        const matchesExisting = existingFiles.some(x => x.fileName === file.name);
        const fileNameWithoutExtension = withoutExtension(file.name);
        const validFileName = validateExpressionSpriteName(expression, fileNameWithoutExtension);

        if (!clickedFileName && validFileName) {
            spriteName = fileNameWithoutExtension;
        } else if (clickedFileName === file.name) {
            spriteName = fileNameWithoutExtension;
        } else if (!matchesExisting && validFileName) {
            spriteName = fileNameWithoutExtension;
        } else {
            const customButtons = [];
            if (clickedFileName) {
                customButtons.push({
                    text: 'Replace existing',
                    result: POPUP_RESULT.NEGATIVE,
                    action: () => {
                        spriteName = withoutExtension(clickedFileName);
                    },
                });
            }

            const suggestedSpriteName = generateUniqueSpriteName(expression, existingFiles);
            const input = await Popup.show.input('Upload expression sprite', 'Enter a name for this expression sprite', suggestedSpriteName, { customButtons });

            if (input) {
                if (!validateExpressionSpriteName(expression, input)) {
                    toastr.warning(`The name you entered does not follow the naming schema for the selected expression '${expression}'.`, 'Invalid Expression Sprite Name');
                    return;
                }
                spriteName = input;
            } else {
                return;
            }
        }

        await uploadImage(name, expression, file, spriteName);
    };

    $('#emoji_test_upload').off('change').on('change', handleExpressionUploadChange).trigger('click');
}

async function onClickExpressionDelete(event) {
    console.log('EmojiTest: onClickExpressionDelete 触发');
    event.stopPropagation();

    const expressionListItem = $(this).closest('.expression_list_item');
    const expression = expressionListItem.data('expression');
    const expressionType = expressionListItem.attr('data-expression-type');

    console.log('EmojiTest: onClickExpressionDelete 获取的数据', {
        expression,
        expressionType,
        fileName: expressionListItem.attr('data-filename'),
        listName: $('#emoji_test_image_list').data('name')
    });

    if (expressionType === 'failure') {
        console.log('EmojiTest: onClickExpressionDelete - 是 failure 类型，跳过');
        return;
    }

    const fileName = expressionListItem.attr('data-filename');
    const name = $('#emoji_test_image_list').data('name');

    if (fileName) {
        console.log('EmojiTest: onClickExpressionDelete - 显示确认对话框');
        const confirmation = await Popup.show.confirm('Delete image', `Are you sure you want to delete this expression? Once deleted, it\'s gone forever!<br /><br />Expression: <tt>${fileName}</tt>`);
        if (confirmation) {
            console.log('EmojiTest: onClickExpressionDelete - 用户确认删除');
            await deleteImage(name, expression, fileName);
        } else {
            console.log('EmojiTest: onClickExpressionDelete - 用户取消删除');
        }
    } else {
        console.log('EmojiTest: onClickExpressionDelete - fileName 为空');
    }
}

function onClickExpressionImage() {
    const expression = $(this).data('expression');
    const fileName = $(this).closest('.expression_list_item').attr('data-filename');
    if (expression) {
        selectExpression(expression, fileName);
    }
}

async function loadCharacterPreset() {
    console.log('EmojiTest: loadCharacterPreset 开始执行');
    const key = getCharacterKey();
    if (!key || key === currentCharacterKey) {
        console.log('EmojiTest: loadCharacterPreset - 相同或无效的 key，跳过', key);
        return;
    }

    currentCharacterKey = key;
    lastApiExpressionValue = '';

    const filePreset = await loadPresetFromFile();
    let preset;

    if (filePreset) {
        console.log('EmojiTest: loadCharacterPreset - 使用文件中的预设');
        console.log('EmojiTest: loadCharacterPreset - filePreset.subCharacterVideos:',
            filePreset.subCharacterVideos ?
                Object.keys(filePreset.subCharacterVideos).map(k => ({
                    key: k,
                    filePaths: filePreset.subCharacterVideos[k].filePaths?.length || 0,
                    paths: filePreset.subCharacterVideos[k].filePaths
                })) : 'none');
        settings.characterPresets[key] = { ...filePreset };
        preset = settings.characterPresets[key];
    } else {
        console.log('EmojiTest: loadCharacterPreset - 使用默认预设');
        preset = getCurrentCharacterPreset();
    }

    console.log('EmojiTest: loadCharacterPreset - 读取到的 preset', {
        subCharacterVideos: preset.subCharacterVideos ?
            Object.keys(preset.subCharacterVideos).map(k => ({
                key: k,
                filePaths: preset.subCharacterVideos[k].filePaths?.length || 0
            })) : 'none'
    });

    settings.displayMode = preset.displayMode;
    settings.freeModePosition = preset.freeModePosition;
    settings.freeModeSize = preset.freeModeSize;
    settings.freeModeLocked = preset.freeModeLocked ?? false;

    updateUIWithPreset(preset);

    // 更新锁定状态
    const lockBtn = $('#emoji-free-mode-lock-btn');
    const wrapper = $('#emoji-free-mode-wrapper');
    const container = $('#emoji-free-mode-container');
    const dragHandle = $('.emoji-free-mode-drag-handle');
    const resizeHandle = $('.emoji-free-mode-resize-handle');

    if (settings.freeModeLocked) {
        lockBtn.text('🔒');
        wrapper.css('z-index', '1');
        dragHandle.css('cursor', 'default');
        resizeHandle.css('cursor', 'default');
        container.css('cursor', 'default');
        container.css('border-color', '#888');
    } else {
        lockBtn.text('🔓');
        wrapper.css('z-index', '1000');
        dragHandle.css('cursor', 'move');
        resizeHandle.css('cursor', 'nwse-resize');
        container.css('cursor', 'move');
        container.css('border-color', '#4CAF50');
    }

    await updateSettingsVisibility();

    const config = getActiveVideoConfig();

    const filePaths = config.filePaths || [];
    if (filePaths.length > 0) {
        if (pendingVideoLoad) {
            clearTimeout(pendingVideoLoad);
        }
        pendingVideoLoad = setTimeout(() => {
            preloadVideo(filePaths[0]);

            for (let i = 1; i < Math.min(filePaths.length, 3); i++) {
                setTimeout(() => preloadVideo(filePaths[i]), i * 200);
            }

            toggleVideoVisibility(config.enabled, config);
            pendingVideoLoad = null;
        }, 100);
    } else {
        toggleVideoVisibility(false, config);
    }

    updateVideoSettingsPanel();

    // 设置表情图片为默认表情，但不修改 api返回值 显示
    if (preset.defaultExpression) {
        console.log('EmojiTest: loadCharacterPreset - 仅设置默认表情图片，不影响 api返回值', preset.defaultExpression);

        // 获取 spriteFolderName
        const context = getContext();
        let spriteFolderName = '';
        if (context.groupId) {
            spriteFolderName = context.characters[0]?.name || '';
        } else if (context.characterId !== undefined) {
            spriteFolderName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
        }

        if (preset.multiCharacterEnabled && preset.selectedSubCharacter) {
            spriteFolderName = `${spriteFolderName}/${preset.selectedSubCharacter}`;
        }

        // 直接调用 sendExpressionCall 来设置表情图片
        if (spriteFolderName) {
            await sendExpressionCall(spriteFolderName, preset.defaultExpression, null, { force: true });
            settings.fallback_expression = preset.defaultExpression;
        }

        // api返回值 保持为空，不更新 updateExpressionDisplay
        console.log('EmojiTest: loadCharacterPreset - api返回值 保持为空，等待 AI 触发');
        updateExpressionDisplay('', null);
    } else {
        console.log('EmojiTest: loadCharacterPreset - 没有默认表情，重置显示');
        updateExpressionDisplay('', null);
    }

    populateFallbackExpressionPicker();

    if ($('#emoji_test_use_custom_expr').length) {
        const currentPreset = getCurrentCharacterPreset();
        $('#emoji_test_use_custom_expr').prop('checked', currentPreset.useCustomExpressions);
        $('#emoji_test_custom_expr_section').toggle(currentPreset.useCustomExpressions);
        if (currentPreset.useCustomExpressions) {
            loadExpressionPresetLibrary().then(() => {
                populatePresetSelector();
                renderCustomExpressionList();
            });
        }
    }
}

function updateSubCharacterList() {
    const preset = getCurrentCharacterPreset();
    const list = $('#emoji_test_sub_char_list');
    list.empty();

    if (!preset.subCharacters || preset.subCharacters.length === 0) {
        list.append('<p style="color: var(--text-secondary); padding: 5px;">暂无子角色预设</p>');
        return;
    }

    preset.subCharacters.forEach((subChar, index) => {
        const isSelected = subChar === preset.selectedSubCharacter;
        const item = $(`
            <div class="emoji_test_sub_char_item ${isSelected ? 'selected' : ''}" data-index="${index}" data-name="${subChar}">
                <span class="emoji_test_sub_char_name">${subChar}</span>
                <button class="menu_button emoji_test_sub_char_delete" data-index="${index}">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `);
        list.append(item);
    });
}

async function onClickAddSubCharacter() {
    const input = $('#emoji_test_sub_char_input');
    const name = input.val().trim();

    if (!name) {
        toastr.warning('请输入子角色名称');
        return;
    }

    const preset = getCurrentCharacterPreset();

    if (preset.subCharacters.includes(name)) {
        toastr.warning('该子角色已存在');
        return;
    }

    const context = getContext();
    let characterName = '';

    if (context.groupId) {
        characterName = context.characters[0]?.name || '';
    } else if (context.characterId !== undefined) {
        characterName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
    }

    if (!characterName) {
        toastr.warning('无法获取当前角色名称');
        return;
    }

    const folderPath = `${characterName}/${name}`;

    const created = await createSubCharacterFolder(folderPath);
    if (!created) {
        toastr.warning('创建文件夹失败');
        return;
    }

    preset.subCharacters.push(name);
    preset.selectedSubCharacter = name;
    saveCurrentCharacterPreset(preset);

    input.val('');
    updateSubCharacterList();
    await loadCharacterSprites(true);
}

async function createSubCharacterFolder(folderPath) {
    try {
        const base64Data = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDACAWGBwYFCAcGhwkIiAmMFA0MCwsMGJGSjpQdGZ6eHJmcG6AkLicgIiuim5woNqirr7EztDOfJri8uDI8LjKzsb/2wBDASIkJDAqMF40NF7GhHCExsbGxsbGxsbGxsbGxsbGxsbGxsbGxsbGxsbGxsbGxsbGxsbGxsbGxsbGxsbGxsbGxsb/wAARCAAUABQDASIAAhEBAxEB/8QAGgABAAMBAQEAAAAAAAAAAAAAAAIDBAEFBv/EACgQAAICAQMDAwQDAAAAAAAAAAECAwQFAAYREhMhBzFBFCJRYXH/xAAYAQEBAQAAAAAAAAAAAAAAAAACAwT/xAAaEQACAgMAAAAAAAAAAAAAAAABAgADERIh/9oADAMBAAIRAxEAPwCXx7rN1y4c3bY5u3aLLA3qLLC7AYGBBBwQRkHBqH5K5du2+6bZBuW7dm0bR9R2iZmj7Tj8Y2IByD5zSlK6dZJ6bE3b1q5btW7dq1at2xiIkaBVVR4AAwBSlKumf/Z';

        const base64Response = await fetch(`data:image/png;base64,${base64Data}`);
        const blob = await base64Response.blob();

        const formData = new FormData();
        formData.append('name', folderPath);
        formData.append('label', '.');
        formData.append('avatar', blob, '.placeholder.png');
        formData.append('spriteName', '.placeholder');

        const response = await fetch('/api/sprites/upload', {
            method: 'POST',
            headers: getRequestHeaders({ omitContentType: true }),
            body: formData,
        });

        if (!response.ok) {
            console.error('Failed to create folder:', response.status);
            return false;
        }

        const data = await response.json();
        console.log('Folder created:', data);
        return true;
    } catch (error) {
        console.error('Error creating folder:', error);
        return false;
    }
}

async function onClickSubCharacterItem() {
    const name = $(this).attr('data-name');
    const preset = getCurrentCharacterPreset();
    preset.selectedSubCharacter = name;
    saveCurrentCharacterPreset(preset);

    updateSubCharacterList();
    await loadCharacterSprites(true);

    console.log('EmojiTest: 切换子角色，触发视频更新');
    const config = getActiveVideoConfig();
    const filePaths = config.filePaths || [];

    if (filePaths.length > 0) {
        if (pendingVideoLoad) {
            clearTimeout(pendingVideoLoad);
        }
        pendingVideoLoad = setTimeout(() => {
            preloadVideo(filePaths[0]);
            toggleVideoVisibility(config.enabled, config);
            pendingVideoLoad = null;
        }, 50);
    } else {
        toggleVideoVisibility(false, config);
    }
    updateVideoSettingsPanel();
}

async function onClickDeleteSubCharacter(event) {
    event.stopPropagation();
    const index = parseInt($(this).attr('data-index'));
    const preset = getCurrentCharacterPreset();

    if (index >= 0 && index < preset.subCharacters.length) {
        const deletedName = preset.subCharacters[index];

        const context = getContext();
        let characterName = '';

        if (context.groupId) {
            characterName = context.characters[0]?.name || '';
        } else if (context.characterId !== undefined) {
            characterName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
        }

        if (characterName) {
            const folderPath = `${characterName}/${deletedName}`;
            await deleteSubCharacterPlaceholder(folderPath);
        }

        preset.subCharacters.splice(index, 1);

        if (preset.selectedSubCharacter === deletedName) {
            preset.selectedSubCharacter = preset.subCharacters[0] || '';
        }

        saveCurrentCharacterPreset(preset);
        updateSubCharacterList();
        await loadCharacterSprites(true);
    }
}

async function deleteSubCharacterPlaceholder(folderPath) {
    try {
        const formData = new FormData();
        formData.append('name', folderPath);
        formData.append('label', '.');
        formData.append('spriteName', '.placeholder');

        const response = await fetch('/api/sprites/delete', {
            method: 'POST',
            headers: getRequestHeaders(),
            body: JSON.stringify({ name: folderPath, spriteName: '.placeholder' }),
        });

        if (response.ok) {
            console.log('Placeholder deleted for folder:', folderPath);
        }
        return true;
    } catch (error) {
        console.error('Error deleting placeholder:', error);
        return false;
    }
}

function updateUIWithPreset(preset) {
    $(`#emoji_test_display_mode_${preset.displayMode}`).prop('checked', true);
    $('#emoji_test_free_x').val(preset.freeModePosition?.x || 100);
    $('#emoji_test_free_y').val(preset.freeModePosition?.y || 100);
    $('#emoji_test_free_width').val(preset.freeModeSize?.width || 200);
    $('#emoji_test_free_height').val(preset.freeModeSize?.height || 200);

    $('#emoji_test_multi_char').prop('checked', preset.multiCharacterEnabled || false);
    $('#emoji_test_multi_char_settings').toggle(preset.multiCharacterEnabled || false);

    updateSubCharacterList();

    if (preset.characterSelectMode) {
        $('#emoji_test_char_select_mode').val(preset.characterSelectMode);
    }

    if (preset.defaultExpression) {
        settings.fallback_expression = preset.defaultExpression;
        $('#emoji_test_fallback').val(preset.defaultExpression);
    }

    updateFreeModeSettingsVisibility();
    switchDisplayMode();
}

function updateFreeModeSettingsVisibility() {
    const isFreeMode = settings.displayMode === 'free';
    $('#emoji_test_free_mode_settings').toggle(isFreeMode);
}

function switchDisplayMode() {
    if (settings.displayMode === 'free') {
        $('#expression-holder').hide();
        $('#emoji-free-mode-wrapper').show();
        updateFreeModePosition();
        updateFreeModeSize();
        applyFreeModeStyle();
    } else {
        $('#expression-holder').show();
        $('#emoji-free-mode-wrapper').hide();
    }
}

function updateFreeModePosition() {
    const wrapper = $('#emoji-free-mode-wrapper');
    const container = $('#emoji-free-mode-container');

    wrapper.css({
        left: `${settings.freeModePosition.x}px`,
        top: `${settings.freeModePosition.y}px`,
    });

    container.css({
        left: '0px',
        top: '0px',
    });
}

function updateFreeModeSize() {
    const wrapper = $('#emoji-free-mode-wrapper');
    const container = $('#emoji-free-mode-container');
    const image = $('#emoji-free-mode-image');

    wrapper.css({
        width: `${settings.freeModeSize.width}px`,
        height: `${settings.freeModeSize.height}px`,
        padding: '0px',
        margin: '0px',
    });

    container.css({
        width: `${settings.freeModeSize.width}px`,
        height: `${settings.freeModeSize.height}px`,
    });

    image.css({
        width: '100%',
        height: `${settings.freeModeSize.height - 30}px`,
        objectFit: 'contain',
    });
}

function applyFreeModeStyle() {
    const style = FREE_MODE_STYLES[settings.freeModeStyle] || FREE_MODE_STYLES.classic;
    const container = $('#emoji-free-mode-container');
    const dragHandle = $('.emoji-free-mode-drag-handle');
    const resizeHandle = $('.emoji-free-mode-resize-handle');

    container.css({
        background: style.container.background,
        border: style.container.border,
        borderRadius: style.container.borderRadius,
        boxShadow: style.container.boxShadow,
        backdropFilter: style.container.backdropFilter || 'none',
    });

    dragHandle.css({
        background: style.dragHandle.background,
    });

    resizeHandle.css({
        background: style.resizeHandle.background,
    });
}

function updateVideoPosition() {
    const config = getActiveVideoConfig();
    const wrapper = $('#emoji-video-wrapper');

    wrapper.css({
        left: `${config.position?.x || 100}px`,
        top: `${config.position?.y || 300}px`,
    });
}

function updateVideoSize() {
    const config = getActiveVideoConfig();
    const wrapper = $('#emoji-video-wrapper');
    const container = $('#emoji-video-container');

    wrapper.css({
        width: `${config.size?.width || 320}px`,
        height: `${config.size?.height || 180}px`,
    });

    container.css({
        width: `${config.size?.width || 320}px`,
        height: `${config.size?.height || 180}px`,
    });
}

function updateVideoLockStatus() {
    const config = getActiveVideoConfig();
    const lockBtn = $('#emoji-video-lock-btn');
    const randomBtn = $('#emoji-video-random-btn');
    const container = $('#emoji-video-container');
    const dragHandle = $('.emoji-video-drag-handle');
    const resizeHandle = $('.emoji-video-resize-handle');

    const filePaths = config.filePaths || [];
    const hasMultipleVideos = filePaths.length > 1;

    if (config.locked) {
        lockBtn.text('🔒');
        container.addClass('emoji-video-locked');
        dragHandle.css('cursor', 'default');
        resizeHandle.hide();
    } else {
        lockBtn.text('🔓');
        container.removeClass('emoji-video-locked');
        dragHandle.css('cursor', 'move');
        resizeHandle.show();
    }

    if (hasMultipleVideos) {
        randomBtn.removeClass('disabled');
        randomBtn.attr('title', '随机切换视频');
    } else {
        randomBtn.addClass('disabled');
        randomBtn.attr('title', '需要至少2个视频');
    }
}

function randomSwitchVideo() {
    const config = getActiveVideoConfig();
    const filePaths = config.filePaths || [];

    if (filePaths.length <= 1) {
        console.log('EmojiTest: 只有一个视频，无法随机切换');
        showVideoError('需要至少2个视频才能随机切换');
        return;
    }

    const currentIndex = config.currentIndex ?? -1;
    let newIndex;

    do {
        newIndex = Math.floor(Math.random() * filePaths.length);
    } while (newIndex === currentIndex && filePaths.length > 1);

    const newConfig = {
        ...config,
        filePath: filePaths[newIndex],
        currentIndex: newIndex,
    };

    console.log('EmojiTest: 随机切换视频', {
        from: currentIndex,
        to: newIndex,
        path: filePaths[newIndex]
    });

    clearVideoError();
    updateVideoElement(newConfig);
}

function showVideoError(message) {
    const errorContainer = $('#emoji-browser-video-error');
    const errorMessage = $('#emoji-browser-video-error-message');

    errorMessage.text(message);
    errorContainer.css('display', 'block').hide().slideDown(200);
}

function clearVideoError() {
    const errorContainer = $('#emoji-browser-video-error');
    if (errorContainer.length && errorContainer.is(':visible')) {
        errorContainer.slideUp(200);
    }
}

function initializeVideoErrorHandling() {
    const closeBtn = $('#emoji-browser-video-error-close');
    if (closeBtn.length) {
        closeBtn.on('click', function() {
            clearVideoError();
        });
    }
}

function updateVideoElement(tempConfig) {
    const config = tempConfig || getActiveVideoConfig();
    const video = $('#emoji-video-element')[0];

    if (!video) return;

    if (config.filePath) {
        if (video.src !== config.filePath) {
            video.src = config.filePath;
            video.preload = 'metadata';
        }
        video.autoplay = config.autoPlay;
        video.loop = config.loop;
        video.muted = config.muted;
    } else {
        video.pause();
        if (video.src && video.src !== window.location.href && video.getAttribute('src') !== '') {
            video.removeAttribute('src');
            video.load();
        }
    }
}

function preloadVideo(filePath) {
    if (!filePath || videoCache.has(filePath)) return;

    videoCache.set(filePath, true);

    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = filePath;
}

function updateVideoSettingsPanel() {
    const config = getActiveVideoConfig();

    $('#emoji-browser-video-enabled').prop('checked', config.enabled);
    $('#emoji-browser-video-path').val('');
    $('#emoji-browser-video-x').val(config.position?.x || 100);
    $('#emoji-browser-video-y').val(config.position?.y || 300);
    $('#emoji-browser-video-width').val(config.size?.width || 320);
    $('#emoji-browser-video-height').val(config.size?.height || 180);
    $('#emoji-browser-video-autoplay').prop('checked', config.autoPlay);
    $('#emoji-browser-video-loop').prop('checked', config.loop);
    $('#emoji-browser-video-muted').prop('checked', config.muted);

    renderVideoList();
}

function renderVideoList() {
    const config = getActiveVideoConfig();
    const listContainer = $('#emoji-browser-video-list');
    const countLabel = $('#emoji-browser-video-count');
    const filePaths = config.filePaths || [];

    countLabel.text(`共 ${filePaths.length} 个视频`);

    if (filePaths.length === 0) {
        listContainer.html('<div style="color: rgba(255,255,255,0.4); text-align: center; padding: 20px; font-size: 13px;">暂无视频，请添加</div>');
        return;
    }

    let html = '';
    filePaths.forEach((path, index) => {
        const fileName = path.split('/').pop() || path;
        const isCurrentVideo = index === config.currentIndex;
        html += `
            <div class="video-list-item ${isCurrentVideo ? 'video-list-item-active' : ''}" data-path="${path}">
                <span class="video-list-item-icon">${isCurrentVideo ? '▶️' : '🎬'}</span>
                <span class="video-list-item-name" title="${fileName}">${fileName}</span>
                <div class="video-list-item-actions">
                    <button class="video-preview-btn" data-path="${path}">
                        <i class="fa-solid fa-eye"></i> 预览
                    </button>
                    <button class="video-remove-btn" data-path="${path}">
                        <i class="fa-solid fa-trash"></i> 删除
                    </button>
                </div>
            </div>
        `;
    });

    listContainer.html(html);

    listContainer.find('.video-remove-btn').on('click', function() {
        const path = $(this).data('path');
        if (confirm('确定要删除这个视频吗？')) {
            const remaining = removeVideoFromSubCharacter(path);
            renderVideoList();
            const config = getActiveVideoConfig();
            if (remaining > 0 && config.enabled) {
                updateVideoElement(config);
                updateVideoLockStatus();
            } else {
                toggleVideoVisibility(false);
            }
            toastr.success('视频已删除', '提示');
        }
    });

    listContainer.find('.video-preview-btn').on('click', function() {
        const path = $(this).data('path');
        const config = getActiveVideoConfig();
        const tempConfig = {
            ...config,
            filePath: path,
        };
        const wrapper = $('#emoji-video-wrapper');
        wrapper.show();
        updateVideoPosition();
        updateVideoSize();
        updateVideoLockStatus();
        clearVideoError();
        updateVideoElement(tempConfig);
    });
}

function toggleVideoVisibility(show, config) {
    const activeConfig = config || getActiveVideoConfig();
    const wrapper = $('#emoji-video-wrapper');
    const video = $('#emoji-video-element')[0];

    const hasVideo = activeConfig.filePath || (activeConfig.filePaths && activeConfig.filePaths.length > 0);

    if (show && hasVideo) {
        wrapper.show();
        updateVideoPosition();
        updateVideoSize();
        updateVideoLockStatus();
        updateVideoElement(activeConfig);
    } else {
        wrapper.hide();
        if (video) {
            video.pause();
            if (video.src && video.src !== window.location.href && video.getAttribute('src') !== '') {
                video.removeAttribute('src');
                video.load();
            }
        }
    }
}

let videoDragInitialized = false;
const videoCache = new Map();
let pendingVideoLoad = null;

function initializeVideoDrag() {
    if (videoDragInitialized) return;
    videoDragInitialized = true;

    const wrapper = $('#emoji-video-wrapper');
    const container = $('#emoji-video-container');
    const dragHandle = $('.emoji-video-drag-handle');
    const resizeHandle = $('.emoji-video-resize-handle');
    const lockBtn = $('#emoji-video-lock-btn');
    const randomBtn = $('#emoji-video-random-btn');

    let isDragging = false;
    let isResizing = false;
    let startX, startY, startWidth, startHeight, startLeft, startTop;

    dragHandle.on('mousedown', function(e) {
        if ($(e.target).closest('.emoji-video-action-btn').length) return;
        const config = getActiveVideoConfig();
        if (config.locked) return;
        isDragging = true;
        container.addClass('video-dragging');
        startX = e.clientX;
        startY = e.clientY;
        startLeft = parseInt(wrapper.css('left')) || 0;
        startTop = parseInt(wrapper.css('top')) || 0;
        e.preventDefault();
    });

    resizeHandle.on('mousedown', function(e) {
        const config = getActiveVideoConfig();
        if (config.locked) return;
        isResizing = true;
        container.addClass('video-resizing');
        startX = e.clientX;
        startY = e.clientY;
        startWidth = parseInt(wrapper.css('width')) || 320;
        startHeight = parseInt(wrapper.css('height')) || 180;
        e.preventDefault();
    });

    lockBtn.on('click', function(e) {
        e.stopPropagation();
        const config = getActiveVideoConfig();
        saveActiveVideoConfig({
            locked: !config.locked,
        });
        updateVideoLockStatus();
    });

    randomBtn.on('click', function(e) {
        e.stopPropagation();
        randomSwitchVideo();
    });

    randomBtn.on('mousedown', function(e) {
        e.stopPropagation();
    });

    $(document).on('mousemove.emoji-video', function(e) {
        if (isDragging) {
            const config = getActiveVideoConfig();
            if (config.locked) return;
            const deltaX = e.clientX - startX;
            const deltaY = e.clientY - startY;
            const newLeft = Math.max(0, startLeft + deltaX);
            const newTop = Math.max(0, startTop + deltaY);
            wrapper.css({
                left: `${newLeft}px`,
                top: `${newTop}px`,
            });
            saveActiveVideoConfig({
                position: { x: newLeft, y: newTop },
            });
        } else if (isResizing) {
            const config = getActiveVideoConfig();
            if (config.locked) return;
            const deltaX = e.clientX - startX;
            const deltaY = e.clientY - startY;
            const newWidth = Math.max(100, startWidth + deltaX);
            const newHeight = Math.max(100, startHeight + deltaY);
            wrapper.css({
                width: `${newWidth}px`,
                height: `${newHeight}px`,
            });
            container.css({
                width: `${newWidth}px`,
                height: `${newHeight}px`,
            });
            saveActiveVideoConfig({
                size: { width: newWidth, height: newHeight },
            });
        }
    });

    $(document).on('mouseup.emoji-video', function() {
        isDragging = false;
        isResizing = false;
        container.removeClass('video-dragging video-resizing');
    });
}

async function updateSettingsVisibility() {
    const context = getContext();
    const hasCharacter = context.characterId !== undefined || context.groupId;

    if (hasCharacter) {
        $('#emoji_test_no_chat').hide();
        $('#emoji_test_open_chat').show();
        await loadCharacterSprites();
    } else {
        $('#emoji_test_no_chat').show();
        $('#emoji_test_open_chat').hide();
    }
}

function addExpressionImage() {
    if ($('#expression-wrapper').length === 0) {
        $('body').append(`
            <div id="expression-wrapper">
                <div id="expression-holder" class="expression-holder">
                    <img id="expression-image" class="expression" />
                </div>
            </div>
        `);
    }

    // emoji-test 自有的 UI 元素：即使 #expression-wrapper 已被自带 expressions 扩展创建，
    // 以下元素也必须独立添加，否则骰子按钮、视频播放器等都不会出现在 DOM 中
    if ($('#emoji-free-mode-wrapper').length === 0) {
        $('body').append(`
            <div id="emoji-free-mode-wrapper" style="display: none; position: fixed; z-index: 1000; padding: 0; margin: 0;">
                <div id="emoji-free-mode-container" style="position: absolute; width: 200px; height: 200px; background: rgba(0,0,0,0.1); border: 2px solid #4CAF50; border-radius: 8px; cursor: move; overflow: hidden; padding: 0; margin: 0;">
                    <div class="emoji-free-mode-drag-handle" style="position: absolute; top: 0; left: 0; right: 0; height: 24px; background: #4CAF50; cursor: move; display: flex; align-items: center; justify-content: space-between; border-top-left-radius: 6px; border-top-right-radius: 6px; z-index: 2; padding: 0 8px;">
                        <span style="color: white; font-size: 12px; font-weight: bold;">📌</span>
                        <div id="emoji-free-mode-lock-btn" title="锁定/解锁" style="color: white; font-size: 14px; cursor: pointer;">🔓</div>
                    </div>
                    <img id="emoji-free-mode-image" style="width: 100%; height: calc(100% - 24px); object-fit: contain; position: absolute; top: 24px; left: 0; right: 0;" />
                    <div class="emoji-free-mode-resize-handle" style="position: absolute; bottom: 0; right: 0; width: 24px; height: 24px; background: #2E7D32; cursor: nwse-resize; border-bottom-right-radius: 6px; display: flex; align-items: center; justify-content: center; z-index: 2;">
                        <span style="color: white; font-size: 14px;">↘</span>
                    </div>
                    <div id="emoji-free-mode-sprite-list" class="emoji-free-mode-sprite-list" style="display: none; position: absolute; bottom: 0; left: 0; right: 0; background: rgba(0,0,0,0.85); max-height: 80px; overflow-y: auto; padding: 4px; gap: 4px;"></div>
                </div>
            </div>
            <div id="emoji-video-wrapper" style="display: none; position: fixed; z-index: 998; padding: 0; margin: 0;">
                <div id="emoji-video-container">
                    <div class="emoji-video-drag-handle">
                        <span class="emoji-video-title">🎬 视频播放器</span>
                        <div class="emoji-video-handle-actions">
                            <div id="emoji-video-random-btn" class="emoji-video-action-btn" title="随机切换视频">🎲</div>
                            <div id="emoji-video-lock-btn" class="emoji-video-action-btn" title="锁定/解锁">🔓</div>
                        </div>
                    </div>
                    <video id="emoji-video-element" controls></video>
                    <div class="emoji-video-resize-handle"></div>
                </div>
            </div>
            <div id="emoji-random-switch-btn" style="display: none; position: fixed; z-index: 999; width: 56px; height: 56px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 14px; box-shadow: 0 6px 20px rgba(102, 126, 234, 0.5); cursor: move; flex-direction: column; align-items: center; justify-content: center; color: white; user-select: none; transition: all 0.25s ease;" title="点击打开图片浏览窗口">
                <span style="font-size: 24px;">🎲</span>
                <div id="emoji-random-switch-label" style="position: relative; margin-top: 2px; background: rgba(0,0,0,0.4); color: white; font-size: 11px; font-weight: 600; padding: 1px 8px; border-radius: 8px; white-space: nowrap; pointer-events: none;">表情</div>
            </div>
            <div id="emoji-image-browser-overlay" style="display: none; position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.85); z-index: 2000; align-items: center; justify-content: center; backdrop-filter: blur(8px);">
                <div id="emoji-image-browser-window" style="position: relative; width: 90%; max-width: 1300px; height: 88%; background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 25px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.08);">
                    <div id="emoji-image-browser-header" style="display: flex; align-items: center; justify-content: space-between; padding: 16px 24px; background: rgba(0,0,0,0.3); backdrop-filter: blur(10px); border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <div style="width: 36px; height: 36px; background: linear-gradient(135deg, #667eea, #764ba2); border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 18px;">🖼️</div>
                            <span style="color: white; font-size: 16px; font-weight: 600;">表情图片浏览器</span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <div class="emoji-browser-select-wrapper">
                                <select id="emoji-browser-character-select" class="emoji-browser-select" style="padding: 10px 36px 10px 16px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08); color: #ffffff; font-size: 14px; font-weight: 600; cursor: pointer; outline: none; appearance: none;">
                                    <option value="">选择角色...</option>
                                </select>
                                <span class="emoji-browser-select-arrow">▼</span>
                            </div>
                            <div id="emoji-image-browser-close" style="width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #aaa; font-size: 18px; border-radius: 8px; transition: all 0.2s;">✕</div>
                        </div>
                    </div>
                    <div id="emoji-image-browser-toolbar" style="display: flex; align-items: center; gap: 16px; padding: 10px 24px; background: rgba(0,0,0,0.2); border-bottom: 1px solid rgba(255,255,255,0.04); flex-wrap: wrap;">
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <span style="color: rgba(255,255,255,0.8); font-size: 14px; font-weight: 600;">上传到:</span>
                            <div class="emoji-browser-select-wrapper">
                                <select id="emoji-browser-upload-expression" class="emoji-browser-select" style="padding: 10px 36px 10px 16px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08); color: #ffffff; font-size: 14px; font-weight: 600; cursor: pointer; outline: none; appearance: none;">
                                    <option value="">选择类别...</option>
                                </select>
                                <span class="emoji-browser-select-arrow">▼</span>
                            </div>
                            <button id="emoji-browser-upload-btn" style="padding: 10px 18px; border-radius: 10px; border: none; background: linear-gradient(135deg, #4CAF50, #66BB6A); color: white; font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.25s ease; box-shadow: 0 4px 12px rgba(76, 175, 80, 0.3);">📤 上传图片</button>
                        </div>
                        <div class="emoji-browser-preset-btn-group">
                            <button id="emoji-browser-load-preset" class="emoji-browser-preset-btn" title="从预设库加载表情到当前角色">
                                <i class="fa-solid fa-book-open"></i> 加载预设
                            </button>
                            <button id="emoji-browser-save-preset" class="emoji-browser-preset-btn primary" title="将当前表情保存为预设">
                                <i class="fa-solid fa-bookmark"></i> 保存预设
                            </button>
                            <button id="emoji-browser-manage-presets" class="emoji-browser-preset-btn" title="管理预设库（查看/删除）">
                                <i class="fa-solid fa-list"></i> 预设管理
                            </button>
                        </div>
                        <div style="flex: 1;"></div>
                    </div>
                    <div id="emoji-image-browser-filter-scroll" style="display: flex; gap: 8px; padding: 12px 24px; background: rgba(0,0,0,0.15); overflow-x: auto; white-space: nowrap;">
                    </div>
                    <div id="emoji-image-browser-content" style="flex: 1; overflow-y: auto; padding: 20px; display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 14px;">
                    </div>
                    <div id="emoji-image-browser-video-section" style="display: none; padding: 16px 24px; background: rgba(255,152,0,0.05); border-top: 1px solid rgba(255,152,0,0.2);">
                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px;">
                            <div style="display: flex; align-items: center; gap: 12px;">
                                <div style="width: 28px; height: 28px; background: linear-gradient(135deg, #FF9800, #F57C00); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 14px;">🎬</div>
                                <span style="color: #FF9800; font-size: 15px; font-weight: 600;">视频展示设置</span>
                            </div>
                            <div id="emoji-browser-video-count" style="color: rgba(255,255,255,0.6); font-size: 13px;"></div>
                        </div>
                        <div style="display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; margin-bottom: 14px;">
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <label style="color: rgba(255,255,255,0.8); font-size: 14px; font-weight: 600;">启用:</label>
                                <input id="emoji-browser-video-enabled" type="checkbox" style="width: 18px; height: 18px; cursor: pointer;">
                            </div>
                            <div style="display: flex; flex-direction: column; gap: 4px;">
                                <label style="color: rgba(255,255,255,0.8); font-size: 14px; font-weight: 600;">添加视频:</label>
                                <div style="display: flex; gap: 8px; align-items: center;">
                                    <input id="emoji-browser-video-path" type="text" placeholder="点击📂按钮选择视频文件" style="flex: 1; padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08); color: white; font-size: 13px; min-width: 200px;">
                                    <button id="emoji-browser-video-select-btn" style="padding: 8px 16px; border-radius: 8px; border: none; background: linear-gradient(135deg, #FF9800, #F57C00); color: white; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.25s ease;">📂 选择</button>
                                    <button id="emoji-browser-video-add-btn" style="padding: 8px 16px; border-radius: 8px; border: 1px solid rgba(76,175,80,0.4); background: rgba(76,175,80,0.1); color: #4CAF50; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.25s ease;">➕ 添加</button>
                                    <input type="file" id="emoji-browser-video-file-input" accept="video/*" multiple hidden>
                                </div>
                            </div>
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <label style="color: rgba(255,255,255,0.8); font-size: 14px; font-weight: 600;">位置:</label>
                                <input id="emoji-browser-video-x" type="number" placeholder="X" style="width: 60px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08); color: white; font-size: 13px;">
                                <input id="emoji-browser-video-y" type="number" placeholder="Y" style="width: 60px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08); color: white; font-size: 13px;">
                            </div>
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <label style="color: rgba(255,255,255,0.8); font-size: 14px; font-weight: 600;">尺寸:</label>
                                <input id="emoji-browser-video-width" type="number" placeholder="宽" style="width: 60px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08); color: white; font-size: 13px;">
                                <input id="emoji-browser-video-height" type="number" placeholder="高" style="width: 60px; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08); color: white; font-size: 13px;">
                            </div>
                            <div style="display: flex; gap: 16px; align-items: center;">
                                <label style="display: flex; align-items: center; gap: 6px; color: rgba(255,255,255,0.8); font-size: 13px;">
                                    <input id="emoji-browser-video-autoplay" type="checkbox" style="width: 16px; height: 16px; cursor: pointer;">
                                    <span>自动播放</span>
                                </label>
                                <label style="display: flex; align-items: center; gap: 6px; color: rgba(255,255,255,0.8); font-size: 13px;">
                                    <input id="emoji-browser-video-loop" type="checkbox" style="width: 16px; height: 16px; cursor: pointer;">
                                    <span>循环播放</span>
                                </label>
                                <label style="display: flex; align-items: center; gap: 6px; color: rgba(255,255,255,0.8); font-size: 13px;">
                                    <input id="emoji-browser-video-muted" type="checkbox" style="width: 16px; height: 16px; cursor: pointer;">
                                    <span>静音播放</span>
                                </label>
                            </div>
                        </div>
                        <div id="emoji-browser-video-list" style="max-height: 150px; overflow-y: auto; padding: 8px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.2);"></div>
                        <div id="emoji-browser-video-error" class="emoji-video-error-box" style="display: none;">
                            <span id="emoji-browser-video-error-icon" class="emoji-video-error-icon">⚠️</span>
                            <span id="emoji-browser-video-error-message"></span>
                            <button id="emoji-browser-video-error-close" class="emoji-video-error-close">✕</button>
                        </div>
                    </div>
                    <div id="emoji-image-browser-footer" style="padding: 14px 24px; background: rgba(0,0,0,0.3); backdrop-filter: blur(10px); border-top: 1px solid rgba(255,255,255,0.06); display: flex; align-items: center; justify-content: space-between;">
                        <div style="display: flex; align-items: center; gap: 14px;">
                            <span id="emoji-image-browser-stats" style="color: rgba(255,255,255,0.8); font-size: 14px; font-weight: 600;">共 0 张图片</span>
                            <button id="emoji-browser-select-mode-btn" class="emoji-select-mode-btn">☑️ 批量操作</button>
                        </div>
                        <div id="emoji-browser-pagination" class="emoji-pagination-container"></div>
                        <div style="display: flex; gap: 14px;">
                            <button id="emoji-browser-video-toggle-btn" style="padding: 10px 16px; border-radius: 10px; border: 1px solid rgba(255,152,0,0.4); background: rgba(255,152,0,0.1); color: #FF9800; font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.25s ease;">📹 视频设置</button>
                            <button id="emoji-browser-refresh-btn" style="padding: 10px 16px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05); color: rgba(255,255,255,0.8); font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.25s ease;">🔄 刷新</button>
                            <button id="emoji-browser-random-btn" style="padding: 10px 20px; border-radius: 10px; border: none; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.25s ease;">🎲 随机切换</button>
                        </div>
                    </div>
                    <div id="emoji-browser-batch-toolbar" class="emoji-batch-toolbar" style="display: none;">
                        <div class="emoji-batch-toolbar-info">
                            <span>已选择 <span id="emoji-batch-selected-count">0</span> 项</span>
                        </div>
                        <div class="emoji-batch-toolbar-actions">
                            <button id="emoji-batch-select-all-btn" class="emoji-batch-btn">全选当前页</button>
                            <button id="emoji-batch-change-category-btn" class="emoji-batch-btn emoji-batch-btn-category">📝 修改分类</button>
                            <button id="emoji-batch-delete-btn" class="emoji-batch-btn emoji-batch-btn-delete">🗑️ 批量删除</button>
                            <button id="emoji-batch-cancel-btn" class="emoji-batch-btn emoji-batch-btn-cancel">✕ 取消</button>
                        </div>
                    </div>
                </div>
            </div>
            <form>
                <input type="file" id="emoji_test_upload" name="emoji_test_upload" accept="image/*" hidden>
            </form>
        `);
    }

    initializeFreeModeDrag();
    initializeRandomSwitchBtn();
    initializeVideoDrag();
    initializeVideoErrorHandling();

    $('#emoji-video-element').on('error', function(e) {
        const video = this;
        const srcAttr = video.getAttribute('src');
        // 忽略因移除 src 或未设置有效 src 导致的虚假错误
        if (!srcAttr || srcAttr === '' || video.src === window.location.href) {
            clearVideoError();
            return;
        }
        console.error('EmojiTest: Video load error', e, 'src:', srcAttr);
        const config = getActiveVideoConfig();
        const filePath = config.filePath || srcAttr || '未知路径';
        showVideoError(`视频加载失败，请检查文件路径是否正确: ${filePath}`);
    });

    $('#emoji-video-element').on('loadedmetadata', function() {
        console.log('EmojiTest: Video loaded successfully');
        clearVideoError();
    });

    initializeImageBrowser();
}

let browserCurrentSpriteFolder = '';
const BROWSER_PAGE_SIZE = 14;
let browserCurrentPage = 1;
let browserSelectMode = false;
let browserSelectedItems = new Set();
let browserFilteredImages = [];
let browserCurrentFilter = 'all';

function initializeImageBrowser() {
    const overlay = $('#emoji-image-browser-overlay');
    const closeBtn = $('#emoji-image-browser-close');
    const randomBtn = $('#emoji-browser-random-btn');
    const refreshBtn = $('#emoji-browser-refresh-btn');
    const uploadBtn = $('#emoji-browser-upload-btn');
    const charSelect = $('#emoji-browser-character-select');
    const expressionSelect = $('#emoji-browser-upload-expression');
    const uploadInput = $('#emoji_test_upload');

    closeBtn.on('click', () => {
        overlay.hide();
    });

    overlay.on('click', (e) => {
        if (e.target === overlay[0]) {
            overlay.hide();
        }
    });

    randomBtn.on('click', () => {
        switchToRandomSprite();
    });

    $('#emoji-browser-video-toggle-btn').on('click', () => {
        $('#emoji-image-browser-video-section').toggle();
        renderVideoList();
    });

    $('#emoji-browser-video-select-btn').on('click', () => {
        $('#emoji-browser-video-file-input').click();
    });

    $('#emoji-browser-video-add-btn').on('click', function() {
        const path = $('#emoji-browser-video-path').val().trim();
        if (!path) {
            showVideoError('请先选择视频文件或输入路径');
            return;
        }
        clearVideoError();
        if (addVideoToSubCharacter(path)) {
            $('#emoji-browser-video-path').val('');
            renderVideoList();
            const config = getActiveVideoConfig();
            if (config.enabled) {
                updateVideoElement(config);
                updateVideoLockStatus();
            }
            toastr.success('视频已添加', '提示');
        }
    });

    $('#emoji-browser-video-file-input').on('change', async function(e) {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        try {
            const selectBtn = $('#emoji-browser-video-select-btn');
            const addBtn = $('#emoji-browser-video-add-btn');
            selectBtn.prop('disabled', true).text('上传中...');
            addBtn.prop('disabled', true);

            const spriteFolderName = getSpriteFolderName();
            const uploadedUrls = [];

            for (const file of files) {
                try {
                    const spriteName = await generateVideoSpriteName(spriteFolderName);
                    const result = await uploadVideoFile(spriteFolderName, file, spriteName);
                    if (result && result.url) {
                        uploadedUrls.push(result.url);
                    }
                } catch (error) {
                    console.error('EmojiTest: Video upload error', file.name, error);
                }
            }

            if (uploadedUrls.length > 0) {
                const preset = getCurrentCharacterPreset();
                const subChar = preset.selectedSubCharacter;
                if (subChar) {
                    const existingConfig = preset.subCharacterVideos[subChar] || {};
                    const existingPaths = existingConfig.filePaths || [];

                    for (const url of uploadedUrls) {
                        if (!existingPaths.includes(url)) {
                            existingPaths.push(url);
                        }
                    }

                    preset.subCharacterVideos[subChar] = {
                        ...existingConfig,
                        enabled: true,
                        filePaths: existingPaths,
                    };

                    await saveCurrentCharacterPreset(preset);
                }
                $('#emoji-browser-video-path').val('');
                renderVideoList();

                for (const url of uploadedUrls) {
                    preloadVideo(url);
                }

                const config = getActiveVideoConfig();
                if (config.enabled) {
                    setTimeout(() => {
                        updateVideoElement(config);
                        updateVideoLockStatus();
                    }, 50);
                }
                clearVideoError();
                toastr.success(`成功上传 ${uploadedUrls.length} 个视频`, '提示');
            } else {
                throw new Error('所有视频上传失败');
            }
        } catch (error) {
            console.error('EmojiTest: Video upload error', error);
            showVideoError('视频上传失败: ' + error.message);
        } finally {
            const selectBtn = $('#emoji-browser-video-select-btn');
            const addBtn = $('#emoji-browser-video-add-btn');
            selectBtn.prop('disabled', false).text('📂 选择');
            addBtn.prop('disabled', false);
            $(this).val('');
        }
    });

    $('#emoji-browser-video-x, #emoji-browser-video-y').on('change', () => {
        saveActiveVideoConfig({
            position: {
                x: parseInt($('#emoji-browser-video-x').val()) || 100,
                y: parseInt($('#emoji-browser-video-y').val()) || 300,
            },
        });
        updateVideoPosition();
    });

    $('#emoji-browser-video-width, #emoji-browser-video-height').on('change', () => {
        saveActiveVideoConfig({
            size: {
                width: parseInt($('#emoji-browser-video-width').val()) || 320,
                height: parseInt($('#emoji-browser-video-height').val()) || 180,
            },
        });
        updateVideoSize();
    });

    $('#emoji-browser-video-autoplay').on('change', function() {
        const config = getActiveVideoConfig();
        saveActiveVideoConfig({
            autoPlay: $(this).prop('checked'),
            filePaths: config.filePaths,
        });
        updateVideoElement(config);
    });

    $('#emoji-browser-video-loop').on('change', function() {
        const config = getActiveVideoConfig();
        saveActiveVideoConfig({
            loop: $(this).prop('checked'),
            filePaths: config.filePaths,
        });
        updateVideoElement(config);
    });

    $('#emoji-browser-video-muted').on('change', function() {
        const config = getActiveVideoConfig();
        saveActiveVideoConfig({
            muted: $(this).prop('checked'),
            filePaths: config.filePaths,
        });
        updateVideoElement(config);
    });

    $('#emoji-browser-video-enabled').on('change', function() {
        saveActiveVideoConfig({
            enabled: $(this).prop('checked'),
        });
        toggleVideoVisibility($(this).prop('checked'));
    });

    refreshBtn.on('click', async () => {
        await openImageBrowser();
    });

    charSelect.on('change', async () => {
        const charName = charSelect.val();
        if (charName) {
            const preset = getCurrentCharacterPreset();
            preset.selectedSubCharacter = charName;
            saveCurrentCharacterPreset(preset);
            browserCurrentSpriteFolder = getSpriteFolderName();
            await refreshBrowserForCharacter(browserCurrentSpriteFolder);
        }
    });

    uploadBtn.on('click', () => {
        const expression = expressionSelect.val();
        if (!expression) {
            toastr.warning('请先选择上传类别！', '提示');
            return;
        }
        openBrowserBatchUpload(expression);
    });

    $(document).on('click', '.emoji-browser-delete-btn', async function(e) {
        e.stopPropagation();
        const expression = $(this).data('expression');
        const fileName = $(this).data('filename');

        if (confirm(`确定要删除这张图片吗？`)) {
            const name = browserCurrentSpriteFolder || getSpriteFolderName();
            try {
                await deleteImage(name, expression, fileName);
                toastr.success('图片已删除', '删除成功');
                await refreshBrowserForCharacter(name);
            } catch (error) {
                toastr.error('删除失败: ' + error.message, '错误');
            }
        }
    });

    $(document).on('click', '.emoji-browser-image-item', function() {
        if (browserSelectMode) return;
        const expression = $(this).data('expression');
        const fileName = $(this).data('filename');
        selectExpression(expression, fileName);
        overlay.hide();
    });

    $(document).on('click', '.emoji-filter-btn', function() {
        const filter = $(this).data('filter');
        filterImages(filter);
    });

    $('#emoji-browser-load-preset').on('click', async () => {
        await loadExpressionPresetLibrary();
        if (expressionPresetLibrary.length === 0) {
            showPresetToast('预设库为空，请先保存预设', 'info');
            return;
        }
        const presetName = await showPresetPickerModal();
        if (presetName) {
            const applied = applyExpressionPresetToCharacter(presetName);
            if (applied) {
                const preset = getCurrentCharacterPreset();
                $('#emoji_test_use_custom_expr').prop('checked', true);
                $('#emoji_test_custom_expr_section').show();
                renderCustomExpressionList();
                populatePresetSelector();
                refreshExpressionUI();
                populateExpressionSelect($('#emoji-browser-upload-expression'));
                openImageBrowser();
                showPresetToast(`已加载预设: ${presetName}`, 'success');
            }
        }
    });

    $('#emoji-browser-save-preset').on('click', async () => {
        const activeExpressions = getActiveExpressionsList();
        if (activeExpressions.length === 0) {
            showPresetToast('当前没有表情可保存', 'error');
            return;
        }
        const name = await showInputModal('保存为预设', '输入预设名称...', `预设-${new Date().toLocaleDateString()}`);
        if (!name) return;

        const translations = {};
        activeExpressions.forEach(exp => {
            translations[exp] = translateExpression(exp);
        });

        const result = await saveExpressionPresetToLibrary(name, activeExpressions, translations);
        if (result.success) {
            const preset = getCurrentCharacterPreset();
            preset.expressionPresetName = name;
            saveCurrentCharacterPreset(preset);
            populatePresetSelector();
            showPresetToast(`预设 "${name}" 保存成功`, 'success');
        } else {
            showPresetToast(result.error || '保存预设失败', 'error');
        }
    });

    $('#emoji-browser-manage-presets').on('click', () => {
        showExpressionPresetManager();
    });

    $('#emoji-browser-select-mode-btn').on('click', () => {
        toggleSelectMode();
    });

    $('#emoji-batch-select-all-btn').on('click', () => {
        toggleSelectAllCurrentPage();
    });

    $('#emoji-batch-delete-btn').on('click', () => {
        batchDelete();
    });

    $('#emoji-batch-change-category-btn').on('click', () => {
        batchChangeCategory();
    });

    $('#emoji-batch-cancel-btn').on('click', () => {
        toggleSelectMode();
    });

    $(document).on('click', '.emoji-browser-checkbox', function(e) {
        e.stopPropagation();
        const fileName = $(this).data('filename');
        toggleItemSelection(fileName);
    });

    $(document).on('click', '.emoji-selectable', function(e) {
        if ($(e.target).closest('.emoji-browser-checkbox').length) return;
        const fileName = $(this).data('filename');
        toggleItemSelection(fileName);
    });
}

async function showPresetPickerModal() {
    return new Promise(async (resolve) => {
        const modalId = 'emoji_test_preset_picker_modal';
        $(`#${modalId}`).remove();

        await loadExpressionPresetLibrary();

        const modalHtml = `
            <div id="${modalId}" style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.85); z-index: 99999; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(4px);">
                <div style="background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%); border-radius: 16px; padding: 24px; min-width: 480px; max-width: 680px; max-height: 80vh; display: flex; flex-direction: column; box-shadow: 0 25px 80px rgba(0,0,0,0.6);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                        <h2 style="color: white; margin: 0; font-size: 17px; font-weight: 600; display: flex; align-items: center; gap: 10px;">
                            <span style="width: 36px; height: 36px; background: linear-gradient(135deg, #667eea, #764ba2); border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 16px;">📖</span>
                            选择预设
                        </h2>
                        <button id="${modalId}_close" style="background: rgba(255,255,255,0.08); border: none; color: rgba(255,255,255,0.7); font-size: 18px; cursor: pointer; border-radius: 10px; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; transition: all 0.25s;">✕</button>
                    </div>
                    <div style="color: rgba(255,255,255,0.6); font-size: 13px; margin-bottom: 12px;">
                        选择一个预设应用到当前角色（将替换当前表情集合）
                    </div>
                    <div id="${modalId}_list" style="flex: 1; overflow-y: auto; max-height: 400px;"></div>
                </div>
            </div>
        `;

        $('body').append(modalHtml);
        const $modal = $(`#${modalId}`);
        const $list = $(`#${modalId}_list`);

        if (expressionPresetLibrary.length === 0) {
            $list.append('<div style="padding: 40px; text-align: center; color: rgba(255,255,255,0.4);">暂无预设可用</div>');
        } else {
            expressionPresetLibrary.forEach(preset => {
                const item = $(`
                    <div class="emoji-test-preset-item" data-preset-name="${preset.name}" style="cursor: pointer;">
                        <div class="emoji-test-preset-item-content">
                            <div class="emoji-test-preset-item-name">
                                <i class="fa-solid fa-bookmark" style="color: #a5b4fc; font-size: 13px;"></i>
                                ${preset.name}
                            </div>
                            <div class="emoji-test-preset-item-meta">
                                <span>${preset.expressions.length} 个表情</span>
                                <span class="emoji-test-preset-item-meta-dot"></span>
                                <span>${preset.translations ? Object.keys(preset.translations).length : 0} 个翻译</span>
                            </div>
                            <div class="emoji-test-preset-item-preview">
                                ${preset.expressions.slice(0, 5).map(e => `<span class="emoji-test-preset-tag">${preset.translations?.[e] || e}</span>`).join('')}
                                ${preset.expressions.length > 5 ? `<span class="emoji-test-preset-tag emoji-test-preset-tag-more">+${preset.expressions.length - 5}</span>` : ''}
                            </div>
                        </div>
                        <div class="emoji-test-preset-item-actions">
                            <button class="emoji-test-preset-apply-btn" data-name="${preset.name}">
                                <i class="fa-solid fa-check"></i> 应用
                            </button>
                        </div>
                    </div>
                `);
                $list.append(item);
            });
        }

        const cleanup = (result = null) => {
            $modal.remove();
            $(document).off(`keydown.${modalId}`);
            resolve(result);
        };

        $(`#${modalId}_close`).on('click', () => cleanup(null));

        $modal.on('click', (e) => {
            if (e.target === e.currentTarget) cleanup(null);
        });

        $(document).on('keydown.' + modalId, (e) => {
            if (e.key === 'Escape') cleanup(null);
        });

        $list.on('click', '.emoji-test-preset-item', function (e) {
            e.stopPropagation();
            const name = $(this).data('preset-name');
            cleanup(name);
        });

        $list.on('click', '.emoji-test-preset-apply-btn', function (e) {
            e.stopPropagation();
            const name = $(this).data('name');
            cleanup(name);
        });
    });
}

async function openBrowserBatchUpload(expression) {
    const modalHtml = `
        <div id="emoji_test_browser_batch_upload_modal" style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.85); z-index: 99999; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(4px); pointer-events: auto; overflow: hidden;">
            <div style="background: #1e1e2e; border-radius: 16px; padding: 24px; width: 90%; max-width: 520px; box-shadow: 0 20px 60px rgba(0,0,0,0.7); border: 1px solid #3a3a4a; z-index: 99999; position: relative;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                    <h3 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 600;">批量上传表情图片</h3>
                    <button id="emoji_test_browser_batch_upload_close" style="background: rgba(255,255,255,0.1); border: none; color: #cccccc; font-size: 22px; cursor: pointer; border-radius: 8px; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; transition: all 0.2s;" title="关闭">&times;</button>
                </div>

                <div style="margin-bottom: 20px;">
                    <label style="display: block; margin-bottom: 10px; color: #ffffff; font-weight: 600; font-size: 14px;">表情类型</label>
                    <div style="padding: 12px; border-radius: 10px; border: 1px solid #4a4a5a; background: #2a2a3a; color: #ffffff; font-size: 14px;">${translateExpression(expression)}</div>
                    <input type="hidden" id="emoji_test_browser_batch_expression" value="${expression}">
                </div>

                <div style="margin-bottom: 20px;">
                    <label style="display: block; margin-bottom: 10px; color: #ffffff; font-weight: 600; font-size: 14px;">选择图片文件</label>
                    <div id="emoji_test_browser_batch_drop_zone" style="border: 2px dashed #5a5a6a; border-radius: 12px; padding: 40px; text-align: center; cursor: pointer; transition: all 0.3s; background: #252535;">
                        <i class="fa-solid fa-upload" style="font-size: 48px; color: #667eea; margin-bottom: 15px; display: block;"></i>
                        <p style="color: #e0e0e0; margin: 0; font-size: 15px; font-weight: 500;">点击或拖拽图片到此处</p>
                        <p style="color: #888899; font-size: 13px; margin-top: 8px;">支持多选，支持 jpg、png、gif 格式</p>
                    </div>
                    <input type="file" id="emoji_test_browser_batch_files" accept="image/*" multiple hidden>
                </div>

                <div id="emoji_test_browser_batch_file_list" style="max-height: 180px; overflow-y: auto; margin-bottom: 20px; display: none;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <p style="color: #e0e0e0; font-size: 14px; margin: 0;">已选择 <span id="emoji_test_browser_batch_file_count" style="color: #667eea; font-weight: 600;">0</span> 个文件</p>
                        <button id="emoji_test_browser_batch_clear_all" style="background: none; border: none; color: #ff6b6b; font-size: 12px; cursor: pointer; text-decoration: underline;">清空全部</button>
                    </div>
                    <div id="emoji_test_browser_batch_files_inner"></div>
                </div>

                <div style="display: flex; gap: 12px;">
                    <button id="emoji_test_browser_batch_upload_cancel" style="flex: 1; padding: 14px; border-radius: 10px; border: 1px solid #4a4a5a; background: #2a2a3a; color: #ffffff; cursor: pointer; transition: all 0.2s; font-size: 14px; font-weight: 500;">
                        取消
                    </button>
                    <button id="emoji_test_browser_batch_upload_start" style="flex: 2; padding: 14px; border-radius: 10px; border: none; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; cursor: pointer; transition: all 0.2s; font-size: 14px; font-weight: 600; opacity: 0.6; cursor: not-allowed;" disabled>
                        开始上传
                    </button>
                </div>

                <div id="emoji_test_browser_batch_upload_progress" style="margin-top: 20px; display: none;">
                    <div style="display: flex; justify-content: space-between; color: #e0e0e0; font-size: 13px; margin-bottom: 8px;">
                        <span>上传进度</span>
                        <span id="emoji_test_browser_batch_progress_text" style="color: #667eea; font-weight: 600;">0%</span>
                    </div>
                    <div style="height: 10px; background: #2a2a3a; border-radius: 5px; overflow: hidden;">
                        <div id="emoji_test_browser_batch_progress_bar" style="height: 100%; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); width: 0%; transition: width 0.3s;"></div>
                    </div>
                    <p id="emoji_test_browser_batch_upload_status" style="color: #888899; font-size: 12px; margin-top: 8px; text-align: center;"></p>
                </div>
            </div>
        </div>
    `;

    $('body').append(modalHtml);

    const modal = $('#emoji_test_browser_batch_upload_modal');
    const dropZone = $('#emoji_test_browser_batch_drop_zone');
    const fileInput = $('#emoji_test_browser_batch_files');
    const fileList = $('#emoji_test_browser_batch_file_list');
    const filesInner = $('#emoji_test_browser_batch_files_inner');
    const uploadBtn = $('#emoji_test_browser_batch_upload_start');
    const progressArea = $('#emoji_test_browser_batch_upload_progress');
    const progressBar = $('#emoji_test_browser_batch_progress_bar');
    const progressText = $('#emoji_test_browser_batch_progress_text');
    const uploadStatus = $('#emoji_test_browser_batch_upload_status');

    let selectedFiles = [];

    const updateFileList = () => {
        filesInner.empty();
        selectedFiles.forEach((file, index) => {
            const size = (file.size / 1024).toFixed(1);
            const item = $(`
                <div style="display: flex; align-items: center; gap: 12px; padding: 10px; background: #2a2a3a; border-radius: 8px; margin-bottom: 6px; border: 1px solid #3a3a4a;">
                    <i class="fa-solid fa-image" style="color: #667eea; font-size: 16px; width: 20px;"></i>
                    <div style="flex: 1; min-width: 0;">
                        <p style="color: #ffffff; font-size: 13px; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${file.name}</p>
                        <p style="color: #888899; font-size: 11px; margin: 2px 0 0 0;">${size} KB</p>
                    </div>
                    <button class="emoji_test_browser_batch_remove_file" data-index="${index}" style="background: rgba(255,107,107,0.15); border: none; color: #ff6b6b; cursor: pointer; padding: 6px 10px; border-radius: 6px; transition: all 0.2s;" title="删除">
                        <i class="fa-solid fa-times"></i>
                    </button>
                </div>
            `);
            filesInner.append(item);
        });
        $('#emoji_test_browser_batch_file_count').text(selectedFiles.length);
        if (selectedFiles.length > 0) {
            uploadBtn.prop('disabled', false).css({ opacity: '1', cursor: 'pointer' });
        } else {
            uploadBtn.prop('disabled', true).css({ opacity: '0.6', cursor: 'not-allowed' });
        }

        if (selectedFiles.length > 0) {
            fileList.show();
        } else {
            fileList.hide();
        }
    };

    dropZone.on('click', () => {
        fileInput.trigger('click');
    });

    dropZone.on('dragover', (e) => {
        e.preventDefault();
        dropZone.css({ borderColor: '#667eea', background: 'rgba(102, 126, 234, 0.15)', transform: 'scale(1.02)' });
    });

    dropZone.on('dragleave', () => {
        dropZone.css({ borderColor: '#5a5a6a', background: '#252535', transform: 'scale(1)' });
    });

    dropZone.on('drop', (e) => {
        e.preventDefault();
        dropZone.css({ borderColor: '#5a5a6a', background: '#252535', transform: 'scale(1)' });
        const files = Array.from(e.originalEvent.dataTransfer.files).filter(f => f.type.startsWith('image/'));
        selectedFiles = [...selectedFiles, ...files];
        updateFileList();
    });

    fileInput.on('change', (e) => {
        const files = Array.from(e.target.files).filter(f => f.type.startsWith('image/'));
        selectedFiles = [...selectedFiles, ...files];
        updateFileList();
        e.target.value = '';
    });

    $(document).on('click', '.emoji_test_browser_batch_remove_file', function() {
        const index = parseInt($(this).data('index'));
        selectedFiles.splice(index, 1);
        updateFileList();
    });

    $('#emoji_test_browser_batch_clear_all').on('click', () => {
        selectedFiles = [];
        updateFileList();
    });

    $('#emoji_test_browser_batch_upload_close, #emoji_test_browser_batch_upload_cancel').on('click', () => {
        modal.remove();
    });

    uploadBtn.on('click', async () => {
        const expression = $('#emoji_test_browser_batch_expression').val();
        const name = browserCurrentSpriteFolder || getSpriteFolderName();

        if (!name) {
            toastr.warning('无法获取角色信息', '错误');
            return;
        }

        uploadBtn.prop('disabled', true).css({ opacity: '0.6', cursor: 'not-allowed' });
        progressArea.show();

        try {
            uploadStatus.text(`正在上传第 1/${selectedFiles.length} 个文件...`);

            const result = await batchUploadImages(name, expression, selectedFiles, (current, total) => {
                const percent = Math.round((current / total) * 100);
                progressBar.css('width', percent + '%');
                progressText.text(percent + '%');
                uploadStatus.text(`正在上传第 ${current}/${total} 个文件...`);
            });

            progressBar.css('width', '100%');
            progressText.text('100%');
            uploadStatus.text('上传完成！');

            setTimeout(() => {
                modal.remove();
                refreshBrowserForCharacter(name);

                if (result.failed === 0) {
                    toastr.success(`全部 ${result.success} 个文件上传成功！`, '上传完成');
                } else {
                    toastr.warning(`成功: ${result.success}, 失败: ${result.failed}`, '上传完成');
                }
            }, 800);
        } catch (error) {
            modal.remove();
            toastr.error('批量上传失败: ' + error.message, '错误');
            console.error('EmojiTest: Browser batch upload error:', error);
        }
    });

    modal.on('click', (e) => {
        if (e.target === modal[0]) {
            modal.remove();
        }
    });

    dropZone.on('mouseenter', () => {
        dropZone.css({ borderColor: '#667eea' });
    });

    dropZone.on('mouseleave', () => {
        dropZone.css({ borderColor: '#5a5a6a' });
    });
}

async function refreshBrowserForCharacter(charName) {
    const content = $('#emoji-image-browser-content');
    const filterScroll = $('#emoji-image-browser-filter-scroll');
    const stats = $('#emoji-image-browser-stats');

    content.empty();
    filterScroll.empty();

    await loadCharacterSpritesForName(charName);

    const sprites = spriteCache[charName] || [];
    renderBrowserContent(sprites, filterScroll, content, stats);

    updateVideoSettingsPanel();

    const config = getActiveVideoConfig();
    console.log('EmojiTest: refreshBrowserForCharacter - 视频配置:', config);
    toggleVideoVisibility(config.enabled);
}

async function loadCharacterSpritesForName(name) {
    if (!spriteCache[name]) {
        const url = `/api/sprites/get?name=${encodeURIComponent(name)}`;
        const result = await fetch(url);
        let sprites = result.ok ? (await result.json()) : [];

        const grouped = sprites.reduce((acc, sprite) => {
            if (sprite.label === '.' || sprite.label === '.placeholder' || sprite.label === '.emoji-test-preset') {
                return acc;
            }
            const fileName = sprite.path?.split('/').pop().split('?')[0] || '';
            if (fileName.includes('.placeholder') || fileName.includes('emoji-test-preset')) {
                return acc;
            }
            const imageData = getExpressionImageData(sprite);
            let existingExpression = acc.find(exp => exp.label === sprite.label);
            if (existingExpression) {
                existingExpression.files.push(imageData);
            } else {
                acc.push({ label: sprite.label, files: [imageData] });
            }
            return acc;
        }, []);

        spriteCache[name] = grouped;
    }
}

async function openImageBrowser() {
    const overlay = $('#emoji-image-browser-overlay');
    const filterScroll = $('#emoji-image-browser-filter-scroll');
    const content = $('#emoji-image-browser-content');
    const stats = $('#emoji-image-browser-stats');
    const charSelect = $('#emoji-browser-character-select');
    const expressionSelect = $('#emoji-browser-upload-expression');

    overlay.css('display', 'flex');
    content.empty();
    filterScroll.empty();

    browserCurrentSpriteFolder = getSpriteFolderName();

    await populateCharacterSelect(charSelect);
    populateExpressionSelect(expressionSelect);

    if (!spriteCache[browserCurrentSpriteFolder]) {
        await loadCharacterSprites(true);
    }

    const sprites = spriteCache[browserCurrentSpriteFolder] || [];
    renderBrowserContent(sprites, filterScroll, content, stats);

    updateVideoSettingsPanel();
}

function populateCharacterSelect(select) {
    select.empty();
    select.append('<option value="">选择角色...</option>');

    const preset = getCurrentCharacterPreset();
    const mainCharacterName = browserCurrentSpriteFolder.split('/')[0];

    if (preset.multiCharacterEnabled && preset.subCharacters.length > 0) {
        preset.subCharacters.forEach(name => {
            const fullPath = `${mainCharacterName}/${name}`;
            const isSelected = browserCurrentSpriteFolder === fullPath;
            select.append(`<option value="${name}" ${isSelected ? 'selected' : ''}>${name}</option>`);
        });
    } else {
        select.append(`<option value="${mainCharacterName}" selected>${mainCharacterName}</option>`);
    }
}

function populateExpressionSelect(select) {
    select.empty();
    select.append('<option value="">选择类别...</option>');

    getActiveExpressionsList().forEach(exp => {
        select.append(`<option value="${exp}">${translateExpression(exp)}</option>`);
    });
}

function renderBrowserContent(sprites, filterScroll, content, stats) {
    const allImages = [];
    const expressionLabels = new Set();

    sprites.forEach(expression => {
        expressionLabels.add(expression.label);
        expression.files.forEach(file => {
            allImages.push({
                expression: expression.label,
                fileName: file.fileName,
                imageSrc: file.imageSrc,
                title: file.title
            });
        });
    });

    const currentSrc = $('#expression-image').attr('src');
    const currentFileName = currentSrc ? currentSrc.split('/').pop().split('?')[0] : '';

    let currentExpression = settings.fallback_expression || 'joy';
    if (currentFileName) {
        const currentImage = allImages.find(img => {
            const imgFileName = img.fileName.split('/').pop().split('?')[0];
            return imgFileName === currentFileName;
        });
        if (currentImage) {
            currentExpression = currentImage.expression;
        }
    }

    const allBtn = $(`<button class="emoji-filter-btn ${!currentExpression ? 'emoji-filter-active' : ''}" data-filter="all" style="padding: 4px 10px; border-radius: 4px; border: none; background: rgba(255,255,255,0.1); color: #ccc; font-size: 12px; cursor: pointer; transition: background 0.2s;">全部</button>`);
    filterScroll.append(allBtn);

    expressionLabels.forEach(label => {
        const isActive = label === currentExpression;
        const btn = $(`<button class="emoji-filter-btn ${isActive ? 'emoji-filter-active' : ''}" data-filter="${label}" style="padding: 4px 10px; border-radius: 4px; border: none; background: rgba(255,255,255,0.1); color: #ccc; font-size: 12px; cursor: pointer; transition: background 0.2s;">${translateExpression(label)}</button>`);
        filterScroll.append(btn);
    });

    allImages._currentFileName = currentFileName;
    allImages._currentExpression = currentExpression;

    window._browserAllImages = allImages;

    browserCurrentFilter = currentExpression;
    browserCurrentPage = 1;

    updateFilteredImages();
    renderPage();
}

function updateFilteredImages() {
    const allImages = window._browserAllImages || [];
    const filter = browserCurrentFilter;

    if (filter === 'all') {
        browserFilteredImages = [...allImages];
    } else {
        browserFilteredImages = allImages.filter(img => img.expression === filter);
    }

    const totalPages = Math.max(1, Math.ceil(browserFilteredImages.length / BROWSER_PAGE_SIZE));
    if (browserCurrentPage > totalPages) {
        browserCurrentPage = totalPages;
    }
}

function renderPage() {
    const content = $('#emoji-image-browser-content');
    const stats = $('#emoji-image-browser-stats');
    const currentFileName = (window._browserAllImages && window._browserAllImages._currentFileName) || '';

    content.empty();

    const startIdx = (browserCurrentPage - 1) * BROWSER_PAGE_SIZE;
    const endIdx = startIdx + BROWSER_PAGE_SIZE;
    const pageImages = browserFilteredImages.slice(startIdx, endIdx);

    pageImages.forEach(image => {
        const imageFileName = image.fileName.split('/').pop().split('?')[0];
        const isSelected = currentFileName && imageFileName === currentFileName;
        const isChecked = browserSelectedItems.has(image.fileName);
        const selectCheckbox = browserSelectMode ? `
            <div class="emoji-browser-checkbox ${isChecked ? 'emoji-checkbox-checked' : ''}" data-filename="${image.fileName}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${isChecked ? '<polyline points="20 6 9 17 4 12"></polyline>' : ''}</svg>
            </div>
        ` : '';

        const item = $(`
            <div class="emoji-browser-image-item ${isSelected ? 'emoji-browser-selected' : ''} ${browserSelectMode ? 'emoji-selectable' : ''}" data-expression="${image.expression}" data-filename="${image.fileName}">
                <div class="emoji-browser-image-wrapper">
                    ${selectCheckbox}
                    <div class="emoji-expression-badge emoji-exp-${image.expression}">${translateExpression(image.expression)}</div>
                    <img data-src="${image.imageSrc}" alt="${image.title}" class="lazy-image" />
                    ${isSelected ? '<div class="emoji-browser-image-badge">当前</div>' : ''}
                    ${!browserSelectMode ? `<button class="emoji-browser-delete-btn" data-expression="${image.expression}" data-filename="${image.fileName}" title="删除图片">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>` : ''}
                </div>
                <div class="emoji-browser-image-label">${translateExpression(image.expression)}</div>
            </div>
        `);
        content.append(item);
    });

    const totalPages = Math.max(1, Math.ceil(browserFilteredImages.length / BROWSER_PAGE_SIZE));
    const startDisplay = browserFilteredImages.length === 0 ? 0 : startIdx + 1;
    const endDisplay = Math.min(endIdx, browserFilteredImages.length);
    stats.text(`${startDisplay}-${endDisplay} / 共 ${browserFilteredImages.length} 张`);

    renderPagination(totalPages);
    updateBatchToolbar();

    initLazyLoading();
}

function toggleSelectMode() {
    browserSelectMode = !browserSelectMode;
    const btn = $('#emoji-browser-select-mode-btn');
    if (browserSelectMode) {
        btn.addClass('active').text('✅ 选择模式');
    } else {
        btn.removeClass('active').text('☑️ 批量操作');
        browserSelectedItems.clear();
    }
    renderPage();
}

function updateBatchToolbar() {
    const toolbar = $('#emoji-browser-batch-toolbar');
    const count = $('#emoji-batch-selected-count');
    const selectAllBtn = $('#emoji-batch-select-all-btn');

    if (browserSelectMode) {
        toolbar.show();
        count.text(browserSelectedItems.size);

        const startIdx = (browserCurrentPage - 1) * BROWSER_PAGE_SIZE;
        const endIdx = startIdx + BROWSER_PAGE_SIZE;
        const pageImages = browserFilteredImages.slice(startIdx, endIdx);
        const allSelected = pageImages.length > 0 && pageImages.every(img => browserSelectedItems.has(img.fileName));
        selectAllBtn.text(allSelected ? '取消全选' : '全选当前页');
    } else {
        toolbar.hide();
    }
}

function toggleItemSelection(fileName) {
    if (browserSelectedItems.has(fileName)) {
        browserSelectedItems.delete(fileName);
    } else {
        browserSelectedItems.add(fileName);
    }
    renderPage();
}

function toggleSelectAllCurrentPage() {
    const startIdx = (browserCurrentPage - 1) * BROWSER_PAGE_SIZE;
    const endIdx = startIdx + BROWSER_PAGE_SIZE;
    const pageImages = browserFilteredImages.slice(startIdx, endIdx);
    const allSelected = pageImages.every(img => browserSelectedItems.has(img.fileName));

    if (allSelected) {
        pageImages.forEach(img => browserSelectedItems.delete(img.fileName));
    } else {
        pageImages.forEach(img => browserSelectedItems.add(img.fileName));
    }
    renderPage();
}

async function batchDelete() {
    if (browserSelectedItems.size === 0) {
        toastr.warning('请先选择要删除的图片', '提示');
        return;
    }

    if (!confirm(`确定要删除选中的 ${browserSelectedItems.size} 张图片吗？此操作不可撤销。`)) {
        return;
    }

    const name = browserCurrentSpriteFolder || getSpriteFolderName();
    const itemsToDelete = browserFilteredImages.filter(img => browserSelectedItems.has(img.fileName));

    let successCount = 0;
    let failCount = 0;

    for (const item of itemsToDelete) {
        try {
            await deleteImage(name, item.expression, item.fileName);
            successCount++;
        } catch (error) {
            console.error('EmojiTest: batch delete error', error);
            failCount++;
        }
    }

    spriteCache[name] = null;
    browserSelectedItems.clear();
    toastr.success(`删除完成：成功 ${successCount} 张${failCount > 0 ? `，失败 ${failCount} 张` : ''}`, '批量删除');
    await refreshBrowserForCharacter(name);
}

async function batchChangeCategory() {
    if (browserSelectedItems.size === 0) {
        toastr.warning('请先选择要修改的图片', '提示');
        return;
    }

    const expressions = [...new Set(browserFilteredImages.map(img => img.expression))];

    const result = await showCategoryPickerModal(expressions);
    if (!result) return;

    const name = browserCurrentSpriteFolder || getSpriteFolderName();
    const itemsToChange = browserFilteredImages.filter(img => browserSelectedItems.has(img.fileName));

    let successCount = 0;
    let failCount = 0;

    for (const item of itemsToChange) {
        try {
            await renameSprite(name, item.expression, item.fileName, result);
            successCount++;
        } catch (error) {
            console.error('EmojiTest: batch change category error', error);
            failCount++;
        }
    }

    spriteCache[name] = null;
    browserSelectedItems.clear();
    toastr.success(`修改完成：成功 ${successCount} 张${failCount > 0 ? `，失败 ${failCount} 张` : ''}`, '批量修改');
    await refreshBrowserForCharacter(name);
}

async function renameSprite(name, oldLabel, oldFileName, newLabel) {
    const cleanFileName = oldFileName.split('?')[0];
    const spriteNameWithoutExt = withoutExtension(cleanFileName);
    const fileExt = cleanFileName.includes('.') ? '.' + cleanFileName.split('.').pop() : '';

    const newBaseName = spriteNameWithoutExt.replace(/^[^-_.]+/, newLabel);
    const newFileName = newBaseName + fileExt;
    const newSpriteName = withoutExtension(newFileName);

    const result = await fetch('/api/sprites/rename', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({
            name,
            oldLabel,
            oldSpriteName: spriteNameWithoutExt,
            newLabel,
            newSpriteName
        }),
    });

    if (!result.ok) {
        throw new Error(`Rename failed with status ${result.status}`);
    }

    return result.json();
}

function showCategoryPickerModal(expressions) {
    return new Promise((resolve) => {
        const modal = $(`
            <div class="emoji-modal-overlay">
                <div class="emoji-modal-content">
                    <div class="emoji-modal-header">
                        <h3>选择新分类</h3>
                    </div>
                    <div class="emoji-modal-body">
                        <p style="color: rgba(255,255,255,0.7); margin-bottom: 14px; font-size: 14px;">将选中的 <strong>${browserSelectedItems.size}</strong> 张图片移动到：</p>
                        <select id="emoji-category-select" class="emoji-category-select">
                            ${expressions.map(exp => `<option value="${exp}">${translateExpression(exp)}</option>`).join('')}
                        </select>
                        <div class="emoji-custom-category-wrapper">
                            <label style="color: rgba(255,255,255,0.7); font-size: 13px;">或输入新分类名称：</label>
                            <input type="text" id="emoji-custom-category-input" placeholder="输入新分类..." class="emoji-custom-category-input" />
                        </div>
                    </div>
                    <div class="emoji-modal-footer">
                        <button class="emoji-modal-btn emoji-modal-btn-cancel">取消</button>
                        <button class="emoji-modal-btn emoji-modal-btn-confirm">确认修改</button>
                    </div>
                </div>
            </div>
        `);

        $('body').append(modal);

        modal.find('.emoji-modal-btn-cancel').on('click', () => {
            modal.remove();
            resolve(null);
        });

        modal.find('.emoji-modal-btn-confirm').on('click', () => {
            const customInput = modal.find('#emoji-custom-category-input').val().trim();
            const selectVal = modal.find('#emoji-category-select').val();
            const result = customInput || selectVal;
            if (result) {
                modal.remove();
                resolve(result);
            }
        });

        modal.on('click', function(e) {
            if ($(e.target).hasClass('emoji-modal-overlay')) {
                modal.remove();
                resolve(null);
            }
        });
    });
}

function renderPagination(totalPages) {
    const pagination = $('#emoji-browser-pagination');
    pagination.empty();

    if (totalPages <= 1) return;

    const createBtn = (label, page, disabled = false, active = false) => {
        return `<button class="emoji-page-btn ${active ? 'emoji-page-active' : ''}" data-page="${page}" ${disabled ? 'disabled' : ''}>${label}</button>`;
    };

    let html = '';
    html += createBtn('‹', browserCurrentPage - 1, browserCurrentPage === 1);

    const maxVisible = 5;
    let startPage = Math.max(1, browserCurrentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);

    if (endPage - startPage + 1 < maxVisible) {
        startPage = Math.max(1, endPage - maxVisible + 1);
    }

    if (startPage > 1) {
        html += createBtn('1', 1);
        if (startPage > 2) {
            html += '<span class="emoji-page-ellipsis">...</span>';
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        html += createBtn(String(i), i, false, i === browserCurrentPage);
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            html += '<span class="emoji-page-ellipsis">...</span>';
        }
        html += createBtn(String(totalPages), totalPages);
    }

    html += createBtn('›', browserCurrentPage + 1, browserCurrentPage === totalPages);

    pagination.html(html);

    pagination.find('.emoji-page-btn').on('click', function() {
        const page = parseInt($(this).data('page'));
        if (!isNaN(page) && page >= 1 && page <= totalPages) {
            changePage(page);
        }
    });
}

function changePage(page) {
    browserCurrentPage = page;
    renderPage();

    const content = $('#emoji-image-browser-content');
    content.scrollTop(0);
    content.css('opacity', '0.5');
    setTimeout(() => content.css('opacity', '1'), 100);
}

function initLazyLoading() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const img = entry.target;
                img.src = img.dataset.src;
                img.onload = () => {
                    img.classList.add('loaded');
                    img.parentElement.classList.add('loaded');
                };
                observer.unobserve(img);
            }
        });
    }, {
        rootMargin: '50px',
        threshold: 0.1
    });

    document.querySelectorAll('.lazy-image').forEach(img => {
        observer.observe(img);
    });
}

function filterImages(filter) {
    const filterBtns = $('.emoji-filter-btn');

    filterBtns.removeClass('emoji-filter-active');
    filterBtns.each(function() {
        if (($(this).data('filter') === filter) || (filter === 'all' && $(this).attr('id') === 'emoji-filter-all')) {
            $(this).addClass('emoji-filter-active');
        }
    });

    browserCurrentFilter = filter;
    browserCurrentPage = 1;

    updateFilteredImages();
    renderPage();
}

function initializeFreeModeDrag() {
    const wrapper = $('#emoji-free-mode-wrapper');
    const container = $('#emoji-free-mode-container');
    const dragHandle = $('.emoji-free-mode-drag-handle');
    const resizeHandle = $('.emoji-free-mode-resize-handle');
    const lockBtn = $('#emoji-free-mode-lock-btn');

    let isDragging = false;
    let isResizing = false;
    let startX = 0;
    let startY = 0;
    let startWidth = 0;
    let startHeight = 0;

    const updateLockState = () => {
        if (settings.freeModeLocked) {
            lockBtn.text('🔒');
            wrapper.css('z-index', '1');
            dragHandle.css('cursor', 'default');
            resizeHandle.css('cursor', 'default');
            container.css('cursor', 'default');
            container.css('border-color', '#888');
        } else {
            lockBtn.text('🔓');
            wrapper.css('z-index', '1000');
            dragHandle.css('cursor', 'move');
            resizeHandle.css('cursor', 'nwse-resize');
            container.css('cursor', 'move');
            container.css('border-color', '#4CAF50');
        }
    };

    const startDrag = (e) => {
        if (settings.freeModeLocked) {
            return;
        }
        isDragging = true;
        isResizing = false;
        startX = e.clientX - settings.freeModePosition.x;
        startY = e.clientY - settings.freeModePosition.y;
        e.preventDefault();
        e.stopPropagation();
    };

    const startResize = (e) => {
        if (settings.freeModeLocked) {
            return;
        }
        isResizing = true;
        isDragging = false;
        startX = e.clientX;
        startY = e.clientY;
        startWidth = settings.freeModeSize.width;
        startHeight = settings.freeModeSize.height;
        e.preventDefault();
        e.stopPropagation();
    };

    dragHandle.on('mousedown', startDrag);

    container.on('mousedown', (e) => {
        if (settings.freeModeLocked) {
            return;
        }
        if (!$(e.target).closest('.emoji-free-mode-drag-handle').length &&
            !$(e.target).closest('.emoji-free-mode-resize-handle').length &&
            !$(e.target).closest('#emoji-free-mode-lock-btn').length) {
            startDrag(e);
        }
    });

    resizeHandle.on('mousedown', startResize);

    lockBtn.on('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        settings.freeModeLocked = !settings.freeModeLocked;
        console.log('EmojiTest: Free mode lock state:', settings.freeModeLocked);
        updateLockState();

        // 保存到角色预设
        const preset = getCurrentCharacterPreset();
        preset.freeModeLocked = settings.freeModeLocked;
        saveCurrentCharacterPreset(preset);
    });

    $(document).on('mousemove', (e) => {
        if (isDragging) {
            settings.freeModePosition = {
                x: e.clientX - startX,
                y: e.clientY - startY,
            };
            $('#emoji_test_free_x').val(settings.freeModePosition.x);
            $('#emoji_test_free_y').val(settings.freeModePosition.y);
            updateFreeModePosition();
        }
        if (isResizing) {
            const deltaX = e.clientX - startX;
            const deltaY = e.clientY - startY;
            settings.freeModeSize = {
                width: Math.max(100, startWidth + deltaX),
                height: Math.max(100, startHeight + deltaY),
            };
            $('#emoji_test_free_width').val(settings.freeModeSize.width);
            $('#emoji_test_free_height').val(settings.freeModeSize.height);
            updateFreeModeSize();
        }
    });

    $(document).on('mouseup', () => {
        if (isDragging || isResizing) {
            const preset = getCurrentCharacterPreset();
            preset.freeModePosition = settings.freeModePosition;
            preset.freeModeSize = settings.freeModeSize;
            saveCurrentCharacterPreset(preset);
        }
        isDragging = false;
        isResizing = false;
    });

    updateLockState();
}

function initializeRandomSwitchBtn() {
    const btn = $('#emoji-random-switch-btn');
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let startBtnX = 0;
    let startBtnY = 0;

    const getButtonPosition = () => {
        const preset = getCurrentCharacterPreset();
        return {
            x: preset.randomSwitchBtnPosition?.x ?? 200,
            y: preset.randomSwitchBtnPosition?.y ?? 200
        };
    };

    const saveButtonPosition = (x, y) => {
        const preset = getCurrentCharacterPreset();
        preset.randomSwitchBtnPosition = { x, y };
        saveCurrentCharacterPreset(preset);
    };

    const updateButtonPosition = () => {
        const pos = getButtonPosition();
        btn.css({
            left: pos.x + 'px',
            top: pos.y + 'px'
        });
    };

    const toggleButtonVisibility = () => {
        if (settings.displayMode !== 'free' && settings.enabled && settings.randomSwitchBtnEnabled) {
            btn.css('display', 'flex');
            updateButtonPosition();
        } else {
            btn.css('display', 'none');
        }
    };

    toggleButtonVisibility();

    btn.on('mousedown', (e) => {
        if (e.button === 0) {
            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;
            const pos = getButtonPosition();
            startBtnX = pos.x;
            startBtnY = pos.y;
            btn.css('transform', 'scale(1.1)');
            btn.css('box-shadow', '0 6px 20px rgba(102, 126, 234, 0.6)');
            e.preventDefault();
            e.stopPropagation();
        }
    });

    $(document).on('mousemove', (e) => {
        if (isDragging) {
            const deltaX = e.clientX - startX;
            const deltaY = e.clientY - startY;
            const newX = Math.max(0, Math.min(window.innerWidth - 48, startBtnX + deltaX));
            const newY = Math.max(0, Math.min(window.innerHeight - 48, startBtnY + deltaY));
            btn.css({
                left: newX + 'px',
                top: newY + 'px'
            });
            e.preventDefault();
        }
    });

    $(document).on('mouseup', () => {
        if (isDragging) {
            const finalX = parseInt(btn.css('left'));
            const finalY = parseInt(btn.css('top'));
            saveButtonPosition(finalX, finalY);
        }
        isDragging = false;
        btn.css('transform', 'scale(1)');
        btn.css('box-shadow', '0 4px 15px rgba(102, 126, 234, 0.4)');
    });

    btn.on('click', async (e) => {
        if (!isDragging && e.button === 0) {
            await switchToRandomSprite();
            e.preventDefault();
            e.stopPropagation();
        }
    });

    btn.on('contextmenu', async (e) => {
        if (!isDragging) {
            e.preventDefault();
            e.stopPropagation();
            await openImageBrowser();
        }
    });

    btn.on('mouseenter', () => {
        if (!isDragging) {
            btn.css('transform', 'scale(1.1)');
            btn.css('box-shadow', '0 8px 25px rgba(102, 126, 234, 0.6)');
        }
    });

    btn.on('mouseleave', () => {
        if (!isDragging) {
            btn.css('transform', 'scale(1)');
            btn.css('box-shadow', '0 6px 20px rgba(102, 126, 234, 0.5)');
        }
    });

    eventSource.on('EMOJI_TEST_EXPRESSION_SELECTED', () => {
        toggleButtonVisibility();
        updateRandomSwitchLabel();
    });

    eventSource.on('CHAT_CHANGED', () => {
        toggleButtonVisibility();
        updateRandomSwitchLabel();
    });
}

function updateRandomSwitchLabel() {
    const apiValue = $('#emoji_test_current_expression').text();
    if (apiValue && apiValue !== '未设置') {
        $('#emoji-random-switch-label').text(apiValue);
    } else {
        const currentExpression = settings.fallback_expression || 'joy';
        $('#emoji-random-switch-label').text(translateExpression(currentExpression));
    }
}

async function switchToRandomSprite() {
    console.log('EmojiTest: switchToRandomSprite called');

    const context = getContext();
    if (!context.characterId && !context.groupId) {
        toastr.warning('请先打开一个聊天！', '未选择角色');
        return;
    }

    const currentSrc = $('#expression-image').attr('src');
    if (!currentSrc) {
        toastr.warning('当前没有显示表情图片！', '无图片');
        return;
    }

    const spriteFolderName = getSpriteFolderName();
    console.log(`EmojiTest: Current sprite folder: ${spriteFolderName}`);

    if (!spriteCache[spriteFolderName]) {
        console.log(`EmojiTest: Loading sprites for ${spriteFolderName}`);
        await loadCharacterSprites(true);
    }

    const currentExpression = settings.fallback_expression || 'joy';
    console.log(`EmojiTest: Current expression: ${currentExpression}`);

    const expressionData = spriteCache[spriteFolderName]?.find(e => e.label === currentExpression);
    if (!expressionData || !expressionData.files || expressionData.files.length === 0) {
        toastr.warning('未找到当前表情的图片！', '图片缺失');
        return;
    }

    if (expressionData.files.length === 1) {
        toastr.info('该表情只有一张图片！', '提示');
        return;
    }

    const currentFileName = currentSrc.split('/').pop().split('?')[0];
    let availableFiles = expressionData.files.filter(f => f.fileName !== currentFileName);

    if (availableFiles.length === 0) {
        availableFiles = expressionData.files;
    }

    const randomIndex = Math.floor(Math.random() * availableFiles.length);
    const selectedSprite = availableFiles[randomIndex];

    console.log(`EmojiTest: Randomly selected sprite: ${selectedSprite.fileName}`);

    $('#expression-image').fadeOut(100, () => {
        $('#expression-image').attr('src', selectedSprite.imageSrc);
        $('#expression-image').fadeIn(100);
    });

    toastr.success(`已切换到: ${translateExpression(currentExpression)}`, '切换成功');
}

function loadSettingsPanel() {
    if ($('.inline-drawer:has(strong:contains("立绘显示器2.0"))').length > 0) {
        console.log('EmojiTest: Settings panel already exists, skipping');
        return;
    }

    const settingsHtml = `
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header">
                <strong>立绘显示器2.0</strong>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content">
                <div id="emoji_test_no_chat">
                    <p style="text-align: center; color: var(--text-secondary);">Open a chat to use this extension</p>
                </div>
                <div id="emoji_test_open_chat">
                    <div class="flex-container flexFlowColumn" style="gap: 10px;">
                        <div class="emoji_test_api_block m-b-1 m-t-1">
                            <label for="emoji_test_api">分类器 API</label>
                            <small>选择用于分类表情的 API。</small>
                            <select id="emoji_test_api" class="flex1 margin0">
                                <option value="99">[ None ]</option>
                                <option value="0">Local</option>
                                <option value="1">Extras (deprecated)</option>
                                <option value="2">Main API</option>
                                <option value="3">WebLLM Extension</option>
                            </select>
                        </div>
                        <div class="emoji_test_llm_prompt_block m-b-1 m-t-1" style="display: none;">
                            <label class="checkbox_label" for="emoji_test_filter_available">
                                <input id="emoji_test_filter_available" type="checkbox">
                                <span>仅显示有可用图片的表情</span>
                            </label>
                            <label class="title_restorable m-t-1">
                                <span>LLM Prompt</span>
                                <div id="emoji_test_llm_prompt_restore" title="恢复默认值" class="right_menu_button">
                                    <i class="fa-solid fa-clock-rotate-left fa-sm"></i>
                                </div>
                            </label>
                            <small>用于 JSON schema 和函数调用。</small>
                            <textarea id="emoji_test_llm_prompt" type="text" class="text_pole textarea_compact autoSetHeight" rows="2" placeholder="使用 {{labels}} 特殊宏。"></textarea>
                        </div>
                        <div class="emoji_test_prompt_type_block flex-container flexFlowColumn" style="display: none;">
                            <div class="title_restorable">LLM Prompt 策略</div>
                            <label for="emoji_test_prompt_raw" class="checkbox_label">
                                <input id="emoji_test_prompt_raw" type="radio" name="emoji_test_prompt_type" value="raw">
                                <span>Limited Context</span>
                            </label>
                            <label for="emoji_test_prompt_full" class="checkbox_label">
                                <input id="emoji_test_prompt_full" type="radio" name="emoji_test_prompt_type" value="full">
                                <span>Full Context</span>
                            </label>
                        </div>
                        <div class="emoji_test_current_expression m-b-1 m-t-1" style="padding: 12px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 8px; box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);">
                            <span style="font-weight: bold; color: #fff;">api返回值：</span>
                            <span id="emoji_test_current_expression" style="color: #fff; font-weight: 600; font-size: 1.1em;">未设置</span>
                        </div>
                        <div class="flex-container" style="gap: 8px; margin-bottom: 10px;">
                            <button id="emoji_test_test_button" class="emoji_test_action_button emoji_test_btn_primary" title="测试 AI 分类功能">
                                <i class="fa-solid fa-play"></i>
                                <span>测试 AI 分类</span>
                            </button>
                            <button id="emoji_test_export_preset" class="emoji_test_action_button emoji_test_btn_success" title="导出当前角色预设">
                                <i class="fa-solid fa-download"></i>
                                <span>导出预设</span>
                            </button>
                            <button id="emoji_test_import_preset" class="emoji_test_action_button emoji_test_btn_purple" title="从角色卡文件夹导入预设">
                                <i class="fa-solid fa-upload"></i>
                                <span>导入预设</span>
                            </button>
                            <button id="emoji_test_open_folder" class="emoji_test_action_button emoji_test_btn_orange" title="打开角色卡所在文件夹">
                                <i class="fa-solid fa-folder-open"></i>
                                <span>打开角色卡文件夹</span>
                            </button>
                        </div>
                        <hr />
                        <div class="flex-container flexFlowColumn">
                            <span class="title_restorable">多角色模式</span>
                            <label class="checkbox_label">
                                <input type="checkbox" id="emoji_test_multi_char">
                                <span>启用多角色功能</span>
                            </label>
                        </div>
                        <div id="emoji_test_multi_char_settings" style="display: none;">
                            <div style="background: rgba(76, 175, 80, 0.1); border: 1px solid #4CAF50; border-radius: 8px; padding: 10px;">
                                <div class="flex-container flexFlowColumn" style="gap: 8px;">
                                    <span class="title_restorable" style="font-weight: bold; color: #4CAF50;">子角色预设</span>
                                    <div id="emoji_test_sub_char_list" class="emoji_test_sub_char_list" style="max-height: 120px; overflow-y: auto;"></div>
                                    <div class="flex-container" style="gap: 8px; margin-top: 5px;">
                                        <input id="emoji_test_sub_char_input" type="text" class="flex1 margin0" placeholder="输入子角色名称" style="padding: 6px; border-radius: 4px; border: 1px solid #ccc;">
                                        <button id="emoji_test_sub_char_add" style="background: #4CAF50; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                                            <i class="fa-solid fa-plus"></i>
                                            <span style="font-size: 12px;">添加</span>
                                        </button>
                                    </div>
                                </div>
                                <div class="flex-container flexFlowColumn m-t-1" style="gap: 4px;">
                                    <span class="title_restorable" style="font-weight: bold; color: #4CAF50;">角色选择模式</span>
                                    <select id="emoji_test_char_select_mode" class="flex1 margin0">
                                        <option value="api">API返回 (API Response)</option>
                                        <option value="roundrobin">轮询 (Round Robin)</option>
                                        <option value="random">随机 (Random)</option>
                                        <option value="first">默认第一个 (First)</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                        <hr />
                        <div class="flex-container flexFlowColumn">
                            <span class="title_restorable">显示模式</span>
                            <label class="checkbox_label">
                                <input type="radio" id="emoji_test_display_mode_default" name="emoji_test_display_mode" value="default">
                                <span>默认模式</span>
                            </label>
                            <label class="checkbox_label">
                                <input type="radio" id="emoji_test_display_mode_free" name="emoji_test_display_mode" value="free">
                                <span>自由模式</span>
                            </label>
                            <label class="checkbox_label m-t-1">
                                <input type="checkbox" id="emoji_test_random_switch_btn_enabled">
                                <span>启用随机切换按钮</span>
                                <small style="margin-left: 8px; color: var(--text-secondary);">在默认模式下显示可拖拽的随机切换按钮</small>
                            </label>
                        </div>
                        <div id="emoji_test_free_mode_settings" style="display: none;">
                            <div class="flex-container flexgap10" style="gap: 10px;">
                                <input id="emoji_test_free_x" type="number" placeholder="X" class="flex1 margin0" min="0">
                                <input id="emoji_test_free_y" type="number" placeholder="Y" class="flex1 margin0" min="0">
                                <input id="emoji_test_free_width" type="number" placeholder="Width" class="flex1 margin0" min="100">
                                <input id="emoji_test_free_height" type="number" placeholder="Height" class="flex1 margin0" min="100">
                                <button id="emoji_test_reset_position" class="menu_button">
                                    <i class="fa-solid fa-rotate"></i>
                                </button>
                            </div>
                            <div class="flex-container flexFlowColumn m-t-1" style="gap: 4px;">
                                <span class="title_restorable" style="font-weight: bold; color: #4CAF50;">表情列表显示模式</span>
                                <select id="emoji_test_sprite_list_display_mode" class="flex1 margin0">
                                    <option value="thumbnail">缩略图模式</option>
                                    <option value="dots">圆点模式</option>
                                </select>
                            </div>
                            <div class="flex-container flexFlowColumn m-t-1" style="gap: 4px;">
                                <span class="title_restorable" style="font-weight: bold; color: #2196F3;">图片框风格</span>
                                <select id="emoji_test_free_mode_style" class="flex1 margin0">
                                    <option value="classic">经典风格</option>
                                    <option value="transparent">透明风格</option>
                                    <option value="minimal">简约风格</option>
                                    <option value="dark">深色风格</option>
                                    <option value="neon">霓虹风格</option>
                                    <option value="glass">玻璃风格</option>
                                </select>
                            </div>
                        </div>
                        <hr />
                        <div class="flex-container flexFlowColumn" style="gap: 8px; margin-bottom: 10px;">
                            <div style="display: flex; align-items: center; justify-content: space-between;">
                                <span class="title_restorable">表情集合管理</span>
                                <div class="flex-container" style="gap: 6px;">
                                    <button id="emoji_test_expr_preset_load" class="menu_button" title="从预设库加载表情集合">
                                        <i class="fa-solid fa-book-open"></i>
                                        <span style="font-size: 12px;">加载预设</span>
                                    </button>
                                    <button id="emoji_test_expr_preset_save" class="menu_button" title="将当前表情集合保存为预设">
                                        <i class="fa-solid fa-bookmark"></i>
                                        <span style="font-size: 12px;">保存预设</span>
                                    </button>
                                    <button id="emoji_test_expr_preset_manager" class="menu_button" title="预设库管理">
                                        <i class="fa-solid fa-list"></i>
                                        <span style="font-size: 12px;">预设管理</span>
                                    </button>
                                </div>
                            </div>
                            <div class="flex-container" style="gap: 10px; align-items: center;">
                                <label class="checkbox_label">
                                    <input type="checkbox" id="emoji_test_use_custom_expr">
                                    <span style="font-weight: 600;">使用自定义表情集合</span>
                                </label>
                                <select id="emoji_test_expr_preset_selector" class="flex1 margin0" style="max-width: 200px;">
                                    <option value="">选择预设...</option>
                                </select>
                            </div>
                            <div id="emoji_test_custom_expr_section" style="display: none; padding: 10px; background: rgba(102, 126, 234, 0.1); border: 1px solid rgba(102, 126, 234, 0.3); border-radius: 8px;">
                                <div style="display: flex; gap: 6px; margin-bottom: 8px; flex-wrap: wrap;">
                                    <input id="emoji_test_new_expr_label" type="text" placeholder="表情标签 (如: joyful)" style="flex: 1 1 0; min-width: 100px; padding: 6px 10px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05); color: #fff; font-size: 13px;">
                                    <input id="emoji_test_new_expr_translation" type="text" placeholder="中文翻译 (如: 开心)" style="flex: 1 1 0; min-width: 100px; padding: 6px 10px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05); color: #fff; font-size: 13px;">
                                    <button id="emoji_test_add_custom_expr" style="flex-shrink: 0; padding: 6px 14px; border-radius: 6px; border: none; background: linear-gradient(135deg, #667eea, #764ba2); color: white; font-size: 13px; font-weight: 600; cursor: pointer;">
                                        <i class="fa-solid fa-plus"></i>
                                    </button>
                                </div>
                                <div id="emoji_test_custom_expr_list" style="max-height: 180px; overflow-y: auto;"></div>
                                <div style="display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap;">
                                    <button id="emoji_test_import_default_expr" style="padding: 6px 12px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.05); color: rgba(255,255,255,0.8); font-size: 12px; cursor: pointer;">
                                        <i class="fa-solid fa-arrow-up-right"></i> 导入默认表情
                                    </button>
                                    <button id="emoji_test_clear_custom_expr" style="padding: 6px 12px; border-radius: 6px; border: 1px solid rgba(255,107,107,0.4); background: rgba(255,107,107,0.1); color: #ff6b6b; font-size: 12px; cursor: pointer;">
                                        <i class="fa-solid fa-trash"></i> 清空
                                    </button>
                                    <button id="emoji_test_apply_custom_expr" style="padding: 6px 12px; border-radius: 6px; border: none; background: linear-gradient(135deg, #4CAF50, #66BB6A); color: white; font-size: 12px; font-weight: 600; cursor: pointer; margin-left: auto;">
                                        <i class="fa-solid fa-check"></i> 应用到角色
                                    </button>
                                </div>
                            </div>
                        </div>
                        <hr />
                        <div class="flex-container" style="gap: 8px; margin-bottom: 10px;">
                            <button id="emoji_test_batch_upload_button" class="emoji_test_action_button emoji_test_btn_primary" title="批量上传表情图片">
                                <i class="fa-solid fa-images"></i>
                                <span>批量上传图片</span>
                            </button>
                        </div>
                        <h3>Sprite set:</h3>
                        <div id="emoji_test_image_list"></div>
                    </div>
                </div>
            </div>
        </div>
    `;

    $('#extensions_settings2').append(settingsHtml);

    populateFallbackExpressionPicker();
    updateSubCharacterList();

    const initPreset = getCurrentCharacterPreset();
    $('#emoji_test_use_custom_expr').prop('checked', initPreset.useCustomExpressions);
    $('#emoji_test_custom_expr_section').toggle(initPreset.useCustomExpressions);
    if (initPreset.useCustomExpressions) {
        loadExpressionPresetLibrary().then(() => {
            populatePresetSelector();
            renderCustomExpressionList();
        });
    }

    $('#emoji_test_api').val(settings.api ?? EXPRESSION_API.none);
    $('.emoji_test_llm_prompt_block').toggle([EXPRESSION_API.llm, EXPRESSION_API.webllm].includes(settings.api));
    $('#emoji_test_llm_prompt').val(settings.llmPrompt ?? '');
    $('#emoji_test_filter_available').prop('checked', settings.filterAvailable);
    $(`input[name="emoji_test_prompt_type"][value="${settings.promptType}"]`).prop('checked', true);
    $('.emoji_test_prompt_type_block').toggle(settings.api === EXPRESSION_API.llm);
    $('#emoji_test_sprite_list_display_mode').val(settings.spriteListDisplayMode ?? 'thumbnail');
    $('#emoji_test_free_mode_style').val(settings.freeModeStyle ?? 'classic');
    $('#emoji_test_random_switch_btn_enabled').prop('checked', settings.randomSwitchBtnEnabled);

    $('#emoji_test_api').on('change', function () {
        const tempApi = Number(this.value);
        if (tempApi >= 0) {
            settings.api = tempApi;
            $('.emoji_test_llm_prompt_block').toggle([EXPRESSION_API.llm, EXPRESSION_API.webllm].includes(settings.api));
            $('.emoji_test_prompt_type_block').toggle(settings.api === EXPRESSION_API.llm);
            expressionsList = null;
            spriteCache = {};
            saveSettingsDebounced();
            loadCharacterSprites(true);
        }
    });

    $('#emoji_test_llm_prompt').on('input', function () {
        settings.llmPrompt = String($(this).val());
        saveSettingsDebounced();
    });

    $('#emoji_test_llm_prompt_restore').on('click', function () {
        $('#emoji_test_llm_prompt').val(DEFAULT_LLM_PROMPT);
        settings.llmPrompt = DEFAULT_LLM_PROMPT;
        saveSettingsDebounced();
    });

    $('#emoji_test_filter_available').on('input', function () {
        settings.filterAvailable = !!$(this).prop('checked');
        saveSettingsDebounced();
    });

    $('input[name="emoji_test_prompt_type"]').on('input', function () {
        settings.promptType = $(this).val();
        saveSettingsDebounced();
    });

    $('#emoji_test_test_button').on('click', async () => {
        console.log('EmojiTest: Manual test button clicked');

        if (settings.api === EXPRESSION_API.none) {
            toastr.warning('请先在设置中选择一个分类器API！', '未启用分类器');
            return;
        }

        const context = getContext();
        if (!context.characterId && !context.groupId) {
            toastr.warning('请先打开一个聊天！', '未选择角色');
            return;
        }

        const currentLastMessage = getLastCharacterMessage();
        if (!currentLastMessage.mes) {
            toastr.warning('当前聊天没有消息！', '无消息');
            return;
        }

        const toastId = toastr.info('正在进行AI分类测试...', '请稍候', { timeOut: 0, extendedTimeOut: 0 });

        try {
            await classifyAndSetExpressionForced();
            toastr.remove(toastId);
            toastr.success('AI分类测试完成！请查看控制台获取详细信息。', '测试成功');
        } catch (error) {
            toastr.remove(toastId);
            toastr.error('AI分类测试失败: ' + error.message, '测试失败');
            console.error('EmojiTest: Test error', error);
        }
    });

    $('#emoji_test_open_folder').on('click', () => {
        console.log('EmojiTest: Open folder button clicked');
        openCharacterFolder();
    });

    $('#emoji_test_export_preset').on('click', () => {
        console.log('EmojiTest: Export preset button clicked');
        exportCurrentCharacterPreset();
    });

    $('#emoji_test_import_preset').on('click', async () => {
        console.log('EmojiTest: Import preset button clicked');
        await importCurrentCharacterPreset();
    });

    $('#emoji_test_multi_char').on('change', async () => {
        const enabled = $('#emoji_test_multi_char').is(':checked');
        const preset = getCurrentCharacterPreset();
        preset.multiCharacterEnabled = enabled;

        if (!enabled) {
            preset.selectedSubCharacter = '';
        }

        saveCurrentCharacterPreset(preset);
        $('#emoji_test_multi_char_settings').toggle(enabled);

        await loadCharacterSprites(true);
    });

    $('#emoji_test_char_select_mode').on('change', function () {
        const preset = getCurrentCharacterPreset();
        preset.characterSelectMode = $(this).val();
        saveCurrentCharacterPreset(preset);
        characterRoundRobinIndex = 0;
    });

    $(document).on('click', '#emoji_test_sub_char_add', onClickAddSubCharacter);
    $(document).on('click', '#emoji_test_sub_char_list .emoji_test_sub_char_item', onClickSubCharacterItem);
    $(document).on('click', '#emoji_test_sub_char_list .emoji_test_sub_char_delete', onClickDeleteSubCharacter);

    $('input[name="emoji_test_display_mode"]').on('change', () => {
        settings.displayMode = $('input[name="emoji_test_display_mode"]:checked').val();
        updateFreeModeSettingsVisibility();
        switchDisplayMode();
        applyFreeModeStyle();
        const preset = getCurrentCharacterPreset();
        preset.displayMode = settings.displayMode;
        saveCurrentCharacterPreset(preset);

        // 同步更新随机切换按钮的显示状态
        const switchBtn = $('#emoji-random-switch-btn');
        if (switchBtn.length) {
            if (settings.displayMode !== 'free' && settings.enabled && settings.randomSwitchBtnEnabled) {
                switchBtn.css('display', 'flex');
                // 恢复按钮位置
                const pos = preset.randomSwitchBtnPosition || { x: 200, y: 200 };
                switchBtn.css({ left: pos.x + 'px', top: pos.y + 'px' });
            } else {
                switchBtn.css('display', 'none');
            }
            updateRandomSwitchLabel();
        }
    });

    $('#emoji_test_random_switch_btn_enabled').on('change', () => {
        settings.randomSwitchBtnEnabled = $('#emoji_test_random_switch_btn_enabled').is(':checked');
        saveSettingsDebounced();
        const btn = $('#emoji-random-switch-btn');
        if (settings.randomSwitchBtnEnabled && settings.displayMode !== 'free' && settings.enabled) {
            btn.css('display', 'flex');
        } else {
            btn.css('display', 'none');
        }
    });

    $('#emoji_test_free_mode_style').on('change', () => {
        settings.freeModeStyle = $('#emoji_test_free_mode_style').val();
        applyFreeModeStyle();
        saveSettingsDebounced();
    });

    $('#emoji_test_free_x, #emoji_test_free_y').on('change', () => {
        settings.freeModePosition = {
            x: parseInt($('#emoji_test_free_x').val()) || 100,
            y: parseInt($('#emoji_test_free_y').val()) || 100,
        };
        updateFreeModePosition();
        const preset = getCurrentCharacterPreset();
        preset.freeModePosition = settings.freeModePosition;
        saveCurrentCharacterPreset(preset);
    });

    $('#emoji_test_free_width, #emoji_test_free_height').on('change', () => {
        settings.freeModeSize = {
            width: parseInt($('#emoji_test_free_width').val()) || 200,
            height: parseInt($('#emoji_test_free_height').val()) || 200,
        };
        updateFreeModeSize();
        const preset = getCurrentCharacterPreset();
        preset.freeModeSize = settings.freeModeSize;
        saveCurrentCharacterPreset(preset);
    });

    $('#emoji_test_reset_position').on('click', () => {
        settings.freeModePosition = { x: 100, y: 100 };
        settings.freeModeSize = { width: 200, height: 200 };
        $('#emoji_test_free_x').val(100);
        $('#emoji_test_free_y').val(100);
        $('#emoji_test_free_width').val(200);
        $('#emoji_test_free_height').val(200);
        updateFreeModePosition();
        updateFreeModeSize();
        const preset = getCurrentCharacterPreset();
        preset.freeModePosition = settings.freeModePosition;
        preset.freeModeSize = settings.freeModeSize;
        saveCurrentCharacterPreset(preset);
    });

    $('#emoji_test_sprite_list_display_mode').on('change', () => {
        settings.spriteListDisplayMode = $('#emoji_test_sprite_list_display_mode').val();
        console.log('EmojiTest: Sprite list display mode changed to:', settings.spriteListDisplayMode);
        saveSettingsDebounced();

        // 触发重新渲染当前表情的切换列表
        const currentSrc = $('#emoji-free-mode-image').attr('src');
        if (currentSrc) {
            // 找到当前表情对应的 allSprites 并重新渲染
            const preset = getCurrentCharacterPreset();
            const context = getContext();
            let spriteFolderName = '';

            if (context.groupId) {
                spriteFolderName = context.characters[0]?.name || '';
            } else if (context.characterId !== undefined) {
                spriteFolderName = context.name2 || getCharaFilename().replace(/\.[^/.]+$/, '');
            }

            if (preset.multiCharacterEnabled && preset.selectedSubCharacter) {
                spriteFolderName = `${spriteFolderName}/${preset.selectedSubCharacter}`;
            }

            // 获取当前显示的表情
            const currentExpression = $('#emoji_test_current_expression').text();
            const parsed = parseApiExpressionResponse(currentExpression);
            const expression = parsed ? parsed.expression : settings.fallback_expression;

            if (spriteCache[spriteFolderName]) {
                const expressionData = spriteCache[spriteFolderName].find(e => e.label === expression);
                if (expressionData && expressionData.files && expressionData.files.length > 1) {
                    updateFreeModeSpriteList(expression, expressionData.files);
                }
            }
        }
    });

    $('#emoji_test_fallback').on('change', () => {
        settings.fallback_expression = $('#emoji_test_fallback').val();
        saveSettingsDebounced();
        const preset = getCurrentCharacterPreset();
        preset.defaultExpression = settings.fallback_expression;
        saveCurrentCharacterPreset(preset);
    });

    $(document).on('click', '#emoji_test_image_list .expression_list_item', onClickExpressionImage);
    $(document).on('click', '#emoji_test_image_list .expression_list_upload', onClickExpressionUpload);
    $(document).on('click', '#emoji_test_image_list .expression_list_delete', onClickExpressionDelete);
    $(document).on('click', '#emoji_test_batch_upload_button', openBatchUploadModal);

    $(document).on('change', '#emoji_test_use_custom_expr', async function () {
        console.log('EmojiTest: toggle custom expressions:', $(this).is(':checked'));
        const enabled = $(this).is(':checked');
        let preset = getCurrentCharacterPreset();
        if (!preset) {
            preset = getDefaultCharacterPreset();
        }
        preset.useCustomExpressions = enabled;
        saveCurrentCharacterPreset(preset);

        $('#emoji_test_custom_expr_section').toggle(enabled);

        if (enabled) {
            await loadExpressionPresetLibrary();
            populatePresetSelector();
            renderCustomExpressionList();
        }
        refreshExpressionUI();
    });

    $(document).on('change', '#emoji_test_expr_preset_selector', function () {
        const presetName = $(this).val();
        if (presetName) {
            const applied = applyExpressionPresetToCharacter(presetName);
            if (applied) {
                let preset = getCurrentCharacterPreset();
                if (!preset) {
                    preset = getDefaultCharacterPreset();
                }
                $('#emoji_test_use_custom_expr').prop('checked', true);
                $('#emoji_test_custom_expr_section').show();
                renderCustomExpressionList();
                refreshExpressionUI();
                toastr.success(`已加载预设: ${presetName}`, '加载成功');
            }
        }
    });

    $(document).on('click', '#emoji_test_add_custom_expr', function () {
        const label = $('#emoji_test_new_expr_label').val().trim();
        const translation = $('#emoji_test_new_expr_translation').val().trim();

        if (!label) {
            toastr.warning('请输入表情标签');
            return;
        }

        let preset = getCurrentCharacterPreset();
        if (!preset) {
            preset = getDefaultCharacterPreset();
        }
        if (preset.customExpressions.includes(label)) {
            toastr.warning('该表情标签已存在');
            return;
        }

        preset.customExpressions.push(label);
        if (translation) {
            preset.customTranslations[label] = translation;
        }
        saveCurrentCharacterPreset(preset);

        $('#emoji_test_new_expr_label').val('');
        $('#emoji_test_new_expr_translation').val('');
        renderCustomExpressionList();
        refreshExpressionUI();
    });

    $(document).on('click', '.emoji_test_custom_expr_delete', function () {
        const label = $(this).data('label');
        let preset = getCurrentCharacterPreset();
        if (!preset) {
            preset = getDefaultCharacterPreset();
        }
        preset.customExpressions = preset.customExpressions.filter(e => e !== label);
        delete preset.customTranslations[label];
        saveCurrentCharacterPreset(preset);
        renderCustomExpressionList();
        refreshExpressionUI();
    });

    $(document).on('click', '.emoji_test_custom_expr_edit', async function () {
        const label = $(this).data('label');
        let preset = getCurrentCharacterPreset();
        if (!preset) {
            preset = getDefaultCharacterPreset();
        }
        const currentTranslation = preset.customTranslations[label] || '';

        const newLabel = await showInputModal('修改表情标签', '输入表情标签', label);
        if (newLabel && newLabel !== label) {
            if (preset.customExpressions.includes(newLabel)) {
                toastr.warning('该标签已存在');
                return;
            }
            const idx = preset.customExpressions.indexOf(label);
            preset.customExpressions[idx] = newLabel;
            if (preset.customTranslations[label]) {
                preset.customTranslations[newLabel] = preset.customTranslations[label];
                delete preset.customTranslations[label];
            }
            saveCurrentCharacterPreset(preset);
        }

        const newTranslation = await showInputModal('修改翻译', '输入翻译（留空删除）', currentTranslation);
        if (newTranslation !== null) {
            if (newTranslation) {
                preset.customTranslations[newLabel || label] = newTranslation;
            } else {
                delete preset.customTranslations[newLabel || label];
            }
            saveCurrentCharacterPreset(preset);
        }

        renderCustomExpressionList();
        refreshExpressionUI();
    });

    $(document).on('click', '#emoji_test_import_default_expr', function () {
        let preset = getCurrentCharacterPreset();
        if (!preset) {
            preset = getDefaultCharacterPreset();
        }
        let count = 0;
        for (const expr of DEFAULT_EXPRESSIONS) {
            if (!preset.customExpressions.includes(expr)) {
                preset.customExpressions.push(expr);
                count++;
            }
        }
        saveCurrentCharacterPreset(preset);
        renderCustomExpressionList();
        refreshExpressionUI();
        toastr.success(`已导入 ${count} 个默认表情`, '导入成功');
    });

    $(document).on('click', '#emoji_test_clear_custom_expr', function () {
        let preset = getCurrentCharacterPreset();
        if (!preset) {
            preset = getDefaultCharacterPreset();
        }
        preset.customExpressions = [];
        preset.customTranslations = {};
        saveCurrentCharacterPreset(preset);
        renderCustomExpressionList();
        refreshExpressionUI();
    });

    $(document).on('click', '#emoji_test_apply_custom_expr', function () {
        console.log('EmojiTest: apply custom expressions clicked');
        let preset = getCurrentCharacterPreset();
        if (!preset) {
            preset = getDefaultCharacterPreset();
        }
        if (preset.customExpressions.length === 0) {
            toastr.warning('请先添加至少一个自定义表情');
            return;
        }
        preset.useCustomExpressions = true;
        saveCurrentCharacterPreset(preset);
        expressionsList = null;
        refreshExpressionUI();
        toastr.success('自定义表情集合已应用到当前角色', '应用成功');
    });

    $(document).on('click', '#emoji_test_expr_preset_load', async function () {
        await loadExpressionPresetLibrary();
        populatePresetSelector();
        const selector = $('#emoji_test_expr_preset_selector');
        if (selector.val()) {
            const applied = applyExpressionPresetToCharacter(selector.val());
            if (applied) {
                let preset = getCurrentCharacterPreset();
                if (!preset) {
                    preset = getDefaultCharacterPreset();
                }
                $('#emoji_test_use_custom_expr').prop('checked', true);
                $('#emoji_test_custom_expr_section').show();
                renderCustomExpressionList();
                refreshExpressionUI();
                toastr.success(`已加载预设: ${selector.val()}`, '加载成功');
            }
        } else {
            toastr.info('请先从下拉菜单选择一个预设', '提示');
        }
    });

    $(document).on('click', '#emoji_test_expr_preset_save', async function () {
        console.log('EmojiTest: save preset button clicked');
        let preset = getCurrentCharacterPreset();
        if (!preset) {
            preset = getDefaultCharacterPreset();
        }
        if (!preset.customExpressions || preset.customExpressions.length === 0) {
            toastr.warning('没有可保存的表情，请先添加自定义表情');
            return;
        }

        const presetName = await showInputModal('保存预设', '输入预设名称');
        if (!presetName) {
            console.log('EmojiTest: save preset cancelled');
            return;
        }

        console.log('EmojiTest: saving preset:', presetName);
        const result = await saveExpressionPresetToLibrary(
            presetName,
            preset.customExpressions,
            preset.customTranslations
        );

        if (result.success) {
            preset.expressionPresetName = presetName;
            saveCurrentCharacterPreset(preset);
            await loadExpressionPresetLibrary();
            populatePresetSelector();
            toastr.success(`预设 "${presetName}" 已保存`, '保存成功');
        } else {
            toastr.error(result.error || '保存预设失败，请查看控制台日志', '错误');
        }
    });

    $(document).on('click', '#emoji_test_expr_preset_manager', async function () {
        await showExpressionPresetManager();
    });
}

function populateFallbackExpressionPicker() {
    const select = $('#emoji_test_fallback');
    select.empty();

    const preset = getCurrentCharacterPreset();
    const expressions = preset.useCustomExpressions && preset.customExpressions.length > 0
        ? preset.customExpressions
        : DEFAULT_EXPRESSIONS;

    for (const expression of expressions) {
        const option = document.createElement('option');
        option.value = expression;
        option.textContent = translateExpression(expression);
        if (expression === settings.fallback_expression) {
            option.selected = true;
        }
        select.append(option);
    }
}

function renderCustomExpressionList() {
    const preset = getCurrentCharacterPreset();
    const container = $('#emoji_test_custom_expr_list');
    container.empty();

    if (preset.customExpressions.length === 0) {
        container.append('<div style="padding: 12px; text-align: center; color: rgba(255,255,255,0.4); font-size: 13px;">暂无自定义表情，添加或导入默认表情</div>');
        return;
    }

    preset.customExpressions.forEach((label, index) => {
        const translation = preset.customTranslations[label] || translateExpression(label);
        const item = $(`
            <div class="emoji_test_custom_expr_item" data-label="${label}" style="display: flex; align-items: center; gap: 8px; padding: 6px 8px; margin-bottom: 4px; background: rgba(255,255,255,0.05); border-radius: 6px; border: 1px solid rgba(255,255,255,0.08);">
                <span style="color: rgba(255,255,255,0.4); font-size: 11px; width: 20px;">${index + 1}.</span>
                <span style="color: #fff; font-weight: 600; font-size: 13px; flex: 1; font-family: monospace;">${label}</span>
                <span style="color: rgba(255,255,255,0.6); font-size: 12px; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${translation}</span>
                <button class="menu_button emoji_test_custom_expr_edit" data-label="${label}" title="编辑">
                    <i class="fa-solid fa-pen" style="font-size: 11px;"></i>
                </button>
                <button class="menu_button emoji_test_custom_expr_delete" data-label="${label}" title="删除">
                    <i class="fa-solid fa-trash" style="font-size: 11px; color: #ff6b6b;"></i>
                </button>
            </div>
        `);
        container.append(item);
    });
}

function populatePresetSelector() {
    const selector = $('#emoji_test_expr_preset_selector');
    selector.empty();
    selector.append('<option value="">选择预设...</option>');

    expressionPresetLibrary.forEach(preset => {
        const option = document.createElement('option');
        option.value = preset.name;
        option.textContent = `${preset.name} (${preset.expressions.length}个表情)`;
        selector.append(option);
    });

    const currentPreset = getCurrentCharacterPreset();
    if (currentPreset.expressionPresetName) {
        selector.val(currentPreset.expressionPresetName);
    }
}

function renderPresetList(presets, listElement) {
    listElement.empty();
    if (presets.length === 0) {
        listElement.append(`
            <div class="emoji-test-preset-empty">
                <div class="emoji-test-preset-empty-icon">📭</div>
                <div class="emoji-test-preset-empty-text">暂无保存的预设</div>
            </div>
        `);
        return;
    }

    presets.forEach(preset => {
        const expressionsCount = preset.expressions.length;
        const translationsCount = preset.translations ? Object.keys(preset.translations).length : 0;
        const previewLabels = preset.expressions.slice(0, 5).map(e => preset.translations?.[e] || e);
        const moreCount = expressionsCount > 5 ? expressionsCount - 5 : 0;

        const item = $(`
            <div class="emoji-test-preset-item" data-preset-name="${preset.name}">
                <div class="emoji-test-preset-item-content">
                    <div class="emoji-test-preset-item-name">
                        <i class="fa-solid fa-bookmark" style="color: #a5b4fc; font-size: 13px;"></i>
                        ${preset.name}
                    </div>
                    <div class="emoji-test-preset-item-meta">
                        <span><i class="fa-solid fa-face-smile" style="color: #667eea;"></i> ${expressionsCount} 个表情</span>
                        <span class="emoji-test-preset-item-meta-dot"></span>
                        <span><i class="fa-solid fa-language" style="color: #764ba2;"></i> ${translationsCount} 个翻译</span>
                        ${preset.createdAt ? `<span class="emoji-test-preset-item-meta-dot"></span><span><i class="fa-solid fa-calendar" style="color: rgba(255,255,255,0.35);"></i> ${new Date(preset.createdAt).toLocaleDateString()}</span>` : ''}
                    </div>
                    <div class="emoji-test-preset-item-preview">
                        ${previewLabels.map(label => `<span class="emoji-test-preset-tag">${label}</span>`).join('')}
                        ${moreCount > 0 ? `<span class="emoji-test-preset-tag emoji-test-preset-tag-more">+${moreCount} 更多</span>` : ''}
                    </div>
                </div>
                <div class="emoji-test-preset-item-actions">
                    <button class="emoji-test-preset-apply-btn emoji_test_preset_apply" data-name="${preset.name}" title="应用到当前角色">
                        <i class="fa-solid fa-check"></i> 应用
                    </button>
                    <button class="emoji-test-preset-delete-btn emoji_test_preset_delete" data-name="${preset.name}" title="删除预设">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `);
        listElement.append(item);
    });
}

async function showExpressionPresetManager() {
    await loadExpressionPresetLibrary();

    const modalHtml = `
        <div id="emoji_test_preset_manager_modal">
            <div style="background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%); border-radius: 16px; padding: 24px; min-width: 540px; max-width: 720px; max-height: 85vh; display: flex; flex-direction: column; box-shadow: 0 25px 80px rgba(0,0,0,0.6);">
                <div class="emoji-test-preset-header">
                    <h2 class="emoji-test-preset-title">
                        <span class="emoji-test-preset-title-icon">📚</span>
                        表情预设库
                    </h2>
                    <button id="emoji_test_preset_manager_close" class="emoji-test-preset-close">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div class="emoji-test-preset-info">
                    <i class="fa-solid fa-circle-info" style="color: #667eea; font-size: 16px;"></i>
                    <span class="emoji-test-preset-info-text">点击"应用"将预设应用到当前角色，点击"删除"移除预设</span>
                    <span class="emoji-test-preset-count-badge">${expressionPresetLibrary.length} 个预设</span>
                </div>
                <div class="emoji-test-preset-search">
                    <i class="fa-solid fa-magnifying-glass emoji-test-preset-search-icon"></i>
                    <input id="emoji-test-preset-search-input" type="text" placeholder="搜索预设名称、表情标签或翻译..." />
                </div>
                <div id="emoji_test_preset_manager_list" class="emoji-test-preset-list"></div>
                <div class="emoji-test-preset-actions">
                    <button id="emoji_test_preset_new_btn" class="emoji-test-preset-new-btn">
                        <i class="fa-solid fa-plus"></i> 基于当前表情创建新预设
                    </button>
                </div>
            </div>
        </div>
    `;

    $('body').append(modalHtml);

    const list = $('#emoji_test_preset_manager_list');
    renderPresetList(expressionPresetLibrary, list);

    $('#emoji-test-preset-search-input').on('input', function () {
        const searchTerm = $(this).val().toLowerCase().trim();
        if (!searchTerm) {
            renderPresetList(expressionPresetLibrary, list);
            return;
        }
        const filtered = expressionPresetLibrary.filter(preset =>
            preset.name.toLowerCase().includes(searchTerm) ||
            preset.expressions.some(exp => exp.toLowerCase().includes(searchTerm)) ||
            Object.values(preset.translations || {}).some(t => t.toLowerCase().includes(searchTerm))
        );
        renderPresetList(filtered, list);
    });

    $('#emoji_test_preset_new_btn').on('click', async function () {
        const preset = getCurrentCharacterPreset();
        const activeExpressions = getActiveExpressionsList();
        if (activeExpressions.length === 0) {
            toastr.warning('当前没有表情可保存', '提示');
            return;
        }
        const name = await showInputModal('创建新预设', '输入预设名称...', `预设-${new Date().toLocaleDateString()}`);
        if (!name) return;

        const translations = {};
        activeExpressions.forEach(exp => {
            translations[exp] = translateExpression(exp);
        });

        const result = await saveExpressionPresetToLibrary(name, activeExpressions, translations);
        if (result.success) {
            populatePresetSelector();
            toastr.success(`预设 "${name}" 创建成功`, '成功');
            $('#emoji_test_preset_manager_modal').remove();
            showExpressionPresetManager();
        } else {
            toastr.error(result.error || '创建预设失败', '错误');
        }
    });

    $('#emoji_test_preset_manager_close').on('click', () => {
        $('#emoji_test_preset_manager_modal').remove();
    });

    $('#emoji_test_preset_manager_modal').on('click', function (e) {
        if (e.target === this) {
            $(this).remove();
        }
    });

    $(document).on('click', '.emoji_test_preset_apply', async function () {
        const name = $(this).data('name');
        const applied = applyExpressionPresetToCharacter(name);
        if (applied) {
            const preset = getCurrentCharacterPreset();
            $('#emoji_test_use_custom_expr').prop('checked', true);
            $('#emoji_test_custom_expr_section').show();
            renderCustomExpressionList();
            populatePresetSelector();
            refreshExpressionUI();
            $('#emoji_test_preset_manager_modal').remove();
            showPresetToast(`已应用预设: ${name}`, 'success');
        }
    });

    $(document).on('click', '.emoji_test_preset_delete', async function () {
        const name = $(this).data('name');
        if (!confirm(`确定删除预设 "${name}" 吗？此操作不可撤销。`)) return;

        const success = await deleteExpressionPresetFromLibrary(name);
        if (success) {
            const preset = getCurrentCharacterPreset();
            if (preset.expressionPresetName === name) {
                preset.expressionPresetName = '';
            }
            saveCurrentCharacterPreset(preset);
            populatePresetSelector();
            renderCustomExpressionList();
            showPresetToast(`预设 "${name}" 已删除`, 'success');
            $('#emoji_test_preset_manager_modal').remove();
            showExpressionPresetManager();
        } else {
            showPresetToast('删除预设失败', 'error');
        }
    });
}

function showPresetToast(message, type = 'success') {
    const toastId = `emoji_test_preset_toast_${Date.now()}`;
    const iconMap = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
    const toastHtml = `
        <div id="${toastId}" class="emoji-test-preset-toast ${type}">
            <i class="fa-solid ${iconMap[type] || iconMap.info}"></i>
            <span>${message}</span>
        </div>
    `;
    $('body').append(toastHtml);
    setTimeout(() => {
        $(`#${toastId}`).css('animation', 'emojiTestToastSlideIn 0.3s cubic-bezier(0.4, 0, 0.2, 1) reverse forwards');
        setTimeout(() => $(`#${toastId}`).remove(), 350);
    }, 2500);
}

function registerEventListeners() {
    eventSource.on(event_types.APP_READY, async () => {
        console.log('EmojiTest: APP_READY');
        await loadCharacterPreset();
        await updateSettingsVisibility();
    });

    eventSource.on(event_types.CHAT_CHANGED, async (chatIdx) => {
        console.log('EmojiTest: CHAT_CHANGED', chatIdx);
        await loadCharacterPreset();
        await updateSettingsVisibility();
        lastMessage = null;
    });

    eventSource.on(event_types.MESSAGE_RECEIVED, async () => {
        console.log('EmojiTest: MESSAGE_RECEIVED');
        await classifyAndSetExpression();
    });

    eventSource.on('EMOJI_TEST_EXPRESSION_SELECTED', (data) => {
        console.log('EmojiTest: expression selected', data);
    });
}

export async function init() {
    if (initialized) {
        console.log('EmojiTest: Already initialized, skipping');
        return;
    }
    initialized = true;
    console.log('EmojiTest: initializing');

    getSettings();
    addExpressionImage();
    loadSettingsPanel();
    registerEventListeners();

    await updateSettingsVisibility();

    console.log('EmojiTest: initialization complete');
}

(async () => {
    await init();
})();
