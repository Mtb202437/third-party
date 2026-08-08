const path = require('path');
const { exec } = require('child_process');

async function openFolder(req, res) {
    try {
        const { name } = req.query;
        
        if (!name) {
            return res.status(400).json({ success: false, message: '缺少角色名称参数' });
        }

        const userDirs = req.user?.directories || {
            characters: path.join(__dirname, '../../../../../data/default-user/characters'),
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
}

function registerRoutes(app) {
    app.post('/api/emoji-test/open-folder', openFolder);
}

module.exports = {
    openFolder,
    registerRoutes,
};

/*
安装说明：
1. 将此文件复制到 SillyTavern 后端目录（如 src/endpoints/）
2. 在后端主文件中添加以下代码：
   const emojiTestApi = require('./emoji-test-api');
   emojiTestApi.registerRoutes(app);
3. 重启服务器

或者，手动在 src/endpoints/ 目录下创建路由文件。
*/