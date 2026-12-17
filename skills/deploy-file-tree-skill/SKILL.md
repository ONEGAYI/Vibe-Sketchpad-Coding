---
name: deploy-file-tree-skill
description: 将 file-tree 技能部署或升级到指定仓库，或应急从部署实例回收发行快照。不用于日常维护 tree.json 条目或只读浏览快照。
---

# 部署 file-tree 技能

## 结构

```
deploy-file-tree-skill/
├── SKILL.md               # 本文件
├── agents/openai.yaml     # Codex 元数据
├── references/
│   └── compatibility.md   # 旧环境解释器与浏览器验证记录
├── scripts/
│   ├── deploy.py          # deploy / update-dist 命令
│   ├── deploy_test.py     # 契约测试（沙箱目标仓库）
│   └── assemble_viewer.py # 查看器发行组装（frontend/build → dist/viewer）
├── frontend/              # 查看器前端源码（React + TypeScript + Vite；构建缓存不入库）
│   ├── package.json / package-lock.json   # 依赖清单与锁文件（入库，固定依赖）
│   └── src/ …             # 前端源码与组件测试
└── dist/                  # file-tree 技能开发主线兼发行快照（公用内容，微缩于此）
    ├── SKILL.md           # 技能主入口（通用说明）
    ├── references/        # 按需阅读的比较、合并、视图与只读查看器参考
    │   ├── diff.md
    │   ├── merge.md
    │   ├── views.md
    │   └── viewer.md
    ├── agents/openai.yaml
    ├── scripts/
    │   ├── tree_tool.py       # 唯一维护脚本
    │   ├── tree_tool_test.py  # 契约测试
    │   ├── viewer.py          # 只读查看器 HTTP 入口（标准库，无需 Node）
    │   ├── viewer_core.py     # 查看器内存快照模型
    │   ├── viewer_test.py     # 查看器契约测试
    │   ├── gen_viewer_sample.py  # 大样本合成生成器（性能实测 fixture）
    │   └── bench_viewer.py    # 查看器服务端性能基准
    └── viewer/            # 受控发行静态资源（G18：构建组装入库，随技能部署）
        ├── index.html
        └── assets/        # Vite 哈希产物（JS/CSS，相对引用、不依赖 CDN）
```

dist 只含**公用内容**（固定清单十三件 + `viewer/` 静态资源动态清单），不含任何仓库数据——`tree.json`（文件树数据）、`.history.json`（本机撤销历史）、`.treeignore`（FS 独立规则）、AGENTS.md（目标仓库的规则文档）都属于各仓库私有。

**开发主线在此**：file-tree 技能的迭代直接修改主仓库（Vibe-Sketchpad-Coding）`skills/deploy-file-tree-skill/dist/` 下的内容；脚本以自身位置相对定位 dist，主仓库副本与本机安装副本（`~/.agents/skills/deploy-file-tree-skill/`）均可运行 deploy。

## 命令

```bash
# 部署 / 升级（目标仓库路径；默认装到 .agents/skills/file-tree/）
python ~/.agents/skills/deploy-file-tree-skill/scripts/deploy.py deploy <目标仓库> [--skill-dir .agents/skills/file-tree]

# 应急回收：从任意仓库的部署实例提取固定清单刷新 dist（散落改动未主线化时用，非常规流程）
python ~/.agents/skills/deploy-file-tree-skill/scripts/deploy.py update-dist <源仓库> [--source-dir .agents/skills/file-tree]
```

**给目标仓库升级时**，直接运行本机安装副本的 `deploy <目标仓库>`；脚本从自身目录读取随附的 `dist/`，无需查找开发主仓库。只有本机母体缺失或版本过旧，才需要取得新版母体。

## 查看器发行快照的构建与组装（G16/G18）

**构建与运行的依赖是分开的**：构建前端需要现代构建机的 Node（npm install + vite build）；部署后的目标机器运行查看器需要 **Python 3.8+ 与现代浏览器**——发行页面资源随技能入库与部署，目标无需 npm install、无需 vite build、无需 Node 在 PATH。

```bash
# 从干净源码复现发行快照（在 skills/deploy-file-tree-skill/ 下）：
cd frontend
npm install        # 依赖由 package-lock.json 锁定
npm run build      # = vite build && python ../scripts/assemble_viewer.py
```

- `vite build` 产物先落 `frontend/build/`（技能根 .gitignore 排除，不入库）；
- `assemble_viewer.py` 把它镜像组装到 `dist/viewer/`（受控入库），同步清理旧 hash 资源，并做质量门校验：`index.html` 不得有外链（src/href 指向 CDN 即拒绝）、引用资源必须存在；组装幂等，可重复执行；
- `dist/viewer/` 是发行资源不是缓存，**必须入库**；技能根 .gitignore 只排除构建暂存（`frontend/build/`、`node_modules/`、`.vite/`、`*.tsbuildinfo` 等），母体 `dist/` 严禁笼统忽略；
- 前端只在源码变更时需要重新构建；**替换 tree.json 只需在页面点刷新**（`POST /api/refresh` 重读同一路径），不必重新构建或重启。

## 部署后启动查看器（目标机器，无 Node）

```bash
python .agents/skills/file-tree/scripts/viewer.py <tree.json 路径> [--port N] [--host H]
```

