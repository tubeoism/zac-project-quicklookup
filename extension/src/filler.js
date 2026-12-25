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
  async function openMenu(trigger) {
    const before = new Set(menuOptions());
    trigger.click();
    return until(() => {
      const added = menuOptions().filter((o) => !before.has(o));
      return added.length ? added : null;
    });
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

  /** ZAC đã nhận dự án khi ô chứa "<mã> <tên>"; chỉ có mã nghĩa là mới gõ, chưa chọn. */
  const hasProject = (host, project) => {
    const text = (host.querySelector('input')?.value || host.textContent).trim();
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

  root.ZQL.filler = { fill, reportDate, FillError };
})(globalThis);
