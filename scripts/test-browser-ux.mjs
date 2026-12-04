import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { runDirectory, findChrome, prepareFixture, reserveDebugPort, connectToChrome, createCDP, evaluator, waitFor, capture, stopChrome } from './test-browser-oauth.mjs';

const server = createServer((request, response) => {
  const title = new URL(request.url, 'http://localhost').searchParams.get('title') || 'TabFlow 测试资料';
  response.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
  response.end(`<title>${title.replace(/[<>&]/g, '')}</title><p>隔离浏览器测试页面</p>`);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const report = { passed: [], screenshots: [], errors: [], directory: runDirectory };
const legacyLayout = process.argv.includes('--legacy-layout');
const j = JSON.stringify;
let browser, cdp, exited, sessionId;
try {
  const extension = await prepareFixture();
  const port = await reserveDebugPort();
  browser = spawn(await findChrome(), ['--headless=new', '--no-first-run', '--no-default-browser-check',
    '--disable-gpu', '--disable-sync', '--disable-background-networking', '--enable-unsafe-extension-debugging',
    `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(runDirectory, 'ux-profile')}`, 'about:blank'], { stdio: 'ignore' });
  let launchError;
  browser.once('error', error => { launchError = error; });
  exited = new Promise(resolve => browser.once('exit', resolve));
  const connection = await connectToChrome(port, () => launchError);
  report.browser = connection.version.Browser;
  report.legacyLayout = legacyLayout;
  cdp = createCDP(connection.socket);
  const { id } = await cdp.send('Extensions.loadUnpacked', { path: extension });
  const target = await cdp.send('Target.createTarget', { url: `chrome-extension://${id}/options.html` });
  ({ sessionId } = await cdp.send('Target.attachToTarget', { targetId: target.targetId, flatten: true }));
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Page.enable', {}, sessionId);
  const admin = evaluator(cdp, sessionId);
  await waitFor(() => admin('Boolean(chrome.storage?.sync)'), 'extension context');
  const fixture = await admin(`(async () => {
    await chrome.storage.sync.set({sidetab_settings:{autoGroupNewTabs:false,theme:'light',aiSettings:{provider:'heuristic'}}});
    const titles=['GitHub / TabFlow 设计系统','MDN / Accessible navigation','Figma / 工作台交互方案','Notion / 产品迭代计划','Linear / 问题优先级','React / 构建用户界面','阅读 / 深度工作与专注','长标题 / 用于测试窄侧栏中标题和右侧按钮的布局与可读性'];
    const source=await chrome.windows.create({type:'normal',url:${j(origin)}+'/page/0?title='+encodeURIComponent(titles[0])});
    const ids=[source.tabs[0].id];
    await chrome.tabs.update(ids[0],{pinned:true});
    for(let i=1;i<titles.length;i++) ids.push((await chrome.tabs.create({windowId:source.id,active:false,url:${j(origin)}+'/page/'+i+'?title='+encodeURIComponent(titles[i])})).id);
    const groupId=await chrome.tabs.group({createProperties:{windowId:source.id},tabIds:ids.slice(1,4)});
    await chrome.tabGroups.update(groupId,{title:'产品设计',color:'blue',collapsed:false});
    const secondGroupId=await chrome.tabs.group({createProperties:{windowId:source.id},tabIds:ids.slice(4,6)});
    await chrome.tabGroups.update(secondGroupId,{title:'开发资料',color:'green',collapsed:true});
    const folder=await chrome.bookmarks.create({parentId:'1',title:'项目资料'});
    const bookmark=await chrome.bookmarks.create({parentId:folder.id,title:'React 学习资料',url:${j(origin)}+'/bookmark/react'});
    await chrome.bookmarks.create({parentId:folder.id,title:'设计系统规范',url:${j(origin)}+'/bookmark/design'});
    await chrome.readingList.addEntry({title:'React 学习资料',url:${j(origin)}+'/read/react',hasBeenRead:false});
    await chrome.readingList.addEntry({title:'设计系统规范',url:${j(origin)}+'/read/design',hasBeenRead:false});
    await chrome.readingList.addEntry({title:'已读 / 深度工作',url:${j(origin)}+'/read/done',hasBeenRead:true});
    const popup=await chrome.windows.create({type:'popup',width:380,height:800,url:'popup.html?windowId='+source.id});
    return {windowId:source.id,ids,groupId,secondGroupId,bookmarkId:bookmark.id,popupTabId:popup.tabs[0].id};
  })()`);
  const { targetInfos } = await cdp.send('Target.getTargets');
  const popupTarget = targetInfos.find(item => item.url.includes(`popup.html?windowId=${fixture.windowId}`));
  assert(popupTarget, 'Standalone window must exist.');
  ({ sessionId } = await cdp.send('Target.attachToTarget', { targetId: popupTarget.targetId, flatten: true }));
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Page.enable', {}, sessionId);
  const evaluate = evaluator(cdp, sessionId);
  const select = selector => `document.querySelector(${j(selector)})`;
  const button = (text, root = 'document') => `[...${root}.querySelectorAll('button')].find(el=>el.textContent.trim()===${j(text)})`;
  const label = name => select(`[aria-label=${j(name)}]`);
  const resize = (width, height) => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
  const screenshot = async name => { await capture(cdp, sessionId, name); report.screenshots.push(name); };
  const check = async (name, expression) => {
    await waitFor(() => evaluate(expression), name);
    report.passed.push(name);
    console.log(`PASS ${name}`);
  };
  const click = async element => {
    const point = await evaluate(`(() => {const el=${element}; if(!el)throw Error('Control not found: '+${j(element)}); if(el.disabled)throw Error('Control disabled: '+el.outerHTML); el.scrollIntoView({block:'nearest'}); const r=el.getBoundingClientRect(); if(!r.width||!r.height)throw Error('Control is hidden'); return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point }, sessionId);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 }, sessionId);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 }, sessionId);
  };
  const key = async (name, code = name, virtualKey = { Tab: 9, Enter: 13, Escape: 27, ' ': 32, '/': 191 }[name], modifiers = 0) => {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code, windowsVirtualKeyCode: virtualKey, modifiers, ...(name === '/' ? { text: '/' } : {}) }, sessionId);
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: virtualKey, modifiers }, sessionId);
  };
  const fill = (element, value) => evaluate(`(() => {const el=${element}; Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(el,${j(value)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const search = value => fill(select('header input[type=search]'), value);
  const navigate = name => click(`[...document.querySelectorAll('nav button')].find(el=>el.querySelector('span')?.textContent===${j(name)})`);
  await resize(380, 760);
  await check('来源窗口的标签和分组已加载', 'document.body.innerText.includes("产品设计")');
  if (legacyLayout) {
    const removedRules = await evaluate(`(() => {
      const supports = CSS.supports.bind(CSS);
      CSS.supports = (...args) => args[0] === 'position-area: block-end' ? false : supports(...args);
      let removed = 0;
      for (const sheet of document.styleSheets) {
        for (let index = sheet.cssRules.length - 1; index >= 0; index--) {
          const rule = sheet.cssRules[index];
          if (rule instanceof CSSSupportsRule && rule.conditionText.includes('position-area')) {
            sheet.deleteRule(index);
            removed++;
          }
        }
      }
      return removed;
    })()`);
    assert.equal(removedRules, 1, 'Fallback simulation must remove the anchor positioning styles.');
  }
  report.layoutMode = legacyLayout ? 'forced-fallback' : 'native';
  report.anchorPositioning = await evaluate("CSS.supports('position-area: block-end')");
  if (legacyLayout) assert.equal(report.anchorPositioning, false, 'Fallback simulation must exercise the non-anchor path.');
  await screenshot('tabs-light-380.png');

  await search(' React ');
  await check('折叠组内匹配项可见', `Boolean(${label('切换到：React / 构建用户界面')})`);
  assert.equal(await evaluate(`chrome.tabGroups.get(${fixture.secondGroupId}).then(group=>group.collapsed)`), true);
  await screenshot('search-collapsed-group.png');
  await navigate('书签');
  await check('跨页面保留搜索词并即时搜索书签', 'document.body.innerText.includes("React 学习资料") && !document.body.innerText.includes("设计系统规范")');
  await screenshot('bookmarks-search.png');
  await navigate('稍后读');
  await check('稍后读按搜索词过滤', 'document.body.innerText.includes("React 学习资料") && !document.body.innerText.includes("设计系统规范")');
  await screenshot('reading-search.png');
  await navigate('标签');
  await click(label('分组选项：开发资料'));
  await click(button('存为书签文件夹', 'document.querySelector("[popover]:popover-open")'));
  await check('搜索期间保存的是完整分组', `chrome.bookmarks.search({title:'开发资料'}).then(async folders=>folders.length===1 && (await chrome.bookmarks.getChildren(folders[0].id)).length===2)`);
  await search('');
  await check('清空搜索恢复原折叠状态', `!${label('切换到：React / 构建用户界面')}`);

  await click(label('在“产品设计”内新建标签'));
  await check('组内新建标签属于正确的分组和来源窗口', `chrome.tabs.query({windowId:${fixture.windowId},active:true}).then(tabs=>tabs[0]?.groupId===${fixture.groupId})`);
  await evaluate(`${label('选择标签：MDN / Accessible navigation')}.focus()`);
  await key(' ', 'Space');
  await check('空格键选中标签并显示批量操作', `${label('选择标签：MDN / Accessible navigation')}.checked`);
  await navigate('书签');
  await navigate('标签');
  await check('切换页面清除旧选择', `!${label('选择标签：MDN / Accessible navigation')}.checked`);
  await click(label('选择标签：MDN / Accessible navigation'));
  await search('MDN');
  await check('修改搜索清除旧选择', `!${label('选择标签：MDN / Accessible navigation')}.checked`);
  await search('');
  await click(label('选择标签：阅读 / 深度工作与专注'));
  await click(label('选择标签：长标题 / 用于测试窄侧栏中标题和右侧按钮的布局与可读性'));
  await click(label('将所选标签成组'));
  await check('独立窗口手动成组仍留在来源窗口', `chrome.tabs.get(${fixture.ids[6]}).then(tab=>tab.windowId===${fixture.windowId} && tab.groupId!==-1)`);

  await click(label('设置'));
  await check('设置使用原生模态弹窗', 'Boolean(document.querySelector("dialog:modal"))');
  await resize(320, 500);
  await screenshot('settings-light-320.png');
  await evaluate(`document.querySelector('main button').focus()`);
  assert.equal(await evaluate('Boolean(document.activeElement.closest("dialog"))'), true, 'Background cannot receive focus while settings are open.');
  await click(label('清理提示词'));
  await key('/', 'Slash');
  await check('输入斜杠不会抢走设置编辑焦点', 'document.activeElement?.getAttribute("aria-label")==="清理提示词" && document.activeElement.value.includes("/")');
  assert.equal(await evaluate('getComputedStyle(document.activeElement).outlineStyle !== "none"'), true, 'Focused fields must have a visible focus outline.');
  await key('Escape');
  await check('Escape关闭设置并回到触发按钮', '!document.querySelector("dialog[open]") && document.activeElement.getAttribute("aria-label")==="设置"');
  await key('/', 'Slash');
  await check('页面外部斜杠聚焦搜索', 'document.activeElement?.type==="search"');
  await search('');

  await click(label('分组选项：产品设计'));
  await check('选项弹层打开后可用键盘操作', 'Boolean(document.activeElement.closest("[popover]:popover-open"))');
  await screenshot('group-options-320.png');
  await key('Escape');
  await check('Escape关闭选项并恢复焦点', '!document.querySelector("[popover]:popover-open") && document.activeElement.getAttribute("aria-label")==="分组选项：产品设计"');
  await click(label('分组选项：产品设计'));
  await click(button('重命名', 'document.querySelector("[popover]:popover-open")'));
  await fill(label('分组名称'), '取消这次重命名');
  await key('Escape');
  assert.equal(await evaluate(`chrome.tabGroups.get(${fixture.groupId}).then(group=>group.title)`), '产品设计');
  await click(label('分组选项：产品设计'));
  await click(button('重命名', 'document.querySelector("[popover]:popover-open")'));
  await fill(label('分组名称'), '设计工作');
  await key('Enter');
  await check('键盘确认重命名更新真实Chrome分组', `chrome.tabGroups.get(${fixture.groupId}).then(group=>group.title==='设计工作')`);

  const lastTitle = '长标题 / 用于测试窄侧栏中标题和右侧按钮的布局与可读性';
  await click(label(`标签选项：${lastTitle}`));
  const bounds = await evaluate(`(() => {const r=document.querySelector('[popover]:popover-open').getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:innerWidth,height:innerHeight}})()`);
  assert(bounds.left >= 0 && bounds.right <= bounds.width && bounds.top >= 0 && bounds.bottom <= bounds.height, `Menu outside viewport: ${j(bounds)}`);
  report.passed.push('靠近底部的选项完整处于320px视口内');
  report.menuBounds = bounds;
  await screenshot('bottom-menu-320.png');
  await key('Escape');
  await click(label(`标签选项：${lastTitle}`));
  for (let index = 0; index < 10 && await evaluate('Boolean(document.querySelector("[popover]:popover-open"))'); index++) await key('Tab');
  await check('Tab离开选项时关闭浮层', '!document.querySelector("[popover]:popover-open")');
  await click(label('分组选项：设计工作'));
  await click(select('header input[type=search]'));
  await check('点击弹层外关闭浮层', '!document.querySelector("[popover]:popover-open")');

  await navigate('稍后读');
  await search('React');
  await evaluate(`window.realCreate=chrome.tabs.create;chrome.tabs.create=async()=>{throw new Error('测试：来源窗口无法打开网页')}`);
  await click(label('打开稍后读：React 学习资料'));
  await check('稍后读打开失败时显示实际错误', 'document.body.innerText.includes("测试：来源窗口无法打开网页")');
  assert.equal(await evaluate(`chrome.readingList.query({url:${j(origin + '/read/react')}}).then(items=>items[0].hasBeenRead)`), false, 'Failed open must not mark read.');
  await screenshot('reading-open-failed.png');
  await evaluate('chrome.tabs.create=window.realCreate;delete window.realCreate');
  await click(label('打开稍后读：React 学习资料'));
  await check('成功打开后才标记已读', `chrome.readingList.query({url:${j(origin + '/read/react')}}).then(items=>items[0]?.hasBeenRead===true)`);
  await search('');

  await navigate('书签');
  await search('React');
  await click(label('删除书签：React 学习资料'));
  await check('删除确认默认聚焦取消', 'document.querySelector("dialog:modal") && document.activeElement.textContent==="取消"');
  await key('Escape');
  assert.equal((await evaluate(`chrome.bookmarks.get(${j(fixture.bookmarkId)})`)).length, 1);
  await click(label('删除书签：React 学习资料'));
  await evaluate(`window.realRemove=chrome.bookmarks.remove;chrome.bookmarks.remove=async()=>{throw new Error('测试：书签写入失败')}`);
  await click(button('删除书签', 'document.querySelector("dialog:modal")'));
  await check('删除失败保留确认框和书签', 'document.querySelector("dialog:modal [role=alert]")?.textContent.includes("测试：书签写入失败")');
  assert.equal((await evaluate(`chrome.bookmarks.get(${j(fixture.bookmarkId)})`)).length, 1);
  await screenshot('bookmark-delete-failed.png');
  await evaluate('chrome.bookmarks.remove=window.realRemove;delete window.realRemove');
  await click(button('删除书签', 'document.querySelector("dialog:modal")'));
  await check('删除成功才关闭确认并更新列表', `!document.querySelector('dialog[open]') && !${label('删除书签：React 学习资料')}`);
  report.focusAfterDelete = await evaluate('document.activeElement.tagName');
  assert.notEqual(report.focusAfterDelete, 'BODY', 'Deleting the trigger must leave keyboard focus in the workspace.');
  await search('');

  await navigate('标签');
  await evaluate(`(async () => {const base=await chrome.tabs.get(${fixture.ids[0]});const a=await chrome.tabs.create({windowId:${fixture.windowId},url:base.url,active:false});const b=await chrome.tabs.create({windowId:${fixture.windowId},url:base.url,active:true});window.duplicateFixture={remove:a.id,keep:b.id};})()`);
  await check('重复标签操作可用', `Boolean(${select('button[title="关闭相同网址的重复标签"]')})`);
  await click(select('button[title="关闭相同网址的重复标签"]'));
  await check('去重先确认准确数量', 'document.querySelector("dialog:modal")?.textContent.includes("关闭 1 个标签")');
  await click(button('关闭 1 个标签', 'document.querySelector("dialog:modal")'));
  await check('去重保留固定和当前标签，仅关闭未保护副本', `chrome.tabs.query({windowId:${fixture.windowId}}).then(tabs=>tabs.some(t=>t.id===${fixture.ids[0]}) && tabs.some(t=>t.id===window.duplicateFixture.keep) && !tabs.some(t=>t.id===window.duplicateFixture.remove))`);

  await evaluate(`(async () => {const {sidetab_settings:s}=await chrome.storage.sync.get('sidetab_settings');await chrome.storage.sync.set({sidetab_settings:{...s,theme:'system'}});})()`);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, sessionId);
  await check('跟随系统主题可实时切换到深色', 'document.documentElement.classList.contains("dark")');
  await screenshot('tabs-dark-320.png');
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }, sessionId);
  await check('系统恢复浅色后页面同步更新', '!document.documentElement.classList.contains("dark")');

  await navigate('稍后读');
  await click(label('归档记录'));
  await check('归档只有一个搜索入口且导航不误选', 'document.querySelectorAll("input[type=search]").length===1 && !document.querySelector("nav [aria-current=page]")');
  await screenshot('archive-empty-320.png');
  await evaluate(`chrome.storage.local.set({tabflow_cleanup_archive:['React 归档资料','设计归档资料'].map((title,index)=>({id:'ux-'+index,batchId:'ux',tabId:900+index,sessionId:'ux-old-session',windowId:${fixture.windowId},url:${j(origin)}+'/archive/'+index,title,index,groupId:-1,groupTitle:'',groupColor:'grey',groupCollapsed:false,task:'项目资料',reason:'测试归档条目',archivedAt:Date.now(),tier:'conservative',model:'本地规则',state:'archived'}))})`);
  await check('归档列表显示实际存储的记录', 'document.body.innerText.includes("React 归档资料") && document.body.innerText.includes("设计归档资料")');
  await click(label('设置'));
  await click(button('清理管理', 'document.querySelector("dialog:modal")'));
  await click(`[...document.querySelectorAll('dialog:modal button')].find(el=>el.querySelector('span')?.textContent==='归档记录')`);
  await click(button('选择搜索结果', 'document.querySelector("dialog:modal")'));
  await click(select('dialog:modal [aria-label="删除所选归档"]'));
  await waitFor(() => evaluate('document.querySelectorAll("dialog:modal").length===2'), 'nested confirmation');
  await key('Escape');
  await check('取消内层确认不会关闭设置或删除归档', 'document.querySelectorAll("dialog:modal").length===1 && document.querySelector("dialog:modal").textContent.includes("React 归档资料")');
  await click(label('关闭设置'));
  await click(button('选择搜索结果'));
  await fill(label('搜索归档'), '设计');
  await check('归档改变搜索后不保留隐藏选择', `!${label('选择 设计归档资料')}.checked && ${label('删除所选归档')}.disabled`);
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: path.join(runDirectory, 'downloads') });
  await click(label('导出当前搜索结果'));
  const exported = await waitFor(() => readFile(path.join(runDirectory, 'downloads/tabflow-archive.txt'), 'utf8').catch(() => null), 'archive export');
  assert(exported.includes('设计归档资料') && !exported.includes('React 归档资料'), 'Export must contain only the displayed search results.');
  report.passed.push('归档导出只包含当前搜索结果');
  await click(button('选择搜索结果'));
  await click(label('删除所选归档'));
  await screenshot('archive-delete-confirmation-320.png');
  await click(button('删除记录', 'document.querySelector("dialog:modal")'));
  await check('归档删除仅影响确认的记录', `chrome.storage.local.get('tabflow_cleanup_archive').then(saved=>saved.tabflow_cleanup_archive.length===1 && saved.tabflow_cleanup_archive[0].title==='React 归档资料')`);
  await check('归档删除后键盘焦点回到工作区', '!document.querySelector("dialog[open]") && document.activeElement.id==="workspace-content"');
  await click(label('清空归档搜索'));
  await check('清空归档搜索显示剩余记录并保留输入焦点', `Boolean(${label('打开归档：React 归档资料')}) && document.activeElement.getAttribute('aria-label')==='搜索归档'`);
  await click(label('打开归档：React 归档资料'));
  await check('归档恢复创建真实标签并移除记录', `Promise.all([chrome.tabs.query({windowId:${fixture.windowId}}),chrome.storage.local.get('tabflow_cleanup_archive')]).then(([tabs,saved])=>tabs.some(tab=>tab.url===${j(origin + '/archive/0')}) && saved.tabflow_cleanup_archive.length===0)`);
  await click(button('返回稍后读'));
  await check('从归档返回进入前的页面', 'document.querySelector("nav [aria-current=page] span")?.textContent==="稍后读"');

  await resize(900, 900);
  await cdp.send('Page.navigate', { url: `chrome-extension://${id}/options.html` }, sessionId);
  await check('完整设置页直接显示设置内容', 'document.body.innerText.includes("偏好设置") && !document.querySelector("dialog")');
  await screenshot('options-page-900.png');
  await click(button('完成'));
  await waitFor(() => admin(`chrome.tabs.get(${fixture.popupTabId}).then(()=>false,()=>true)`), 'Settings completion closes its own tab');
  report.passed.push('设置页完成按钮关闭自身标签');
  await admin(`chrome.sidePanel.open({windowId:${fixture.windowId}})`);
  await waitFor(() => cdp.send('Target.getTargets').then(result=>result.targetInfos.some(item=>item.url===`chrome-extension://${id}/sidepanel.html`)), 'native side panel');
  const sideTarget = (await cdp.send('Target.getTargets')).targetInfos.find(item=>item.url===`chrome-extension://${id}/sidepanel.html`);
  ({ sessionId } = await cdp.send('Target.attachToTarget', { targetId: sideTarget.targetId, flatten: true }));
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  const side = evaluator(cdp, sessionId);
  await waitFor(() => side('document.body.innerText.includes("设计工作")'), 'native side panel source window');
  await screenshot('native-sidepanel.png');
  report.passed.push('原生Chrome侧栏正确显示来源窗口的分组');
  console.log(`PASS ${report.passed.length} UX checks; artifacts: ${runDirectory}`);
} catch (error) {
  report.errors.push(error.stack || String(error));
  if (cdp && sessionId) await capture(cdp, sessionId, 'failure.png').catch(() => {});
  console.error(error);
  process.exitCode = 1;
} finally {
  if (browser) await stopChrome(cdp, browser, exited);
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await mkdir(runDirectory, { recursive: true });
  await writeFile(path.join(runDirectory, 'ux-report.json'), j(report, null, 2));
  console.log(`UX report: ${path.join(runDirectory, 'ux-report.json')}`);
}
