# dsh-token-burn · Token 消耗

DeepSeek Harness 的 Token 消耗面板：一眼看清「哪个模型吃了多少 token、这 7 天涨成什么样、本地模型有没有被误计费」。

插件由两半组成：宿主侧（读取本地 DSH 会话日志，纯只读）与 Web 客户端（侧边栏小卡 + 完整面板）。

## 功能

- **侧边栏小卡**：近 7 天总 token、消耗最多的前 3 个模型各自的 token 条、底部输入/输出/缓存构成条；点一下展开完整面板
- **完整面板**：按模型 / 按时间两种视图，stacked token 条（输入 / 输出 / 缓存），可选 7 天 / 30 天 / 全部
- **最近记录**：每条会话调用的模型、工作区、分支、时间、token 明细与费用
- **计费**：本地模型 $0；平台 API 按官方单价（USD / 1M tokens）；未登记的模型明确显示「未定价」，不按 $0 冒充免费

## 安装

```bash
dsh plugin add dsh-token-burn
```

或在 **设置 → 插件** 里搜索 `dsh-token-burn`（卡片显示「Token 消耗」）安装，安装后侧边栏底部出现小卡，**设置 → Token 消耗** 里有完整面板。

## 计费规则

| 情况 | 判定 | 计费 |
| --- | --- | --- |
| 本地推理（llama.cpp / Ollama / LM Studio / vLLM 等本机服务） | provider id 命中本地名单，或 baseURL 指向本机 | **$0** |
| 平台 API | 模型在官方价表里 | 官方单价 × token 数 |
| 表里没有的模型 | 未登记 | **未定价**（显式标注，不冒充免费） |

内置价表（USD / 1M tokens）：

| 模型 | 输入 | 缓存命中 | 输出 | 峰谷 |
| --- | --- | --- | --- | --- |
| `deepseek-flash` / `deepseek-v4.1-flash` | 0.15 | 0.003 | 0.60 | 峰时 ×2 |
| `hy3` | 0.14 | 0.035 | 0.58 | — |
| `qwen3.8-flash` | 0.15 | 0.016 | 0.47 | — |

DeepSeek 官方峰段：**UTC 01:00–04:00、06:00–10:00（北京工作日）**按峰价，周末全天谷价；计费逐次调用判定。节假日表未建模。

### 自定义价表 / 声明本地 provider

不用改代码，写 `<DSH_HOME>/token-panel-pricing.json` 即可（按 mtime 热加载，面板 30 秒内生效）：

```json
{
  "localProviders": ["qwen38-flash", "my-box"],
  "models": {
    "my-model": {
      "label": "My Model",
      "input": 0.5,
      "cacheRead": 0.05,
      "cacheWrite": 0.5,
      "output": 1.5,
      "peakMultiplier": 2
    }
  }
}
```

- `localProviders`：你自己的本机 provider id（`llamacpp` / `ollama` / `vllm` 等通用名已内置）
- `models`：补价后即按官方价计费，覆盖同名内置条目
- JSON 写坏不会崩：退回内置价表，面板底部的规则提示里会写明读取失败原因

## 数据来源与隐私

- 只读本地会话日志（`$DSH_HOME/sessions`），**不联网、不写回、不上传**
- 面板 API：`GET /token-panel/api/stats?range=7d|30d|all`，同源、无鉴权头外泄
- API 路由先过宿主访问栅栏 `connection.requestRejection(request)`（挡 DNS 重绑定与未登录的浏览器请求）；宿主未提供该服务时退回插件自带的回环 Host + 同源 Origin 校验，非本机请求一律 403
- 不向模型侧添加任何可见内容

## 截图

侧边栏小卡（近 7 天总量 + 前 3 个模型的 token 条 + 底部输入/输出/缓存构成条）与完整面板：

![侧边栏小卡与完整面板](docs/shot-overview.png)

完整面板的计费与最近记录（本地模型 $0、平台 API 按官方价、未定价显式标注）：

![计费与最近记录](docs/shot-panel.png)

## 开发

```bash
# 插件目录即 DSH profile 依赖：package.json dependencies 里用 file: 指向本目录
# 客户端改动由 DSH 的 client-hmr 每 500ms 轮询自动热替换；宿主侧改动重载插件即可
```

结构：

```
lib/index.js     宿主：注册 /token-panel/api 路由、聚合与下发
lib/scan.js      会话日志折叠：逐次调用的 provider / model / token
lib/pricing.js   计费规则：本地判定、官方价表、峰谷判定
client/client.js Web 客户端：侧边栏小卡 + 完整面板
cordis.patch.yml bundle 入口（插入一个 host row）
```

## 已知边界

- 价表按需维护；未登记的模型显示「未定价」而不是猜一个价
- 节假日不建模，节假日当天按工作日峰段估算（可能偏高）
- 会话日志目录不可读时面板显示为空与错误提示，不影响 DSH 本身

## License

MIT
