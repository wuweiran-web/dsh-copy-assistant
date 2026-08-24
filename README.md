# DSH Copy Assistant

给 DSH Desktop 聊天页面添加 **右键复制/粘贴菜单** 和 **图片单击/拖动复制** 的 DSH 插件。

它通过 DSH 官方的 host 插件机制（`webserver/index-inject` / `webServer.tapIndex`）把一个小的 DOM 增强脚本注入到渲染页面的 `<head>`。**不修改任何打包后的 app 文件**，不触碰模型或数据，可随时卸载。

## 功能

| 交互 | 效果 |
|------|------|
| 右键任意位置 | 菜单：复制选中文本 / 粘贴 / 全选 |
| 右键图片 | 菜单：复制图片 / 复制图片地址 |
| 单击气泡图片 | 复制到剪贴板 |
| 拖动气泡图片 | 复制 + 底部 toast 提示 |

## 安装（在 DSH Desktop 桌面 profile 中）

插件放在您的用户 profile 的 `plugins/` 目录，并通过 `dsh.profile.bundles` 启用。

```bash
# 1. 把插件目录放进 profile 的 plugins/ 下
#    ~/.dsh/profiles/desktop/plugins/dsh-copy-assistant

# 2. 链接依赖并注册为 bundle（也可用 dsh plugin add）
cd ~/.dsh/profiles/desktop
pnpm add file:plugins/dsh-copy-assistant
dsh plugin --profile desktop add file:plugins/dsh-copy-assistant

# 3. 重启 DSH Desktop 生效
```

> 注意：`dsh plugin` 在某些 Windows 区域设置下可能转发 `file:` 参数时报错；若失败，手动把 `dsh-copy-assistant` 追加到 `package.json` 的 `dsh.profile.bundles` 数组即可。

## 文件结构

```
dsh-copy-assistant/
├── package.json        # 声明 dsh.bundle.patch
├── cordis.patch.yml    # loader entry: copy-assistant
└── lib/
    ├── index.js        # host 插件：ctx.webServer.tapIndex 注入 <script>
    └── script.js       # 被注入到渲染页面的 DOM 增强脚本
```

## 说明与边界

- **粘贴**：需要页面允许"读取剪贴板"（浏览器/Electron 会弹窗询问）。
- **复制位图**：依赖 `navigator.clipboard.write`；在个别环境会降级为复制图片地址或提示。
- **作用范围**：DSH 桌面主窗口通过 `http://127.0.0.1:<port>/` 加载，走 loopback WebServer，因此该注入**能到达桌面主窗口**。

## 许可

MIT
