# 江西中医药大学拾光课程表适配仓库

本仓库用于拾光课程表的江西中医药大学新版教务系统适配。

- 教务入口：https://jiaowu.jxutcm.edu.cn/
- 课表页：`/new/student/xsgkbk/week.page`
- 课表接口：`POST /new/student/xsgkbk/getCalendarWeekDatas`
- 适配资源：`resources/JXUTCM/jxutcm.js`

## 在拾光课程表中添加

开发者功能中选择“自定义仓库”，仓库地址填写：
`https://github.com/w1969214509-source/jxutcm-shiguang-adapter.git`

资源分支填写 `main`。索引分支为 `index-pb-release`（由 Actions 自动生成）。

## 验证状态

适配脚本解析测试已通过历史本地测试，但真实登录态请求、所有星期编码、完整作息表及真机导入尚未完成端到端验证。当前只确认星期编码 7=周二、3=周三、4=周四；遇到其他编码将停止导入以避免课程错位。
