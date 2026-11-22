"""Generates light-mode wireframe SVGs for the open UI tickets (T-403 to T-409).

Values mirror src/components/theme.ts so the mockups match the shared components.
"""
import sys
from html import escape

OUT = sys.argv[1]

C = dict(
    background='#FFFFFF', surface='#F4F2F7', text='#1C1B1F', textMuted='#5F5B66',
    primary='#5B3FA8', onPrimary='#FFFFFF', primaryDisabled='#B8ADD6', track='#E3DEEE',
    success='#1F7A4D', onSuccess='#FFFFFF', error='#B3261E',
    frame='#2B2930', divider='#E3DEEE', page='#FAFAFC', annot='#C2410C',
)
SP = dict(xs=4, sm=8, md=16, lg=24, xl=32)
FS = dict(sm=14, md=16, lg=20, xl=28)
FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

W, H = 360, 740          # phone viewport
GAP = 56                 # space between phones
TOP = 64                 # room for caption above each phone
STATUS = 24
HEADER = 56
TABBAR = 56
TABS = [('listen', 'Hören'), ('search', 'Suchen'), ('dances', 'Tänze'), ('info', 'Info')]


def t(x, y, s, size=FS['md'], color=C['text'], weight='400', anchor='start', italic=False):
    style = ' font-style="italic"' if italic else ''
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" fill="{color}" '
            f'font-weight="{weight}" text-anchor="{anchor}"{style}>{escape(s)}</text>')


def rect(x, y, w, h, fill, r=0, stroke=None, sw=1, dash=None):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{s}{d}/>'


def line(x1, y1, x2, y2, color=C['divider'], w=1):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{w}"/>'


class Note:
    """Numbered annotation marker that the README explains.

    Drawn in the margin to the right of the phone at height y, so it never covers content.
    """

    def __init__(self, y, n):
        self.y, self.n = y, n

    def svg(self):
        x = W + 22
        return (f'<line x1="{W + 6}" y1="{self.y}" x2="{x - 10}" y2="{self.y}" stroke="{C["annot"]}" stroke-width="1.5"/>'
                f'<circle cx="{x}" cy="{self.y}" r="10" fill="{C["annot"]}"/>'
                + t(x, self.y + 4.5, str(self.n), 12, '#FFFFFF', '700', 'middle'))


def note(_x, y, n):
    return Note(y, n)


class Phone:
    def __init__(self, caption, title=None, tab=None, back=None, modal=False):
        self.caption, self.title, self.tab, self.back, self.modal = caption, title, tab, back, modal
        self.items = []
        self.notes = []
        self.content_top = STATUS + (HEADER if title else 0)
        self.content_bottom = H - (TABBAR if tab else 0)

    def add(self, *els):
        for e in els:
            (self.notes if isinstance(e, Note) else self.items).append(e)

    def render(self, ox):
        o = [f'<g transform="translate({ox},{TOP})">',
             rect(-6, -6, W + 12, H + 12, C['frame'], 28),
             f'<clipPath id="clip{ox}"><rect x="0" y="0" width="{W}" height="{H}" rx="22"/></clipPath>',
             f'<g clip-path="url(#clip{ox})">', rect(0, 0, W, H, C['background']),
             t(16, 17, '9:41', 12, C['text'], '600'), t(W - 16, 17, '▮▮▮', 10, C['text'], '400', 'end')]
        if self.title:
            y = STATUS
            o.append(line(0, y + HEADER, W, y + HEADER))
            if self.modal:
                o.append(t(16, y + 34, 'Abbrechen', FS['md'], C['primary'], '500'))
                o.append(t(W / 2, y + 34, self.title, FS['md'] + 1, C['text'], '600', 'middle'))
            elif self.back:
                o.append(t(16, y + 35, '‹', 26, C['primary'], '400'))
                o.append(t(34, y + 34, self.back, FS['md'], C['primary']))
                o.append(t(W / 2, y + 34, self.title, FS['md'] + 1, C['text'], '600', 'middle'))
            else:
                o.append(t(16, y + 36, self.title, FS['lg'], C['text'], '600'))
        o.extend(self.items)
        if self.tab:
            y = H - TABBAR
            o.append(rect(0, y, W, TABBAR, C['background']))
            o.append(line(0, y, W, y))
            tw = W / len(TABS)
            for i, (key, label) in enumerate(TABS):
                cx = tw * i + tw / 2
                col = C['primary'] if key == self.tab else C['textMuted']
                o.append(f'<circle cx="{cx}" cy="{y + 18}" r="7" fill="none" stroke="{col}" stroke-width="2"/>')
                o.append(t(cx, y + 44, label, 12, col, '600' if key == self.tab else '400', 'middle'))
        o.append('</g>')
        o.extend(n.svg() for n in self.notes)
        o.append('</g>')
        o.append(t(ox + W / 2, TOP - 26, self.caption, 15, C['text'], '600', 'middle'))
        return '\n'.join(o)


