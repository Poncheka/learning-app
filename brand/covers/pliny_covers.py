"""Pliny story covers. 200x200 SVG, brand palette only, flat shapes, no text."""
import math
INK, RED, YEL, BLU, LIL, OFF = '#17191B', '#FF5438', '#EFFF00', '#2447FF', '#8D82FF', '#F7F7F4'

def bg(col): return f'<rect width="200" height="200" fill="{col}"/>'
def r(x, y, w, h, col, rx=0, ex=''): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{col}" {ex}/>'
def c(cx, cy, rad, col, ex=''): return f'<circle cx="{cx}" cy="{cy}" r="{rad}" fill="{col}" {ex}/>'
def e(cx, cy, rx, ry, col, ex=''): return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{col}" {ex}/>'
def p(pts, col, ex=''): return f'<polygon points="{pts}" fill="{col}" {ex}/>'
def f(d, col, ex=''): return f'<path d="{d}" fill="{col}" {ex}/>'
def s(d, col, w=4, ex=''): return f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {ex}/>'
def ring(cx, cy, rad, col, w=4, dash=None):
    d = f'stroke-dasharray="{dash}"' if dash else ''
    return f'<circle cx="{cx}" cy="{cy}" r="{rad}" fill="none" stroke="{col}" stroke-width="{w}" {d}/>'
def wedge(cx, cy, rad, a0, a1, col):
    x0, y0 = cx + rad*math.sin(math.radians(a0)), cy - rad*math.cos(math.radians(a0))
    x1, y1 = cx + rad*math.sin(math.radians(a1)), cy - rad*math.cos(math.radians(a1))
    large = 1 if (a1 - a0) % 360 > 180 else 0
    return f'<path d="M{cx} {cy}L{x0:.1f} {y0:.1f}A{rad} {rad} 0 {large} 1 {x1:.1f} {y1:.1f}Z" fill="{col}"/>'
def figure(x, y, sc, col):  # head + rounded body, base at y
    return c(x, y - 62*sc, 13*sc, col) + f(f'M{x-17*sc} {y}V{y-30*sc}A{17*sc} {17*sc} 0 0 1 {x+17*sc} {y-30*sc}V{y}Z', col)
def coin(cx, cy, rad, col, rim):
    return c(cx, cy, rad, col) + ring(cx, cy, rad*0.68, rim, max(2, rad*0.12))

D = {}
def cover(title):
    def deco(fn): D[title] = fn; return fn
    return deco

# ---------------- Medical oddities ----------------
@cover("The condition that makes people sound foreign")
def _(): return (bg(BLU) + r(34, 46, 132, 92, OFF, 18) + p('62,134 58,170 92,134', OFF)
                 + r(58, 66, 28, 52, RED) + r(86, 66, 28, 52, YEL) + r(114, 66, 28, 52, INK))
@cover("The disease that could kill in a few hours")
def _(): return (bg(INK) + f('M100 26C100 26 48 92 48 124A52 52 0 0 0 152 124C152 92 100 26 100 26Z', OFF)
                 + c(84, 128, 7, RED) + c(112, 110, 5, RED) + c(108, 146, 9, RED) + c(126, 136, 4, RED))
@cover("The doctor who gave a boy lamb's blood")
def _(): return (bg(YEL) + c(52, 92, 22, OFF) + c(72, 76, 22, OFF) + c(70, 104, 22, OFF) + c(44, 70, 18, OFF)
                 + r(46, 112, 8, 34, INK) + r(70, 112, 8, 34, INK) + c(150, 82, 20, INK) + f('M126 156V128A24 24 0 0 1 174 128V156Z', INK)
                 + s('M86 92C100 50 118 50 132 98', RED, 5) + c(108, 64, 5, RED))
