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
    return EXPRESSION_TRANSLATIONS[expression] || expression;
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

        updateExpressionDisplay(displayExpression || actualExpression, preset.multiCharacterEnabled ? preset.selectedSubCharacter : null);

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

        updateExpressionDisplay(displayExpression || actualExpression, preset.multiCharacterEnabled ? preset.selectedSubCharacter : null);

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

    return preset;
}

async function saveCurrentCharacterPreset(preset) {
    const key = getCharacterKey();
    if (!key) return;

    settings.characterPresets[key] = JSON.parse(JSON.stringify(preset));
    saveSettingsDebounced();

    await savePresetToFile(preset);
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
    const allExpressions = [...DEFAULT_EXPRESSIONS];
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

    try {
        const formData = new FormData();
        formData.append('name', name);
        formData.append('label', expression);
        formData.append('avatar', file);
        if (spriteName) {
            formData.append('spriteName', spriteName);
        }

        console.log('EmojiTest: uploadImage - 发送请求到 /api/sprites/upload');
        const result = await fetch('/api/sprites/upload', {
            method: 'POST',
            headers: getRequestHeaders({ omitContentType: true }),
            body: formData,
            cache: 'no-cache',
        });

        console.log('EmojiTest: uploadImage - 响应状态', result.status);

        if (!result.ok) {
            const errorText = await result.text();
            console.error('EmojiTest: uploadImage - 响应错误内容', errorText);
            throw new Error(`Upload failed with status ${result.status}`);
        }

        const data = await result.json();
        console.log('EmojiTest: uploadImage - 响应数据', data);

        console.log('EmojiTest: uploadImage - 清除缓存');
        delete spriteCache[name];

        console.log('EmojiTest: uploadImage - 调用 fetchImagesNoCache');
        await fetchImagesNoCache();

        console.log('EmojiTest: uploadImage - 调用 loadCharacterSprites');
        await loadCharacterSprites(true);

        console.log('EmojiTest: uploadImage - 完成');
        return data ?? {};
    } catch (error) {
        console.error('EmojiTest: uploadImage - 发生错误', error);
        return {};
    }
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
        settings.characterPresets[key] = { ...filePreset };
        preset = settings.characterPresets[key];
    } else {
        preset = getCurrentCharacterPreset();
    }

    console.log('EmojiTest: loadCharacterPreset - 读取到的 preset', preset);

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

    console.log('EmojiTest: Applied free mode style:', settings.freeModeStyle);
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
            <div id="emoji-random-switch-btn" style="display: none; position: fixed; z-index: 999; width: 48px; height: 48px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 50%; box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4); cursor: move; display: flex; align-items: center; justify-content: center; font-size: 24px; color: white; user-select: none; transition: transform 0.2s ease, box-shadow 0.2s ease;" title="点击随机切换当前表情图片">
                🎲
            </div>
            <form>
                <input type="file" id="emoji_test_upload" name="emoji_test_upload" accept="image/*" hidden>
            </form>
        `);
        initializeFreeModeDrag();
        initializeRandomSwitchBtn();
    }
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
            btn.show();
            updateButtonPosition();
        } else {
            btn.hide();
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
        if (!isDragging) {
            await switchToRandomSprite();
            e.preventDefault();
            e.stopPropagation();
        }
    });

    btn.on('mouseenter', () => {
        if (!isDragging) {
            btn.css('transform', 'scale(1.15)');
        }
    });

    btn.on('mouseleave', () => {
        if (!isDragging) {
            btn.css('transform', 'scale(1)');
        }
    });

    eventSource.on('EMOJI_TEST_EXPRESSION_SELECTED', () => {
        toggleButtonVisibility();
    });

    eventSource.on('CHAT_CHANGED', () => {
        toggleButtonVisibility();
    });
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
                        <label for="emoji_test_fallback">默认表情</label>
                        <select id="emoji_test_fallback" class="flex1 margin0"></select>
                        <hr />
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
    });

    $('#emoji_test_random_switch_btn_enabled').on('change', () => {
        settings.randomSwitchBtnEnabled = $('#emoji_test_random_switch_btn_enabled').is(':checked');
        saveSettingsDebounced();
        const btn = $('#emoji-random-switch-btn');
        if (settings.randomSwitchBtnEnabled && settings.displayMode !== 'free' && settings.enabled) {
            btn.show();
        } else {
            btn.hide();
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
}

function populateFallbackExpressionPicker() {
    const select = $('#emoji_test_fallback');
    select.empty();

    for (const expression of DEFAULT_EXPRESSIONS) {
        const option = document.createElement('option');
        option.value = expression;
        option.textContent = translateExpression(expression);
        if (expression === settings.fallback_expression) {
            option.selected = true;
        }
        select.append(option);
    }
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