def write(name, title, phones):
    width = len(phones) * W + (len(phones) - 1) * GAP + 2 * 40
    height = TOP + H + 40
    body = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
            f'viewBox="0 0 {width} {height}" role="img" aria-label="{escape(title)}">',
            f'<title>{escape(title)}</title>', rect(0, 0, width, height, C['page'])]
    for i, p in enumerate(phones):
        body.append(p.render(40 + i * (W + GAP)))
    body.append('</svg>')
    with open(f'{OUT}/{name}.svg', 'w', encoding='utf-8') as f:
        f.write('\n'.join(body) + '\n')


# ---------- shared building blocks (mirroring src/components) ----------

def primary_button(x, y, w, label, large=False, disabled=False):
    h = 72 if large else 48
    fill = C['primaryDisabled'] if disabled else C['primary']
    r = h / 2 if large else 8
    size = FS['xl'] if large else FS['md']
    return [rect(x, y, w, h, fill, r), t(x + w / 2, y + h / 2 + size * 0.36, label, size, C['onPrimary'], '600', 'middle')]


def text_button(x, y, w, label, color=C['primary']):
    """Low-emphasis action: 48 px touch target, primary-coloured label, no fill."""
    return [rect(x, y, w, 48, 'none', 8, C['primary'], 1.5),
            t(x + w / 2, y + 30, label, FS['md'], color, '600', 'middle')]


def candidate_row(x, y, w, name, pct, confirmed=False):
    o = [t(x, y + 20, name, FS['md'], C['text'], '600'),
         t(x + w, y + 20, f'{pct} %', FS['md'], C['textMuted'], '400', 'end')]
    if confirmed:
        bx = x + w - 136
        o += [rect(bx, y + 5, 80, 22, C['success'], 11), t(bx + 40, y + 21, 'Bestätigt', FS['sm'], C['onSuccess'], '600', 'middle')]
    o += [rect(x, y + 32, w, 8, C['track'], 4), rect(x, y + 32, w * pct / 100, 8, C['primary'], 4)]
    return o  # height 48 incl. spacing sm


def spinner(cx, cy, r=18):
    return [f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{C["track"]}" stroke-width="4"/>',
            f'<path d="M {cx} {cy - r} A {r} {r} 0 0 1 {cx + r} {cy}" fill="none" stroke="{C["primary"]}" stroke-width="4" stroke-linecap="round"/>']


def loading_state(p, msg='Wird geladen …'):
    cy = (p.content_top + p.content_bottom) / 2
    p.add(*spinner(W / 2, cy - 14), t(W / 2, cy + 34, msg, FS['md'], C['textMuted'], '400', 'middle'))


def error_state(p, msg_lines, retry=True, top=None):
    cy = top or (p.content_top + p.content_bottom) / 2 - 40
    for i, m in enumerate(msg_lines):
        p.add(t(W / 2, cy + i * 22, m, FS['md'], C['error'], '400', 'middle'))
    if retry:
        p.add(*primary_button(W / 2 - 100, cy + len(msg_lines) * 22 + 8, 200, 'Erneut versuchen'))