@cover("The doctor who removed his own appendix")
def _(): return (bg(BLU) + c(96, 88, 58, OFF) + ring(96, 88, 58, INK, 6) + r(88, 146, 16, 44, INK) + s('M84 64C70 80 92 92 80 112', RED, 12) + s('M140 176L176 136', INK, 9) + s('M176 136L190 120', OFF, 5))
@cover("The doctor who tested chloroform on himself")
def _(): return (bg(LIL) + r(30, 70, 46, 90, INK, 6) + r(43, 52, 20, 20, INK) + r(36, 96, 34, 28, OFF) + s('M53 46C33 30 73 20 57 4', OFF, 4, 'stroke-dasharray="0.1 9"') + r(108, 140, 76, 26, YEL, 13) + c(104, 138, 16, INK) + s('M124 112h12l-12 12h12M150 96h10l-10 10h10', INK, 3))
@cover("The man with a hole in his stomach")
def _(): return (bg(RED) + c(100, 120, 72, OFF) + c(100, 120, 16, INK) + s('M100 0V108', INK, 3)
                 + r(90, 46, 20, 20, YEL, 0, 'transform="rotate(12 100 56)"') + r(0, 186, 200, 14, INK))
@cover("The philosopher who prescribed water steeped in tar")
def _(): return (bg(YEL) + f('M52 70H148L138 176H62Z', OFF) + f('M58 104H142L138 176H62Z', INK)
                 + s('M78 54C70 40 86 34 78 20M104 54C96 40 112 34 104 20M130 54C122 40 138 34 130 20', INK, 4) + e(100, 104, 42, 6, RED))
@cover("The stomach stone sold as a poison cure")
def _(): return (bg(BLU) + f('M46 60H154C154 112 132 130 100 130C68 130 46 112 46 60Z', OFF) + r(94, 128, 12, 34, OFF) + r(64, 160, 72, 12, OFF, 6)
                 + p('82,94 100,76 122,82 126,104 104,116 84,110', YEL) + ring(100, 96, 34, INK, 3, '3 7'))
@cover("The surgeon who rebuilt noses from arms")
def _(): return (bg(OFF) + c(132, 84, 54, INK) + p('80,74 58,102 82,104', INK) + s('M-10 170H48C70 170 76 140 72 108', RED, 22) + s('M58 116L86 112', YEL, 6))
@cover("Why do doctors transplant poop into patients?")
def _(): return (bg(LIL) + r(40, 74, 120, 52, OFF, 26, 'transform="rotate(-30 100 100)"')
                 + f('M100 100L40 100A26 26 0 0 1 40 100Z', RED) + f('M48 134A26 26 0 0 1 22 89L66 63L92 108Z', RED, 'transform="rotate(0)"')
                 + c(112, 92, 5, INK) + c(128, 80, 5, INK) + c(124, 104, 5, INK) + c(140, 94, 5, INK) + c(110, 112, 4, INK))
@cover("Why doctors put live maggots in wounds")
def _(): return (bg(INK) + r(30, 60, 140, 80, OFF, 10) + r(60, 60, 80, 80, RED, 0, 'opacity="0.18"')
                 + ''.join(r(x, y, 24, 10, YEL, 5, f'transform="rotate({a} {x+12} {y+5})"') for x, y, a in [(66, 82, -20), (100, 76, 15), (78, 106, 30), (112, 112, -10), (90, 92, 70)])
                 + c(44, 72, 4, INK) + c(156, 72, 4, INK) + c(44, 128, 4, INK) + c(156, 128, 4, INK))
@cover("Why surgeons put teeth in eyes")
def _(): return (bg(RED) + f('M14 100C54 44 146 44 186 100C146 156 54 156 14 100Z', OFF) + c(100, 100, 38, INK)
                 + f('M84 82H116V104C116 120 110 124 106 112L100 100L94 112C90 124 84 120 84 104Z', OFF))

# ---------------- Marine biology ----------------
@cover("The crustacean that turns prey into a pram")
def _(): return (bg(BLU) + r(36, 52, 120, 86, OFF, 40, 'fill-opacity="0.25"') + r(36, 52, 120, 86, 'none', 40, f'stroke="{OFF}" stroke-width="5"')
                 + c(96, 96, 14, RED) + s('M108 92L132 78M108 100L134 104', RED, 5) + ring(66, 158, 16, INK, 7) + ring(130, 158, 16, INK, 7)
                 + s('M156 70L182 44', OFF, 5))
@cover("The fish that lives without red blood")
def _(): return (bg(INK) + e(92, 100, 62, 34, OFF, 'fill-opacity="0.9"') + p('146,100 184,70 184,130', OFF) + c(56, 92, 6, INK)
                 + f('M100 92C100 92 86 110 86 118A14 14 0 0 0 114 118C114 110 100 92 100 92Z', 'none', f'stroke="{RED}" stroke-width="4" stroke-dasharray="4 5"'))