- 启动门槛 **Python 3.8+**（`sys.version_info` 检测，低于即拒绝启动并打印当前/所需版本，不后台升级运行时；门槛是必要条件，实测环境为 Python 3.14.0，更低版本见证据矩阵"待验证"）；快照路径不存在/是目录时给可理解错误退出（退出码 2）；发行静态资源缺失时打印构建方法并降级运行（页面 503、API 可用）；
- 快照可在仓库之外（从旧机 SCP/SFTP 拉来的 JSON 直接浏览）；默认绑定 127.0.0.1，启动后打印访问地址，Ctrl+C 停止；
- 绝对只读：不写数据、不触发格式转换、不生成撤销历史；数据文件就是启动时指定的那份 tree.json。

## 跨环境边界与验证记录

核心工具需要兼容其语法的 Python；只读查看器需要 Python 3.8+ 与现代浏览器。旧环境解释器候选、已验证环境和待验证范围见 [跨环境与浏览器验证记录](references/compatibility.md)。

## 部署语义（镜像同步）

- **首次部署**：复制固定清单十三件（主入口、四份按需参考、元数据、核心脚本与查看器脚本）与 `dist/viewer/` 静态资源 → 初始化空 `tree.json`（紧凑的 `{"schema_version":2,"tree":{}}`）→ 渲染 AGENTS.md 标记块（无文件则生成骨架）→ 自动 `check` 自检。
- **升级部署**（目标已有技能）：以 dist 为准覆盖公用文件，**清理** dist 中已不存在的旧版本残留文件（含过期 hash 的 viewer 静态资源）与 `__pycache__`、回收空目录——废弃文件的升级能真正到位；viewer 现行资源在清单内不会被误删。注意：清理以 dist 清单为准，技能目录内**用户自放的额外文件也会在升级时被清理**（自留内容请放技能目录之外），受保护文件除外（见下条）。
- **镜像保护**：`tree.json`、`.history.json`、`.treeignore` 不参与覆盖或清理。Git 私有区的撤销历史也不会被部署器修改。
- **v1 升级一次**：缺版本号或 `schema_version: 1` 的数据写为紧凑 v2。原先 `children: {}` 且未显式设置 `stop-scan` 的目录补标 `true`，日志报告数量。已有显式设置保留；再次部署不会给 v2 新空目录补标。
- **v2 保留排版**：规范紧凑或两空格缩进（含 CRLF）原字节不动；后者等下一次正常写入再转紧凑。仅非规范结构或排版需要规范化迁移。
- 部署后自检（check）失败则整体报错，不留半成品状态。

## 维护技能母体并发布新版（仅修改技能本体时）

1. 在主仓库（Vibe-Sketchpad-Coding）`skills/deploy-file-tree-skill/dist/` 直接修改 file-tree 技能并验证（`dist/scripts/tree_tool_test.py` 全绿；发行快照在临时部署实例上做自举检查，部署后在目标仓库 `check --strict` 复核）；前端源码改动则执行 `frontend` 下 `npm run build` 重组装 `dist/viewer/` 发行快照；
2. 提交主仓库——dist 即开发主线，不再经 update-dist 中转；
3. 对每个已部署仓库执行 `deploy <目标仓库>`——同步代码、说明与发行资源，检查升级日志中的版本迁移和补标数；
4. 同步本机使用副本：复制主仓库的母体文件（SKILL.md、references/、scripts/）与 dist 公用内容（含 `viewer/`）到 `~/.agents/skills/deploy-file-tree-skill/`，保持调用入口与主线一致。

> 旧主线（QuotaTray `.agents/skills/file-tree/`）自批量命令版本（PR #47 合并）起降级为普通部署点。update-dist 保留应急语义：从任意部署实例提取当前固定清单回收散落改动。

## 部署后引导（转告目标仓库的使用者）

新版 GUI 的侧栏拖拽限位、抽屉80%层级浏览、根概览与搜索返回规则见 [README](README.md#文件树阅读与层级浏览)。Windows / Python 3.13.9 / Edge 152 的离线发行、真实交互和大样本结果见 [验收报告](docs/gui-redesign-verification.md)；这组证据不代替旧 Linux 运行时兼容性验证。

- 录入条目：`python .agents/skills/file-tree/scripts/tree_tool.py add <path> -d "一句话" --detail "完整描述"`
- 目录用 `--dir`，默认继续检查漏录。只录目录本身时加 `--stop-scan`，批量清单写 `"dir": true, "stop-scan": true`；后代用 `--no-stop-scan` 恢复扫描
- 普通目录执行 `... config set check_mode fs`。默认逐级读取 `.gitignore`，需要独立规则再执行 `... config set ignore_source native`，编辑技能目录的 `.treeignore`（相对项目根）。运行 `... config` 查看生效值
- 全量校验：`... check --strict`。两种模式都核对已登记目录；FS 未收录目录只报目录本身。详见 [磁盘对照与扫描边界](dist/SKILL.md#磁盘对照与扫描边界)
- 撤销误操作：`... undo` / `redo` / `history`
- 浏览或比较快照（GUI，无需 Node）：`python .agents/skills/file-tree/scripts/viewer.py <旧tree.json> [--compare <新tree.json>]`；两份快照刷新会原子换代
- Agent 分页比较：`python .agents/skills/file-tree/scripts/tree_tool.py diff <旧tree.json> <新tree.json> --page 1`，后续页传 `--expect-id`

契约测试：`python ~/.agents/skills/deploy-file-tree-skill/scripts/deploy_test.py`（含无 Node 启动全链用例）