def empty_state(p, title, desc_lines=(), action=None, cy=None):
    cy = cy or (p.content_top + p.content_bottom) / 2 - 50
    p.add(t(W / 2, cy, title, FS['lg'], C['text'], '600', 'middle'))
    for i, d in enumerate(desc_lines):
        p.add(t(W / 2, cy + 30 + i * 22, d, FS['md'], C['textMuted'], '400', 'middle'))
    if action:
        p.add(*primary_button(W / 2 - 100, cy + 30 + len(desc_lines) * 22 + 8, 200, action))


def thumb(cx, cy, active):
    """Thumbs-up toggle, 48x48 touch target."""
    fill = C['primary'] if active else C['background']
    stroke = C['primary']
    icon = C['onPrimary'] if active else C['primary']
    path = (f'M {cx - 8} {cy - 1} h 4 v 10 h -4 z '
            f'M {cx - 2} {cy - 1} l 4 -9 c 2 0 3 1 3 3 l -1 4 h 6 c 2 0 3 2 2 4 l -3 7 c -1 1 -2 1 -3 1 h -8 z')
    return [f'<circle cx="{cx}" cy="{cy}" r="22" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>',
            f'<path d="{path}" fill="{icon}"/>']


# ---------- T-403 Dance list ----------

def dances():
    rows = [
        ('Standard', [('Langsamer Walzer', '3/4', '28–30 TPM · 84–90 BPM'), ('Wiener Walzer', '3/4', '58–60 TPM · 174–180 BPM'),
                      ('Tango', '4/4', '31–33 TPM · 124–132 BPM'), ('Slowfox', '4/4', '28–30 TPM · 112–120 BPM'),
                      ('Quickstep', '4/4', '50–52 TPM · 200–208 BPM')]),
        ('Latein', [('Samba', '2/4', '50–52 TPM · 100–104 BPM'), ('Cha-Cha-Cha', '4/4', '30–32 TPM · 120–128 BPM'),
                    ('Rumba', '4/4', '25–27 TPM · 100–108 BPM')]),
    ]
    p = Phone('Liste (Standard)', 'Tänze', 'dances')
    y = p.content_top
    for si, (section, items) in enumerate(rows):
        p.add(rect(0, y, W, 36, C['surface']), t(16, y + 24, section.upper(), 13, C['textMuted'], '700'))
        if si == 0:
            p.add(note(W - 24, y + 18, 1))
        y += 36
        for name, meter, tempo in items:
            p.add(t(16, y + 26, name, FS['md'], C['text'], '600'), t(W - 16, y + 26, meter, FS['sm'], C['textMuted'], '400', 'end'),
                  t(16, y + 48, tempo, FS['sm'], C['textMuted']), line(16, y + 64, W, y + 64))
            y += 64
    p.add(note(W - 24, p.content_top + 36 + 40, 2))

    q = Phone('Gesellschaftstänze (gescrollt)', 'Tänze', 'dances')
    y = q.content_top
    for name, meter, tempo in [('Paso Doble', '2/4', '60–62 TPM · 120–124 BPM'), ('Jive', '4/4', '42–44 TPM · 168–176 BPM')]:
        q.add(t(16, y + 26, name, FS['md'], C['text'], '600'), t(W - 16, y + 26, meter, FS['sm'], C['textMuted'], '400', 'end'),
              t(16, y + 48, tempo, FS['sm'], C['textMuted']), line(16, y + 64, W, y + 64))
        y += 64
    q.add(rect(0, y, W, 36, C['surface']), t(16, y + 24, 'GESELLSCHAFTSTÄNZE', 13, C['textMuted'], '700'))
    y += 36
    for i, name in enumerate(['Discofox', 'Salsa', 'Bachata', 'West Coast Swing']):
        q.add(t(16, y + 26, name, FS['md'], C['text'], '600'), t(W - 16, y + 26, '4/4', FS['sm'], C['textMuted'], '400', 'end'),
              t(16, y + 48, 'Tempo noch nicht hinterlegt', FS['sm'], C['textMuted'], italic=True), line(16, y + 64, W, y + 64))
        if i == 0:
            q.add(note(W - 60, y + 46, 3))
        y += 64

    r = Phone('Laden', 'Tänze', 'dances')
    loading_state(r, 'Tänze werden geladen …')
    write('t-403-dance-list', 'T-403 Dance list wireframes', [p, q, r])