@cover("The jellyfish that can grow young again")
def _(): return (bg(YEL) + f('M44 100A56 56 0 0 1 156 100Z', RED) + s('M60 100V160M84 100V176M108 100V164M132 100V178', INK, 5)
                 + s('M170 60A28 28 0 1 1 142 28', INK, 6) + p('136,18 152,28 136,40', INK))
@cover("The mussels that stole people's memories")
def _(): return (bg(LIL) + f('M30 150C50 110 110 96 150 120C120 150 60 168 30 150Z', INK) + f('M30 150C40 100 90 66 136 70C126 104 80 136 30 150Z', INK, 'transform="rotate(-14 30 150)"')
                 + c(122, 64, 10, OFF) + c(146, 44, 15, OFF) + ring(176, 22, 14, OFF, 4, '4 5'))
@cover("The octopus that carries a coconut")
def _(): return (bg(YEL) + f('M30 140A58 58 0 0 1 146 140Z', INK) + c(88, 106, 30, RED) + c(78, 102, 6, OFF) + c(100, 102, 6, OFF)
                 + s('M64 128C50 160 30 164 22 178M84 134C80 164 70 176 64 188M104 134C112 162 126 172 140 180M118 126C140 150 160 156 176 156', RED, 8)
                 + f('M92 60A58 58 0 0 1 192 60Z', INK, 'transform="rotate(25 142 60)"'))
@cover("The sea slug that steals photosynthesis")
def _(): return (bg(BLU) + c(160, 40, 22, YEL) + f('M28 140C40 80 120 64 174 124C130 152 70 160 28 140Z', YEL)
                 + s('M40 136C80 118 120 114 160 122M80 126L96 100M110 120L130 96M110 120L122 142', BLU, 4) + s('M168 122L184 108M168 124L188 126', YEL, 4))
@cover("The shark that can live for centuries")
def _(): return (bg(BLU) + ring(100, 132, 26, OFF, 3) + ring(100, 132, 46, OFF, 3) + ring(100, 132, 66, OFF, 3) + ring(100, 132, 86, OFF, 3) + r(0, 132, 200, 68, INK) + p('70,132 118,58 132,132', INK))
@cover("Why some crabs dress themselves")
def _(): return (bg(RED) + e(100, 130, 56, 34, INK) + s('M50 140L20 166M56 148L36 178M150 140L180 166M144 148L164 178', INK, 7)
                 + p('62,104 84,72 100,104', YEL) + r(98, 80, 26, 26, OFF, 0, 'transform="rotate(15 111 93)"') + c(134, 98, 14, BLU) + c(78, 100, 9, LIL)
                 + c(80, 132, 5, OFF) + c(120, 132, 5, OFF))
@cover("Why this squid has two different eyes")
def _(): return (bg(INK) + c(76, 96, 50, YEL) + c(82, 100, 20, INK) + c(152, 112, 18, BLU) + c(154, 114, 7, INK) + r(0, 178, 200, 22, LIL))

# ---------------- Money and scams ----------------
@cover("The actress who ran a bank in a nightgown")
def _(): return (bg(LIL) + p('30,84 100,40 170,84', INK) + r(30, 84, 140, 10, INK)
                 + ''.join(r(x, 98, 16, 62, OFF) for x in (42, 74, 110, 142)) + r(30, 162, 140, 12, INK)
                 + f('M150 14A22 22 0 1 0 172 40A18 18 0 1 1 150 14Z', YEL))
@cover("The fake death that moved the stock market")
def _(): return (bg(OFF) + f('M46 180V96A42 42 0 0 1 130 96V180Z', INK) + r(66, 112, 44, 6, OFF) + r(66, 126, 30, 6, OFF)
                 + s('M14 168L60 150L96 160L136 110L160 120L190 40', RED, 7) + p('178,36 196,30 192,50', RED))
@cover("The gambler who ran France's finances")
def _(): return (bg(BLU) + r(36, 38, 92, 130, OFF, 8, 'transform="rotate(-10 82 103)"') + p('82,74 104,104 82,134 60,104', RED, 'transform="rotate(-10 82 103)"')
                 + coin(144, 132, 32, YEL, INK))
