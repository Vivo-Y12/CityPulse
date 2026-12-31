#!/usr/bin/env python3
"""Build the single-file CityPulse Game from the dev sources."""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent
html = (root / 'index.html').read_text(encoding='utf-8')
css = (root / 'src/style.css').read_text(encoding='utf-8')

def read(p):
    return (root / p).read_text(encoding='utf-8')

three = read('three.min.js')
assert '</script' not in three.lower(), 'three.min.js contains </script>'

scripts = []
for name in ['01-core.js','08-photos.js','02-city.js','02b-city.js','03-vehicles.js','04-peds.js','05-events.js','06-player.js','07-main.js']:
    body = (root / 'src' / name).read_text(encoding='utf-8')
    assert '</script' not in body.lower(), f'{name} contains </script>'
    scripts.append(body)

out = html
out = out.replace('<link rel="stylesheet" href="src/style.css">', '<style>\n' + css + '\n</style>')
out = out.replace('<script src="three.min.js"></script>', '<script>\n/* Three.js r128 (MIT) — inlined for a single-file build */\n' + three + '\n</script>')
# replace remaining src scripts in order
pattern = re.compile(r'<script src="src/[^"]+"></script>')
replaced = []
def repl(m):
    replaced.append(m.group(0))
    return '<script>\n' + scripts[len(replaced)-1] + '\n</script>'
out2 = pattern.sub(repl, out)
assert len(replaced) == len(scripts), f'expected {len(scripts)} script tags, found {len(replaced)}: {replaced}'
assert '<script src="src/' not in out2, 'uninlined src/ script tag remains'
assert '<link rel="stylesheet" href="src/' not in out2, 'uninlined src/ stylesheet remains'

dest = root / 'citypulse-game.html'
dest.write_text(out2, encoding='utf-8')
print(f'built {dest}  {dest.stat().st_size/1024:.0f} KB')
