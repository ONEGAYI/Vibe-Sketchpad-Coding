/** 与后端 viewer.py API 响应对应的类型契约（所有响应均带 generation 世代号）。 */

export interface ChildEntry {
  name: string;
  /** 仓库相对路径，正斜杠分隔 */
  path: string;
  kind: "dir" | "file";
  desc: string;
  hidden: boolean;
  collapsed: boolean;
  /** 三态：null = 键缺省继承祖先；false = 显式退出豁免；true = 豁免 */
  git_ignore: boolean | null;
  /** null 继承，false 显式恢复扫描，true 显式停步 */
  stop_scan: boolean | null;
  /** 目录子项数（空目录为 0）；文件为 null */
  child_count: number | null;
}

export interface RelRef {
  path: string;
  /** 目标是否存在于快照中（false = 悬空关联） */
  exists: boolean;
}

interface InheritedFlag {
  /** 键缺省 = null / 显式 false / 显式 true */
  explicit: boolean | null;
  /** 沿祖先链就近覆写后的有效值 */
  effective: boolean;
}

export interface EntryDetail {
  path: string;
  name: string;
  kind: "dir" | "file";
  desc: string;
  /** 完整描述：每元素一行 */
  detail: string[];
  /** 正向关联：当前条目 → 目标 */
  rel: RelRef[];
  /** 反向关联：引用者 → 当前条目（来源必在树中，exists 恒 true） */
  backrefs: RelRef[];
  tags: string[];
  collapsed: boolean;
  hidden: boolean;
  git_ignore: InheritedFlag;
  stop_scan: InheritedFlag;
  child_count: number | null;
}

/** 搜索筛选条件（服务端回显形态：空条件为 null） */
export interface SearchQueryEcho {
  kw: string | null;
  tag: string | null;
  under: string | null;
  depth: number | null;
}

/** 搜索结果条目：字段集与后端 /api/search 契约一致 */
export interface SearchHit {
  path: string;
  kind: "dir" | "file";
  desc: string;
  detail: string[];
  rel: string[];
  tags: string[];
  collapsed: boolean;
  hidden: boolean;
  git_ignore: boolean | null;
  stop_scan: boolean | null;
}

export interface SearchResponse {
  query: SearchQueryEcho;
  total: number;
  total_pages: number;
  page: number;
  page_size: number;
  results: SearchHit[];
}

export type DiffStatus = "added" | "removed" | "modified";
export type DiffScope = "entry" | "root" | "config" | "tag" | "view";

export interface DiffChange {
  scope: DiffScope;
  path?: string;
  key?: string;
  status: DiffStatus;
  before: unknown;
  after: unknown;
}

export interface DiffResponse {
  schema_version: number;
  status: "ok";
  comparison_id: string;
  summary: { by_status: Record<DiffStatus, number>; by_scope: Record<DiffScope, number> };
  filters: { status: DiffStatus[]; scope: DiffScope[]; under: string | null };
  total: number;
  total_pages: number;
  page: number;
  page_size: number;
  results: DiffChange[];
}

export interface RootInfo {
  root: string;
  /** 后端已补齐默认值；简介上限 0 表示不限。 */
  config: {
    check_mode: "git" | "fs";
    ignore_source: "gitignore" | "native";
    desc_max_chars: number;
  };
  /** 标签词表：名 -> 说明 */
  tags: Record<string, string>;
  counts: { dirs: number; files: number; total: number };
  source: string;
  compare_source?: string;
  generation?: number;
}

/** POST /api/refresh 成功响应：新世代号 + 根信息。 */
export interface RefreshResponse extends RootInfo {
  generation: number;
  refreshed: true;
}

/** 世代号戳：后端给每个查询响应的统一盖章（G12 版本隔离）。 */
export interface GenerationStamped {
  generation: number;
}