@cover("The man who rigged McDonald's Monopoly prizes")
def _(): return (bg(RED) + r(34, 50, 132, 96, YEL, 6, 'transform="rotate(-8 100 98)"') + s('M44 96H156', INK, 3, 'stroke-dasharray="6 6" transform="rotate(-8 100 98)"')
                 + p('150,44 172,90 128,70', OFF) + c(70, 122, 14, INK) + c(104, 118, 14, INK) + c(138, 114, 14, OFF))
@cover("The man who sold the Brooklyn Bridge")
def _(): return (bg(INK) + r(40, 50, 28, 120, OFF) + r(132, 50, 28, 120, OFF) + f('M47 76A7 7 0 0 1 61 76V96H47Z', INK) + f('M139 76A7 7 0 0 1 153 76V96H139Z', INK)
                 + s('M0 128L54 56Q100 120 146 56L200 128', OFF, 4) + r(0, 128, 200, 8, OFF)
                 + p('112,20 160,20 172,36 160,52 112,52', YEL, 'transform="rotate(14 140 36)"') + c(124, 33, 4, INK))
@cover("The woman Barnum exhibited after her death")
def _(): return (bg(INK) + f('M0 0H64C56 70 60 140 40 200H0Z', RED) + f('M200 0H136C144 70 140 140 160 200H200Z', RED) + p('100,0 62,166 138,166', OFF, 'fill-opacity="0.12"') + e(100, 168, 40, 9, YEL))
@cover("Why some coins have words on their edges")
def _(): return (bg(YEL) + e(100, 100, 30, 80, INK) + e(108, 100, 30, 80, OFF) + ring(108, 100, 0, OFF)
                 + ''.join(r(80, y, 6, 8, YEL) for y in range(36, 168, 14)) + e(108, 100, 22, 66, 'none', f'stroke="{INK}" stroke-width="3"'))

# ---------------- Particle physics ----------------
@cover("The man who survived a beam through his brain")
def _(): return (bg(BLU) + f('M70 176V150C40 140 36 110 44 80C54 40 96 26 126 42C156 58 160 98 150 120L162 138L148 142V160H112V176Z', OFF)
                 + r(0, 94, 200, 6, RED) + c(104, 97, 9, YEL))
@cover("The neutrinos that appeared to beat light")
def _(): return (bg(INK) + r(0, 76, 200, 3, OFF, 0, 'opacity="0.4"') + r(0, 126, 200, 3, OFF, 0, 'opacity="0.4"')
                 + s('M20 77H128', OFF, 5) + c(132, 77, 10, OFF) + s('M20 127H150', YEL, 5) + c(156, 127, 10, YEL) + r(166, 40, 6, 120, RED))
@cover("The particle that hit with a baseball's energy")
def _(): return (bg(LIL) + c(126, 112, 54, OFF) + s('M92 72C112 96 112 128 92 152M160 72C140 96 140 128 160 152', RED, 4, 'stroke-dasharray="5 5"')
                 + s('M8 20L58 60M20 10L64 52M4 36L52 70', INK, 3) + c(66, 66, 7, INK))
@cover("The particles that outrun light in water")
def _(): return (bg(BLU) + p('164,36 0,140 0,200 70,200', LIL, 'fill-opacity="0.45"') + s('M164 36L0 140M164 36L70 200', OFF, 3) + c(164, 36, 10, YEL))
@cover("The telescope that looks through the Earth")
def _(): return (bg(INK) + c(100, 124, 60, BLU) + s('M40 110C70 100 90 128 160 116', LIL, 4) + s('M100 196V20', YEL, 4)
                 + ''.join(c(x, y, 3, OFF) for x in (76, 88, 100, 112, 124) for y in (18, 30, 42)))
@cover("Why the sun's neutrinos seemed to disappear")
def _(): return (bg(BLU) + c(44, 156, 52, YEL) + c(110, 96, 7, OFF) + c(140, 66, 7, OFF) + ring(170, 36, 7, OFF, 2.5, '3 3')
                 + s('M84 120L180 26', OFF, 2, 'stroke-dasharray="2 8" opacity="0.6"'))
