/**
 * 江西中医药大学新版教务系统 - 拾光课程表适配器（实验版）
 * 教务系统：https://jiaowu.jxutcm.edu.cn/
 * 页面：/new/student/xsgkbk/week.page
 * 接口：POST /new/student/xsgkbk/getCalendarWeekDatas
 *
 * 重要：星期映射仅录入用户已核实的数据：xq=7 -> 周二，xq=3 -> 周三，xq=4 -> 周四。
 * 其他编码会中止导入，防止课程放错日期。需要在完成集成前实机验证。
 */
(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (typeof window !== 'undefined' && window.shiguangBridgePromise) api.runImportFlow();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const WEEKDAY_MAP = Object.freeze({ '7': 2, '3': 3, '4': 4 });
    const WEEK_PAGE = '/new/student/xsgkbk/week.page';
    const COURSE_API = '/new/student/xsgkbk/getCalendarWeekDatas';

    function parseWeeks(value) {
        if (value === null || value === undefined || String(value).trim() === '') return [];
        const weeks = new Set();
        for (const raw of String(value).split(/[,，、]/)) {
            const part = raw.trim();
            if (!part) continue;
            const range = /^(\d+)\s*[-~～－至]\s*(\d+)$/.exec(part);
            if (range) {
                const start = Number(range[1]), end = Number(range[2]);
                if (start < 1 || end < start || end > 60) throw new Error(`无效周次范围：${part}`);
                for (let w = start; w <= end; w++) weeks.add(w);
            } else if (/^\d+$/.test(part)) {
                const n = Number(part);
                if (n < 1 || n > 60) throw new Error(`无效周次：${part}`);
                weeks.add(n);
            } else {
                throw new Error(`无法解析周次字段：${part}`);
            }
        }
        return [...weeks].sort((a, b) => a - b);
    }

    function parseClock(value) {
        const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(value || '').trim());
        if (!match) return '';
        const h = Number(match[1]), m = Number(match[2]);
        if (h > 23 || m > 59) return '';
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    function parseBusinessHours(html) {
        // 与 APK 内同类新版教务系统适配器的 week.page 解析方式保持一致。
        const match = String(html).match(/var\s+businessHours\s*=\s*\$\.parseJSON\(\s*(['"])([\s\S]*?)\1\s*\);/);
        if (!match) throw new Error('未能在 week.page 中找到 businessHours 作息时间数据。');
        let rawText = match[2];
        // 页面通常使用单引号包裹 JSON 字符串；保留 JSON 转义，只处理 JS 字符串层的转义。
        rawText = rawText.replace(/\\'/g, "'");
        let rows;
        try { rows = JSON.parse(rawText); }
        catch (e) { throw new Error(`作息时间数据解析失败：${e.message}`); }
        if (!Array.isArray(rows)) throw new Error('businessHours 不是数组。');
        const rawTimeMap = {};
        const slots = [];
        for (const row of rows) {
            const number = Number.parseInt(row.jcdm, 10);
            const startTime = parseClock(row.qssj);
            const endTime = parseClock(row.jssj);
            if (!Number.isInteger(number) || number < 1 || !startTime || !endTime) continue;
            rawTimeMap[number] = { start: startTime, end: endTime };
            if (number <= 12) slots.push({ number, startTime, endTime });
        }
        slots.sort((a, b) => a.number - b.number);
        if (!slots.length) throw new Error('作息时间数据中没有有效的常规节次。');
        return { slots, rawTimeMap };
    }

    function parseSemesterOptions(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const select = doc.getElementById('xnxqdm');
        if (!select) throw new Error('学期页面中没有找到 xnxqdm 选择框。');
        const options = [...select.querySelectorAll('option')]
            .filter(option => String(option.value || '').trim())
            .map(option => ({
                value: option.value.trim(),
                label: (option.textContent || '').trim(),
                selected: option.hasAttribute('selected') || option.selected
            }));
        if (!options.length) throw new Error('没有读取到可选学期。');
        let defaultIndex = options.findIndex(option => option.selected);
        if (defaultIndex < 0) defaultIndex = 0;
        return { options, defaultIndex };
    }

    function parseCourseData(data) {
        if (!Array.isArray(data)) throw new Error('课表接口返回的 data 不是数组。');
        const courses = [];
        const unknownCodes = new Set();
        const invalidRecords = [];
        const seen = new Set();

        for (const item of data) {
            const code = String(item.xq ?? '').trim();
            const day = WEEKDAY_MAP[code];
            if (!day) {
                if (code) unknownCodes.add(code);
                else invalidRecords.push(String(item.kcmc || '未命名课程'));
                continue;
            }
            const startSection = Number.parseInt(item.ps, 10);
            const endSection = Number.parseInt(item.pe, 10);
            let weeks;
            try { weeks = parseWeeks(item.zc); }
            catch (error) { invalidRecords.push(`${item.kcmc || '未命名课程'}（${error.message}）`); continue; }
            if (!String(item.kcmc || '').trim() || !Number.isInteger(startSection) ||
                !Number.isInteger(endSection) || startSection < 1 || endSection < startSection || !weeks.length) {
                invalidRecords.push(String(item.kcmc || '未命名课程'));
                continue;
            }
            const course = {
                name: String(item.kcmc).trim(),
                teacher: String(item.teaxms || '').trim(),
                position: String(item.jxcdmc || '').trim(),
                day,
                weeks,
                isCustomTime: false
            };
            if (startSection > 12 || endSection > 12) {
                course.isCustomTime = true;
                course.customStartTime = parseClock(item.qssj);
                course.customEndTime = parseClock(item.jssj);
                if (!course.customStartTime || !course.customEndTime) {
                    invalidRecords.push(`${course.name}（特殊节次缺少有效时间）`);
                    continue;
                }
            } else {
                course.startSection = startSection;
                course.endSection = endSection;
            }
            const key = JSON.stringify(course);
            if (!seen.has(key)) { seen.add(key); courses.push(course); }
        }
        if (unknownCodes.size) {
            throw new Error(`发现尚未核实的星期编码：${[...unknownCodes].sort().join('、')}。为防止课程错位，本次停止导入。`);
        }
        return { courses, invalidRecords };
    }

    async function requestText(path) {
        const response = await fetch(path, { method: 'GET', credentials: 'same-origin' });
        if (!response.ok) throw new Error(`读取教务页面失败：HTTP ${response.status}`);
        return response.text();
    }

    async function runImportFlow() {
        const bridge = window.shiguangBridge;
        const bridgePromise = window.shiguangBridgePromise;
        const toast = message => bridge?.showToast?.(message);
        try {
            if (location.origin !== 'https://jiaowu.jxutcm.edu.cn') {
                throw new Error('请先在拾光课程表内打开江西中医药大学教务系统，并完成统一身份认证登录。');
            }
            if (!bridgePromise?.saveImportedCourses || !bridgePromise?.savePresetTimeSlots || !bridgePromise?.showSingleSelection) {
                throw new Error('当前页面没有检测到拾光课程表所需的导入接口。');
            }
            toast('正在读取学期列表和作息时间…');
            const pageHtml = await requestText(WEEK_PAGE);
            const { options, defaultIndex } = parseSemesterOptions(pageHtml);
            const { slots, rawTimeMap } = parseBusinessHours(pageHtml);
            const selectedIndex = await bridgePromise.showSingleSelection(
                '请选择要导入的学期', JSON.stringify(options.map(option => option.label)), defaultIndex);
            if (selectedIndex === null || selectedIndex === undefined || !options[selectedIndex]) {
                toast('已取消导入'); return;
            }
            const semesterCode = options[selectedIndex].value;
            toast('正在获取所选学期的课表…');
            const body = new URLSearchParams({
                xnxqdm: semesterCode,
                zc: '',
                d1: '2020-01-01 00:00:00',
                d2: '2030-01-01 00:00:00'
            });
            const response = await fetch(COURSE_API, {
                method: 'POST', credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-Requested-With': 'XMLHttpRequest'
                }, body: body.toString()
            });
            if (!response.ok) throw new Error(`课表接口请求失败：HTTP ${response.status}`);
            const json = await response.json();
            if (json.code !== 0 || !Array.isArray(json.data)) throw new Error(json.message || '课表接口返回异常，请确认已登录。');
            if (!json.data.length) { toast('该学期暂无排课数据。'); return; }

            const parsed = parseCourseData(json.data);
            if (!parsed.courses.length) throw new Error('没有解析出可导入的课程记录。');
            // 特殊节次已用课程记录中的 qssj/jssj 转为自定义时间；普通节次使用学校作息表。
            const savedSlots = slots.filter(slot => slot.number <= 12);
            await bridgePromise.savePresetTimeSlots(JSON.stringify(savedSlots));
            const saved = await bridgePromise.saveImportedCourses(JSON.stringify(parsed.courses));
            if (!saved) throw new Error('拾光课程表未能保存课程，请重试。');
            const warning = parsed.invalidRecords.length ? `，另有 ${parsed.invalidRecords.length} 条异常记录未导入` : '';
            toast(`成功导入 ${parsed.courses.length} 条课程${warning}`);
            bridge?.notifyTaskCompletion?.();
        } catch (error) {
            toast(String(error?.message || error));
            console.error('[江西中医药大学课表适配]', error);
        }
    }

    return { WEEKDAY_MAP, parseWeeks, parseClock, parseBusinessHours, parseSemesterOptions, parseCourseData, runImportFlow };
});