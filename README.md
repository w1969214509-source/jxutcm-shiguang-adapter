# 江西中医药大学 · 拾光课程表适配

本仓库是江西中医药大学新版教务系统的拾光课程表适配仓库。

- 教务系统：<https://jiaowu.jxutcm.edu.cn/>
- 课表页面：`/new/student/xsgkbk/week.page`
- 课表接口：`POST /new/student/xsgkbk/getCalendarWeekDatas`
- 适配脚本：`resources/JXUTCM/jxutcm.js`

## 当前状态

适配脚本的本地解析测试曾通过，但真实登录态请求、完整星期编码、全部作息数据和真机导入尚未完成验证。未知星期编码会触发保护并停止导入，避免课程被排到错误日期。

## 仓库结构

- `index/root_index.yaml`：学校索引
- `resources/JXUTCM/adapters.yaml`：适配器声明
- `resources/JXUTCM/jxutcm.js`：教务系统适配脚本
- `.github/workflows/build-index.yml`：生成 `index-pb-release` 分支索引

在拾光课程表开发者功能中添加自定义仓库：
`https://github.com/w1969214509-source/jxutcm-shiguang-adapter.git`，分支 `main`。