@cover("Why the universe has so little antimatter")
def _(): return (bg(RED) + p('100,150 84,178 116,178', INK) + r(20, 138, 160, 10, INK, 0, 'transform="rotate(-14 100 143)"')
                 + c(150, 102, 30, INK) + ring(46, 140, 8, OFF, 4, None).replace('cx="46" cy="140"', 'cx="44" cy="140"').replace('140', '148', 1) + c(30, 12, 0, RED))

# ---------------- Weird history ----------------
@cover("The enslaved man who mailed himself to freedom")
def _(): return (bg(YEL) + r(40, 48, 120, 112, OFF) + r(40, 48, 120, 112, 'none', 0, f'stroke="{INK}" stroke-width="6"')
                 + s('M40 84H160M40 124H160', INK, 3) + s('M100 76V56M92 64L100 56L108 64', RED, 5) + s('M70 108V88M62 96L70 88L78 96', RED, 5) + s('M130 108V88M122 96L130 88L138 96', RED, 5))
@cover("The king saved from a ball of burning men")
def _(): return (bg(INK) + p('50,82 66,40 84,70 100,30 116,70 134,40 150,82', YEL) + r(50, 82, 100, 14, YEL)
                 + p('20,200 44,126 68,200', RED) + p('60,200 88,140 116,200', YEL) + p('100,200 128,118 156,200', RED) + p('140,200 166,146 192,200', YEL))
@cover("The nobles who fell into a cesspit")
def _(): return (bg(LIL) + r(0, 70, 86, 14, INK, 0, 'transform="rotate(10 0 70)"') + r(114, 70, 86, 14, INK, 0, 'transform="rotate(-10 200 70)"')
                 + f('M20 200V160A80 60 0 0 1 180 160V200Z', INK) + c(78, 116, 9, OFF) + c(112, 104, 9, OFF) + c(96, 140, 9, OFF) + c(126, 132, 6, YEL))
@cover("The war that lasted less than an hour")
def _(): return (bg(BLU) + r(90, 22, 20, 16, OFF) + c(100, 112, 68, OFF) + wedge(100, 112, 58, 0, 228, RED) + c(100, 112, 7, INK) + r(146, 40, 16, 12, OFF, 0, 'transform="rotate(40 154 46)"'))
@cover("The will that started a baby race")
def _(): return (bg(OFF) + s('M10 60H170M10 110H170M10 160H170', INK, 3)
                 + ''.join(r(170 + (i % 2) * 10, 40 + j * 10, 10, 10, INK) for i in range(2) for j in range(14) if (i + j) % 2 == 0)
                 + c(120, 50, 14, RED) + r(64, 46, 44, 8, RED) + c(84, 100, 14, BLU) + r(28, 96, 44, 8, BLU) + c(140, 150, 14, YEL, f'stroke="{INK}" stroke-width="3"') + r(84, 146, 44, 8, INK))

# ---------------- Inventions ----------------
@cover("The clock designed to run for 10,000 years")
def _(): return (bg(INK) + ring(100, 100, 84, OFF, 3, '1 9') + ring(100, 100, 66, OFF, 3) + ring(100, 100, 46, LIL, 3, '2 6') + ring(100, 100, 26, YEL, 4)
                 + s('M100 100L100 22', RED, 4) + c(100, 100, 6, RED))
@cover("The oven inspired by a melted candy bar")
def _(): return (bg(RED) + r(24, 56, 152, 100, OFF, 8) + r(38, 70, 90, 72, INK, 4) + c(150, 86, 6, INK) + c(150, 106, 6, INK) + s('M50 88C58 82 66 94 74 88S90 94 98 88', LIL, 3) + r(52, 104, 62, 14, YEL, 3) + r(58, 110, 8, 22, YEL, 4) + r(80, 110, 8, 30, YEL, 4) + r(98, 110, 8, 16, YEL, 4))
@cover("The rifle attachment that shot around corners")
def _(): return (bg(LIL) + r(138, 76, 62, 124, OFF) + s('M10 150H96A20 20 0 0 0 116 130V60', INK, 18) + s('M116 50C122 28 150 20 170 36C182 46 182 60 176 70', INK, 4, 'stroke-dasharray="0.1 9"') + ring(176, 84, 9, RED, 5))
@cover("The steam engine from ancient Egypt")
def _(): return (bg(YEL) + r(92, 120, 16, 60, INK) + r(60, 176, 80, 10, INK) + c(100, 92, 40, RED) + s('M60 92H40V76M140 92H160V108', INK, 8)
                 + c(36, 58, 10, OFF) + c(26, 42, 7, OFF) + c(164, 126, 10, OFF) + c(176, 142, 7, OFF))

