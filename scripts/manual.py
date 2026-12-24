"""Build the Polish A4 manual from INSTRUKCJA.md. Run from the repository root."""
import json
import os
import re
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

OUT = Path("output/pdf/INSTRUKCJA.pdf")
OUT.parent.mkdir(exist_ok=True, parents=True)
VERSION = json.loads(Path("package.json").read_text(encoding="utf-8"))["version"]
fonts = Path(os.getenv("MANUAL_FONTS", "C:/Windows/Fonts"))
for name, filename in [
    ("Body", "NotoSans-Regular"), ("Bold", "NotoSans-Bold"),
    ("Title", "NotoSerif-Bold"), ("Symbols", "DejaVuSans")
]:
    pdfmetrics.registerFont(TTFont(name, str(fonts / (filename + ".ttf"))))
pdfmetrics.registerFontFamily("Body", normal="Body", bold="Bold")

ink, accent, gray = "#211E35", "#6039C9", "#58556F"
pale, rule = "#F3F0FF", "#DCD7EC"
green, red, orange = "#08734D", "#B5213B", "#AB4C04"
W, H = A4
X = 44
R = W-X
D = R-X
pdf = Canvas(str(OUT), pagesize=A4, invariant=True, lang="pl-PL")
pdf.setTitle("Douczki " + VERSION + " | Instrukcja dla chórzysty")
pdf.setAuthor("Douczki")
pdf.setSubject("Odtwarzanie partii chóralnych i ćwiczenie intonacji")
titles = ["Pierwsze uruchomienie", "Próba z nutami", "Powtórki i skoki",
          "Pętla i odliczanie", "Jak odczytać ocenę", "Pomoc i licencja"]
sections = []
for section in Path("INSTRUKCJA.md").read_text(encoding="utf-8").split("\n## ")[1:]:
    heading, *lines = section.strip().splitlines()
    sections.append((heading, [line for line in lines if line.strip()]))
assert len(sections) == 10, "Place every new section in the print layout"
mac = sections.pop(0)


def label(x, y, value, size=11, font="Body", color=ink, align="left"):
    pdf.setFillColor(HexColor(color))
    pdf.setFont(font, size)
    fn = {"left":pdf.drawString, "center":pdf.drawCentredString, "right":pdf.drawRightString}[align]
    fn(x, y, value)


def box(x, y, w, h, color=pale, radius=8):
    pdf.setFillColor(HexColor(color))
    pdf.roundRect(x, y, w, h, radius, stroke=0, fill=1)


def stroke(x1, y1, x2, y2, color=rule, width=0.8):
    pdf.setStrokeColor(HexColor(color))
    pdf.setLineWidth(width)
    pdf.line(x1, y1, x2, y2)


def page(number):
    pdf.bookmarkPage(str(number))
    pdf.addOutlineEntry(titles[number-1], str(number))
    box(X, H-56, 27, 27, accent, 8)
    pdf.setLineCap(1)
    for i, size in enumerate([4, 10, 16, 9, 4]):
        x = X+5.5+4*i
        stroke(x, H-42.5-size/2, x, H-42.5+size/2, "#FFFFFF", 2)
    label(X+36, H-48, "Douczki", 16, "Bold")
    label(R, H-46, "INSTRUKCJA DLA CHÓRZYSTY     /     " + VERSION, 9, "Bold", gray, "right")
    label(X, H-103, titles[number-1], 26, "Title")
    stroke(X, 45, R, 45)
    label(X, 25, "Douczki   /   Twoja próba chóru" if number == 1 else "Wróć do spisu treści",
          9, "Bold", accent)
    if number != 1:
        pdf.linkRect("", "1", (X, 19, X+130, 41), relative=0, thickness=0)
    label(R, 25, f"{number}   /   {len(titles)}", 10, "Bold", gray, "right")
    return H-124


def finish(y):
    print("Bottom of text", round(y))
    if y < 49:
        raise ValueError("Text reaches the footer")
    pdf.showPage()


def sub(y, heading):
    label(X, y-15, heading, 14, "Bold", accent)
    return y-26


def paragraph(y, line, size, gap):
    numbered = re.match(r"^(\d+)\. ", line)
    item = line.startswith("- ")
    offset = 26 if numbered else 16 if item else 0
    if numbered:
        box(X, y-17, 18, 18, pale, 9)
        label(X+9, y-12, numbered[1], 10, "Bold", accent, "center")
        line = line[numbered.end():]
    if item:
        box(X+2, y-11, 5, 5, accent, 2.5)
        line = line[2:]
    value = escape(line).replace("–", "-").replace("—", "-")
    value = value.replace("→", '<font name="Symbols">→</font>')
    value = value.replace("MuseScore 4", "MuseScore&#160;4")
    value = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", value)
    value = re.sub(r"\x60(.+?)\x60", r"<b>\1</b>", value)
    value = re.sub(r"\[([^]]+)\]\((https?://[^)]+)\)", r'<a href="\2" color="#5933B7"><u>\1</u></a>', value)
    value = re.sub(r"(?<!\S)([aiouwzAIOUWZ]) ", r"\1&#160;", value)
    p = Paragraph(value, ParagraphStyle("copy", fontName="Body", fontSize=size,
                  textColor=HexColor(ink), leading=size*1.46, spaceAfter=0))
    _, height = p.wrap(D-offset, H)
    p.drawOn(pdf, X+offset, y-height)
    return y-height-gap