# ---------- T-404 Search ----------

def search_field(p, value, placeholder=False, y=None):
    y = y or p.content_top + 16
    p.add(rect(16, y, W - 32, 48, C['surface'], 8),
          f'<circle cx="38" cy="{y + 22}" r="7" fill="none" stroke="{C["textMuted"]}" stroke-width="2"/>',
          line(43, y + 27, 48, y + 32, C['textMuted'], 2),
          t(58, y + 30, value, FS['md'], C['textMuted'] if placeholder else C['text']))
    if not placeholder:
        p.add(f'<circle cx="{W - 40}" cy="{y + 24}" r="9" fill="{C["textMuted"]}"/>', t(W - 40, y + 28.5, '×', 14, '#FFF', '700', 'middle'))
    return y + 48


def search():
    a = Phone('Start', 'Suchen', 'search')
    search_field(a, 'Titel oder Interpret', placeholder=True)
    a.add(note(W - 24, a.content_top + 16, 1))
    empty_state(a, 'Lied suchen', ['Gib mindestens 2 Zeichen ein,', 'um die Datenbank zu durchsuchen.'])

    b = Phone('Treffer (mit Messung)', 'Suchen', 'search')
    y = b.content_top + 12
    b.add(rect(16, y, W - 32, 40, C['surface'], 8), rect(16, y, 4, 40, C['primary'], 2),
          t(30, y + 25, 'Messung: 126 BPM · gerader Takt', FS['sm'], C['text'], '500'), note(W - 24, y + 20, 2))
    y = search_field(b, 'Demo: Sommer', y=y + 52) + 8
    b.add(t(16, y + 18, '3 Treffer', FS['sm'], C['textMuted']))
    y += 28
    for title, sub in [('Demo: Sommerwalzer', 'Demo-Orchester'), ('Demo: Sommernacht', 'Die Beispiele · Radio Edit'),
                       ('Demo: Sommer in Rio', 'Banda Demo · Live')]:
        b.add(t(16, y + 26, title, FS['md'], C['text'], '600'), t(16, y + 48, sub, FS['sm'], C['textMuted']),
              t(W - 20, y + 38, '›', 24, C['textMuted'], '400', 'end'), line(16, y + 64, W, y + 64))
        y += 64
    b.add(note(W - 52, y - 166, 3))

    c = Phone('Keine Treffer', 'Suchen', 'search')
    search_field(c, 'Demo: Xylofon')
    empty_state(c, 'Keine Treffer', ['„Demo: Xylofon“ ist noch nicht', 'in der Datenbank.'], 'Lied anlegen')
    c.add(note(W / 2 + 116, (c.content_top + c.content_bottom) / 2 + 36, 4))

    d = Phone('Fehler', 'Suchen', 'search')
    search_field(d, 'Demo: Sommer')
    error_state(d, ['Suche fehlgeschlagen.', 'Bitte prüfe deine Internetverbindung.'])
    write('t-404-search', 'T-404 Search screen wireframes', [a, b, c, d])


# ---------- T-405 Create song ----------

def field(p, y, label, value, required=False, error=None, helper=None, placeholder=False):
    p.add(t(16, y + 14, label + (' *' if required else ' (optional)'), FS['sm'], C['text'], '600'))
    border = C['error'] if error else C['textMuted']
    p.add(rect(16, y + 22, W - 32, 48, C['background'], 8, border, 2 if error else 1),
          t(28, y + 52, value, FS['md'], C['textMuted'] if placeholder else C['text']))
    y += 70
    if error:
        p.add(t(16, y + 18, error, FS['sm'], C['error']))
        y += 22
    elif helper:
        p.add(t(16, y + 18, helper, FS['sm'], C['textMuted']))
        y += 22
    return y + 16


