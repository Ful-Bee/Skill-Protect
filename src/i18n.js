export function initialLang() {
  try {
    const saved = localStorage.getItem("skill-protect.lang");
    if (saved === "zh" || saved === "en") return saved;
  } catch { /* ignore */ }
  return "zh";
}

export const COPY = {
  zh: {
    title: "Skill Protect",
    subLead: "skill保护工具，让每一次沉淀都专属于你",
    subEm: "",
    ready: "服务就绪",
    unavailable: "ValueJS 服务不可用（请启动 Ful-ValueJsServer :3100）",
    stepWork: "Skill Protect 保护",
    stepWorkDesc: "选择 Skill → 章节入 Py → 下载 ZIP",
    stepDone: "下载产物",
    stepDoneDesc: "预览并获取 ZIP",
    zoneImportTitle: "导入 Skill",
    zonePackTitle: "保护下载",
    zonePackLead:
      "默认输出受保护 ZIP（SKILL.md + SkillProtect/skillProtect.js，经 ValueJS 加密加固）。",
    chooseTitle: "选择要保护的 Skill",
    chooseLead:
      "支持文件夹 / ZIP / 单 SKILL.md。按约定标出的逻辑会加密保护（```skill-protect``` 或路由+执行节）；不标的可保持明文。references/* 随包；scripts 未进约定范围时橙标，点「开始保护」前须先纳入。",
    dropEmpty: "把 Skill 拖到这里",
    dropHint: "或点击下面的按钮选择文件",
    pickFolder: "选择文件夹",
    pickZip: "选择 ZIP",
    pickMd: "选择 SKILL.md",
    sample: "加载示例",
    sampleRowLabel: "示例：",
    samplePy: "客户续增洞察（寻常 Skill / Py 原文）",
    samplePyGap: "团队周报汇总（尚不能直接保护）",
    sampleStandard: "标准 Skill 演示用例",
    spExecBrandLine:
      "Skill Protect 标准围栏：在 SKILL.md 中用 ```skill-protect``` 包住可执行逻辑；保护后逻辑加密存放，读者只看到说明文字。",
    invAnalyzeTitle: "保护分析",
    invTabOverview: "分析结论",
    invTabSections: "章节",
    invOverviewPreset: "打包预设",
    invOverviewDesc: "技能说明",
    invLegendTitle: "目录色标",
    invLegendPack: "随保护",
    invLegendPlain: "明文随包",
    invLegendPending: "待转化",
    invLegendWarn: "需调整",
    invBadgePlain: "明文随包",
    invBadgeNarrative: "原文",
    invBadgePending: "待转脚本",
    invBadgeWarn: "需调整",
    invBadgePack: "保护后-隐藏",
    invBadgePostAdd: "保护后-新增",
    invBadgePackChange: "保护后-变更",
    invTeachPackChange:
      "路由表第三列：上传稿为 python scripts/…，保护后改为官方 run（仅预览对比，产物不写「原文」行）。",
    invPackChangeBeforeK: "原文",
    invPackChangeAfterK: "变更后",
    invTeachPack:
      "```skill-protect``` 围栏内的可执行逻辑：保护后从 SKILL 中移除，经加密保护存放，读者看不到源码。",
    invTeachPlain:
      "references 等附件以明文写入 ZIP，供 Agent 阅读引用；不含应进围栏的密钥或核心业务脚本。",
    invTeachPending:
      "scripts/*.py 等尚未迁入 skill-protect 围栏：本次不会纳入加密保护，需先改写到 SKILL.md 围栏内。",
    invTeachWarn:
      "路径或章节不符合预设，或节内像代码但未用 skill-protect 围栏：按提示调整后重试。",
    invTeachNarrative:
      "原文章节：保护后仍完整留在 SKILL.md，读者可直接阅读，无需 skill-protect 围栏。",
    invTeachFence:
      "保护后-隐藏：此围栏在保护时提取并加密，下载的 SKILL.md 中不再出现这段源码。",
    invTeachPostAdd:
      "保护后-新增：保护完成时写入 SKILL 的 Node CLI 示例（list / run），供 Agent 或宿主在本机调用，不是上传前必须写的正文。",
    invTreeTitle: "源目录",
    invTreeHint: "绿=随本次保护，橙=待转化",
    invSectionTitle: "SKILL.md 章节 → 保护去向",
    invExecSegments:
      "Skill Protect ```skill-protect``` 围栏段（产品标准语法；逻辑加密保护，SKILL 不留明文）",
    invPayloadSections: "SKILL.md 原文章节数（保护后仍保留在 MD 中，不加密）",
    invPlainRefs: "随 ZIP 原文明文的 references 等附件",
    invPendingScripts:
      "未进入约定保护边界的 scripts/*.py（橙标：未加密；点「开始保护」前须标进约定范围）",
    invExecShort: "保护后-隐藏",
    invPostAddShort: "保护后-新增",
    invPostAddSegments:
      "保护后将写入 SKILL 的块（导读、各节 run、宿主说明）；分析预览在同位置以亮色标出。已保护稿以文件内 pack-add 为准。",
    invPackChangeShort: "保护后-变更",
    invPackChangeSegments:
      "保护后相对上传稿：在同一 SKILL 里就地改——路由表「调用」→「执行」并换成 run；可保护节紧挨路由表插入（非文末堆叠）。点「源码」看原文。",
    invPayloadShort: "原文",
    invPlainShort: "明文附件",
    invPendingShort: "待转脚本",
    invOptimizeItems: "待优化项",
    invPackCompliance: "保护合规",
    invPackCompliancePass: "通过",
    invPackComplianceOptimize: "待优化",
    invPackComplianceTeachPass:
      "要保护的逻辑已全部进入约定边界；无路径告警、无「节内像代码却未标保护」。",
    invPackComplianceTeachOptimize:
      "尚有应保护但未进约定范围的 scripts、路径告警、或未标保护的疑似可执行节。点击定位首条。",
    invPackBlockedTeach:
      "「开始保护」只处理已标进约定范围的逻辑。待优化项清零后再试，或改用「仅打包原文 ZIP」保留明文 Skill。",
    invPackBlockedClickTeach:
      "尚不能保护：点击后将跳到改写建议，请先选方案一或方案二处理待优化项。",
    invAnalyzeRewrite: "改写建议",
    invAnalyzeRewriteNone:
      "当前 Skill 已按约定写好，可直接进行保护。",
    rewritePlan1Title: "方案一（推荐）",
    rewritePlan1Body:
      "下载转化 skill（ZIP 解压为含 SKILL.md 与 references 的文件夹），在助手中挂载该文件夹；对用户技能也使用文件夹输入/输出，按约定交付完整目录后重新上传，待优化项为 0 即可保护。",
    rewritePlan1Download: "下载 skillprotect转化skill（ZIP）",
    rewritePlan1FigureAlt:
      "助手对话示例：附上技能 ZIP，通过 skillprotect 转化 skill 改造并下载",
    rewritePlan1FigureCaption:
      "示例：附上技能 ZIP，通过 @skillprotect转化skill 改造并下载；点击图片可放大。",
    rewritePlan1FigureZoom: "放大查看方案一示例图",
    rewritePlan1FigureClose: "关闭",
    rewritePlan2Title: "方案二（自助）",
    rewritePlan2Body:
      "按学习文档约定撰写或改稿；写明白、写完整后待优化项应为 0，可直接开始保护（与转化 skill 同一标准）。",
    rewritePlan2Action: "打开学习文档",
    rewriteLearnBack: "← 返回方案选择",
    rewriteDetectLead:
      "根据上传稿检测（无法自动改好，仅供对照）：",
    rewriteDetectPending:
      "{n} 个 scripts/*.py 未进入约定路由（须表内 `python scripts/…` 或等价围栏节）",
    rewriteDetectNeedFence: "存在须拆入围栏的章节（见学习文档 §节内 python）",
    rewriteDetectNeedFenceInline:
      "{n} 处节内 ```python``` 或可执行片段未标 skill-protect",
    rewriteDetectRefPy:
      "{n} 个 references/*.py 不宜明文随包（请迁到 scripts/ 或删除）",
    migrateAssistTitle: "改写建议",
    migrateAssistSkillHint:
      "复杂改写请私下用转化 skill（demo/skillprotect-converter-skill）：argparse→ctx、拆节、大脚本均在该 skill 中完成。",
    migrateAssistDraft:
      "围栏草稿附录（仅当你选手写 MD 围栏时用；路径 A 改 scripts+路由即可，一般不必合并）",
    migrateChecklistKeepRoute:
      "保留 MD 内路由表；每个要保护的 scripts/*.py 须在第三列写 `python scripts/….py`（上传稿可保留，保护后自动换成官方 run）。",
    migrateChecklistMigrateScripts:
      "以下 scripts 须进约定保护：轻量稿在 scripts/*.py 补 apply(ctx) 并保证路由表有 `python scripts/…`；复杂稿用转化 skill 拆节或写入 skill-protect 围栏。",
    migrateChecklistConverterSkill:
      "复杂 argparse、多子命令或超大脚本：请私下用 skillprotect转化skill 改写；本页草稿仅供复制起点。",
    migrateChecklistNeedFence:
      "可执行逻辑请写入 skill-protect 围栏（def apply(ctx)）；纯叙述节无需围栏。",
    migrateScriptLine: "{path} → 建议 ##「{title}」",
    current: "当前：",
    viewOriginal: "查看原文",
    hideOriginal: "收起原文",
    viewRaw: "源码",
    viewRendered: "渲染阅读",
    previewReading: "Markdown 阅读",
    buildTitle: "解析与保护设置",
    buildLead: "确认技能信息与章节，再选择输出方式。",
    name: "技能名称",
    description: "技能描述",
    sections: "章节数",
    docs: "受保护 Py 节",
    plain: "references 透传",
    sectionList: "章节清单",
    callProtect: "加密保护（SkillProtect/skillProtect.js + ValueJS）",
    buildStart: "开始保护",
    pickFileFirst: "请先选择需要保护的文件",
    buildOriginal: "仅打包原文 ZIP",
    buildHint: "勾选则输出 SKILL.md + SkillProtect/skillProtect.js（+ ValueJS）；不勾选则原样 ZIP。",
    originalDone: "原文 ZIP 已下载。",
    ingesting: "正在读取文件夹，已自动跳过 node_modules / .git / dist…",
    protecting: "正在生成 Script Protect 技能包…",
    packing: "正在整理产物…",
    progressPack: "保护进行中…",
    packingWait: "请稍候，勿关闭页面",
    progressRead: "读取源文件",
    progressAnalyze: "分析结构",
    progressBuild: "生成保护结果",
    progressWrite: "整理产物",
    retry: "重试",
    protectSuccess: "保护完成",
    shimPinned: "已开 ValueJS 宿主 require（沙箱见 NODE_OPTIONS / node-language-shim.cjs）",
    protectSuccessHint: "请在本页点击右下角「下载 ZIP」，保存完整技能包。",
    doneTitle: "保护完成",
    doneLead: "产物已生成；解压后在包根目录试跑：node SkillProtect/skillProtect.js list / run。",
    artifact: "产物文件名",
    size: "总大小",
    files: "文件数",
    previewFiles: "产物文件",
    downloadCta: "点击下方「下载 ZIP」将技能包保存到本地。",
    downloadZip: "下载 ZIP",
    downloadMd: "下载 SKILL.md",
    again: "再保护一个",
    previewKicker: "产品介绍",
    securityTitle: "使用协议",
    securityLead1:
      "此产品改变了明文 Skill 的传播方式：按约定纳入保护的 <strong>Python 业务逻辑</strong>（节内 <code>def apply(ctx)</code>、路由到的 <code>scripts/*.py</code> 等）会加密进技能包，分发时不再附带这些实现的明文源码。",
    securityLead2:
      "SKILL.md 的说明与路由通常仍可读，便于 Agent 调用；未标进保护范围的 references 等也可明文随包。加密意在抬高 AI 通读与专业人员逆向的成本，<strong>不构成内容绝不外泄的保证</strong>（范围见下方安全说明）。",
    securityPoint1:
      "保护后也请<strong>妥善保存您的原文</strong>；保护后的 Skill 产物<strong>不可再次还原</strong>为上传前的原文。",
    securityPoint2:
      "保护可能影响原有功能，请在交付前自行验证 Skill 的完整可用性。",
    securityPoint3:
      "保护强度与泄漏风险均由使用者自行判断与承担；如发生原文泄漏或功能异常，本产品不承担责任。",
    compatTitle: "安全说明",
    compatBody:
      "保护范围按保护要求的写法界定：对约定纳入的 py 文件内容进行加密，以此保护业务逻辑、运算与数据处理；未按约定标明的 MD、references 等仍为明文随包。",
    protocolTitle: "安全协议",
    protocolBody:
      "本次 Demo 中选择的 Skill 会发送到保护服务以完成当次保护与加固，远程为安全阿里云环境，不会保存您的任何文件和内容，请放心使用。",
    futureTitle: "接下来会有",
    futureLocal: "本地离线保护，Skill 素材不离开你的电脑",
    nextTitle: "下载与体验",
    nextLead: "保存 ZIP 后可在本机解压预览结构；正式接入 Agent 环境前请自行评估保护效果。",
    nextDownload: "主操作：下载 ZIP（页面底部蓝色按钮）",
    nextTip1: "示例：node SkillProtect/skillProtect.js run --section \"商机打分\" --ctx '{\"lead\":{\"fit\":22,\"intent\":18,\"authority\":14,\"timing\":10,\"engagement\":7}}'",
    intentGroupAria: "请选择一项",
    feedbackTitle: "反馈问题",
    feedbackDesc: "保护结果与预期不一致，或页面出错",
    usefulTitle: "我想持续使用",
    usefulDesc: "帮到你了，我想持续使用",
    partnerTitle: "咨询 / 合作 / 投资",
    partnerDesc: "留下联系方式，我会回复",
    problem: "问题描述",
    note: "想补充的话",
    personName: "姓名",
    org: "机构或公司",
    contact: "邮箱或电话",
    intentConsult: "咨询",
    intentPartner: "合作",
    intentInvest: "投资",
    send: "发送",
    sentFeedback: "已记下这个问题。",
    sentUseful: "已记下，感谢你想持续使用。",
    sentPartner: "已记下你的联系方式。",
    contactTitle: "联系复比闪烁科技",
    contactWechat: "微信联系",
    scanWechat: "扫码添加微信",
    contactEmailHint: "欢迎反馈、咨询和合作",
    footerCompany: "复比闪烁科技",
    poweredBy: "Powered by fulbee.com",
  },
  en: {
    title: "Skill Protect",
    subLead: "Skill protection tool — make every piece of know-how uniquely yours.",
    subEm: "",
    ready: "Service ready",
    unavailable: "Pack unavailable",
    stepWork: "Script Protect pack",
    stepWorkDesc: "Pick Skill → sections to Py → ZIP",
    stepDone: "Download",
    stepDoneDesc: "Preview and get ZIP",
    zoneImportTitle: "Import Skill",
    zonePackTitle: "Package & download",
    zonePackLead:
      "Default: protected ZIP (SKILL.md + SkillProtect/skillProtect.js, ValueJS hardened).",
    chooseTitle: "Choose a Skill to protect",
    chooseLead:
      "Folder, ZIP, or SKILL.md. Mark what to protect (```skill-protect``` or route + run-section); unmarked stays plain. references/* ship as-is; scripts outside the boundary show amber until included before pack.",
    dropEmpty: "Drop a Skill here",
    dropHint: "or choose files with the buttons below",
    pickFolder: "Choose folder",
    pickZip: "Choose ZIP",
    pickMd: "Choose SKILL.md",
    sample: "Load sample",
    sampleRowLabel: "Samples:",
    samplePy: "Customer insight (generic Py source)",
    samplePyGap: "Team weekly rollup (not pack-ready yet)",
    sampleStandard: "Standard Skill demo",
    spExecBrandLine:
      "Skill Protect standard fence: wrap executable logic in ```skill-protect``` in SKILL.md; after pack, logic lives in the blackbox.",
    invAnalyzeTitle: "Protection analysis",
    invTabOverview: "Conclusion",
    invTabSections: "Browse",
    invOverviewPreset: "Pack preset",
    invOverviewDesc: "Description",
    invLegendTitle: "Tree legend",
    invLegendPack: "Packed",
    invLegendPlain: "Plain refs",
    invLegendPending: "Convert",
    invLegendWarn: "Review",
    invBadgePack: "hidden after pack",
    invBadgePostAdd: "added after pack",
    invBadgePackChange: "changed at pack",
    invTeachPackChange:
      "Route table column 3: upload used python scripts/…; after pack, official run (preview only shows before/after).",
    invPackChangeBeforeK: "Before",
    invPackChangeAfterK: "After",
    invBadgePlain: "plain ref",
    invBadgeNarrative: "original",
    invBadgePending: "convert",
    invBadgeWarn: "review",
    invTeachPack:
      "Logic inside a ```skill-protect``` fence is extracted into the blackbox on pack; SKILL.md keeps narrative only—no source leak.",
    invTeachPlain:
      "References ship as plain text in the ZIP for the agent to read; not for secrets or core scripts.",
    invTeachPending:
      "scripts/*.py not in the protection boundary—unencrypted until marked; required before blackbox pack.",
    invTeachWarn:
      "Path/section issue, or code-like content without a skill-protect fence—adjust per hint.",
    invTeachNarrative:
      "Documentation-only sections: they stay in SKILL.md after pack; no fence required.",
    invTeachFence:
      "Hidden after pack: fence body is extracted into the blackbox; packaged SKILL.md no longer shows this source.",
    invTeachPostAdd:
      "Added after pack: Node CLI examples (list / run) written into SKILL for agents/hosts—optional in your upload draft.",
    invTreeTitle: "Source tree",
    invTreeHint: "Green = packed; amber = convert first",
    invSectionTitle: "SKILL.md sections → pack destination",
    invExecSegments:
      "Skill Protect ```skill-protect``` fence segments (product syntax; logic in blackbox)",
    invPayloadSections:
      "SKILL.md sections that stay as plain documentation (not in the blackbox)",
    invPlainRefs: "Plain references shipped as-is in the ZIP",
    invPendingScripts:
      "scripts/*.py outside protection boundary (amber; not encrypted until marked in)",
    invExecShort: "hidden after pack",
    invPostAddShort: "added after pack",
    invPostAddSegments:
      "Node CLI examples (list / run) that will appear in packaged SKILL.md—draft blocks, per-section run lines, and the package header.",
    invPackChangeShort: "changed at pack",
    invPackChangeSegments:
      "Pack-time changes vs upload: ingest scripts/*.py per route table into protectable sections (preview appended at end); no plaintext scripts in output ZIP.",
    invPayloadShort: "original",
    invPlainShort: "plain refs",
    invPendingShort: "scripts",
    invOptimizeItems: "to fix",
    invPackCompliance: "Pack compliance",
    invPackCompliancePass: "OK",
    invPackComplianceOptimize: "Tune",
    invPackComplianceTeachPass:
      "All logic you chose to protect is inside the boundary; no path warnings or unmarked exec-like sections.",
    invPackComplianceTeachOptimize:
      "Scripts that should be protected but aren't marked, path warnings, or exec-like sections without protection—click first issue.",
    invPackBlockedTeach:
      "Pack only protects marked logic. Clear to-fix items, or use plain original ZIP for an unprotected skill.",
    invPackBlockedClickTeach:
      "Cannot protect yet: click to jump to rewrite suggestions and pick option 1 or 2.",
    invAnalyzeRewrite: "Rewrite suggestions",
    invAnalyzeRewriteNone:
      "This skill is written to spec; you can protect it now.",
    rewritePlan1Title: "Option 1 (recommended)",
    rewritePlan1Body:
      "Download the converter skill (ZIP extracts to a folder with SKILL.md + references); mount that folder in your assistant. Use folders for input/output; deliver a full directory tree before re-upload (0 to-fix items to pack).",
    rewritePlan1Download: "Download converter skill (ZIP)",
    rewritePlan1FigureAlt:
      "Assistant example: attach skill ZIP, run converter skill, download result",
    rewritePlan1FigureCaption:
      "Example: attach your skill ZIP, run the converter skill, download; click the image to zoom.",
    rewritePlan1FigureZoom: "Zoom plan 1 example image",
    rewritePlan1FigureClose: "Close",
    rewritePlan2Title: "Option 2 (self-service)",
    rewritePlan2Body:
      "Write or edit to the learn-doc spec; when complete you should have 0 to-fix items and can protect immediately (same bar as the converter skill).",
    rewritePlan2Action: "Open learn doc",
    rewriteLearnBack: "← Back to options",
    rewriteDetectLead: "Detected from your upload (we cannot auto-fix):",
    rewriteDetectPending:
      "{n} scripts/*.py not in the protection boundary (table must use `python scripts/…` or fenced sections)",
    rewriteDetectNeedFence:
      "Sections need fences (see learn doc: inline python)",
    rewriteDetectNeedFenceInline:
      "{n} inline ```python``` (or exec-like) blocks without skill-protect",
    rewriteDetectRefPy:
      "{n} references/*.py files should not ship as plaintext (move to scripts/ or remove)",
    migrateAssistTitle: "Rewrite suggestions",
    migrateAssistSkillHint:
      "For argparse→ctx, splits, and large scripts use the converter skill (demo/skillprotect-converter-skill) privately.",
    migrateAssistDraft:
      "Draft fence appendix (copy into SKILL.md; review with converter skill before pack)",
    migrateChecklistKeepRoute:
      "Keep the route table; each protected scripts/*.py needs `python scripts/….py` in column 3 (upload can keep this; pack rewrites to official run).",
    migrateChecklistMigrateScripts:
      "Scripts below must enter the protection boundary: add apply(ctx) in scripts/*.py with `python scripts/…` in the route table (light path), or use the converter skill for fences / splits.",
    migrateChecklistConverterSkill:
      "For argparse, subcommands, or large scripts use the converter skill privately; drafts here are only a starting point.",
    migrateChecklistNeedFence:
      "Put executable logic in skill-protect fences (def apply(ctx)); narrative-only sections need no fence.",
    migrateScriptLine: "{path} → suggested ## “{title}”",
    current: "Current: ",
    viewOriginal: "View source",
    hideOriginal: "Hide source",
    viewRaw: "Raw text",
    viewRendered: "Rendered",
    previewReading: "Markdown preview",
    buildTitle: "Review and package",
    buildLead: "Check metadata and sections, then choose the output mode.",
    name: "Skill name",
    description: "Description",
    sections: "Sections",
    docs: "Protected Py sections",
    plain: "references passthrough",
    sectionList: "Sections",
    callProtect: "Build package (preview: plaintext Py; prod needs a black box)",
    buildStart: "Start protection",
    pickFileFirst: "Select a file to protect first",
    buildOriginal: "Original ZIP only",
    buildHint: "Checked: SKILL.md + SkillProtect/skillProtect.js (+ ValueJS); unchecked: upload as-is.",
    originalDone: "Original ZIP downloaded.",
    ingesting: "Reading folder (skipping node_modules, .git, dist…)…",
    protecting: "Building Script Protect package…",
    packing: "Preparing files…",
    progressPack: "Packaging…",
    packingWait: "Please wait—keep this page open",
    progressRead: "Reading source",
    progressAnalyze: "Analyzing structure",
    progressBuild: "Building result",
    progressWrite: "Preparing package",
    retry: "Retry",
    protectSuccess: "Package ready",
    shimPinned: "ValueJS host require on (sandbox: NODE_OPTIONS / node-language-shim.cjs)",
    protectSuccessHint: "On the next screen, use “Download ZIP” (bottom right) to save the package.",
    doneTitle: "Ready to download",
    doneLead: "Unzip and run: node SkillProtect/skillProtect.js list / run at package root.",
    artifact: "ZIP name",
    size: "Total size",
    files: "File count",
    previewFiles: "Package files",
    downloadCta: "Click “Download ZIP” below to save the package locally.",
    downloadZip: "Download ZIP",
    downloadMd: "Download SKILL.md",
    again: "Package another",
    previewKicker: "Product overview",
    securityTitle: "Terms of use",
    securityLead1:
      "This product changes how Skills spread: <strong>Python business logic</strong> you mark in scope (e.g. fenced <code>def apply(ctx)</code>, routed <code>scripts/*.py</code>) is encrypted in the package so those implementations are not shipped as plain source.",
    securityLead2:
      "SKILL.md narratives and routes usually stay readable for agents; references outside the boundary may stay plaintext in the package. Encryption raises the cost of AI scraping and expert reverse engineering; <strong>it is not a guarantee against leaks</strong> (see Security notes below).",
    securityPoint1:
      "Keep your <strong>original source</strong> in a safe place after packing; a protected Skill package <strong>cannot be restored</strong> to the pre-pack upload.",
    securityPoint2:
      "Packaging may affect behavior. Verify full Skill usability before delivery.",
    securityPoint3:
      "You judge protection strength and leak risk. We are not liable for plaintext leaks or functional issues.",
    compatTitle: "Security notes",
    compatBody:
      "Protection follows the agreed authoring rules: Python you mark in scope (e.g. routed scripts/*.py or skill-protect fences) is encrypted to shield business logic, computation, and data handling; other MD and references stay plaintext in the package unless you mark them too.",
    protocolTitle: "Security protocol",
    protocolBody:
      "Skills you select in this demo are sent to the protection service for packaging and hardening on secure Alibaba Cloud infrastructure. We do not store your files or content—use with confidence.",
    futureTitle: "Coming next",
    futureLocal: "Offline desktop packaging—source never leaves your machine",
    nextTitle: "Download & try",
    nextLead: "Save the ZIP and preview the layout locally; assess protection before production use.",
    nextDownload: "Primary action: Download ZIP (blue button at the bottom)",
    nextTip1: "Standard Skill layout for trying in Cursor, WorkBuddy, and similar environments.",
    intentGroupAria: "Choose an option",
    feedbackTitle: "Report a problem",
    feedbackDesc: "Packaging looks wrong, or the page failed",
    usefulTitle: "I want to keep using it",
    usefulDesc: "This helped—I'd like to keep using it",
    partnerTitle: "Consult / partner / invest",
    partnerDesc: "Leave a contact and I will reply",
    problem: "What went wrong",
    note: "Anything else",
    personName: "Name",
    org: "Organization",
    contact: "Email or phone",
    intentConsult: "Consult",
    intentPartner: "Partner",
    intentInvest: "Invest",
    send: "Send",
    sentFeedback: "Thanks—we noted the issue.",
    sentUseful: "Thanks for wanting to keep using Skill Protect.",
    sentPartner: "Thanks—we saved your contact info.",
    contactTitle: "Contact Fulbee",
    contactWechat: "WeChat",
    scanWechat: "Scan to add on WeChat",
    contactEmailHint: "Feedback, questions, and partnerships welcome",
    poweredBy: "Powered by fulbee.com",
  },
};