# ---------------- Places and infrastructure ----------------
@cover("The Fire That Nearly Emptied a Town")
def _(): return (bg(INK) + r(0, 92, 200, 14, OFF) + p('10,200 36,122 62,200', RED) + p('50,200 82,132 114,200', YEL) + p('100,200 130,118 160,200', RED) + p('146,200 172,140 198,200', YEL)
                 + p('88,92 96,106 104,92', INK) + c(96, 72, 12, LIL) + c(108, 52, 16, LIL) + c(124, 28, 20, LIL))
@cover("The canal that made a river flow backward")
def _(): return (bg(BLU) + r(0, 72, 200, 56, LIL) + s('M150 100H60', YEL, 8) + p('46,100 70,84 70,116', YEL) + s('M30 40C30 20 70 20 70 40', OFF, 4) + p('62,36 78,36 70,48', OFF))
@cover("The town that uses mirrors to light its square")
def _(): return (bg(LIL) + c(170, 30, 16, YEL) + p('0,200 0,60 70,200', INK) + p('200,200 200,40 110,200', INK)
                 + r(150, 64, 10, 34, OFF, 0, 'transform="rotate(30 155 81)"') + s('M164 40L152 80L96 176', YEL, 3) + r(64, 176, 72, 24, RED))
@cover("The town where a border runs through houses")
def _(): return (bg(OFF) + f('M40 180V92L100 44V180Z', RED) + f('M100 44L160 92V180H100Z', BLU) + r(84, 130, 32, 50, INK)
                 + s('M100 8V196', INK, 4, 'stroke-dasharray="8 8"'))

# ---------------- Weird science ----------------
@cover("The egg a blowtorch couldn't cook")
def _(): return (bg(INK) + f('M124 46C96 46 76 92 76 122A48 48 0 0 0 172 122C172 92 152 46 124 46Z', OFF)
                 + r(0, 106, 40, 20, LIL) + p('40,104 84,116 40,128', RED) + p('40,110 70,116 40,122', YEL))
@cover("The ocean sound that mimicked a monster")
def _(): return (bg(BLU) + ''.join(r(10 + i * 12, 100 - h / 2, 7, h, OFF, 3) for i, h in enumerate([10, 18, 12, 30, 22, 60, 110, 140, 120, 80, 40, 24, 14, 20, 10, 8])))
@cover("The weld that needs no heat")
def _(): return (bg(LIL) + r(20, 70, 82, 60, INK) + r(98, 70, 82, 60, INK) + s('M100 70L94 82L106 94L94 106L106 118L100 130', YEL, 4)
                 + p('152,20 156,34 170,38 156,42 152,56 148,42 134,38 148,34', OFF) + c(40, 160, 4, OFF) + c(170, 166, 3, OFF))
@cover("Why does sand sometimes roar?")
def _(): return (bg(RED) + f('M0 200V150C50 90 90 70 130 100C160 120 180 130 200 130V200Z', YEL)
                 + s('M118 66A30 30 0 0 1 146 42M110 52A48 48 0 0 1 154 22M102 38A66 66 0 0 1 162 4', INK, 5))

# ---------------- Cults ----------------
@cover("The cult that released nerve gas on a subway")
def _(): return (bg(INK) + r(16, 92, 168, 70, OFF, 12) + ''.join(r(x, 106, 26, 22, INK, 3) for x in (32, 68, 104, 140)) + r(0, 162, 200, 6, LIL)
                 + c(70, 76, 20, LIL, 'fill-opacity="0.85"') + c(100, 62, 26, LIL, 'fill-opacity="0.85"') + c(136, 78, 18, LIL, 'fill-opacity="0.85"'))
@cover("The restaurant that funded a spiritual commune")
def _(): return (bg(YEL) + c(100, 120, 62, OFF) + ring(100, 120, 44, INK, 3) + c(100, 120, 20, RED)
                 + ring(100, 34, 26, INK, 4) + r(20, 60, 6, 120, INK, 3) + r(174, 60, 6, 120, INK, 3))