def body(y, lines, size=11.8, gap=10):
    for line in lines:
        y = paragraph(y, line, size, gap)
    return y


y = page(1)
for heading, lines in [mac, *sections[:2]]:
    y = body(sub(y, heading), lines, 10.6, 7)-4
y = sub(y, "Spis treści")
for i, title in enumerate(titles[1:], 2):
    label(X, y-12, title, 10.5, "Bold")
    label(R, y-12, str(i), 10.5, "Bold", accent, "right")
    pdf.linkRect("", str(i), (X, y-17, R, y+1), relative=0, thickness=0)
    stroke(X, y-18, R, y-18)
    y -= 23
finish(y)

y = page(2)
y = body(sub(y, sections[2][0]), sections[2][1], 11.2, 8)
# The first bar represents the selected voice in each of the three mixes.
box(X, y-81, D, 75)
for i, (name, levels) in enumerate([
    ("Tylko mój głos", [1, 0, 0, 0]), ("Mój głos głośniej", [1, .22, .22, .22]),
    ("Wszystkie równo", [1, 1, 1, 1])
]):
    cx = X+(i+.5)*D/3
    for j, volume in enumerate(levels):
        box(cx-19+j*10, y-48, 6, 2+24*volume, accent if j==0 else "#9383C7", 2)
    label(cx, y-68, name, 10, "Bold", ink, "center")
y = body(sub(y-100, sections[3][0]), sections[3][1], 11.2, 8)
finish(y)

y = page(3)
lines = sections[4][1]
y = body(y, lines[:2])
box(X, y-105, D, 99)
for row, numbers in enumerate([[1, 2, 3], [1, 2, 4]]):
    cy = y-38-row*39
    label(X+17, cy-3, ["Pierwszy raz", "Drugi raz"][row], 11, "Bold")
    for j, n in enumerate(numbers):
        bx = X+145+j*118
        if j: stroke(bx-33, cy, bx, cy, "#B6A9E3", 1.6)
        box(bx, cy-14, 85, 28, accent if j==2 else "#FFFFFF", 5)
        label(bx+42.5, cy-4, "Takt "+str(n), 10.5, "Bold", "#FFFFFF" if j==2 else accent, "center")
y = body(y-124, lines[2:], 11.8, 12)
finish(y)

y = page(4)
y = body(sub(y, sections[5][0]), sections[5][1], 11.6, 9)
sing = sections[6][1]
y = body(sub(y-5, sections[6][0]), sing[:3], 11.6, 9)
box(X, y-77, D, 71)
label(X+14, y-27, "Przykład w metrum 4/4", 10, "Bold", accent)
label(X+14, y-54, "Dźwięk początkowy", 11, "Bold")
for i in range(4):
    cx = X+175+i*40
    box(cx, y-62, 26, 26, accent if not i else "#FFFFFF", 13)
    label(cx+13, y-53, str(i+1), 11, "Bold", "#FFFFFF" if not i else accent, "center")
stroke(X+338, y-60, X+338, y-35, accent, 1.4)
label(X+353, y-53, "Zacznij śpiewać", 11, "Bold", green)
finish(y-83)

y = page(5)
rows = [[v.strip() for v in s.strip("|").split("|")] for s in sing if s.startswith("|")]
assert len(rows)==6
for j,row in enumerate([rows[0],*rows[2:]]):
    height = 35 if not j else 53
    box(X, y-height, D, height, accent if not j else "#F6F5FB" if j%2 else "#FFFFFF", 4)
    for k,(column,width,value) in enumerate(zip([X+10,X+141,X+331],[125,182,168],row)):
        color = "#FFFFFF" if j==0 else [ink, green, red, orange, gray][j] if k==0 else ink
        value = re.sub(r"([↑↓✓])",r'<font name="Symbols">\1</font>',value)
        p = Paragraph(value,ParagraphStyle("cell",fontName="Bold" if not j or not k else "Body",
                      fontSize=11,textColor=HexColor(color),leading=15))
        _, h = p.wrap(width,height)
        assert h < height
        p.drawOn(pdf,column,y-(height+h)/2)
    y -= height
y = body(y-20,[s for s in sing[3:] if not s.startswith("|")],12,14)
finish(y)

y = page(6)
y = body(sub(y, sections[8][0]), sections[8][1], 12, 14)
y = body(sub(y-15, sections[7][0]), sections[7][1], 12, 14)
box(X, y-88, D, 77)
label(X+16, y-36, "Prywatność podczas próby", 12, "Bold", accent)
label(X+16, y-56, "Utwór i dźwięk mikrofonu pozostają na Twoim urządzeniu.", 11)
label(X+16, y-73, "Zatrzymaj odtwarzanie, żeby wyłączyć nasłuch.", 11)
finish(y-94)
pdf.save()
