// Điền form "Đăng ký Công việc". Không bao giờ bấm nút Đăng ký.
(function (root) {
  'use strict';
  const { core, api } = root.ZQL;

  class FillError extends Error {}

  const visible = (el) => !!el && el.getClientRects().length > 0;
  const control = (form, name) => form.querySelector(`[formcontrolname="${name}"]`);

  /** Chờ tới khi check() trả về giá trị; hết giờ thì trả về null. */
  async function until(check, timeout = 6000) {
    const end = Date.now() + timeout;
    for (;;) {
      const value = check();
      if (value) return value;
      if (Date.now() > end) return null;
      await new Promise((r) => setTimeout(r, 60));
    }
  }

  function setInput(input, value) {
    const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Menu của ZAC mở trong lớp phủ chung, nằm ngoài form.
  const menuOptions = () =>
    [...document.querySelectorAll('.cdk-overlay-container zac-option')]
      .filter((o) => visible(o) && o.textContent.trim());

  /** Mở menu và chỉ trả về mục của menu đó (ô Giờ công cũng có menu riêng có thể đang mở). */
  async function openMenu(trigger, timeout) {
    const before = new Set(menuOptions());
    trigger.click();
    return until(() => {
      const added = menuOptions().filter((o) => !before.has(o));
      return added.length ? added : null;
    }, timeout);
  }

  async function chooseWork(form) {
    if (visible(control(form, 'IdProject'))) return;
    const work = control(form, 'IdSagyouNaiyou');
    const trigger = work?.querySelector('.select-container, .zac-select-container');
    if (!trigger) throw new FillError('Không tìm thấy ô Nội dung Công việc.');
    if (trigger.textContent.trim()) {
      throw new FillError('Nội dung Công việc đang chọn không dùng dự án. Hãy đổi rồi thử lại.');
    }
    const options = await openMenu(trigger);
    if (!options) throw new FillError('Không mở được danh sách Nội dung Công việc.');
    if (options.length > 1) {
      throw new FillError('Hãy chọn Nội dung Công việc trước, rồi bấm lại dự án.');
    }
    options[0].click();
    if (!(await until(() => visible(control(form, 'IdProject'))))) {
      throw new FillError('Ô Dự án không xuất hiện.');
    }
  }

  /**
   * Theo dõi lúc ZAC tải xong Hạng mục Doanh thu của đúng dự án. Trước thời điểm đó, menu còn
   * giữ hạng mục của dự án chọn trước, và ZAC vẫn coi lựa chọn sai đó là hợp lệ.
   */
  function watchSalesLoad(projectId) {
    let loaded = false;
    const observer = new PerformanceObserver((list) => {
      for (const { name } of list.getEntries()) {
        const url = new URL(name);
        if (url.pathname.endsWith('/daily_report_project_sales') &&
            url.searchParams.get('IdProject') === String(projectId)) loaded = true;
      }
    });
    observer.observe({ type: 'resource' });
    return { done: () => loaded, stop: () => observer.disconnect() };
  }

  // Dự án mà ZAC tải hạng mục gần nhất, kể cả khi người dùng tự chọn dự án trong form.
  let loadedSalesOf = null;
  new PerformanceObserver((list) => {
    for (const { name } of list.getEntries()) {
      const url = new URL(name);
      if (url.pathname.endsWith('/daily_report_project_sales')) loadedSalesOf = url.searchParams.get('IdProject') ?? loadedSalesOf;
    }
  }).observe({ type: 'resource', buffered: true });

  const projectText = (host) => (host?.querySelector('input')?.value || host?.textContent || '').trim();

  /** ZAC đã nhận dự án khi ô chứa "<mã> <tên>"; chỉ có mã nghĩa là mới gõ, chưa chọn. */
  const hasProject = (host, project) => {
    const text = projectText(host);
    return host.classList.contains('ng-valid') && text !== project.code && core.optionHasCode(text, project.code);
  };

  /** Ngày của báo cáo đang mở, lấy từ địa chỉ trang. */
  const reportDate = () =>
    location.pathname.match(/\/(\d{4}-\d{2}-\d{2})(?:\/|$)/)?.[1] || core.isoDate(new Date());

  async function chooseProject(form, project) {
    const host = control(form, 'IdProject');
    const input = await until(() => host.querySelector('input'));
    if (!input) throw new FillError('Không nhập được vào ô Dự án.');
    input.focus();
    input.click();
    setInput(input, project.code);
    // Khi chỉ có một kết quả, có lúc ZAC tự chọn luôn và đóng menu, nên phải chờ cả hai trường hợp.
    const found = await until(() => hasProject(host, project) ||
      menuOptions().find((o) => core.optionHasCode(o.textContent, project.code)));
    if (!found) {
      // Hỏi lại ZAC để báo đúng nguyên nhân; hết phiên đăng nhập thì lệnh này tự báo lỗi.
      if (await api.projectExists(project.code, reportDate())) {
        throw new FillError(`Chưa chọn được dự án ${project.code}. Hãy bấm vào ô Dự án và chọn trong menu.`);
      }
      setInput(input, '');
      throw new FillError(`ZAC không có dự án ${project.code} cho ngày này.`);
    }
    if (found !== true) found.click();
    if (!(await until(() => hasProject(host, project)))) throw new FillError('ZAC chưa nhận dự án. Hãy kiểm tra ô Dự án.');
  }

  /** Trả về true nếu đã xong, false nếu người dùng cần tự chọn. */
  async function chooseSales(form, sales) {
    const host = control(form, 'IdProjectSales');
    if (!(await until(() => visible(host), 2000))) return true;
    if (sales && !(await until(sales.done))) return false;
    await new Promise((r) => setTimeout(r, 300)); // chờ Angular vẽ lại menu
    const trigger = await until(() =>
      [...host.querySelectorAll('.zac-select-container')].find(visible));
    if (!trigger) return false;
    if (host.classList.contains('ng-valid') && trigger.textContent.trim()) return true;
    const options = await openMenu(trigger);
    if (options?.length !== 1) return false;
    options[0].click();
    return !!(await until(() => host.classList.contains('ng-valid'), 2000));
  }

  async function fill(form, project) {
    await chooseWork(form);
    let complete;
    if (hasProject(control(form, 'IdProject'), project)) {
      complete = await chooseSales(form, null); // dự án không đổi nên ZAC không tải lại hạng mục
    } else {
      const sales = watchSalesLoad(project.id);
      try {
        await chooseProject(form, project);
        complete = await chooseSales(form, sales);
      } finally {
        sales.stop();
      }
    }
    if (complete) control(form, 'TimeRequired')?.querySelector('input')?.focus();
    return { complete };
  }

  const salesText = (form) =>
    [...(control(form, 'IdProjectSales')?.querySelectorAll('.zac-select-container') || [])]
      .filter(visible).map((el) => el.textContent.trim()).find(Boolean) || '';

  /** Chọn một trong năm hạng mục cho dự án đang có trong form. */
  async function pickSales(form, kind, projects) {
    const host = control(form, 'IdProjectSales');
    const projectHost = control(form, 'IdProject');
    if (!visible(host) || !projectHost?.classList.contains('ng-valid')) throw new FillError('Hãy chọn dự án trước.');
    if (!core.isSalesKind(salesText(form), kind)) {
      // Năm hạng mục trùng tên ở mọi dự án, nên phải chắc menu đã là của dự án đang chọn.
      const project = projects.find((p) => hasProject(projectHost, p));
      if (project && !(await until(() => loadedSalesOf === String(project.id), 3000))) {
        throw new FillError('ZAC chưa tải xong hạng mục của dự án này. Hãy chọn trong ô Hạng mục Doanh thu.');
      }
      await new Promise((r) => setTimeout(r, 300)); // chờ Angular vẽ lại menu
      const trigger = [...host.querySelectorAll('.zac-select-container')].find(visible);
      // Sau khi điền dự án, menu này thường đang mở sẵn; bấm lần nữa sẽ đóng nó.
      const find = (options) => options.find((o) => core.isSalesKind(o.textContent, kind));
      let option = find(menuOptions());
      if (!option) {
        const options = trigger && (await openMenu(trigger, 1500) || await openMenu(trigger));
        if (!options) throw new FillError('Không mở được danh sách Hạng mục Doanh thu.');
        option = find(options);
      }
      if (!option) {
        trigger.click(); // đóng menu
        throw new FillError(`Dự án này không có hạng mục ${kind.title}.`);
      }
      option.click();
      if (!(await until(() => host.classList.contains('ng-valid') && core.isSalesKind(salesText(form), kind), 2000))) {
        throw new FillError('ZAC chưa nhận hạng mục. Hãy kiểm tra ô Hạng mục Doanh thu.');
      }
    }
    control(form, 'TimeRequired')?.querySelector('input')?.focus();
  }

  async function setTime(form, minutes) {
    const host = control(form, 'TimeRequired');
    const input = host?.querySelector('input');
    if (!input) throw new FillError('Không tìm thấy ô Giờ công.');
    const text = core.formatMinutes(minutes);
    // Menu giờ của ZAC mở khi ô có con trỏ. Đang mở thì chọn mục trong menu để nó tự đóng;
    // chưa mở thì điền thẳng, không đặt con trỏ vào ô.
    const option = menuOptions().find((o) => o.textContent.trim() === text);
    if (option) option.click();
    else {
      setInput(input, text);
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.dispatchEvent(new FocusEvent('blur'));
    }
    const accepted = () => host.classList.contains('ng-valid') && core.parseDuration(input.value) === minutes;
    if (!(await until(accepted, 2000))) throw new FillError('ZAC không nhận mức giờ công này. Hãy kiểm tra ô Giờ công.');
  }

  /**
   * Điền phần còn lại của ngày 8 tiếng và trả về câu giải thích. ZAC lưu các thay đổi trong ngày
   * trước khi mở form, nên số đọc từ ZAC lúc bấm là số mới nhất.
   */
  async function setRemaining(form, editing) {
    const { used, left } = core.remainingTime(await api.dayMinutes(reportDate()), editing);
    const total = core.formatMinutes(used);
    if (!left) throw new FillError(`Các công việc khác đã ghi ${total}, không còn giờ trong 8 tiếng.`);
    await setTime(form, left);
    return `Các công việc khác đã ghi ${total}, còn lại ${core.formatMinutes(left)}.`;
  }

  /** Giá trị đang có trong form, để đánh dấu nút tương ứng. */
  const current = (form) => ({
    project: projectText(control(form, 'IdProject')),
    sales: salesText(form),
    minutes: core.parseDuration(control(form, 'TimeRequired')?.querySelector('input')?.value || ''),
  });

  root.ZQL.filler = { fill, pickSales, setTime, setRemaining, current, reportDate, FillError };
})(globalThis);