def create():
    a = Phone('Ausgefüllt (mit Messung)', 'Lied anlegen', back='Suchen')
    y = a.content_top + 16
    a.add(rect(16, y, W - 32, 40, C['surface'], 8), rect(16, y, 4, 40, C['primary'], 2),
          t(30, y + 25, 'Messung: 126 BPM · gerader Takt', FS['sm'], C['text'], '500'), note(W - 24, y + 20, 1))
    y += 56
    y = field(a, y, 'Titel', 'Demo: Xylofon', True)
    y = field(a, y, 'Interpret', 'Die Beispiele', True)
    y = field(a, y, 'Version', 'z. B. Radio Edit, Live', placeholder=True)
    y = field(a, y, 'ISRC', 'DEDEM2600042', helper='12 Zeichen, z. B. DEDEM2600001')
    a.add(note(W - 24, y - 60, 2))
    a.add(*primary_button(16, H - 16 - 48, W - 32, 'Speichern'), note(W - 24, H - 40, 3))

    b = Phone('Validierungsfehler', 'Lied anlegen', back='Suchen')
    y = b.content_top + 16
    y = field(b, y, 'Titel', '', True, error='Bitte gib einen Titel ein.')
    y = field(b, y, 'Interpret', 'Die Beispiele', True)
    y = field(b, y, 'Version', 'z. B. Radio Edit, Live', placeholder=True)
    y = field(b, y, 'ISRC', 'DE-123', error='Die ISRC muss genau 12 Zeichen haben.')
    b.add(note(W - 24, b.content_top + 60, 4))
    b.add(*primary_button(16, H - 16 - 48, W - 32, 'Speichern'))

    c = Phone('Speicherfehler', 'Lied anlegen', back='Suchen')
    y = c.content_top + 16
    y = field(c, y, 'Titel', 'Demo: Xylofon', True)
    y = field(c, y, 'Interpret', 'Die Beispiele', True)
    y = field(c, y, 'Version', 'z. B. Radio Edit, Live', placeholder=True)
    y = field(c, y, 'ISRC', 'DEDEM2600042')
    c.add(rect(16, y, W - 32, 44, C['surface'], 8), rect(16, y, 4, 44, C['error'], 2),
          t(30, y + 27, 'Speichern fehlgeschlagen. Bitte erneut versuchen.', 13, C['error'], '500'))
    c.add(note(W - 24, y - 4, 5))
    c.add(*primary_button(16, H - 16 - 48, W - 32, 'Speichern'))
    write('t-405-create-song', 'T-405 Create song wireframes', [a, b, c])


# ---------- T-406 Result (known recording) + T-409 feedback slot ----------

def recording_header(p):
    y = p.content_top + 16
    p.add(t(16, y + 26, 'Demo: Sommerwalzer', FS['xl'] - 4, C['text'], '700'), t(16, y + 52, 'Demo-Orchester', FS['md'], C['textMuted']))
    return y + 72


def recommendation_card(p, y, source, rows, badge=None):
    p.add(t(16, y + 18, 'EMPFEHLUNG', 13, C['textMuted'], '700'))
    y += 28
    h = 24 + 38 + len(rows) * 52
    p.add(rect(16, y, W - 32, h, C['surface'], 8))
    p.add(t(32, y + 28, source, FS['sm'], C['text'], '500'))
    y += 48
    for name, pct, conf in rows:
        p.add(*candidate_row(32, y, W - 64, name, pct, conf))
        y += 52
    return y + 14


def tempo_line(p, y, text):
    p.add(t(16, y + 20, 'TEMPO (MEDIAN)', 13, C['textMuted'], '700'), t(16, y + 44, text, FS['md'], C['text']))
    return y + 60


