#!/usr/bin/env python3
"""제안서 피드백 장부.

  feedback            받은 피드백 한 건 (원문, 준 사람, 과제, 목차, 작업 맥락).
                      같은 문서 작업에서 번복·확장된 피드백은 parent_id 로 앞의 것에 매단다
  direction           피드백이 모여 만들어진 방향 ("~하는 것도 한 방법")
  feedback_direction  어떤 피드백이 어떤 방향을 지지/반대하는지
  project             과제. 시작한 날짜와 그날의 순번으로 된 코드(YYMMDD_n)로 가리킨다. 한번 정한 코드는 바꾸지 않는다.
                      작업 폴더에서 쓰는 번호·폴더명은 바뀔 수 있으므로 별칭(aliases)으로만 둔다
  feedback_project    피드백이 어느 과제에 달렸는지 (한 피드백이 여러 과제에 달릴 수 있다)
  batch               함께 진행하는 작업 묶음 (대상 과제, 문서 종류)
  batch_project       묶음에 든 과제
  batch_feedback      묶음에서 먼저 반영할 피드백. 피드백 하나가 적용되는 과제마다 한 줄
  material            제안 주제와 관련된 자료 한 건 (기사, 공고, 계약, 보도자료, 통계, 논문 등).
                      실제 제목·발행처·날짜·주소와, 이미 있는 비슷한 사업·기능이면 제안과 겹치는 정도를 적는다
  material_project    자료가 어느 과제에 쓰이는지 (한 자료가 여러 과제에 쓰일 수 있다)

어디에 기록할지는 저장 설정 파일(JSON)이 정한다. 파일이 없으면 같은 폴더의 SQLite 로 만든다.
  {"backend": "sqlite", "db": "<장부 파일>", "guides_dir": "<문서 종류별 지침 폴더>"}

사용: python ledger.py --config <저장 설정.json> <명령> [옵션]   (명령 목록은 --help)
"""
import argparse
import datetime
import json
import os
import sqlite3
import sys

LEDGERS = ("제안서", "플러그인")
REACHES = ("이번만", "과제", "공통")
STATUSES = ("유효", "뒤집힘", "보류")
LEVELS = ("참고", "자주 씀", "추천", "기본 지침")
STANCES = ("지지", "반대")
RELATIONS = ("번복", "확장")
PRIORITIES = ("높음", "보통", "낮음")
OVERLAPS = ("같음", "겹침", "다름")
CHECKS = ("열람", "검색요약", "미확인")

SCHEMA = f"""
CREATE TABLE IF NOT EXISTS feedback (
  id            INTEGER PRIMARY KEY,
  ledger        TEXT NOT NULL CHECK (ledger IN {LEDGERS}),
  target        TEXT NOT NULL,
  reach         TEXT NOT NULL DEFAULT '과제' CHECK (reach IN {REACHES}),
  given_on      TEXT,
  giver         TEXT,
  project       TEXT,
  doc_type      TEXT,
  medium        TEXT,
  section       TEXT,
  work_context  TEXT,
  body          TEXT NOT NULL,
  outcome       TEXT,
  status        TEXT NOT NULL DEFAULT '유효' CHECK (status IN {STATUSES}),
  parent_id     INTEGER REFERENCES feedback(id),
  relation      TEXT CHECK (relation IN {RELATIONS}),
  source        TEXT,
  priority      TEXT NOT NULL DEFAULT '보통' CHECK (priority IN {PRIORITIES}),
  repo          TEXT,
  source_commit TEXT,
  fix_commit    TEXT,
  reviewed_on   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS direction (
  id          INTEGER PRIMARY KEY,
  ledger      TEXT NOT NULL CHECK (ledger IN {LEDGERS}),
  target      TEXT NOT NULL,
  section     TEXT,
  doc_type    TEXT,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  when_to_use TEXT,
  level       TEXT NOT NULL DEFAULT '참고' CHECK (level IN {LEVELS}),
  status      TEXT NOT NULL DEFAULT '유효' CHECK (status IN {STATUSES}),
  created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS feedback_direction (
  feedback_id  INTEGER NOT NULL REFERENCES feedback(id),
  direction_id INTEGER NOT NULL REFERENCES direction(id),
  stance       TEXT NOT NULL DEFAULT '지지' CHECK (stance IN {STANCES}),
  PRIMARY KEY (feedback_id, direction_id)
);
CREATE TABLE IF NOT EXISTS project (
  id         INTEGER PRIMARY KEY,
  code       TEXT,
  started    TEXT,
  name       TEXT NOT NULL UNIQUE,
  aliases    TEXT,
  folder     TEXT,
  note       TEXT,
  status     TEXT NOT NULL DEFAULT '진행' CHECK (status IN ('진행', '보류', '끝')),
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS feedback_project (
  feedback_id INTEGER NOT NULL REFERENCES feedback(id),
  project_id  INTEGER NOT NULL REFERENCES project(id),
  PRIMARY KEY (feedback_id, project_id)
);
CREATE TABLE IF NOT EXISTS batch_project (
  batch_id   INTEGER NOT NULL REFERENCES batch(id),
  project_id INTEGER NOT NULL REFERENCES project(id),
  PRIMARY KEY (batch_id, project_id)
);
CREATE TABLE IF NOT EXISTS batch (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  projects   TEXT,
  doc_type   TEXT,
  medium     TEXT,
  note       TEXT,
  status     TEXT NOT NULL DEFAULT '진행' CHECK (status IN ('진행', '끝')),
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS batch_feedback (
  batch_id    INTEGER NOT NULL REFERENCES batch(id),
  feedback_id INTEGER NOT NULL REFERENCES feedback(id),
  project_id  INTEGER NOT NULL REFERENCES project(id),
  PRIMARY KEY (batch_id, feedback_id, project_id)
);
CREATE TABLE IF NOT EXISTS material (
  id            INTEGER PRIMARY KEY,
  kind          TEXT NOT NULL,
  title         TEXT NOT NULL,
  publisher     TEXT,
  published_on  TEXT,
  url           TEXT,
  ref_no        TEXT,
  summary       TEXT,
  overlap       TEXT CHECK (overlap IN {OVERLAPS}),
  relation_note TEXT,
  checked       TEXT NOT NULL DEFAULT '미확인' CHECK (checked IN {CHECKS}),
  file          TEXT,
  note          TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS material_project (
  material_id INTEGER NOT NULL REFERENCES material(id),
  project_id  INTEGER NOT NULL REFERENCES project(id),
  PRIMARY KEY (material_id, project_id)
);
"""

