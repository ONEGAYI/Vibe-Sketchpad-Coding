// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DetailPanel } from "./DetailPanel";
import type { EntryDetail, RootInfo } from "../types";
afterEach(cleanup);

it("根概览显示生效配置，0 表示不限", () => {
  const rootInfo: RootInfo = {
    root: "示例", source: "tree.json", tags: {}, counts: { dirs: 0, files: 0, total: 0 },
    config: { check_mode: "fs", ignore_source: "native", desc_max_chars: 0 },
  };
  render(<DetailPanel rootInfo={rootInfo} detail={null} selected={null} loading={false} onNavigate={vi.fn()} />);
  expect(screen.getByText("校验模式").nextElementSibling?.textContent).toBe("文件系统（fs）");
  expect(screen.getByText("忽略源").nextElementSibling?.textContent).toBe(".treeignore");
  expect(screen.getByText("简介上限").nextElementSibling?.textContent).toBe("不限");
});

it("阅读布局保留正反关联及默认折叠的三态标志", () => {
  const navigate = vi.fn();
  const detail: EntryDetail = {
    path: "a.ts", name: "a.ts", kind: "file", desc: "文件职责", detail: ["完整说明"],
    rel: [{ path: "b.ts", exists: true }], backrefs: [{ path: "c.ts", exists: true }],
    tags: ["doc"], hidden: false, collapsed: false, child_count: null,
    git_ignore: { explicit: null, effective: true },
    stop_scan: { explicit: null, effective: true },
  };
  const { container } = render(<DetailPanel rootInfo={null} detail={detail} selected="a.ts" loading={false} onNavigate={navigate} />);
  expect(screen.getByText("文件职责").className).toBe("detail-lead");
  expect(container.querySelector("details")?.open).toBe(false);
  expect(container.querySelector(".flags")?.textContent).toContain("继承");
  expect(screen.getByText("stop-scan").nextElementSibling?.textContent).toBe("缺省（继承祖先，当前停步）");
  fireEvent.click(screen.getByRole("button", { name: "b.ts" }));
  fireEvent.click(screen.getByRole("button", { name: "c.ts" }));
  expect(navigate.mock.calls).toEqual([["b.ts"], ["c.ts"]]);
});