def result():
    a = Phone('Bestätigt (Szenario A)', 'Lied', back='Suchen')
    y = recording_header(a)
    y = recommendation_card(a, y, '✓ Von 6 Tänzern bestätigt', [('Langsamer Walzer', 83, True), ('Wiener Walzer', 11, False), ('Slowfox', 6, False)])
    a.add(note(W - 24, a.content_top + 92, 1), note(W - 24, a.content_top + 128, 2))
    y = tempo_line(a, y, '87 BPM · 3/4-Takt · 7 Messungen')
    a.add(note(W - 24, y - 30, 3))
    a.add(rect(16, y, W - 32, 96, 'none', 8, C['textMuted'], 1, '6 4'),
          t(W / 2, y + 44, 'Feedback „Passt das?“', FS['md'], C['textMuted'], '600', 'middle'),
          t(W / 2, y + 66, 'kommt mit T-409', FS['sm'], C['textMuted'], '400', 'middle'))
    a.add(note(W - 24, y + 16, 4))

    b = Phone('Geschätzt (Szenario E)', 'Lied', back='Suchen')
    y = recording_header(b)
    y = recommendation_card(b, y, 'Geschätzt aus Tempo', [('Cha-Cha-Cha', 72, False), ('Tango', 18, False), ('Rumba', 10, False)])
    y = tempo_line(b, y, '124 BPM · gerader Takt · 2 Messungen')
    b.add(rect(16, y, W - 32, 96, 'none', 8, C['textMuted'], 1, '6 4'),
          t(W / 2, y + 52, 'Feedback (T-409)', FS['md'], C['textMuted'], '600', 'middle'))

    c = Phone('Keine Daten (Szenario F)', 'Lied', back='Suchen')
    y = recording_header(c)
    empty_state(c, 'Noch keine Daten – hilf mit', ['Miss das Tempo oder sag uns,', 'welcher Tanz passt.'], 'Zuhören', cy=y + 150)
    c.add(note(W / 2 + 116, y + 268, 5))

    d = Phone('Laden / Fehler', 'Lied', back='Suchen')
    loading_state(d)
    write('t-406-result-recording', 'T-406 Result screen (known recording) wireframes', [a, b, c, d])


# ---------- T-407 Listen ----------

def listen():
    a = Phone('Bereit (idle)', 'Hören', 'listen')
    cy = 330
    a.add(f'<circle cx="{W / 2}" cy="{cy}" r="120" fill="{C["surface"]}"/>')
    a.add(*primary_button(W / 2 - 90, cy - 36, 180, 'Zuhören', large=True))
    a.add(note(W / 2 + 120, cy - 36, 1))
    a.add(t(W / 2, cy + 140, 'Halte dein Handy in Richtung', FS['md'], C['textMuted'], '400', 'middle'),
          t(W / 2, cy + 162, 'Lautsprecher. Das dauert 15 Sekunden.', FS['md'], C['textMuted'], '400', 'middle'))

    b = Phone('Hört zu (listening)', 'Hören', 'listen')
    r = 96
    import math
    frac = 6 / 15
    ang = -math.pi / 2 + 2 * math.pi * frac
    ex, ey = W / 2 + r * math.cos(ang), cy + r * math.sin(ang)
    b.add(f'<circle cx="{W / 2}" cy="{cy}" r="{r}" fill="none" stroke="{C["track"]}" stroke-width="12"/>',
          f'<path d="M {W / 2} {cy - r} A {r} {r} 0 0 1 {ex:.1f} {ey:.1f}" fill="none" stroke="{C["primary"]}" stroke-width="12" stroke-linecap="round"/>',
          t(W / 2, cy + 6, '9 s', 40, C['text'], '700', 'middle'), t(W / 2, cy + 34, 'verbleibend', FS['sm'], C['textMuted'], '400', 'middle'))
    b.add(note(W / 2 + 110, cy - 90, 2))
    b.add(t(W / 2, cy + 140, 'Ich höre zu …', FS['lg'], C['text'], '600', 'middle'))
    b.add(*text_button(W / 2 - 80, cy + 170, 160, 'Abbrechen'))
    b.add(note(W / 2 + 92, cy + 194, 3))

    c = Phone('Fehler (error)', 'Hören', 'listen')
    error_state(c, ['Das Tempo konnte nicht bestimmt', 'werden. Versuche es näher', 'am Lautsprecher.'], top=290)
    c.add(note(W / 2 + 124, 300, 4))
    write('t-407-listen', 'T-407 Listen screen wireframes', [a, b, c])


# ---------- T-408 Measured + Tap ----------