# 이전 버전의 장부에 없던 열. 열 때마다 확인해 없으면 더한다.
ADDED_COLUMNS = {
    "project": {"code": "TEXT", "started": "TEXT"},
    "feedback": {
        "priority": "TEXT NOT NULL DEFAULT '보통'",
        "repo": "TEXT",
        "source_commit": "TEXT",
        "fix_commit": "TEXT",
    },
}

FEEDBACK_FIELDS = ("ledger", "target", "reach", "given_on", "giver", "project", "doc_type", "medium",
                   "section", "work_context", "body", "outcome", "status", "parent_id", "relation", "source", "reviewed_on",
                   "priority", "repo", "source_commit", "fix_commit")
MATERIAL_FIELDS = ("kind", "title", "publisher", "published_on", "url", "ref_no", "summary", "overlap",
                   "relation_note", "checked", "file", "note")
DIRECTION_FIELDS = ("ledger", "target", "section", "doc_type", "title", "body", "when_to_use", "level", "status")


def connect(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    con = sqlite3.connect(path)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(SCHEMA)
    for tbl, cols in ADDED_COLUMNS.items():
        have = {r["name"] for r in con.execute(f"PRAGMA table_info({tbl})")}
        for name, decl in cols.items():
            if name not in have:
                con.execute(f"ALTER TABLE {tbl} ADD COLUMN {name} {decl}")
    con.execute("CREATE UNIQUE INDEX IF NOT EXISTS project_code ON project(code)")
    return con


def load_config(path):
    path = os.path.abspath(path)
    base = os.path.dirname(path)
    if not os.path.exists(path):
        os.makedirs(base, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump({"backend": "sqlite", "db": "ledger.db", "guides_dir": "guides"}, f, ensure_ascii=False, indent=2)
    with open(path, encoding="utf-8") as f:
        cfg = json.load(f)
    for k in ("db", "guides_dir"):
        if cfg.get(k):
            cfg[k] = os.path.normpath(os.path.join(base, os.path.expanduser(cfg[k])))
    cfg["config"] = path
    return cfg


def today():
    return datetime.date.today().isoformat()


def cell(v):
    return "" if v is None else str(v).replace("|", "\\|").replace("\n", " ")


def table(rows, cols):
    if not rows:
        print("(없음)")
        return
    print("| " + " | ".join(cols) + " |")
    print("|" + "---|" * len(cols))
    for r in rows:
        print("| " + " | ".join(cell(r[c]) for c in cols) + " |")
    print(f"\n{len(rows)}건")


def emit(rows, cols, fmt):
    if fmt == "json":
        print(json.dumps([dict(r) for r in rows], ensure_ascii=False, indent=1))
    else:
        table(rows, cols)


def insert(con, tbl, fields, rec):
    unknown = set(rec) - set(fields)
    if unknown:
        sys.exit(f"알 수 없는 항목: {', '.join(sorted(unknown))}")
    keys = [k for k in fields if rec.get(k) not in (None, "")]
    cur = con.execute(f"INSERT INTO {tbl} ({', '.join(keys)}) VALUES ({', '.join('?' * len(keys))})",
                      [rec[k] for k in keys])
    return cur.lastrowid


def update(con, tbl, fields, row_id, pairs):
    sets, vals = [], []
    for p in pairs:
        k, _, v = p.partition("=")
        if k not in fields:
            sys.exit(f"알 수 없는 항목: {k}")
        sets.append(f"{k} = ?")
        vals.append(v if v != "" else None)
    if tbl == "direction":
        sets.append("updated_at = datetime('now','localtime')")
    n = con.execute(f"UPDATE {tbl} SET {', '.join(sets)} WHERE id = ?", vals + [row_id]).rowcount
    if not n:
        sys.exit(f"{tbl} {row_id}번이 없습니다")


def aliases_of(row):
    return [x.strip() for x in (row["aliases"] or "").split(",") if x.strip()]


def resolve(con, token, strict=True):
    """과제를 id, 이름, 별칭으로 찾아 id 를 돌려준다."""
    token = str(token).strip()
    rows = con.execute("SELECT * FROM project").fetchall()
    hit = [r for r in rows if token == r["code"] or token == r["name"] or token in aliases_of(r)]
    if not hit:
        hit = [r for r in rows if token in r["name"]]
    if len(hit) == 1:
        return hit[0]["id"]
    if not strict:
        return None
    if not hit:
        sys.exit(f"과제 '{token}' 을 찾지 못했습니다. project-list 로 확인하거나 project-add 로 추가하세요")
    sys.exit(f"과제 '{token}' 에 해당하는 것이 여럿입니다: " + ", ".join(f"{r['code']} {r['name']}" for r in hit))


def project_names(con, ids):
    return " · ".join(con.execute("SELECT name FROM project WHERE id = ?", [i]).fetchone()["name"] for i in ids)


def as_list(v):
    if v is None:
        return []
    return [x for x in (v if isinstance(v, list) else str(v).split(",")) if str(x).strip()]


def cmd_add(con, a):
    if a.json:
        data = json.load(sys.stdin)
        recs = data if isinstance(data, list) else [data]
    else:
        recs = [{k: getattr(a, k) for k in FEEDBACK_FIELDS if getattr(a, k, None) is not None}]
        if a.projects:
            recs[0]["projects"] = a.projects
    ids = []
    for r in recs:
        pids = [resolve(con, t) for t in as_list(r.pop("projects", None))]
        if pids and not r.get("project"):
            r["project"] = project_names(con, pids)
        fid = insert(con, "feedback", FEEDBACK_FIELDS, r)
        for pid in pids:
            con.execute("INSERT OR IGNORE INTO feedback_project VALUES (?, ?)", [fid, pid])
        ids.append(fid)
    print(f"기록 {len(ids)}건: {ids[0]}" + (f"~{ids[-1]}" if len(ids) > 1 else ""))


# 우선순위가 높은 것 먼저, 그 안에서는 최근 것 먼저
RECENT_FIRST = "CASE priority WHEN '높음' THEN 0 WHEN '보통' THEN 1 ELSE 2 END, given_on IS NULL, given_on DESC, id DESC"
BRIEF_COLS = ["id", "priority", "given_on", "giver", "달린 과제", "target", "section", "body", "outcome"]
PNAMES = ("(SELECT group_concat(p.name, ' · ') FROM feedback_project fp JOIN project p ON p.id = fp.project_id "
          "WHERE fp.feedback_id = f.id) AS '달린 과제'")


def cmd_list(con, a):
    where, vals = [], []
    for k in ("ledger", "target", "reach", "status", "doc_type", "medium", "priority"):
        if getattr(a, k):
            where.append(f"{k} = ?")
            vals.append(getattr(a, k))
    for k in ("section", "giver", "work_context"):
        if getattr(a, k):
            where.append(f"{k} LIKE ?")
            vals.append(f"%{getattr(a, k)}%")
    if a.project:
        pid = resolve(con, a.project, strict=False)
        if pid:
            where.append("id IN (SELECT feedback_id FROM feedback_project WHERE project_id = ?)")
            vals.append(pid)
        else:  # 등록된 과제가 아니면 기록 당시 표기에서 찾는다
            where.append("project LIKE ?")
            vals.append(f"%{a.project}%")
    if a.search:
        where.append("(body LIKE ? OR outcome LIKE ?)")
        vals += [f"%{a.search}%"] * 2
    if a.since:
        where.append("given_on >= ?")
        vals.append(a.since)
    if a.unreviewed:
        where.append("reviewed_on IS NULL")
    if a.direction:
        where.append("id IN (SELECT feedback_id FROM feedback_direction WHERE direction_id = ?)")
        vals.append(a.direction)
    sql = "SELECT * FROM feedback" + (" WHERE " + " AND ".join(where) if where else "") + \
          f" ORDER BY {RECENT_FIRST}" + (f" LIMIT {int(a.limit)}" if a.limit else "")
    cols = ["id", "priority", "given_on", "giver", "project", "target", "section", "body", "status", "reach"]
    if a.full:
        cols += ["parent_id", "relation", "doc_type", "medium", "work_context", "outcome", "source",
                 "repo", "source_commit", "fix_commit", "reviewed_on"]
    emit(con.execute(sql, vals).fetchall(), cols, a.format)


def cmd_show(con, a):
    r = con.execute("SELECT * FROM feedback WHERE id = ?", [a.id]).fetchone()
    if not r:
        sys.exit(f"feedback {a.id}번이 없습니다")
    for k in r.keys():
        if r[k] is not None:
            print(f"- {k}: {r[k]}")
    links = con.execute("SELECT d.id, d.title, fd.stance FROM feedback_direction fd JOIN direction d "
                        "ON d.id = fd.direction_id WHERE fd.feedback_id = ?", [a.id]).fetchall()
    for l in links:
        print(f"- 방향 {l['id']} ({l['stance']}): {l['title']}")
    for c in con.execute("SELECT id, relation, body FROM feedback WHERE parent_id = ?", [a.id]):
        print(f"- 이어진 피드백 {c['id']} ({c['relation']}): {cell(c['body'])}")


def cmd_thread(con, a):
    r = con.execute("SELECT id, parent_id FROM feedback WHERE id = ?", [a.id]).fetchone()
    if not r:
        sys.exit(f"feedback {a.id}번이 없습니다")
    while r["parent_id"]:
        r = con.execute("SELECT id, parent_id FROM feedback WHERE id = ?", [r["parent_id"]]).fetchone()

    def walk(i, depth):
        f = con.execute("SELECT * FROM feedback WHERE id = ?", [i]).fetchone()
        head = f"{'  ' * depth}- [{f['id']}] " + (f"({f['relation']}) " if f["relation"] else "")
        print(f"{head}{f['given_on'] or '날짜 없음'} · {f['giver'] or '준 사람 없음'} · {f['status']}: {cell(f['body'])}")
        if f["work_context"]:
            print(f"{'  ' * depth}  작업 맥락: {cell(f['work_context'])}")
        for c in con.execute("SELECT id FROM feedback WHERE parent_id = ? ORDER BY given_on, id", [i]):
            walk(c["id"], depth + 1)

    walk(r["id"], 0)


def cmd_set(con, a):
    update(con, "feedback", FEEDBACK_FIELDS, a.id, a.pairs)
    print(f"feedback {a.id}번 수정")


def cmd_review(con, a):
    pairs = [f"reviewed_on={today()}"] + ([f"reach={a.reach}"] if a.reach else []) + \
            ([f"status={a.status}"] if a.status else [])
    for i in a.ids:
        update(con, "feedback", FEEDBACK_FIELDS, i, pairs)
    print(f"검토 표시 {len(a.ids)}건")


def cmd_direction_add(con, a):
    rec = {k: getattr(a, k) for k in DIRECTION_FIELDS if getattr(a, k, None) is not None}
    d = insert(con, "direction", DIRECTION_FIELDS, rec)
    for i in a.support or []:
        con.execute("INSERT INTO feedback_direction VALUES (?, ?, '지지')", [i, d])
    for i in a.against or []:
        con.execute("INSERT INTO feedback_direction VALUES (?, ?, '반대')", [i, d])
    print(f"방향 {d}번 추가")


def cmd_direction_list(con, a):
    where, vals = [], []
    for k in ("ledger", "target", "level", "status", "doc_type"):
        if getattr(a, k):
            where.append(f"d.{k} = ?")
            vals.append(getattr(a, k))
    if a.section:
        where.append("d.section LIKE ?")
        vals.append(f"%{a.section}%")
    sql = ("SELECT d.*, "
           "(SELECT COUNT(*) FROM feedback_direction x WHERE x.direction_id = d.id AND x.stance = '지지') AS 지지, "
           "(SELECT COUNT(*) FROM feedback_direction x WHERE x.direction_id = d.id AND x.stance = '반대') AS 반대 "
           "FROM direction d" + (" WHERE " + " AND ".join(where) if where else "") +
           " ORDER BY d.ledger, d.target, d.section, d.id")
    emit(con.execute(sql, vals).fetchall(),
         ["id", "target", "section", "doc_type", "level", "title", "body", "when_to_use", "지지", "반대"], a.format)


def cmd_direction_set(con, a):
    update(con, "direction", DIRECTION_FIELDS, a.id, a.pairs)
    print(f"방향 {a.id}번 수정")


def cmd_link(con, a):
    for i in a.feedback:
        con.execute("INSERT OR REPLACE INTO feedback_direction VALUES (?, ?, ?)", [i, a.direction, a.stance])
    print(f"방향 {a.direction}번에 {len(a.feedback)}건 연결 ({a.stance})")


def cmd_stats(con, a):
    print("## 장부·대상별")
    table(con.execute("SELECT ledger, target, COUNT(*) AS 건수, SUM(reviewed_on IS NULL) AS 미검토 "
                      "FROM feedback GROUP BY ledger, target ORDER BY ledger, 건수 DESC").fetchall(),
          ["ledger", "target", "건수", "미검토"])
    print("\n## 방향")
    table(con.execute("SELECT ledger, level, COUNT(*) AS 건수 FROM direction GROUP BY ledger, level").fetchall(),
          ["ledger", "level", "건수"])
    print("\n## 관련 자료")
    table(con.execute("SELECT kind, COUNT(*) AS 건수, SUM(overlap IN ('같음', '겹침')) AS 제안과_겹침, "
                      "SUM(checked <> '열람') AS 원문_미확인 FROM material GROUP BY kind ORDER BY 건수 DESC").fetchall(),
          ["kind", "건수", "제안과_겹침", "원문_미확인"])


def new_code(con, started):
    """시작 날짜(YYYY-MM-DD)로 YYMMDD_n 코드를 만든다. n 은 그 날짜에서 아직 쓰지 않은 가장 작은 수."""
    day = datetime.date.fromisoformat(started).strftime("%y%m%d")
    used = {r["code"] for r in con.execute("SELECT code FROM project WHERE code LIKE ?", [day + "_%"])}
    n = 1
    while f"{day}_{n}" in used:
        n += 1
    return f"{day}_{n}"


def cmd_project_add(con, a):
    started = a.started or today()
    code = new_code(con, started)
    con.execute("INSERT INTO project (code, started, name, aliases, folder, note) VALUES (?, ?, ?, ?, ?, ?)",
                [code, started, a.name, a.aliases, a.folder, a.note])
    print(f"과제 {code} 추가: {a.name}")


def cmd_project_list(con, a):
    table(con.execute("SELECT p.*, (SELECT COUNT(*) FROM feedback_project x WHERE x.project_id = p.id) AS 피드백, "
                      "(SELECT group_concat(b.name, ', ') FROM batch_project y JOIN batch b ON b.id = y.batch_id "
                      " WHERE y.project_id = p.id) AS 묶음 FROM project p ORDER BY p.id").fetchall(),
          ["code", "name", "aliases", "status", "피드백", "묶음", "folder", "note"])


def cmd_project_set(con, a):
    update(con, "project", ("name", "aliases", "folder", "note", "status"), resolve(con, a.project), a.pairs)
    print("과제 수정")


def cmd_project_link(con, a):
    pid = resolve(con, a.project)
    for i in a.feedback:
        if a.remove:
            con.execute("DELETE FROM feedback_project WHERE feedback_id = ? AND project_id = ?", [i, pid])
        else:
            con.execute("INSERT OR IGNORE INTO feedback_project VALUES (?, ?)", [i, pid])
    print(f"과제 {project_names(con, [pid])}에 피드백 {len(a.feedback)}건 {'연결 해제' if a.remove else '연결'}")


def cmd_batch_add(con, a):
    pids = [resolve(con, t) for t in a.projects or []]
    cur = con.execute("INSERT INTO batch (name, projects, doc_type, medium, note) VALUES (?, ?, ?, ?, ?)",
                      [a.name, project_names(con, pids) if pids else None, a.doc_type, a.medium, a.note])
    for pid in pids:
        con.execute("INSERT INTO batch_project VALUES (?, ?)", [cur.lastrowid, pid])
    print(f"묶음 {cur.lastrowid}번 추가 (과제 {len(pids)}개)")


def cmd_batch_list(con, a):
    table(con.execute("SELECT b.*, (SELECT COUNT(DISTINCT x.feedback_id) FROM batch_feedback x WHERE x.batch_id = b.id) AS 우선피드백 "
                      "FROM batch b ORDER BY b.id").fetchall(),
          ["id", "name", "projects", "doc_type", "medium", "status", "우선피드백", "note"])


def cmd_batch_link(con, a):
    pids = [resolve(con, t) for t in a.applies_to or []]
    if not pids:  # 생략하면 지금 묶음에 든 과제 전부
        pids = [r["project_id"] for r in con.execute("SELECT project_id FROM batch_project WHERE batch_id = ?", [a.batch])]
    if not pids:
        sys.exit("묶음에 과제가 없습니다. --applies-to 로 과제를 지정하세요")
    for i in a.feedback:
        for pid in pids:
            if a.remove:
                con.execute("DELETE FROM batch_feedback WHERE batch_id = ? AND feedback_id = ? AND project_id = ?",
                            [a.batch, i, pid])
            else:
                con.execute("INSERT OR IGNORE INTO batch_feedback VALUES (?, ?, ?)", [a.batch, i, pid])
    print(f"묶음 {a.batch}번의 우선 피드백 {len(a.feedback)}건 {'해제' if a.remove else '지정'} (적용: {project_names(con, pids)})")


def cmd_brief(con, a):
    """과제 하나를 쓰기 전에 읽을 피드백을 따를 순서대로 보여 준다."""
    sec, sec_vals = "", []
    if a.section:
        sec = " AND (f.section LIKE ? OR f.section LIKE '%전체%' OR f.section IS NULL)"
        sec_vals = [f"%{a.section}%"]
    seen = []
    pid = resolve(con, a.project)
    pname = project_names(con, [pid])
    st = con.execute("SELECT status, note FROM project WHERE id = ?", [pid]).fetchone()
    if st["status"] != "진행":
        print(f"※ 이 과제는 지금 '{st['status']}' 상태입니다. {st['note'] or ''}\n")
    batches = [a.batch] if a.batch else [r["batch_id"] for r in con.execute(
        "SELECT y.batch_id FROM batch_project y JOIN batch b ON b.id = y.batch_id "
        "WHERE y.project_id = ? AND b.status = '진행'", [pid])]
    for bid in batches:
        b = con.execute("SELECT * FROM batch WHERE id = ?", [bid]).fetchone()
        if not b:
            sys.exit(f"묶음 {bid}번이 없습니다")
        rows = con.execute(
            "SELECT f.*, " + PNAMES + " FROM batch_feedback x JOIN feedback f ON f.id = x.feedback_id "
            "WHERE x.batch_id = ? AND f.status = '유효' AND x.project_id = ?"
            + sec + f" ORDER BY {RECENT_FIRST}", [bid, pid] + sec_vals).fetchall()
        print(f"## 1. 묶음 「{b['name']}」에서 먼저 반영할 피드백\n")
        table(rows, BRIEF_COLS)
        seen += [r["id"] for r in rows]
    if not batches:
        print("## 1. 이 과제가 든 작업 묶음이 없습니다\n")
    not_seen = f" AND f.id NOT IN ({', '.join(map(str, seen)) or 0})"
    rows = con.execute("SELECT f.*, " + PNAMES + " FROM feedback f WHERE f.ledger = '제안서' AND f.status = '유효' "
                       "AND f.id IN (SELECT feedback_id FROM feedback_project WHERE project_id = ?)"
                       + not_seen + sec + f" ORDER BY {RECENT_FIRST}", [pid] + sec_vals).fetchall()
    print(f"\n## 2. 과제 「{pname}」에 달린 그 밖의 피드백 (우선순위 높은 것, 최근 것 순)\n")
    table(rows, BRIEF_COLS)
    seen += [r["id"] for r in rows]
    not_seen = f" AND f.id NOT IN ({', '.join(map(str, seen)) or 0})"
    rows = con.execute("SELECT f.*, " + PNAMES + " FROM feedback f WHERE f.ledger = '제안서' AND f.status = '유효' AND f.reach = '공통'"
                       + not_seen + sec + f" ORDER BY {RECENT_FIRST}", sec_vals).fetchall()
    print("\n## 3. 여러 제안서에 공통인 피드백\n")
    table(rows, BRIEF_COLS)
    d_sec, d_vals = ("", [])
    if a.section:
        d_sec, d_vals = " AND (section LIKE ? OR section IS NULL)", [f"%{a.section}%"]
    print("\n## 4. 방향\n")
    table(con.execute("SELECT * FROM direction WHERE ledger = '제안서' AND status = '유효'" + d_sec
                      + " ORDER BY section, id", d_vals).fetchall(),
          ["id", "level", "section", "doc_type", "title", "body", "when_to_use"])
    print("\n## 5. 이 과제의 관련 자료 (제안과 겹치는 것 먼저)\n")
    table(con.execute("SELECT m.* FROM material m WHERE m.id IN (SELECT material_id FROM material_project WHERE project_id = ?)"
                      f" ORDER BY {OVERLAP_FIRST}", [pid]).fetchall(),
          ["id", "kind", "published_on", "publisher", "title", "overlap", "relation_note", "checked"])


MATERIAL_COLS = ["id", "kind", "published_on", "publisher", "title", "ref_no", "overlap", "checked", "쓰는 과제", "url"]
MNAMES = ("(SELECT group_concat(p.name, ' · ') FROM material_project mp JOIN project p ON p.id = mp.project_id "
          "WHERE mp.material_id = m.id) AS '쓰는 과제'")
# 제안과 겹치는 것 먼저, 그 안에서는 최근 것 먼저
OVERLAP_FIRST = ("CASE overlap WHEN '같음' THEN 0 WHEN '겹침' THEN 1 WHEN '다름' THEN 2 ELSE 3 END, "
                 "published_on IS NULL, published_on DESC, id DESC")


def cmd_material_add(con, a):
    if a.json:
        data = json.load(sys.stdin)
        recs = data if isinstance(data, list) else [data]
    else:
        recs = [{k: getattr(a, k) for k in MATERIAL_FIELDS if getattr(a, k, None) is not None}]
        if a.projects:
            recs[0]["projects"] = a.projects
    ids, dup = [], []
    for r in recs:
        pids = [resolve(con, t) for t in as_list(r.pop("projects", None))]
        old = con.execute("SELECT id FROM material WHERE url = ?", [r["url"]]).fetchone() if r.get("url") else None
        if old:  # 같은 주소의 자료가 있으면 새로 만들지 않고 과제만 더 연결한다
            mid = old["id"]
            dup.append(mid)
        else:
            mid = insert(con, "material", MATERIAL_FIELDS, r)
            ids.append(mid)
        for pid in pids:
            con.execute("INSERT OR IGNORE INTO material_project VALUES (?, ?)", [mid, pid])
    print(f"자료 기록 {len(ids)}건: {ids}" + (f" / 이미 있어 과제만 연결 {len(dup)}건: {dup}" if dup else ""))


def cmd_material_list(con, a):
    where, vals = [], []
    for k in ("kind", "overlap", "checked"):
        if getattr(a, k):
            where.append(f"m.{k} = ?")
            vals.append(getattr(a, k))
    if a.project:
        where.append("m.id IN (SELECT material_id FROM material_project WHERE project_id = ?)")
        vals.append(resolve(con, a.project))
    if a.search:
        where.append("(m.title LIKE ? OR m.summary LIKE ? OR m.publisher LIKE ? OR m.ref_no LIKE ? OR m.relation_note LIKE ?)")
        vals += [f"%{a.search}%"] * 5
    rows = con.execute("SELECT m.*, " + MNAMES + " FROM material m" + (" WHERE " + " AND ".join(where) if where else "")
                       + f" ORDER BY {OVERLAP_FIRST}", vals).fetchall()
    emit(rows, MATERIAL_COLS + (["summary", "relation_note", "file", "note"] if a.full else []), a.format)


def cmd_material_show(con, a):
    r = con.execute("SELECT m.*, " + MNAMES + " FROM material m WHERE m.id = ?", [a.id]).fetchone()
    if not r:
        sys.exit(f"자료 {a.id}번이 없습니다")
    for k in r.keys():
        if r[k] not in (None, ""):
            print(f"- {k}: {r[k]}")


def cmd_material_set(con, a):
    update(con, "material", MATERIAL_FIELDS, a.id, a.pairs)
    print("자료 수정")


def cmd_material_link(con, a):
    pid = resolve(con, a.project)
    for i in a.material:
        if a.remove:
            con.execute("DELETE FROM material_project WHERE material_id = ? AND project_id = ?", [i, pid])
        else:
            con.execute("INSERT OR IGNORE INTO material_project VALUES (?, ?)", [i, pid])
    print(f"과제 {project_names(con, [pid])}에 자료 {len(a.material)}건 {'연결 해제' if a.remove else '연결'}")


def cmd_where(con, a):
    for k in ("config", "backend", "db", "guides_dir"):
        print(f"- {k}: {a.cfg.get(k)}")


def cmd_export(con, a):
    out = {t: [dict(r) for r in con.execute(f"SELECT * FROM {t}")]
           for t in ("feedback", "direction", "feedback_direction", "project", "feedback_project",
                     "batch", "batch_project", "batch_feedback", "material", "material_project")}
    print(json.dumps(out, ensure_ascii=False, indent=1))


def main():
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    sys.stdin.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description="제안서 피드백 장부")
    p.add_argument("--config", required=True, help="저장 설정 파일(JSON) 경로")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("add", help="피드백 기록")
    s.add_argument("--json", action="store_true", help="표준 입력의 JSON(객체 또는 배열)으로 기록")
    s.add_argument("--projects", nargs="+", help="피드백이 달린 과제 (코드, 이름, 별칭). 여러 개 가능")
    for k in FEEDBACK_FIELDS:
        s.add_argument("--" + k.replace("_", "-"), dest=k)
    s.set_defaults(fn=cmd_add)

    s = sub.add_parser("list", help="피드백 목록")
    for k in ("ledger", "target", "reach", "status", "doc_type", "medium", "project", "section", "giver",
              "work_context", "search", "since", "priority"):
        s.add_argument("--" + k.replace("_", "-"), dest=k)
    s.add_argument("--direction", type=int, help="이 방향에 연결된 것만")
    s.add_argument("--unreviewed", action="store_true", help="범위를 아직 확인받지 않은 것만")
    s.add_argument("--full", action="store_true", help="모든 열")
    s.add_argument("--limit", type=int)
    s.add_argument("--format", choices=("md", "json"), default="md")
    s.set_defaults(fn=cmd_list)

    s = sub.add_parser("show", help="피드백 한 건")
    s.add_argument("id", type=int)
    s.set_defaults(fn=cmd_show)

    s = sub.add_parser("thread", help="번복·확장으로 이어진 피드백을 처음부터 단계별로 보기")
    s.add_argument("id", type=int)
    s.set_defaults(fn=cmd_thread)

    s = sub.add_parser("set", help="피드백 수정 (항목=값 ...)")
    s.add_argument("id", type=int)
    s.add_argument("pairs", nargs="+")
    s.set_defaults(fn=cmd_set)

    s = sub.add_parser("review", help="범위를 확인받았다고 표시")
    s.add_argument("ids", type=int, nargs="+")
    s.add_argument("--reach", choices=REACHES)
    s.add_argument("--status", choices=STATUSES)
    s.set_defaults(fn=cmd_review)

    s = sub.add_parser("direction-add", help="방향 추가")
    for k in DIRECTION_FIELDS:
        s.add_argument("--" + k.replace("_", "-"), dest=k)
    s.add_argument("--support", type=int, nargs="*", help="이 방향을 지지하는 피드백 번호")
    s.add_argument("--against", type=int, nargs="*", help="이 방향과 반대되는 피드백 번호")
    s.set_defaults(fn=cmd_direction_add)

    s = sub.add_parser("direction-list", help="방향 목록 (지지·반대 건수 포함)")
    for k in ("ledger", "target", "level", "status", "doc_type", "section"):
        s.add_argument("--" + k.replace("_", "-"), dest=k)
    s.add_argument("--format", choices=("md", "json"), default="md")
    s.set_defaults(fn=cmd_direction_list)

    s = sub.add_parser("direction-set", help="방향 수정 (항목=값 ...)")
    s.add_argument("id", type=int)
    s.add_argument("pairs", nargs="+")
    s.set_defaults(fn=cmd_direction_set)

    s = sub.add_parser("link", help="피드백을 방향에 연결")
    s.add_argument("direction", type=int)
    s.add_argument("feedback", type=int, nargs="+")
    s.add_argument("--stance", choices=STANCES, default="지지")
    s.set_defaults(fn=cmd_link)

    s = sub.add_parser("project-add", help="과제 등록")
    s.add_argument("--name", required=True, help="번호 없이 내용으로 지은 이름")
    s.add_argument("--started", help="과제를 시작한 날짜 (YYYY-MM-DD). 생략하면 오늘. 코드가 이 날짜로 만들어진다")
    s.add_argument("--aliases", help="지금 쓰는 번호나 폴더 이름. 쉼표로 여러 개")
    s.add_argument("--folder")
    s.add_argument("--note")
    s.set_defaults(fn=cmd_project_add)

    sub.add_parser("project-list", help="과제 목록").set_defaults(fn=cmd_project_list)

    s = sub.add_parser("project-set", help="과제 수정 (항목=값 ...). 번호가 바뀌면 aliases 를 고친다")
    s.add_argument("project")
    s.add_argument("pairs", nargs="+")
    s.set_defaults(fn=cmd_project_set)

    s = sub.add_parser("project-link", help="피드백을 과제에 연결")
    s.add_argument("project")
    s.add_argument("feedback", type=int, nargs="+")
    s.add_argument("--remove", action="store_true")
    s.set_defaults(fn=cmd_project_link)

    s = sub.add_parser("batch-add", help="작업 묶음 추가")
    s.add_argument("--name", required=True)
    s.add_argument("--projects", nargs="+", help="묶음에 넣을 과제 (코드, 이름, 별칭)")
    for k in ("doc_type", "medium", "note"):
        s.add_argument("--" + k.replace("_", "-"), dest=k)
    s.set_defaults(fn=cmd_batch_add)

    sub.add_parser("batch-list", help="작업 묶음 목록").set_defaults(fn=cmd_batch_list)

    s = sub.add_parser("batch-link", help="묶음에서 먼저 반영할 피드백 지정")
    s.add_argument("batch", type=int)
    s.add_argument("feedback", type=int, nargs="+")
    s.add_argument("--applies-to", dest="applies_to", nargs="+", help="적용할 과제 (코드, 이름, 별칭). 생략하면 지금 묶음에 든 과제 전부")
    s.add_argument("--remove", action="store_true", help="지정 해제")
    s.set_defaults(fn=cmd_batch_link)

    s = sub.add_parser("brief", help="과제 하나를 쓰기 전에 읽을 피드백을 따를 순서대로 보기")
    s.add_argument("--project", required=True, help="과제 코드, 이름, 별칭")
    s.add_argument("--batch", type=int, help="생략하면 이 과제가 든 진행 중인 묶음 전부")
    s.add_argument("--section")
    s.set_defaults(fn=cmd_brief)

    s = sub.add_parser("material-add", help="관련 자료 기록 (기사, 공고, 계약, 보도자료, 통계, 논문 등)")
    s.add_argument("--json", action="store_true", help="표준 입력의 JSON(객체 또는 배열)으로 기록")
    s.add_argument("--projects", nargs="+", help="이 자료를 쓰는 과제 (코드, 이름, 별칭). 여러 개 가능")
    for k in MATERIAL_FIELDS:
        s.add_argument("--" + k.replace("_", "-"), dest=k)
    s.set_defaults(fn=cmd_material_add)

    s = sub.add_parser("material-list", help="관련 자료 목록")
    for k in ("project", "kind", "overlap", "checked", "search"):
        s.add_argument("--" + k, dest=k)
    s.add_argument("--full", action="store_true", help="요약과 제안과의 관계까지")
    s.add_argument("--format", choices=("md", "json"), default="md")
    s.set_defaults(fn=cmd_material_list)

    s = sub.add_parser("material-show", help="관련 자료 한 건")
    s.add_argument("id", type=int)
    s.set_defaults(fn=cmd_material_show)

    s = sub.add_parser("material-set", help="관련 자료 수정 (항목=값 ...)")
    s.add_argument("id", type=int)
    s.add_argument("pairs", nargs="+")
    s.set_defaults(fn=cmd_material_set)

    s = sub.add_parser("material-link", help="관련 자료를 과제에 연결")
    s.add_argument("project")
    s.add_argument("material", type=int, nargs="+")
    s.add_argument("--remove", action="store_true")
    s.set_defaults(fn=cmd_material_link)

    sub.add_parser("stats", help="건수 요약").set_defaults(fn=cmd_stats)
    sub.add_parser("export", help="전체를 JSON 으로 내보내기").set_defaults(fn=cmd_export)
    sub.add_parser("where", help="기록 위치(저장 설정) 보기").set_defaults(fn=cmd_where)

    a = p.parse_args()
    a.cfg = load_config(a.config)
    if a.cfg.get("backend") != "sqlite":
        sys.exit(f"저장 설정의 backend 가 '{a.cfg.get('backend')}' 입니다. 이 스크립트는 sqlite 만 다룹니다. "
                 f"설정 파일({a.cfg['config']})에 적힌 방법으로 기록하세요.")
    con = connect(a.cfg["db"])
    with con:
        a.fn(con, a)


if __name__ == "__main__":
    main()