# ---------------- Space ----------------
@cover("The Moon crew swapped before a near disaster")
def _(): return (bg(BLU) + c(166, 34, 20, OFF) + c(48, 120, 26, OFF) + c(100, 120, 26, OFF) + c(152, 120, 26, RED) + c(52, 124, 14, INK) + c(104, 124, 14, INK) + c(156, 124, 14, INK) + s('M152 158L152 186M100 158V186M48 158V186', OFF, 5))
@cover("The astronaut who lost a $100,000 tool bag")
def _(): return (bg(INK) + c(100, 330, 190, BLU) + r(98, 54, 52, 40, YEL, 6, 'transform="rotate(18 124 74)"') + r(112, 46, 22, 10, YEL, 5, 'transform="rotate(18 124 74)"')
                 + s('M14 150C40 120 60 110 84 96', OFF, 3, 'stroke-dasharray="4 7"') + c(30, 30, 2, OFF) + c(170, 140, 2, OFF) + c(60, 70, 2, OFF))

# ---------------- Urban legends ----------------
@cover("The sewer alligators that became a legend")
def _(): return (bg(LIL) + e(100, 132, 84, 40, INK) + s('M40 132H160M56 118H144M56 146H144', LIL, 3)
                 + e(78, 92, 14, 10, YEL) + e(122, 92, 14, 10, YEL) + r(76, 84, 4, 16, INK) + r(120, 84, 4, 16, INK))
@cover("Why people fear poisoned Halloween candy")
def _(): return (bg(YEL) + e(86, 106, 34, 24, RED) + p('52,106 22,84 22,128', RED) + p('120,106 150,84 150,128', RED)
                 + ring(110, 90, 44, INK, 8) + s('M142 122L178 158', INK, 12))

# ---------------- One story each ----------------
@cover("The man hanged for a fire he couldn't have lit")
def _(): return (bg(RED) + p('20,200 60,90 100,200', YEL) + p('80,200 120,60 160,200', YEL) + p('130,200 160,120 190,200', YEL)
                 + r(96, 40, 8, 120, OFF, 0, 'transform="rotate(-30 100 100)"') + e(68, 50, 9, 12, INK, 'transform="rotate(-30 68 50)"'))
@cover("The rats that had a defense lawyer")
def _(): return (bg(BLU) + r(0, 150, 200, 50, INK) + e(84, 128, 36, 22, OFF) + c(122, 118, 14, OFF) + c(116, 104, 7, OFF) + c(128, 116, 2.5, INK)
                 + s('M48 132C20 140 20 160 40 164', OFF, 4) + r(140, 28, 46, 22, YEL, 4, 'transform="rotate(-30 163 39)"') + r(156, 46, 8, 46, YEL, 0, 'transform="rotate(-30 160 69)"'))
@cover("The gold mine that fooled 40,000 investors")
def _(): return (bg(LIL) + f('M30 200V120A70 70 0 0 1 170 120V200Z', INK) + f('M56 200V128A44 44 0 0 1 144 128V200Z', LIL)
                 + p('70,200 100,150 130,200', 'none', f'stroke="{YEL}" stroke-width="5" stroke-dasharray="6 5"') + c(100, 60, 0, RED))
@cover("The housing project with a 500-year-old rent")
def _(): return (bg(YEL) + ''.join(f'<path d="M{x} 190V100L{x+24} 76L{x+48} 100V190Z" fill="{INK}"/>' + r(x + 18, 150, 12, 40, YEL) for x in (4, 54, 104))
                 + coin(170, 60, 22, OFF, INK))
@cover("Why people drilled holes in skulls")
def _(): return (bg(RED) + f('M30 200V120C30 70 64 40 108 40C152 40 176 74 176 116C176 140 168 150 160 158V200Z', OFF) + c(110, 76, 14, INK)
                 + r(104, 0, 12, 52, INK) + s('M98 10L122 18M98 24L122 32M98 38L122 46', OFF, 3))
@cover("The magic book that promised knowledge from angels")
def _(): return (bg(INK) + f('M100 150C80 136 50 134 20 140V80C50 74 80 76 100 90Z', OFF) + f('M100 150C120 136 150 134 180 140V80C150 74 120 76 100 90Z', LIL)
                 + p('100,14 107,44 136,50 107,56 100,86 93,56 64,50 93,44', YEL))
