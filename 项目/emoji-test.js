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
