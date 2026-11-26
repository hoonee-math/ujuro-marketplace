"""Word 문서(docx)의 본문을 제안서 원고(Markdown) 형식으로 옮긴다.

사용자가 Word 를 직접 고친 단계를 마칠 때, 그 내용을 원고에 다시 반영하는 데 쓴다.
- 첫 문단은 "# 제목", 12pt 이상의 굵은 "1. ~"·"참고 자료" 문단은 "## 장 제목"
- 전체가 굵은 문단은 "**소제목**", 머리 라벨만 굵은 문단은 "**라벨:** 내용"
- 목록 문단은 "- " (두 번째 수준은 들여쓴 "  - "), 머리 라벨이 굵으면 "- **라벨**: 내용"
- 표는 Markdown 표, 하이퍼링크는 [글자](주소)
- 메모, 글자색, 그림만 있는 문단은 옮기지 않는다

사용: python docx2md.py <입력.docx> <출력.md>
바로 원고를 덮어쓰지 말고, 출력 파일을 기존 원고와 비교(diff)해 바뀐 문장만 차이로 나오는지 확인한 뒤 반영한다.
python-docx 1.x 가 필요하다(pip install python-docx).
"""
import re
import sys

import docx
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.hyperlink import Hyperlink
from docx.text.paragraph import Paragraph
from docx.text.run import Run


def pieces(p):
    """(text, bold, url) 조각 목록."""
    out = []
    for item in p.iter_inner_content():
        if isinstance(item, Run):
            if item.text:
                out.append((item.text, bool(item.bold) or eff_bold(item, p), None))
        elif isinstance(item, Hyperlink):
            t = item.text
            if t:
                b = all((r.bold or eff_bold(r, p)) for r in item.runs if r.text) if item.runs else False
                out.append((t, b, item.address))
    return out


def eff_bold(run, p):
    if run.bold is not None:
        return bool(run.bold)
    st = p.style
    while st is not None:
        if st.font is not None and st.font.bold is not None:
            return bool(st.font.bold)
        st = st.base_style
    return False


def is_list(p):
    ppr = p._p.pPr
    if ppr is not None and ppr.numPr is not None:
        return True
    return p.style is not None and p.style.name in ("List Paragraph", "목록 단락")


def list_level(p):
    ppr = p._p.pPr
    if ppr is not None and ppr.numPr is not None and ppr.numPr.ilvl is not None:
        return int(ppr.numPr.ilvl.val)
    return 0


def size_of(p):
    for r in p.runs:
        if r.text.strip() and r.font.size is not None:
            return r.font.size.pt
    return None


def has_picture(p):
    return bool(p._p.findall(".//" + qn("w:drawing")))


def render(ps):
    """조각을 md 문자열로. 링크는 [텍스트](주소)."""
    s = ""
    for t, _b, url in ps:
        s += f"[{t}]({url})" if url else t
    return s


def convert(path):
    d = docx.Document(path)
    lines = []
    first = True
    for el in d.element.body.iterchildren():
        if el.tag == qn("w:tbl"):
            t = Table(el, d)
            rows = []
            for r in t.rows:
                cells = [c.text.strip().replace("\n", " ") for c in r.cells]
                rows.append("| " + " | ".join(cells) + " |")
            if rows:
                lines.append(rows[0])
                lines.append("|" + "---|" * (rows[0].count("|") - 1))
                lines.extend(rows[1:])
                lines.append("")
            continue
        if el.tag != qn("w:p"):
            continue
        p = Paragraph(el, d)
        text = p.text.strip()
        if not text:
            continue  # 빈 문단, 그림만 있는 문단
        ps = pieces(p)
        body = render(ps).strip()
        if first:
            lines += ["# " + text, ""]
            first = False
            continue
        allbold = all(b for t, b, _ in ps if t.strip())
        sz = size_of(p)
        if allbold and sz is not None and sz >= 12 and (re.match(r"^\d+\.\s", text) or text.startswith("참고 자료")):
            lines += ["## " + text, ""]
            continue
        if is_list(p):
            ind = "  " * list_level(p)
            m = re.match(r"^([^:]{1,40}):\s*(.*)$", body, re.S)
            label_bold = ps and ps[0][1] and not allbold
            if label_bold and m:
                lines.append(f"{ind}- **{m.group(1)}**: {m.group(2)}")
            else:
                lines.append(f"{ind}- {body}")
            continue
        if allbold:
            lines += [f"**{body}**", ""]
            continue
        m = re.match(r"^([^:]{1,40}):\s*(.*)$", body, re.S)
        if ps and ps[0][1] and m:
            lines += [f"**{m.group(1)}:** {m.group(2)}", ""]
        else:
            lines += [body, ""]
    # 목록 끝에 빈 줄
    out = []
    for i, ln in enumerate(lines):
        out.append(ln)
        nxt = lines[i + 1] if i + 1 < len(lines) else ""
        if ln.lstrip().startswith("- ") and nxt and not nxt.lstrip().startswith("- "):
            out.append("")
    text = "\n".join(out)
    text = re.sub(r"\n{3,}", "\n\n", text).strip() + "\n"
    return text


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    with open(dst, "w", encoding="utf-8", newline="\n") as f:
        f.write(convert(src))