@cover("The man who made chewing a health fad")
def _(): return (bg(LIL) + c(100, 100, 48, OFF) + c(142, 70, 22, LIL)
                 + ''.join(r(99, 22, 3, 12, INK, 0, f'transform="rotate({i * 360 / 32} 100 100)"') for i in range(32)))

# ---------------- No topic ----------------
@cover("The bird that mimics chainsaws and camera shutters")
def _(): return (bg(BLU) + ''.join(p(f'100,100 {100 + 70 * math.cos(math.radians(a)):.1f},{100 + 70 * math.sin(math.radians(a)):.1f} {100 + 70 * math.cos(math.radians(a + 60)):.1f},{100 + 70 * math.sin(math.radians(a + 60)):.1f}', OFF if i % 2 else LIL) for i, a in enumerate(range(0, 360, 60)))
                 + c(100, 100, 22, INK) + s('M150 160C130 130 160 110 186 120M160 176C140 150 168 132 194 140', YEL, 5))
@cover("The cheese that comes with jumping maggots")
def _(): return (bg(INK) + p('20,170 180,170 180,90', YEL) + c(140, 140, 10, INK) + c(160, 118, 7, INK) + c(110, 156, 6, INK)
                 + s('M70 150C70 100 100 90 110 110M120 106C130 56 160 50 170 70', OFF, 3, 'stroke-dasharray="2 6"') + r(66, 148, 12, 6, OFF, 3) + r(166, 68, 12, 6, OFF, 3))
@cover("The color missing from the rainbow")
def _(): return (bg(OFF) + ''.join(s(f'M{100 - rr} 170A{rr} {rr} 0 0 1 {100 + rr} 170', col, 12) for rr, col in [(84, RED), (70, YEL), (42, BLU), (28, LIL)]) + s('M44 170A56 56 0 0 1 156 170', INK, 2, 'stroke-dasharray="3 6"'))
@cover("The concrete that can heal its own cracks")
def _(): return (bg(BLU) + r(26, 40, 148, 120, OFF) + s('M100 40L86 74L110 98L90 128L104 160', INK, 5) + ''.join(c(x, y, 3.5, YEL) for x, y in [(104, 94), (98, 104), (94, 116), (92, 126), (98, 138), (102, 150)]))
@cover("The goat king that became a navy mascot")
def _(): return (bg(BLU) + s('M80 110C40 90 30 50 60 30C70 60 80 80 96 96M120 110C160 90 170 50 140 30C130 60 120 80 104 96', OFF, 12)
                 + p('70,190 84,140 100,166 116,140 130,190', YEL) + c(100, 120, 14, OFF))
@cover("The library that lends people")
def _(): return (bg(YEL) + r(0, 170, 200, 12, INK) + ''.join(r(x, 170 - h, w, h, col) for x, w, h, col in [(10, 20, 100, INK), (32, 16, 86, RED), (50, 24, 110, INK), (78, 14, 90, BLU), (142, 22, 104, INK), (166, 16, 88, RED)])
                 + figure(116, 170, 1.15, INK))
@cover("The urinal that became a landmark of art")
def _(): return (bg(RED) + r(56, 150, 88, 50, INK) + f('M70 60C70 46 130 46 130 60V118C130 140 70 140 70 118Z', OFF) + e(100, 92, 16, 22, INK, 'fill-opacity="0.12"') + c(100, 128, 4, INK) + r(150, 168, 34, 14, OFF))
@cover("Why did people sell their wives?")
def _(): return (bg(LIL) + ring(78, 112, 40, YEL, 10) + s('M114 96L150 60', INK, 3) + p('140,40 176,40 186,58 176,76 140,76', OFF, 'transform="rotate(-45 163 58)"') + c(152, 58, 4, INK))

TOPICS = [("Medical oddities", 12), ("Marine biology", 9), ("Money and scams", 7), ("Particle physics", 7), ("Weird history", 5), ("Inventions", 4),
          ("Places and infrastructure", 4), ("Weird science", 4), ("Cults", 2), ("Space", 2), ("Urban legends", 2), ("One story each", 7), ("No topic", 8)]

def svg(title, size=None):
    sz = f' width="{size}" height="{size}"' if size else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"{sz} role="img" aria-label="Cover art for {title}">{D[title]()}</svg>'