def measured():
    def top(p, bpm, meter_conf):
        y = p.content_top + 24
        p.add(t(W / 2, y + 60, bpm, 64, C['text'], '700', 'middle'), t(W / 2, y + 88, 'BPM', FS['md'], C['textMuted'], '600', 'middle'),
              t(W / 2, y + 116, meter_conf, FS['md'], C['textMuted'], '400', 'middle'))
        return y + 136

    a = Phone('Messergebnis', 'Messergebnis', back='Hören')
    y = top(a, '87', '3/4-Takt · Sicherheit 82 %')
    a.add(note(W - 40, a.content_top + 60, 1))
    a.add(t(16, y + 18, 'PASSENDE TÄNZE', 13, C['textMuted'], '700'))
    y += 32
    for name, pct in [('Langsamer Walzer', 100), ('Wiener Walzer', 60)]:
        a.add(*candidate_row(16, y, W - 32, name, pct))
        y += 52
    a.add(*primary_button(16, H - 16 - 48, W - 32, 'Lied zuordnen'), *text_button(16, H - 16 - 48 - 12 - 48, W - 32, 'Tempo per Tippen korrigieren'))
    a.add(note(W - 24, H - 40, 2))

    b = Phone('Oktav-Hinweis', 'Messergebnis', back='Hören')
    y = top(b, '174', '3/4-Takt · Sicherheit 64 %')
    b.add(rect(16, y, W - 32, 60, C['surface'], 8), rect(16, y, 4, 60, C['primary'], 2),
          t(32, y + 25, 'Evtl. doppeltes/halbes Tempo', FS['md'], C['text'], '600'),
          t(32, y + 46, 'Bei 87 BPM passt Langsamer Walzer.', FS['sm'], C['textMuted']))
    b.add(note(W - 24, y + 30, 3))
    y += 76
    b.add(t(16, y + 18, 'PASSENDE TÄNZE', 13, C['textMuted'], '700'))
    y += 32
    for name, pct in [('Wiener Walzer', 100), ('Langsamer Walzer', 60)]:
        b.add(*candidate_row(16, y, W - 32, name, pct))
        y += 52
    b.add(*primary_button(16, H - 16 - 48, W - 32, 'Lied zuordnen'), *text_button(16, H - 16 - 48 - 12 - 48, W - 32, 'Tempo per Tippen korrigieren'))

    c = Phone('Kein Tanz passt (Absicherung)', 'Messergebnis', back='Hören')
    y = top(c, '232', 'Takt unbekannt · Sicherheit 40 %')
    empty_state(c, 'Kein passender Tanz', ['Korrigiere das Tempo per Tippen', 'oder miss noch einmal.'], cy=y + 70)
    c.add(*primary_button(16, H - 16 - 48, W - 32, 'Lied zuordnen'), *text_button(16, H - 16 - 48 - 12 - 48, W - 32, 'Tempo per Tippen korrigieren'))
    c.add(note(W - 24, c.content_top + 200, 4))
    write('t-408-measured', 'T-408 Result screen (measurement) wireframes', [a, b, c])

    # tap modal
    def tap_area(p, label, sub, pressed=False):
        y = p.content_top + 150
        p.add(rect(16, y, W - 32, 300, C['track'] if pressed else C['surface'], 24, C['primary'], 2, None if pressed else '8 6'),
              t(W / 2, y + 140, label, FS['lg'], C['primary'], '600', 'middle'),
              t(W / 2, y + 168, sub, FS['sm'], C['textMuted'], '400', 'middle'))
        return y

    d = Phone('Vor dem Tippen', 'Tempo tippen', modal=True)
    d.add(t(W / 2, d.content_top + 76, '– –', 56, C['textMuted'], '700', 'middle'), t(W / 2, d.content_top + 106, 'BPM', FS['md'], C['textMuted'], '600', 'middle'))
    y = tap_area(d, 'Hier im Takt tippen', 'Mindestens 4 Mal')
    d.add(note(W - 24, y + 20, 5))
    d.add(*primary_button(16, H - 16 - 48, W - 32, 'Übernehmen', disabled=True))
    d.add(note(W - 24, H - 40, 6))

    e = Phone('Live-BPM', 'Tempo tippen', modal=True)
    e.add(t(W / 2, e.content_top + 76, '88', 56, C['text'], '700', 'middle'), t(W / 2, e.content_top + 106, 'BPM · 9 Taps', FS['md'], C['textMuted'], '600', 'middle'))
    e.add(note(W / 2 + 70, e.content_top + 40, 7))
    tap_area(e, 'Tippen', 'Pause über 2 s startet neu', pressed=True)
    e.add(*text_button(16, H - 16 - 48 - 12 - 48, W - 32, 'Zurücksetzen'), *primary_button(16, H - 16 - 48, W - 32, 'Übernehmen'))
    write('t-408-tap', 'T-408 Tap tempo modal wireframes', [d, e])


# ---------- T-409 Feedback ----------

def feedback():
    a = Phone('Feedback im Ergebnis', 'Lied', back='Suchen')
    y = recording_header(a)
    a.add(t(16, y + 18, '… Empfehlung und Tempo (T-406) …', FS['sm'], C['textMuted'], italic=True))
    y += 40
    a.add(line(16, y, W - 16, y))
    y += 12
    a.add(t(16, y + 24, 'Passt das?', FS['lg'], C['text'], '600'), t(16, y + 46, 'Tippe auf den Daumen, wenn der Tanz passt.', FS['sm'], C['textMuted']))
    a.add(note(W - 24, y + 18, 1))
    y += 64
    for i, (name, active, votes) in enumerate([('Langsamer Walzer', True, 'Deine Stimme · 6 Stimmen'), ('Wiener Walzer', False, '1 Stimme'), ('Slowfox', False, 'Noch keine Stimme')]):
        if active:
            a.add(rect(16, y, W - 32, 60, C['surface'], 8))
        a.add(t(28, y + 26, name, FS['md'], C['text'], '600'), t(28, y + 46, votes, FS['sm'], C['primary'] if active else C['textMuted'], '600' if active else '400'))
        a.add(*thumb(W - 52, y + 30, active))
        if i == 0:
            a.add(note(W - 90, y + 12, 2))
        y += 68
    a.add(*text_button(16, y + 4, W - 32, 'Anderer Tanz …'))
    a.add(note(W - 24, y + 28, 3))
    y += 64
    a.add(rect(16, y, W - 32, 44, C['surface'], 8), t(28, y + 27, 'Du hast für diesen Tanz schon abgestimmt.', FS['sm'], C['text']))
    a.add(note(W - 24, y + 22, 4))

    b = Phone('Picker „Anderer Tanz …“', 'Lied', back='Suchen')
    recording_header(b)
    b.add(rect(0, 0, W, H, '#1C1B1F', 0).replace('/>', ' opacity="0.45"/>'))
    sy = 150
    b.add(rect(0, sy, W, H - sy + 24, C['background'], 20), rect(W / 2 - 20, sy + 8, 40, 4, C['track'], 2),
          t(16, sy + 46, 'Welcher Tanz passt?', FS['lg'], C['text'], '600'), t(W - 16, sy + 46, 'Schließen', FS['md'], C['primary'], '500', 'end'))
    b.add(note(W - 24, sy + 20, 5))
    y = sy + 64
    for section, names in [('STANDARD', ['Langsamer Walzer', 'Wiener Walzer', 'Tango', 'Slowfox', 'Quickstep']), ('LATEIN', ['Samba', 'Cha-Cha-Cha'])]:
        b.add(rect(0, y, W, 32, C['surface']), t(16, y + 21, section, 13, C['textMuted'], '700'))
        y += 32
        for n in names:
            own = n == 'Langsamer Walzer'
            b.add(t(16, y + 31, n, FS['md'], C['text'], '600' if own else '400'), line(16, y + 48, W, y + 48))
            if own:
                b.add(t(W - 16, y + 31, '✓ Deine Stimme', FS['sm'], C['primary'], '600', 'end'))
            y += 48
    write('t-409-feedback', 'T-409 Feedback component wireframes', [a, b])


for fn in (dances, search, create, result, listen, measured, feedback):
    fn()
print('ok')
